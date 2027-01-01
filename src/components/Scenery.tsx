import { useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Scatter, bloom } from './Garden'
import { DENSITY, rnd, noise, pathX, height, foliage } from './world'

// tileable bumps for normal and roughness detail
export function surface (rx: number, ry: number) {
  const N = 128, h = Array.from({ length: N * N }, () => Math.random())
  const at = (x: number, y: number) => h[((y + N) % N) * N + (x + N) % N]
  const soft = (x: number, y: number) => (at(x, y) * 2 + at(x + 1, y) + at(x, y + 1) + at(x - 1, y) + at(x, y - 1)) / 6
  const make = (fn: (x: number, y: number) => number[]) => {
    const d = new Uint8Array(N * N * 4)
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) d.set([...fn(x, y), 255], (y * N + x) * 4)
    const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry)
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t
  }
  return {
    normalMap: make((x, y) => [128 + (soft(x - 1, y) - soft(x + 1, y)) * 220, 128 + (soft(x, y - 1) - soft(x, y + 1)) * 220, 255]),
    roughnessMap: make((x, y) => { const v = 190 + soft(x, y) * 65; return [v, v, v] })
  }
}

type Item = { pos: number[], s: number, color: string }
const any = (a: string[]) => a[Math.floor(Math.random() * a.length)]
const around = (x: number, y: number, z: number, r: number, n: number, colors: string[], s: [number, number], flat = 1): Item[] =>
  Array.from({ length: Math.round(n * DENSITY) }, () => {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(r * Math.cbrt(rnd(.2, 1)))
    return { pos: [x + v.x, y + v.y * flat, z + v.z], s: rnd(...s), color: any(colors) }
  })
const beside = (n: number, min: number, max: number) => Array.from({ length: n }, () => {
  const z = rnd(-16, 9); return [pathX(z) + (Math.random() < .5 ? -1 : 1) * rnd(min, max), z]
})

function lumpy () {
  const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position, v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(.6 + noise(v.x * 4 + v.z * 2, v.y * 4 - v.z * 3) * .65); p.setXYZ(i, v.x, v.y, v.z) }
  g.computeVertexNormals(); return g
}

function build () {
  const wood: THREE.BufferGeometry[] = [], blossom: Item[] = [], leaves: Item[] = []
  const up = new THREE.Vector3(0, 1, 0)
  const branch = (a: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, depth: number) => {
    const b = a.clone().addScaledVector(dir, len)
    wood.push(new THREE.CylinderGeometry(r * .65, r, len * 1.06, 7).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir))
      .translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2))
    if (depth === 0) {
      blossom.push(...around(b.x, b.y, b.z, .55, 34, ['#f5b6c8', '#f9cdd9', '#fff0ee'], [.7, 1.3], .7))
      leaves.push(...around(b.x, b.y, b.z, .6, 14, ['#86a955', '#a3bd68'], [.7, 1.2], .7)); return
    }
    for (let i = 0; i < 3; i++) branch(b, dir.clone().add(new THREE.Vector3().randomDirection().multiplyScalar(.85)).setY(rnd(.35, 1)).normalize(), len * .75, r * .62, depth - 1)
  }
  for (const [x, z] of [[-3.4, 4], [3.8, 0], [-4, -6], [4.5, -9], [-3, -14], [2.5, -16]])
    branch(new THREE.Vector3(x, height(x, z) - .1, z), new THREE.Vector3(rnd(-.12, .12), 1, rnd(-.12, .12)).normalize(), rnd(1.2, 1.6), .19, 2)

  const roses: Item[] = []
  for (const [x, z] of beside(22, 1.5, 4)) {
    const y = height(x, z) + .25, rosy = Math.random() < .5
    leaves.push(...around(x, y, z, .45, 110, ['#5c8240', '#739a4a', '#4f7339'], [.6, 1.3], .7))
    if (rosy) for (let i = 0; i < 7; i++) {
      const a = rnd(0, 6.3), px = x + Math.cos(a) * rnd(0, .35), pz = z + Math.sin(a) * rnd(0, .35), color = any(['#d9607f', '#f2a0b4', '#fbe3d6']), py = y + rnd(.28, .4)
      for (let k = 0; k < 3; k++) roses.push({ pos: [px, py + k * .022, pz], s: 1 - k * .28, color })
    }
  }
  const tulips = beside(Math.round(110 * DENSITY), .85, 2.6).map(([x, z]) => ({ pos: [x, height(x, z) + .3, z], s: rnd(.75, 1.15), color: any(['#e8728f', '#f6c453', '#b48ad6', '#fff1e4']) }))
  const daisies = beside(Math.round(160 * DENSITY), .8, 3).map(([x, z]) => ({ pos: [x, height(x, z) + rnd(.14, .24), z], s: rnd(.6, 1), color: '#fffdf5' }))
  const stalks = [...tulips, ...daisies].map(t => { const y = height(t.pos[0], t.pos[2]); return { pos: [t.pos[0], y, t.pos[2]], s: t.pos[1] - y, color: '#6b9148' } })
  const pebbles = Array.from({ length: Math.round(500 * DENSITY) }, () => {
    const z = rnd(-17, 11), x = pathX(z) + rnd(-.6, .6); return { pos: [x, height(x, z), z], s: rnd(.4, 1.5), color: any(['#b9a58c', '#d6c6ae', '#9d8d78']) }
  })
  const far: Item[] = Array.from({ length: Math.round(420 * DENSITY) }, () => {
    const a = rnd(0, 6.3), r = rnd(19, 30), x = Math.cos(a) * r * .8, z = -4 + Math.sin(a) * r
    return { pos: [x, noise(x * .3, z * .3) * 1.6, z], s: rnd(.7, 1.9), color: any(['#6f9160', '#87a66c', '#5f8259', '#e3b7c2']) }
  })

  // pointed, folded leaf and a cupped tulip
  const leaf = new THREE.PlaneGeometry(.1, .16, 2, 4), q = leaf.attributes.position
  for (let i = 0; i < q.count; i++) { const v = q.getY(i) / .08; q.setX(i, q.getX(i) * (1 - v * v * .9)); q.setZ(i, Math.abs(q.getX(i)) * .45 + v * v * .025) }
  leaf.computeVertexNormals()
  const cup = new THREE.LatheGeometry([[0, 0], [.045, .012], [.065, .06], [.058, .11], [.035, .15]].map(([x, y]) => new THREE.Vector2(x, y)), 12)
  const cp = cup.attributes.position
  for (let i = 0; i < cp.count; i++) if (cp.getY(i) > .12) cp.setY(i, cp.getY(i) + Math.cos(Math.atan2(cp.getZ(i), cp.getX(i)) * 3) * .025)
  cup.computeVertexNormals()
  return {
    wood: mergeGeometries(wood)!, bark: surface(3, 3), blossom, leaves, roses, tulips, daisies, stalks, pebbles, far, leaf, cup,
    eyes: daisies.map(d => ({ pos: [d.pos[0], d.pos[1] + .012, d.pos[2]], s: d.s, color: '#f2bd3a' })),
    flower: bloom(5, .3, .065), rose: bloom(7, .6, .07), daisy: bloom(13, .08, .055),
    dot: new THREE.SphereGeometry(.028, 8, 6), stalk: new THREE.CylinderGeometry(.008, .012, 1, 5).translate(0, .5, 0),
    stone: new THREE.DodecahedronGeometry(.04).scale(1, .35, 1), clump: lumpy(),
    green: foliage('#ffffff', .22), petal: foliage('#ffffff', .25), matte: new THREE.MeshStandardMaterial({ roughness: .95 })
  }
}

export default function Scenery () {
  const g = useMemo(build, [])
  return <group>
    <mesh geometry={g.wood} castShadow receiveShadow><meshStandardMaterial color="#7a5a46" {...g.bark} /></mesh>
    <Scatter source items={g.blossom} geometry={g.flower} material={g.petal} shadow />
    <Scatter items={g.leaves} geometry={g.leaf} material={g.green} shadow />
    <Scatter source items={g.roses} geometry={g.rose} material={g.petal} />
    <Scatter source items={g.tulips} geometry={g.cup} material={g.petal} shadow />
    <Scatter source items={g.daisies} geometry={g.daisy} material={g.petal} />
    <Scatter items={g.eyes} geometry={g.dot} material={g.matte} />
    <Scatter items={g.stalks} geometry={g.stalk} material={g.green} />
    <Scatter items={g.pebbles} geometry={g.stone} material={g.matte} />
    <Scatter items={g.far} geometry={g.clump} material={g.matte} />
  </group>
}
