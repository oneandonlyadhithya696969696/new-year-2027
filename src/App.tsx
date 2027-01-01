import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { experienceConfig as c } from './config/experience'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import Garden from './components/Garden'
import Biscuit from './components/Biscuit'
import { Envelope, Tiara } from './components/Finds'
import Portrait from './components/Portrait'
import { LOW, QUALITY, time, pathX, height } from './components/world'
import Effects from './components/Effects'
import './style.css'

const LETTER: [number, number] = [pathX(3) + .85, 3], FLOWER: [number, number] = [pathX(-3) - .8, -3]
const Z = -8, Y = height(pathX(-12), Z) + 1.9
// camera position, look target, Biscuit position
const views: any = {
  opening: [[0, 3.2, 12], [0, .8, 2], [pathX(7), 7]],
  find: [[pathX(7), 2, 7], [LETTER[0] * .7, .6, 2.5], [LETTER[0] - .65, 3.5]],
  flower: [[pathX(1), 1.9, 1], [FLOWER[0] * .8, .8, -3.5], [FLOWER[0] + .65, -2.7]],
  focus: [[FLOWER[0] + .15, 1.65, -.9], [FLOWER[0] + .05, .62, -3], [FLOWER[0] + .5, -2.9]],
  reveal: [[0, Y, Z], [0, Y, Z - 4], [.7, Z - 3.9]]
}
const look = new THREE.Vector3(0, .8, 2)

function Rig ({ view }: { view: any }) {
  useFrame(({ camera }, dt) => {
    time.value += dt
    const k = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 1 - Math.exp(-dt * 1.2)
    camera.position.lerp(new THREE.Vector3(...(view[0] as [number, number, number])), k)
    look.lerp(new THREE.Vector3(...(view[1] as [number, number, number])), k); camera.lookAt(look)
  })
  return null
}

// soft studio environment so gold, eyes and fur pick up reflections
function Studio () {
  const { gl, scene } = useThree()
  useEffect(() => {
    const p = new THREE.PMREMGenerator(gl), env = p.fromScene(new RoomEnvironment(), .04)
    scene.environment = env.texture; scene.environmentIntensity = .35
    return () => { scene.environment = null; env.dispose(); p.dispose() }
  }, [gl, scene])
  return null
}

function App () {
  const [stage, setStage] = useState('opening')
  const [done, setDone] = useState(false)
  const reveal = stage === 'reveal'
  const view = views[({ opening: 'opening', find: 'find', letter: 'find', flower: 'flower', focus: 'focus', reveal: 'reveal' } as any)[stage]]
  useEffect(() => { new Image().src = c.finalReveal.image }, [])
  useEffect(() => { if (reveal) { const t = setTimeout(() => setDone(true), 10000); return () => clearTimeout(t) } }, [reveal])
  const card = (title: string, text: string, button: string, next: string, cls = '') =>
    <section className={'card ' + cls}><h1>{title}</h1>{text && <p>{text}</p>}<button onClick={() => setStage(next)}>{button}</button></section>
  return <>
    <Canvas shadows={!LOW} dpr={[1, LOW ? 1.25 : QUALITY === 'medium' ? 1.5 : 2]} camera={{ fov: 55, position: [0, 3.2, 12] }}>
      <color attach="background" args={['#cfe3ee']} /><fog attach="fog" args={['#dfe6dd', 10, 44]} />
      <hemisphereLight args={['#d8ecff', '#7c8f4e', .85]} />
      <directionalLight position={[6, 9, 5]} intensity={2.6} color="#ffe6bd" castShadow shadow-mapSize={LOW ? [1024, 1024] : [2048, 2048]} shadow-bias={-.0004} shadow-normalBias={.03}
        shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={18} shadow-camera-bottom={-18} />
      <Rig view={view} />
      <Garden />
      <Biscuit spot={view[2]} stage={stage} />
      <Studio />
      <Effects stage={stage} />
      <Envelope at={LETTER} active={stage === 'find'} onTap={() => setStage('letter')} />
      <Tiara at={FLOWER} open={stage === 'focus'} active={stage === 'flower'} onTap={() => setStage('focus')} />
      {reveal && <Portrait src={c.finalReveal.image} camZ={Z} camY={Y} />}
    </Canvas>
    {stage === 'opening' && card(c.opening.title, '', c.opening.buttonText, 'find', 'middle')}
    {stage === 'find' && <p className="hint">{c.letter.hint}</p>}
    {stage === 'letter' && card(c.letter.title, c.letter.content, c.letter.continueText, 'flower', 'middle')}
    {stage === 'flower' && <p className="hint">{c.tiara.hint}</p>}
    {stage === 'focus' && card(c.tiara.title, c.tiara.message + '\n\n' + c.tiara.description, c.tiara.continueText, 'reveal')}
    {done && <footer><h2>{c.finalReveal.title}</h2><p>{c.finalReveal.message}</p></footer>}
  </>
}
createRoot(document.getElementById('root')!).render(<App />)
