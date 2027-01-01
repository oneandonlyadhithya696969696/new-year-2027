import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { bloom } from './Garden'
import { height, foliage } from './world'

const Hit = ({ onTap, y }: any) => <mesh position={[0, y, 0]} visible={false} onClick={onTap}><sphereGeometry args={[.65]} /></mesh>
function Marker ({ y }: { y: number }) {
  const r = useRef<any>()
  useFrame(({ clock, camera }) => { r.current.quaternion.copy(camera.quaternion); r.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 2.5) * .15) })
  return <mesh ref={r} position={[0, y, 0]}><ringGeometry args={[.09, .12, 32]} /><meshBasicMaterial color="#fffaf0" /></mesh>
}

export function Envelope ({ at, active, onTap }: any) {
  return <group position={[at[0], height(at[0], at[1]), at[1]]}>
    <mesh position={[0, .35, 0]} castShadow><boxGeometry args={[.8, .12, .45]} /><meshStandardMaterial color="#8a6247" /></mesh>
    {[-.3, .3].map(x => <mesh key={x} position={[x, .15, 0]}><boxGeometry args={[.08, .3, .35]} /><meshStandardMaterial color="#6e4c37" /></mesh>)}
    <group position={[0, .62, 0]} rotation={[-.25, 0, .08]}>
      <mesh castShadow><boxGeometry args={[.5, .32, .03]} /><meshStandardMaterial color="#fff4e2" /></mesh>
      <mesh position={[0, .06, .025]} rotation={[0, 0, Math.PI]} scale={[1.4, .6, 1]}><circleGeometry args={[.18, 3, Math.PI / 2]} /><meshStandardMaterial color="#efd9bd" side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, -.01, .04]}><sphereGeometry args={[.04]} /><meshStandardMaterial color="#c4546f" /></mesh>
    </group>
    {active && <><Marker y={1.1} /><Hit y={.6} onTap={onTap} /></>}
  </group>
}

export function Tiara ({ at, open, active, onTap }: any) {
  const ref = useRef<any>(), light = useRef<any>()
  const t = useMemo(() => {
    const arc = (a: number, lift: number) => new THREE.Vector3(Math.sin(a) * .3, lift * Math.pow(Math.max(0, Math.cos(a * .75)), 2), Math.cos(a) * .24)
    const curve = (y: number, h: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 33 }, (_, i) => {
      const a = (i / 32 - .5) * 4.4; return arc(a, h).setY(arc(a, h).y + y) })), 96, .008, 8)
    return {
      bands: [curve(0, 0), curve(.025, .09), curve(.035, .17)],
      flowers: [-1.5, -1.05, -.55, 0, .55, 1.05, 1.5].map((a, i) => ({ p: arc(a, .17).add(new THREE.Vector3(0, .04, .008)), a, s: a === 0 ? .55 : .4 - Math.abs(a) * .07, c: i % 3 })),
      petal: ['#f2a7bc', '#fff0dc', '#c3aee8'].map(c => foliage(c, .3)), bloom: bloom(6, .35), leaf: new THREE.SphereGeometry(1, 10, 6),
      gem: new THREE.OctahedronGeometry(.018, 1)
    }
  }, [])
  useFrame(({ clock }, dt) => {
    const e = clock.elapsedTime, g = ref.current
    g.position.y = THREE.MathUtils.damp(g.position.y, open ? 1.08 : .86, 2, dt)
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, open ? Math.sin(e * .7) * .5 : 0, 3, dt)
    light.current.intensity = THREE.MathUtils.damp(light.current.intensity, open ? 1.4 : .2, 2, dt)
  })
  const gold = <meshStandardMaterial color="#d9b36a" metalness={1} roughness={.25} />
  return <group position={[at[0], height(at[0], at[1]), at[1]]}>
    {[[.34, .08, .04], [.17, .66, .4], [.36, .08, .76]].map(([r, h, y]) => <mesh key={y} position={[0, y, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[r, r * 1.08, h, 32]} /><meshStandardMaterial color="#e8dfd2" roughness={.7} /></mesh>)}
    <mesh position={[0, .825, 0]} scale={[1, .25, 1]} castShadow><sphereGeometry args={[.32, 32, 16]} /><meshPhysicalMaterial color="#8d6d9c" roughness={.9} sheen={1} sheenColor="#e6cff0" /></mesh>
    <group ref={ref} position={[0, .86, 0]}>
      {t.bands.map((b, i) => <mesh key={i} geometry={b} castShadow>{gold}</mesh>)}
      {t.flowers.map((f, i) => <group key={i} position={f.p} rotation={[0, f.a, 0]}>
        <mesh geometry={t.bloom} material={t.petal[f.c]} scale={f.s} rotation={[Math.PI / 2, 0, 0]} />
        <mesh geometry={t.gem} position={[0, 0, .022]}><meshPhysicalMaterial color="#f7e3ff" roughness={.05} metalness={.3} clearcoat={1} flatShading /></mesh>
        {[-1, 1].map(k => <mesh key={k} geometry={t.leaf} position={[k * .055, -.025, -.004]} rotation={[0, 0, k * .5]} scale={[.035, .014, .005]}><meshStandardMaterial color="#8fae78" roughness={.6} /></mesh>)}
        <mesh geometry={t.gem} position={[0, .075, 0]} scale={.6}>{gold}</mesh>
      </group>)}
    </group>
    <pointLight ref={light} position={[.25, 1.5, .5]} color="#ffe4c4" distance={2.5} intensity={.2} />
    {active && <><Marker y={1.35} /><Hit y={.95} onTap={onTap} /></>}
  </group>
}
