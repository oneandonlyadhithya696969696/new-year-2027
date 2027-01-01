import { useEffect, useMemo, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { LOW, rnd, blooms } from './world'

const COLS = LOW ? 72 : 128, ROWS = Math.round(COLS * 4 / 3)
const vert = `uniform float uT; uniform vec2 uSize; uniform vec3 uCentre;
attribute vec3 start, tint, petal; attribute vec2 cell; attribute float seed, rim; varying float vRim, vPhoto; varying vec2 vP; varying vec2 vUv; varying vec3 vC;
vec3 spin(vec3 v, vec3 k, float a){ return v*cos(a) + cross(k,v)*sin(a) + k*dot(k,v)*(1.-cos(a)); }
void main(){
  float r = fract(seed*91.7), r2 = fract(seed*47.3);
  float age = max(uT - .4 - seed*3.2, 0.);               // each petal lets go at its own moment
  float m = smoothstep(0., 1., clamp((uT - 4.8 - r*1.8)/3.4, 0., 1.));
  float free = smoothstep(0., 1.2, age);
  vec3 air = start + vec3(
    free*(sin(age*1.7 + r*6.3)*.28 + age*age*.025),      // sway, then the breeze picks up
    free*(min(age,4.)*(.08 + r2*.34) + sin(age*2.3 + seed*30.)*.1),
    free*cos(age*1.3 + r2*6.3)*.3);
  vec3 goal = uCentre + vec3((cell - .5)*uSize, 0.);
  vec3 pos = mix(air, goal, m) + sin(m*3.1416)*vec3(sin(seed*60.)*.5, .25 + r*.35, r2*.5);

  // petal outline: narrow base, broad rounded tip with a small notch, gently cupped
  float v = position.y + .5;
  vec3 q = position;
  q.x *= sin(3.1416*(v*.78 + .08))*.75 + v*.35;
  q.y -= smoothstep(.75, 1., v)*(1. - min(abs(position.x)*5., 1.))*.12;
  q.z = (q.x*q.x*1.1 + position.y*position.y*.45)*(1. - m*.7);
  vec3 axis = normalize(vec3(r - .5, r2 - .5, fract(seed*13.1) - .5) + .001);
  q = spin(q, axis, (1.-m)*(seed*20. + age*(1.5 + r*2.5)));
  q = spin(q, vec3(0.,0.,1.), m*(rim > 0. ? rim - 11. + (r - .5)*1.5 : (r - .5)*.9));
  float size = mix(.045 + r2*.05, rim > 0. ? uSize.x*(.1 + r2*.045) : uSize.x/${COLS}.*1.9, m) * smoothstep(0., .35, age);
  gl_Position = projectionMatrix * viewMatrix * vec4(pos + q*size, 1.);
  vUv = position.xy;
  // where this bit of petal lands on the photograph, so it can show full detail
  vP = cell + q.xy*size/uSize; vPhoto = rim > 0. ? 0. : smoothstep(.55, 1., m); vRim = rim > 0. ? m : 0.;
  float turn = .82 + .25*abs(spin(vec3(0.,0.,1.), axis, (1.-m)*(seed*20. + age*(1.5 + r*2.5))).z);
  vC = mix(petal*turn, tint, smoothstep(.15, .85, m));
}`
const frag = `uniform sampler2D uPhoto; varying float vPhoto; varying vec2 vP; varying float vRim; varying vec2 vUv; varying vec3 vC;
void main(){ float vein = 1. - smoothstep(0., .06, abs(vUv.x));
  gl_FragColor = vec4(mix(vC * (.93 + (vUv.y + .5)*.12 + vein*.04) * (1. - vRim*(.3*(.5 - vUv.y) + .5*vUv.x*vUv.x - .06*vein)), texture2D(uPhoto, vP).rgb, vPhoto), 1.); }`

export default function Portrait ({ src, camZ, camY }: any) {
  const { size, camera, gl } = useThree()
  const [geo, setGeo] = useState<THREE.InstancedBufferGeometry[]>()
  const uniforms = useMemo(() => ({ uT: { value: 0 }, uSize: { value: new THREE.Vector2() }, uCentre: { value: new THREE.Vector3() }, uPhoto: { value: null as THREE.Texture | null } }), [])
  useEffect(() => {
    const img = new Image()
    const build = (ok: boolean) => {
      const cv = document.createElement('canvas'); cv.width = COLS; cv.height = ROWS
      const c = cv.getContext('2d')!
      if (ok) { const k = Math.max(COLS / img.width, ROWS / img.height); c.drawImage(img, (COLS - img.width * k) / 2, (ROWS - img.height * k) * .35, img.width * k, img.height * k) }
      else { c.fillStyle = '#f6dccd'; c.fillRect(0, 0, COLS, ROWS); c.fillStyle = '#d9728f'; c.font = `${COLS}px serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('♥', COLS / 2, ROWS / 2) }
      const px = c.getImageData(0, 0, COLS, ROWS).data, n = COLS * ROWS, edge = 78, total = n + edge * 2
      const start = new Float32Array(total * 3), tint = new Float32Array(total * 3), cell = new Float32Array(total * 2), seed = new Float32Array(total), rim = new Float32Array(total), petal = new Float32Array(total * 3)
      // flower heads the reveal camera can see
      const all = [...blooms].flat()
      const seen = all.filter(f => { const d = camZ - f.pos[2]; return d > 1.2 && d < 11 && Math.abs(f.pos[0]) < d * .35 + .3 })
      const from = seen.length ? seen : all
      for (let i = 0; i < total; i++) {
        const f = from.length ? from[Math.floor(Math.random() * from.length)] : { pos: [rnd(-3, 3), 0, camZ - rnd(2, 10)], color: '#f4a9bd' }
        const hex = parseInt(f.color.slice(1), 16)
        start.set([f.pos[0] + rnd(-.05, .05), f.pos[1] + rnd(0, .04), f.pos[2] + rnd(-.05, .05)], i * 3)
        petal.set([(hex >> 16) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255], i * 3)
        if (i < n) tint.set([px[i * 4] / 255, px[i * 4 + 1] / 255, px[i * 4 + 2] / 255], i * 3)
        cell.set([(i % COLS + .5) / COLS, 1 - (Math.floor(i / COLS) + .5) / ROWS], i * 2); seed[i] = Math.random()
        if (i >= n) {
          // two rings of petals round the frame, drawn last so they overlap the photo's edge
          const inner = i >= n + edge, d = ((i - n) % edge + (inner ? .5 : 0)) / edge * 14   // perimeter of a 3 x 4 frame
          const [x, y, out] = d < 3 ? [d / 3, 1, Math.PI / 2] : d < 7 ? [1, 1 - (d - 3) / 4, 0] : d < 10 ? [1 - (d - 7) / 3, 0, -Math.PI / 2] : [0, (d - 10) / 4, Math.PI]
          const push = inner ? 0 : .018
          cell.set([x + Math.cos(out) * push + rnd(-.006, .006), y + Math.sin(out) * push * .75 + rnd(-.005, .005)], i * 2)
          const shades = inner ? ['#fff1e6', '#f9d3dc', '#f6c1d0'] : ['#e98aa6', '#d9a7d8', '#f2a7bc']
          const h = parseInt(shades[Math.floor(Math.random() * shades.length)].slice(1), 16)
          tint.set([(h >> 16) / 255, (h >> 8 & 255) / 255, (h & 255) / 255], i * 3)
          rim[i] = 11 + out - Math.PI / 2   // offset keeps it above zero; points the tip outwards
        }
      }
      // photo petals stay light; the fewer frame petals get smoother outlines
      const make = (from: number, count: number, sx: number, sy: number) => {
        const plane = new THREE.PlaneGeometry(1, 1, sx, sy), g = new THREE.InstancedBufferGeometry()
        g.index = plane.index; g.setAttribute('position', plane.attributes.position); g.instanceCount = count
        for (const [name, a, s] of [['start', start, 3], ['tint', tint, 3], ['cell', cell, 2], ['seed', seed, 1], ['petal', petal, 3], ['rim', rim, 1]] as const)
          g.setAttribute(name, new THREE.InstancedBufferAttribute(a.subarray(from * s, (from + count) * s), s))
        return g
      }
      // a large, sharp copy of the same crop for the finished picture
      const big = document.createElement('canvas'); big.width = 1200; big.height = 1600
      const b = big.getContext('2d')!; b.imageSmoothingQuality = 'high'
      if (ok) { const k = Math.max(1200 / img.width, 1600 / img.height); b.drawImage(img, (1200 - img.width * k) / 2, (1600 - img.height * k) * .35, img.width * k, img.height * k) }
      else { b.fillStyle = '#f6dccd'; b.fillRect(0, 0, 1200, 1600); b.fillStyle = '#d9728f'; b.font = '1200px serif'; b.textAlign = 'center'; b.textBaseline = 'middle'; b.fillText('♥', 600, 800) }
      const photo = new THREE.CanvasTexture(big); photo.anisotropy = 4; uniforms.uPhoto.value = photo
      setGeo([make(0, n, 2, 3), make(n, edge * 2, 8, 8)])
    }
    img.onload = () => build(true); img.onerror = () => build(false); img.src = src
  }, [src, camZ])
  useFrame((_, dt) => {
    if (geo) uniforms.uT.value += Math.min(dt, .05)
    // render the finale at full screen sharpness, even on lower settings
    const sharp = Math.min(window.devicePixelRatio, 2)
    if (gl.getPixelRatio() < sharp) gl.setPixelRatio(sharp)
    const D = 4.5, vh = 2 * D * Math.tan((camera as THREE.PerspectiveCamera).fov * Math.PI / 360)
    const w = Math.min(vh * size.width / size.height * .89, vh * .62 * .75)
    uniforms.uSize.value.set(w, w * 4 / 3); uniforms.uCentre.value.set(0, camY + vh * .13, camZ - D)
  })
  return <>{geo?.map((g, i) => <mesh key={i} geometry={g} frustumCulled={false} renderOrder={10 + i}>
    <shaderMaterial vertexShader={vert} fragmentShader={frag} uniforms={uniforms} depthTest={false} side={THREE.DoubleSide} /></mesh>)}</>
}
