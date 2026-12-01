/**
 * The unveiling chamber on the Martian page: the core over a black mirror stage, inside a half circle of bronze fins and
 * smoked glass. The reveal follows the visitor's scrolling, and the camera drifts and answers a drag or the pointer.
 */
import { Component, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { NovaCore } from './NovaCore'

function Chamber() {
  const built = useMemo(() => {
    const fin = new THREE.MeshStandardMaterial({ color: '#8d6c45', metalness: 1, roughness: 0.3, envMapIntensity: 1.2 })
    const glass = new THREE.MeshStandardMaterial({ color: '#5a58a8', metalness: 0.2, roughness: 0.06, transparent: true, opacity: 0.12, envMapIntensity: 2.4, depthWrite: false, side: THREE.DoubleSide })
    const stone = new THREE.MeshStandardMaterial({ color: '#0b0912', metalness: 0.65, roughness: 0.2, envMapIntensity: 1.1 })
    const line = new THREE.MeshBasicMaterial({ color: '#7e66ff', toneMapped: false })
    const wash = new THREE.ShaderMaterial({
      uniforms: {},
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `varying vec2 vUv; void main(){ float k = smoothstep(0.0, 0.5, vUv.y) * smoothstep(1.0, 0.25, vUv.y); vec3 c = mix(vec3(0.05,0.05,0.16), vec3(0.14,0.07,0.3), 0.5 + 0.5 * sin(vUv.x * 37.0)); gl_FragColor = vec4(c * k, 1.0); }`,
      side: THREE.BackSide,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    return { fin, glass, stone, line, wash }
  }, [])
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  useLayoutEffect(() => {
    const room = new THREE.Scene()
    room.background = new THREE.Color('#0d0a1a')
    for (const [colour, strength, x, y, z, w, h] of [['#ffe9cc', 3.4, 0, 7, 3, 8, 1.4], ['#7f6bff', 2.6, -7, 1, 0, 1.4, 8], ['#4a78ff', 2.4, 7, 1, -1, 1.2, 8]] as const) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(strength), side: THREE.DoubleSide }))
      m.position.set(x, y, z)
      m.lookAt(0, 0, 0)
      room.add(m)
    }
    const pmrem = new THREE.PMREMGenerator(gl)
    const env = pmrem.fromScene(room, 0.03)
    pmrem.dispose()
    scene.environment = env.texture
    return () => { scene.environment = null; env.dispose() }
  }, [gl, scene])
  useLayoutEffect(() => () => Object.values(built).forEach((m) => m.dispose()), [built])
  const fins = Array.from({ length: 21 }, (_, i) => -Math.PI * 0.62 + (i / 20) * Math.PI * 1.24)
  return (
    <group>
      {fins.map((a, i) => (
        <group key={i} position={[Math.sin(a) * 7.4, 0, -Math.cos(a) * 7.4]} rotation-y={-a}>
          <mesh position={[0, 0.9, 0]} material={built.fin}><boxGeometry args={[0.09, 8.4, 0.34]} /></mesh>
          <mesh position={[0, 0.9, 0.19]} material={built.line}><boxGeometry args={[0.016, i % 2 ? 7.4 : 4.2, 0.016]} /></mesh>
          {i < 20 && <mesh position={[0.72, 0.3, 0.08]} rotation-y={0.1} material={built.glass}><planeGeometry args={[1.25, 6.6]} /></mesh>}
        </group>
      ))}
      <mesh position={[0, 1, 0]} material={built.wash}><cylinderGeometry args={[8.2, 8.2, 11, 64, 1, true]} /></mesh>
      {[[3.4, -2.72], [2.5, -2.54], [1.5, -2.36]].map(([r, y], i) => (
        <group key={r} position={[0, y!, 0]}>
          <mesh material={built.stone}><cylinderGeometry args={[r, r! + 0.06, 0.18, 96]} /></mesh>
          <mesh position={[0, 0.092, 0]} rotation-x={-Math.PI / 2} material={i === 1 ? built.line : built.fin}><torusGeometry args={[r! - 0.06, 0.012, 6, 128]} /></mesh>
        </group>
      ))}
      <mesh position={[0, -2.83, 0]} rotation-x={-Math.PI / 2} material={built.stone}><circleGeometry args={[9, 96]} /></mesh>
      <mesh position={[0, 4.6, 0]} rotation-x={Math.PI / 2} material={built.fin}><torusGeometry args={[3.2, 0.06, 10, 128]} /></mesh>
      <mesh position={[0, 4.55, 0]} rotation-x={Math.PI / 2} material={built.line}><torusGeometry args={[2.9, 0.022, 8, 128]} /></mesh>
    </group>
  )
}

function View({ progress, look }: { progress: RefObject<number>; look: RefObject<{ x: number; y: number }> }) {
  const now = useRef({ x: 0, y: 0, k: 0 })
  useFrame(({ camera, clock, size }, delta) => {
    const lens = camera as THREE.PerspectiveCamera
    const ease = 1 - Math.exp(-Math.min(delta, 0.1) * 2.4)
    const s = now.current
    s.x += (look.current!.x - s.x) * ease
    s.y += (look.current!.y - s.y) * ease
    s.k += (progress.current! - s.k) * ease
    const tall = size.width / size.height < 0.9
    const turn = s.x * 0.5 + Math.sin(clock.elapsedTime * 0.13) * 0.16
    const away = (tall ? 10.6 : 8.4) - s.k * 1.7
    lens.position.set(Math.sin(turn) * away, -0.55 + s.y * -0.7 + (1 - s.k) * -0.5, Math.cos(turn) * away)
    lens.lookAt(0, -0.1, 0)
    lens.fov = tall ? 50 : 40
    const wide = size.width / size.height > 1.15
    // on a wide screen the words stand at the left, so the core stands right of centre
    lens.setViewOffset(size.width, size.height, wide ? -size.width * 0.17 : 0, tall ? size.height * 0.13 : 0, size.width, size.height)
  })
  return null
}

class Boundary extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFail() }
  render() { return this.state.failed ? null : this.props.children }
}

export default function NovaStage({ progress, active, modest, onReady, onFail }: { progress: RefObject<number>; active: boolean; modest: boolean; onReady: () => void; onFail: () => void }) {
  const look = useRef({ x: 0, y: 0 })
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = box.current!
    let from: { x: number; y: number } | null = null
    const move = (e: PointerEvent) => {
      const r = node.getBoundingClientRect()
      if (e.pointerType === 'mouse') look.current = { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: ((e.clientY - r.top) / r.height) * 2 - 1 }
      else if (from) look.current = { x: Math.max(-1.4, Math.min(1.4, (e.clientX - from.x) / (r.width * 0.4))), y: 0 }
    }
    const down = (e: PointerEvent) => { if (e.pointerType !== 'mouse') from = { x: e.clientX - look.current.x * node.clientWidth * 0.4, y: e.clientY } }
    const up = () => { from = null }
    const area = node.closest('section') ?? node
    area.addEventListener('pointermove', move as EventListener, { passive: true })
    area.addEventListener('pointerdown', down as EventListener, { passive: true })
    window.addEventListener('pointerup', up)
    return () => { area.removeEventListener('pointermove', move as EventListener); area.removeEventListener('pointerdown', down as EventListener); window.removeEventListener('pointerup', up) }
  }, [])
  return (
    <div ref={box} className="nova-canvas">
      <Boundary onFail={onFail}>
        <Canvas
          aria-hidden="true"
          dpr={[1, modest ? 1.3 : 1.5]}
          frameloop={active ? 'always' : 'never'}
          camera={{ fov: 40, near: 0.1, far: 60 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          style={{ touchAction: 'pan-y' }}
          onCreated={({ gl, scene }) => {
            scene.background = new THREE.Color('#07060d')
            scene.fog = new THREE.Fog('#07060d', 12, 24)
            gl.toneMapping = THREE.NeutralToneMapping
            gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); onFail() })
            requestAnimationFrame(() => requestAnimationFrame(onReady))
          }}
        >
          <View progress={progress} look={look} />
          <Chamber />
          <NovaCore reveal={() => progress.current ?? 0} motes={modest ? 380 : 800} />
        </Canvas>
      </Boundary>
    </div>
  )
}
