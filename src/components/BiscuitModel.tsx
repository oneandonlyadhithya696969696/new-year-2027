import { forwardRef, useEffect, useMemo, useRef } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

const MODEL = import.meta.env.BASE_URL + 'models/biscuit.glb'
const CLIPS = {
  idle: 'Idle', walk: 'Walk', trot: 'Trot', sit: 'Sit', look_around: 'Look_Around',
  sniff: 'Sniff', excited_jump: 'Excited_Jump', stretch: 'Stretch', happy_idle: 'Happy_Idle'
}
export type BiscuitState = keyof typeof CLIPS
// these play once; Sit then holds its last pose
const ONCE: BiscuitState[] = ['sit', 'excited_jump', 'stretch']

type Props = JSX.IntrinsicElements['group'] & { state?: BiscuitState, speed?: number, onFinished?: (s: BiscuitState) => void }

// One on screen at a time: to show two cats, clone the scene with SkeletonUtils.clone.
const BiscuitModel = forwardRef<THREE.Group, Props>(function BiscuitModel ({ state = 'idle', speed = 1, onFinished, ...props }, ref) {
  const { scene, animations } = useLoader(GLTFLoader, MODEL)
  const mixer = useMemo(() => new THREE.AnimationMixer(scene), [scene])
  const current = useRef<THREE.AnimationAction>()
  const done = useRef(onFinished)
  done.current = onFinished

  useEffect(() => {
    scene.traverse((o: any) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false } })
  }, [scene])

  useEffect(() => {
    const clip = THREE.AnimationClip.findByName(animations, CLIPS[state])
    if (!clip) return
    const next = mixer.clipAction(clip)
    const once = ONCE.includes(state)
    next.reset().setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity)
    next.clampWhenFinished = once
    next.play()
    if (current.current && current.current !== next) current.current.crossFadeTo(next, .3, false)
    current.current = next
    const finished = (e: any) => { if (e.action === next) done.current?.(state) }
    mixer.addEventListener('finished', finished)
    return () => mixer.removeEventListener('finished', finished)
  }, [state, mixer, animations])

  useFrame((_, dt) => mixer.update(speed * Math.min(dt, .05)))
  return <group ref={ref} {...props}><primitive object={scene} /></group>
})
export default BiscuitModel
useLoader.preload(GLTFLoader, MODEL)
