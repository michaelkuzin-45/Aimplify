/**
 * The Maraval studio: one car on a black mirror floor under long softboxes. The camera flies between authored angles,
 * turns under a drag, and a new car slides in as the old one leaves.
 */
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useGLTF, useProgress } from '@react-three/drei'
import * as THREE from 'three'
import SPECS from './cars.json'

export type Car = 'corsa' | 'aperta' | 'meridian'
export type Angle = 'hero' | 'front' | 'side' | 'wheel' | 'rear' | 'above'

export interface Look {
  car: Car
  paint: string
  caliper: string
  rim: string
  lamps: boolean
  angle: Angle
  /** Where the car should stand in the frame (share of width / height). */
  shift: [number, number]
  /** Below 1 stands closer; used when photographing a car. */
  zoom?: number
}

/** [bearing round the car (degrees, 0 = from the nose), height above the horizon, distance, point looked at] */
const ANGLES: Record<Angle, [number, number, number, [number, number, number]]> = {
  hero: [38, 9, 8.1, [0, 0.42, 0]],
  front: [3, 6, 7.2, [0.2, 0.52, 0]],
  side: [90, 3.5, 8.2, [0, 0.52, 0]],
  wheel: [62, 5, 3.0, [1.38, 0.4, 0.75]],
  rear: [152, 12, 7.2, [-0.2, 0.55, 0]],
  above: [46, 46, 8.4, [0, 0.3, 0]],
}

export const MODEL = '/models/showcase/cars.glb?v=1'

/** A photographer's studio for the paint to reflect: a long box overhead, strips at each side, warm and cool ends. */
function softboxes(gl: THREE.WebGLRenderer) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#08080a')
  const card = (colour: string, strength: number, w: number, h: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(strength), side: THREE.DoubleSide }))
    m.position.set(x, y, z)
    m.lookAt(0, 0, 0)
    scene.add(m)
  }
  card('#ffffff', 5.5, 11, 2.2, 0, 6, 0)
  card('#ffffff', 2.4, 12, 0.5, 0, 6, 3.6)
  card('#ffffff', 2.4, 12, 0.5, 0, 6, -3.6)
  card('#f4f6ff', 2.6, 11, 0.55, 0, 2.1, 7)
  card('#bcd0ff', 2.2, 11, 0.45, 0, 2.6, -7)
  card('#ff9a5c', 1.7, 0.7, 4.5, -8, 2, 1.5)
  card('#9db8ff', 1.5, 0.7, 4.5, 8, 2, -2)
  card('#ffffff', 0.6, 14, 1.0, 0, 0.5, 8)
  card('#ffffff', 0.6, 14, 1.0, 0, 0.5, -8)
  const pmrem = new THREE.PMREMGenerator(gl)
  const target = pmrem.fromScene(scene, 0.012)
  pmrem.dispose()
  scene.traverse((o) => {
    const m = o as THREE.Mesh
    if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose() }
  })
  return target
}

function useMaterials() {
  const gl = useThree((s) => s.gl)
  const materials = useMemo(() => {
    const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p)
    const phys = (p: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(p)
    return {
      paint: phys({ color: '#8c0d08', metalness: 0.62, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.025 }),
      glass: phys({ color: '#030407', metalness: 0.3, roughness: 0.03, clearcoat: 1, envMapIntensity: 1.5 }),
      dark: std({ color: '#050506', metalness: 0.1, roughness: 0.7, envMapIntensity: 0.35 }),
      carbon: phys({ color: '#0b0b0d', metalness: 0.45, roughness: 0.34, clearcoat: 0.7 }),
      chrome: std({ color: '#c9ced6', metalness: 1, roughness: 0.12, envMapIntensity: 1.3 }),
      head: new THREE.MeshBasicMaterial({ color: '#eaf3ff', toneMapped: false }),
      tail: new THREE.MeshBasicMaterial({ color: '#ff1a10', toneMapped: false }),
      tire: std({ color: '#09090a', metalness: 0, roughness: 0.86, envMapIntensity: 0.4 }),
      rim: std({ color: '#2b2c30', metalness: 1, roughness: 0.2, envMapIntensity: 1.5 }),
      disc: std({ color: '#6d6e72', metalness: 1, roughness: 0.38 }),
      caliper: phys({ color: '#e07a05', metalness: 0.5, roughness: 0.3, clearcoat: 0.8 }),
    } as Record<string, THREE.Material>
  }, [])
  const scene = useThree((s) => s.scene)
  useLayoutEffect(() => {
    const env = softboxes(gl)
    scene.environment = env.texture
    return () => { scene.environment = null; env.dispose() }
  }, [gl, scene])
  useEffect(() => () => Object.values(materials).forEach((m) => m.dispose()), [materials])
  return materials
}

function assemble(model: THREE.Object3D, car: Car, materials: Record<string, THREE.Material>) {
  const dress = (o: THREE.Object3D) => {
    o.traverse((n) => {
      const mesh = n as THREE.Mesh
      if (mesh.isMesh) {
        const name = (mesh.userData.was as string) ?? (mesh.material as THREE.Material).name
        mesh.userData.was = name
        mesh.material = materials[name] ?? materials.dark!
      }
    })
    return o
  }
  const group = new THREE.Group()
  // a packed model carries its own offset and scale on each node, so the node is never moved; it is held instead
  group.add(dress(model.getObjectByName(car)!.clone(true)))
  const spec = SPECS[car]
  const wheel = model.getObjectByName('wheel')!
  for (const x of [spec.front, spec.rear]) {
    for (const side of [-1, 1]) {
      const w = new THREE.Group().add(dress(wheel.clone(true)))
      const k = spec.radius / 0.365
      // the model's wheel faces the left of the car (toward -z on the web)
      w.position.set(x, spec.radius, side * spec.track)
      w.rotation.set(0, side > 0 ? Math.PI : 0, 0)
      w.scale.set(k, k, 1)
      group.add(w)
    }
  }
  return group
}

function shadowTexture() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const g = c.getContext('2d')!
  g.filter = 'blur(22px)'
  g.fillStyle = 'rgba(0,0,0,0.92)'
  g.beginPath()
  g.roundRect(70, 70, 372, 116, 56)
  g.fill()
  return new THREE.CanvasTexture(c)
}

function Stage({ look, drag }: { look: RefObject<Look>; drag: RefObject<{ az: number; el: number; used: number }> }) {
  const { scene: model } = useGLTF(MODEL, false)
  const materials = useMaterials()
  const holder = useRef<THREE.Group>(null)
  const mirror = useRef<THREE.Group>(null)
  const state = useRef({ car: '' as Car | '', next: '' as Car | '', k: 1, az: 70, el: 16, dist: 10, x: 0, y: 0, target: new THREE.Vector3(0, 0.5, 0) })
  const floor = useMemo(() => ({
    shade: shadowTexture(),
    fade: new THREE.ShaderMaterial({
      transparent: true,
      uniforms: {},
      vertexShader: `varying vec3 vP; void main(){ vP = (modelMatrix * vec4(position,1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP,1.0); }`,
      fragmentShader: `varying vec3 vP; void main(){ float d = length(vP.xz * vec2(0.72, 1.0)); float a = mix(0.8, 1.0, smoothstep(1.0, 6.5, d)); vec3 c = mix(vec3(0.026,0.026,0.031), vec3(0.016,0.016,0.019), smoothstep(0.0, 9.0, d)); gl_FragColor = vec4(c, a); }`,
    }),
    ring: new THREE.MeshBasicMaterial({ color: '#ff8a4a', toneMapped: false }),
    pale: new THREE.MeshBasicMaterial({ color: '#8f97a8', toneMapped: false }),
  }), [])
  useEffect(() => () => { floor.shade.dispose(); floor.fade.dispose(); floor.ring.dispose(); floor.pale.dispose() }, [floor])
  const paint = useMemo(() => ({ paint: new THREE.Color(), caliper: new THREE.Color(), rim: new THREE.Color() }), [])

  const place = (car: Car) => {
    for (const [g, flip] of [[holder.current!, false], [mirror.current!, true]] as const) {
      g.clear()
      const made = assemble(model, car, materials)
      if (flip) made.traverse((o) => { o.matrixAutoUpdate = true })
      g.add(made)
    }
    state.current.car = car
  }

  useFrame(({ camera, clock, size }, delta) => {
    const s = state.current
    const want = look.current!
    const dt = Math.min(delta, 0.1)
    const ease = 1 - Math.exp(-dt * 3.2)
    if (!s.car) { place(want.car); s.next = want.car; s.k = 0 }
    // a change of car: the old one runs out ahead, the new one rolls in from behind
    if (want.car !== s.next) { s.next = want.car; if (s.k >= 1) s.k = -1 }
    if (s.k < 1) {
      s.k = Math.min(1, s.k + dt * 1.7)
      if (s.k >= 0 && s.car !== s.next) place(s.next as Car)
    } else if (s.car !== s.next) s.k = -1
    const slide = s.k < 0 ? Math.pow(1 + s.k, 2) * 9 : -Math.pow(1 - s.k, 3) * 9
    holder.current!.position.x = mirror.current!.position.x = slide

    ;(materials.paint as THREE.MeshPhysicalMaterial).color.lerp(paint.paint.set(want.paint), ease)
    ;(materials.caliper as THREE.MeshPhysicalMaterial).color.lerp(paint.caliper.set(want.caliper), ease)
    ;(materials.rim as THREE.MeshStandardMaterial).color.lerp(paint.rim.set(want.rim), ease)
    ;(materials.head as THREE.MeshBasicMaterial).color.set(want.lamps ? '#eaf3ff' : '#20242c')
    ;(materials.tail as THREE.MeshBasicMaterial).color.set(want.lamps ? '#ff1a10' : '#2a0504')

    const [az, el, dist, target] = ANGLES[want.angle]
    const tall = size.width / size.height < 0.9
    const idle = performance.now() - drag.current!.used > 6000
    if (idle) { drag.current!.az *= 1 - dt * 0.6; drag.current!.el *= 1 - dt * 0.6 }
    const turn = want.angle === 'hero' ? Math.sin(clock.elapsedTime * 0.12) * 14 : 0
    let aim = az + turn + drag.current!.az
    // the short way round
    aim = s.az + ((((aim - s.az) % 360) + 540) % 360) - 180
    s.az += (aim - s.az) * ease * 0.8
    s.el += (Math.min(70, Math.max(1.5, el + drag.current!.el)) - s.el) * ease
    s.dist += (dist * (tall ? (want.angle === 'wheel' ? 1.35 : 1.5) : 1) * (want.zoom ?? 1) - s.dist) * ease
    s.target.lerp(new THREE.Vector3(...target), ease)
    s.x += (want.shift[0] - s.x) * ease
    s.y += (want.shift[1] - s.y) * ease
    const a = THREE.MathUtils.degToRad(s.az)
    const e = THREE.MathUtils.degToRad(s.el)
    camera.position.set(s.target.x + Math.cos(a) * Math.cos(e) * s.dist, s.target.y + Math.sin(e) * s.dist, s.target.z + Math.sin(a) * Math.cos(e) * s.dist)
    camera.position.y = Math.max(0.18, camera.position.y)
    camera.lookAt(s.target)
    const lens = camera as THREE.PerspectiveCamera
    const aspect = size.width / size.height
    lens.fov = tall ? 38 : THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(15)) * Math.max(1, 1.6 / aspect)))
    lens.setViewOffset(size.width, size.height, -s.x * size.width, s.y * size.height, size.width, size.height)
  })

  return (
    <>
      <group scale={[1, -1, 1]}><group ref={mirror} /></group>
      <mesh rotation-x={-Math.PI / 2} position-y={0.001} material={floor.fade} renderOrder={1}>
        <circleGeometry args={[26, 72]} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.004} renderOrder={2}>
        <planeGeometry args={[6.4, 3.2]} />
        <meshBasicMaterial map={floor.shade} transparent depthWrite={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.006} material={floor.ring} renderOrder={3}><ringGeometry args={[3.62, 3.635, 160]} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.006} material={floor.pale} renderOrder={3}><ringGeometry args={[4.4, 4.406, 160]} /></mesh>
      <group ref={holder} />
      {/* the light fittings, seen when the camera looks up */}
      {[-2.6, 0, 2.6].map((z) => (
        <mesh key={z} position={[0, 4.6, z]} rotation-x={Math.PI / 2}>
          <planeGeometry args={[8, 0.09]} />
          <meshBasicMaterial color="#cfd6e6" toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </>
  )
}

export function Loading({ label }: { label: string }) {
  const { progress, active } = useProgress()
  if (!active && progress >= 100) return null
  return <p className="studio-loading" role="status">{label}</p>
}

export default function Studio({ look, active, onReady }: { look: RefObject<Look>; active: boolean; onReady: () => void }) {
  const drag = useRef({ az: 0, el: 0, used: 0 })
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = box.current!
    let from: { x: number; y: number; az: number; el: number } | null = null
    const down = (e: PointerEvent) => { from = { x: e.clientX, y: e.clientY, az: drag.current.az, el: drag.current.el }; drag.current.used = performance.now(); if (e.pointerType === 'mouse') node.setPointerCapture(e.pointerId) }
    const move = (e: PointerEvent) => {
      if (!from) return
      drag.current.az = from.az + (e.clientX - from.x) * 0.38
      if (e.pointerType === 'mouse') drag.current.el = Math.max(-12, Math.min(40, from.el + (e.clientY - from.y) * 0.16))
      drag.current.used = performance.now()
    }
    const up = () => { from = null }
    node.addEventListener('pointerdown', down)
    node.addEventListener('pointermove', move)
    node.addEventListener('pointerup', up)
    node.addEventListener('pointercancel', up)
    return () => { node.removeEventListener('pointerdown', down); node.removeEventListener('pointermove', move); node.removeEventListener('pointerup', up); node.removeEventListener('pointercancel', up) }
  }, [])
  // choosing a new angle ends any turning done by hand
  const angle = look.current!.angle
  useEffect(() => { drag.current.az = 0; drag.current.el = 0 }, [angle])
  return (
    <div ref={box} className="studio">
      <Canvas
        aria-label="A three-dimensional view of the car. Drag to turn it."
        dpr={[1, 1.6]}
        frameloop={active ? 'always' : 'never'}
        camera={{ fov: 30, near: 0.1, far: 80 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        style={{ touchAction: 'pan-y' }}
        onCreated={({ gl, scene }) => { gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl.domElement.style.display = 'none' }); scene.background = new THREE.Color('#0a0a0c'); gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.32 }}
      >
        <Suspense fallback={null}>
          <Stage look={look} drag={drag} />
          <Ready onReady={onReady} />
        </Suspense>
      </Canvas>
    </div>
  )
}

function Ready({ onReady }: { onReady: () => void }) {
  useEffect(() => { const f = requestAnimationFrame(() => requestAnimationFrame(onReady)); return () => cancelAnimationFrame(f) }, [onReady])
  return null
}
