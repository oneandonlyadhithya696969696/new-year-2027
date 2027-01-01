import * as THREE from 'three'
const cores = navigator.hardwareConcurrency || 8, mem = (navigator as any).deviceMemory || 8
// add ?q=low|medium|high to the address to force a level
export const QUALITY = new URLSearchParams(location.search).get('q') || (cores <= 4 || mem <= 3 ? 'low' : cores < 8 || mem < 6 ? 'medium' : 'high')
export const LOW = QUALITY === 'low'
export const DENSITY = LOW ? .4 : QUALITY === 'medium' ? .7 : 1
export const rnd = (a: number, b: number) => a + Math.random() * (b - a)
export const pathX = (z: number) => Math.sin(z * .35) * .9
const hash = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5; return s - Math.floor(s) }
export const noise = (x: number, z: number) => {
  const i = Math.floor(x), j = Math.floor(z), u = THREE.MathUtils.smoothstep(x - i, 0, 1), v = THREE.MathUtils.smoothstep(z - j, 0, 1)
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(hash(i, j), hash(i + 1, j), u), THREE.MathUtils.lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v)
}
export const height = (x: number, z: number) => (noise(x * .22, z * .22) - .5) * 1.4 * Math.min(1, Math.abs(x - pathX(z)) / 3)
export const time = { value: 0 }
// wind sway, plus light glowing through leaves and petals
export function foliage (color: string, glow = .18) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: .75, side: THREE.DoubleSide })
  m.onBeforeCompile = s => {
    s.uniforms.uTime = time
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      transformed.x += sin(uTime*1.3 + instanceMatrix[3].x*2. + instanceMatrix[3].z) * .07 * max(position.y + .2, 0.);
      #endif`)
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      // stronger when the sun is behind the petal or leaf
      vec3 sunV = normalize((viewMatrix * vec4(6., 9., 5., 0.)).xyz);
      float through = pow(max(dot(normalize(vViewPosition), sunV), 0.), 3.);
      totalEmissiveRadiance += diffuseColor.rgb * ${glow.toFixed(2)} * (.6 + 1.6 * through);`)
  }
  return m
}

// flower heads in the garden, so the finale's petals can come off them
export const blooms = new Set<{ pos: number[], color: string }[]>()
