import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import Scenery, { surface } from './Scenery'
import { blooms, LOW, DENSITY, rnd, pathX, noise, height, foliage } from './world'

const curl = (g: THREE.BufferGeometry, len: number) => {
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + (p.getX(i) ** 2 + p.getZ(i) ** 2) / len * .16)
  g.computeVertexNormals(); return g
}
export const bloom = (n: number, tilt = .25, len = .11) => mergeGeometries(Array.from({ length: n }, (_, i) =>
  curl(new THREE.SphereGeometry(1, 9, 6).scale(len, len * .06, len * .55).translate(len * .9, 0, 0), len).rotateZ(tilt).rotateY(i / n * Math.PI * 2)))!

export function Scatter ({ items, geometry, material, shadow = false, source = false }: any) {
  useEffect(() => { if (!source) return; blooms.add(items); return () => { blooms.delete(items) } }, [items, source])
  const ref = useRef<any>()
  useLayoutEffect(() => {
    const o = new THREE.Object3D(), c = new THREE.Color()
    items.forEach((p: any, i: number) => {
      o.position.set(...(p.pos as [number, number, number])); o.rotation.set(rnd(-.15, .15), rnd(0, 6.3), rnd(-.15, .15)); o.scale.setScalar(p.s); o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix); ref.current.setColorAt(i, c.set(p.color).offsetHSL(rnd(-.02, .02), 0, rnd(-.05, .05)))
    })
    ref.current.computeBoundingSphere()
  }, [items])
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} castShadow={shadow} />
}

// clustered placement that keeps the path clear
function field (n: number, density: number) {
  const out: [number, number][] = []
  while (out.length < n) {
    const x = rnd(-11, 11), z = rnd(-18, 12)
    if (Math.abs(x - pathX(z)) > .75 && noise(x * .6 + 9, z * .6) > Math.random() * density) out.push([x, z])
  }
  return out
}
const pick = (a: string[], x: number, z: number) => a[Math.floor(noise(x * .4, z * .4) * 9.9) % a.length]

export default function Garden () {
  const soil = useMemo(() => surface(28, 35), [])
  const g = useMemo(() => {
    const ground = new THREE.PlaneGeometry(40, 50, 90, 110).rotateX(-Math.PI / 2)
    const p = ground.attributes.position, colors: number[] = [], c = new THREE.Color()
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), d = Math.abs(x - pathX(z))
      p.setY(i, height(x, z))
      c.set('#c4a47e').lerp(new THREE.Color('#66883f').lerp(new THREE.Color('#8ea852'), noise(x * .5, z * .5)), THREE.MathUtils.smoothstep(d + (noise(x * 4, z * 4) - .5) * .5, .45, .95)).offsetHSL(0, 0, (noise(x * 3, z * 3) - .5) * .14); colors.push(c.r, c.g, c.b)
    }
    ground.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); ground.computeVertexNormals()
    const flowers = field(Math.round(800 * DENSITY), 1.1).map(([x, z]) => ({ x, z, s: rnd(.6, 1.2), h: rnd(.18, .45) }))
    return {
      ground,
      grass: field(Math.round(11000 * DENSITY), .5).map(([x, z]) => ({ pos: [x, height(x, z), z], s: rnd(.5, 1.4), color: pick(['#79a14c', '#8fb45a', '#5f8a43'], x, z) })),
      stems: flowers.map(f => ({ pos: [f.x, height(f.x, f.z), f.z], s: f.h, color: '#5f8a43' })),
      heads: flowers.map(f => ({ pos: [f.x, height(f.x, f.z) + f.h, f.z], s: f.s, color: pick(['#f4a9bd', '#fff1d6', '#b9a2e3', '#ffbf94', '#f7d76a'], f.x, f.z) })),
      blade: mergeGeometries([0, 1, 2].map(k => {
        const b = new THREE.PlaneGeometry(.035, .3, 1, 4).translate(0, .15, 0), q = b.attributes.position
        for (let i = 0; i < q.count; i++) { const h = q.getY(i) / .3; q.setX(i, q.getX(i) * (1 - h * .9)); q.setZ(i, h * h * .11) }
        b.computeVertexNormals(); return b.translate(0, 0, .025).rotateY(k * 2.1)
      }))!,
      fallen: field(LOW ? 250 : 700, .2).map(([x, z]) => ({ pos: [x, height(x, z) + .025, z], s: rnd(.5, 1), color: pick(['#f7c3d2', '#fff1ee'], x, z) })),
      fleck: new THREE.CircleGeometry(.05, 7).rotateX(-Math.PI / 2).scale(1, 1, .65),
      stem: new THREE.CylinderGeometry(.02, .03, 1, 4).translate(0, .5, 0),
      head: bloom(6), green: foliage('#ffffff'), petal: foliage('#ffffff', .3)
    }
  }, [])
  return <group>
    <mesh geometry={g.ground} receiveShadow><meshStandardMaterial vertexColors {...soil} /></mesh>
    <Scatter items={g.grass} geometry={g.blade} material={g.green} />
    <Scatter items={g.fallen} geometry={g.fleck} material={g.petal} />
    <Scatter items={g.stems} geometry={g.stem} material={g.green} />
    <Scatter source items={g.heads} geometry={g.head} material={g.petal} />
    <Scenery />
  </group>
}
