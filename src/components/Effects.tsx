import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js'
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { QUALITY, LOW } from './world'

const vert = 'varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }'
const grade = {
  uniforms: { tDiffuse: { value: null } }, vertexShader: vert,
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
  void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
    c = mix(c, c*c*(3.-2.*c), .22);
    c *= mix(vec3(.97,.99,1.03), vec3(1.04,1.01,.95), dot(c, vec3(.3,.6,.1)));
    c *= 1. - .22*pow(length(vUv-.5)*1.25, 2.5);
    gl_FragColor = vec4(c, 1.); }`
}
const sky = `varying vec3 vP; void main(){ vec3 d = normalize(vP);
  vec3 c = mix(vec3(.74,.79,.72), vec3(.25,.48,.74), smoothstep(0., .55, d.y));
  c += vec3(1.,.72,.42) * pow(max(dot(d, normalize(vec3(.35,.25,-1.))), 0.), 24.) * .55;
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`
const beam = `varying vec2 vUv; void main(){
  float a = smoothstep(0.,.5,vUv.x) * smoothstep(1.,.5,vUv.x) * smoothstep(0.,.35,vUv.y) * smoothstep(1.,.6,vUv.y);
  gl_FragColor = vec4(1.,.86,.6, a*.13); }`

export default function Effects ({ stage }: { stage: string }) {
  const { gl, scene, camera, size } = useThree()
  const perf = useRef({ t: 0, n: 0, slow: false })
  const fx = useMemo(() => {
    const composer = new EffectComposer(gl)
    composer.addPass(new RenderPass(scene, camera))
    let ao: any, dof: any
    if (QUALITY === 'high') {
      ao = new GTAOPass(scene, camera, 1, 1)
      ao.updateGtaoMaterial({ radius: .35, samples: 8 }); ao.blendIntensity = .8
      const hide = ao.overrideVisibility.bind(ao)
      ao.overrideVisibility = () => { hide(); scene.traverse((o: any) => { if (o.userData.noAO) o.visible = false }) }
      composer.addPass(ao)
    }
    if (!LOW) { dof = new BokehPass(scene, camera, { focus: 2.4, aperture: .004, maxblur: .007 }); composer.addPass(dof) }
    composer.addPass(new OutputPass()); composer.addPass(new ShaderPass(grade))
    return { composer, ao, dof }
  }, [gl, scene, camera])
  useEffect(() => { fx.composer.setPixelRatio(gl.getPixelRatio()); fx.composer.setSize(size.width, size.height) }, [fx, size, gl])
  useEffect(() => () => fx.composer.dispose(), [fx])

  useFrame((_, dt) => {
    // if the phone can't keep up, drop the costly passes once
    const p = perf.current
    if (!p.slow && dt < .5) {
      p.t += dt; p.n++
      if (p.t > 4) { if (p.n / p.t < 40) { p.slow = true; gl.setPixelRatio(1); fx.composer.setPixelRatio(1) } p.t = p.n = 0 }
    }
    if (fx.ao) fx.ao.enabled = !p.slow
    if (fx.dof) fx.dof.enabled = !p.slow && stage === 'focus'
    // the portrait renders directly so it stays sharp and true to colour
    if (stage === 'reveal' || LOW) gl.render(scene, camera); else fx.composer.render()
  }, 1)

  return <>
    <mesh userData={{ noAO: true }} renderOrder={-1}><sphereGeometry args={[70, 32, 16]} />
      <shaderMaterial vertexShader={vert} fragmentShader={sky} side={THREE.BackSide} depthWrite={false} fog={false} /></mesh>
    {stage !== 'reveal' && !LOW && [-2.8, -.5, 2.2, 3.6].map((x, i) =>
      <mesh key={x} userData={{ noAO: true }} position={[x, 2.4, 1 - i * 3.5]} rotation={[0, 0, -.5]}><planeGeometry args={[.9 + i * .2, 6]} />
        <shaderMaterial vertexShader={vert} fragmentShader={beam} transparent depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>)}
  </>
}
