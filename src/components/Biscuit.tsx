import { Suspense, useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import BiscuitModel, { BiscuitState } from './BiscuitModel'
import { height } from './world'

// what he does while waiting beside her: [state, seconds]
const ROUTINE: [BiscuitState, number][] = [['idle', 4], ['look_around', 5], ['idle', 3], ['sniff', 3.5], ['sit', 3], ['happy_idle', 8], ['stretch', 3.5]]

export default function Biscuit ({ spot, stage }: { spot: [number, number], stage: string }) {
  const root = useRef<any>()
  const [state, setState] = useState<BiscuitState>('idle')
  const a = useRef({ hops: 0, step: 0, t: 0, jumping: false })
  useEffect(() => {
    a.current.hops = ({ find: 1, letter: 1, focus: 2 } as any)[stage] || 0
    a.current.step = a.current.t = 0
  }, [stage])

  useFrame(({ camera }, delta) => {
    const o = root.current, s = a.current, dt = Math.min(delta, .05)
    const dx = spot[0] - o.position.x, dz = spot[1] - o.position.z, d = Math.hypot(dx, dz)
    let next: BiscuitState
    if (d > .06 && !s.jumping) {
      next = d > 1.5 ? 'trot' : 'walk'
      const move = Math.min(d, dt * (next === 'trot' ? 1.6 : .7))
      o.position.x += dx / d * move; o.position.z += dz / d * move
      s.step = s.t = 0
    } else if (s.hops > 0) {
      s.jumping = true; next = 'excited_jump'
    } else if (stage === 'reveal') {
      s.t += dt; next = s.t < 3 ? 'sit' : 'happy_idle'
    } else {
      s.t += dt
      if (s.t > ROUTINE[s.step][1]) { s.t = 0; s.step = (s.step + 1) % ROUTINE.length }
      next = ROUTINE[s.step][0]
    }
    o.position.y = height(o.position.x, o.position.z)
    const face = d > .06 && !s.jumping ? Math.atan2(dx, dz) : Math.atan2(camera.position.x - o.position.x, camera.position.z - o.position.z)
    o.rotation.y += Math.atan2(Math.sin(face - o.rotation.y), Math.cos(face - o.rotation.y)) * Math.min(1, dt * 5)
    if (next !== state) setState(next)
  })

  const finished = (s: BiscuitState) => {
    if (s !== 'excited_jump') return
    a.current.jumping = false; a.current.hops--; a.current.t = 0
    setState('idle')
  }

  return <group ref={root} position={[spot[0], 0, spot[1]]} scale={.85}>
    <Suspense fallback={null}>
      <BiscuitModel state={state} speed={state === 'walk' ? 2.4 : state === 'trot' ? 2.1 : 1} onFinished={finished} />
    </Suspense>
  </group>
}
