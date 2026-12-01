/** Four original speaker models, drawn here, for the store's 3D viewer and product pictures. */
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, OrbitControls, RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

export type Model = 'bookshelf' | 'tower' | 'wireless' | 'sub'
export type Finish = 'walnut' | 'black' | 'white'

function woodTexture() {
  const c = document.createElement('canvas')
  c.width = 512; c.height = 512
  const g = c.getContext('2d')!
  g.fillStyle = '#6b4429'; g.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 260; i++) {
    const x = Math.random() * 512
    g.strokeStyle = `rgba(${40 + Math.random() * 40}, ${20 + Math.random() * 20}, 8, ${0.05 + Math.random() * 0.14})`
    g.lineWidth = 0.6 + Math.random() * 2.4
    g.beginPath(); g.moveTo(x, 0)
    for (let y = 0; y <= 512; y += 32) g.lineTo(x + Math.sin(y * 0.02 + i) * 6, y)
    g.stroke()
  }
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255, 210, 160, ${Math.random() * 0.05})`; g.fillRect(Math.random() * 512, 0, 3 + Math.random() * 10, 512) }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8
  return t
}
function clothTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, 128, 128)
  g.strokeStyle = 'rgba(0,0,0,0.12)'
  for (let i = 0; i < 128; i += 3) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke() }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function useMaterials(finish: Finish) {
  const m = useMemo(() => {
    const wood = woodTexture()
    const cloth = clothTexture()
    const body = finish === 'walnut'
      ? new THREE.MeshPhysicalMaterial({ map: wood, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.2 })
      : finish === 'black'
        ? new THREE.MeshPhysicalMaterial({ color: '#171718', roughness: 0.45, clearcoat: 0.35 })
        : new THREE.MeshPhysicalMaterial({ color: '#ebe8e2', roughness: 0.5, clearcoat: 0.3 })
    return {
      body,
      baffle: new THREE.MeshStandardMaterial({ color: finish === 'white' ? '#d8d4cc' : '#111112', roughness: 0.6 }),
      cone: new THREE.MeshStandardMaterial({ color: '#1b1c1e', roughness: 0.55, metalness: 0.2 }),
      metal: new THREE.MeshStandardMaterial({ color: '#b9a37a', roughness: 0.25, metalness: 1 }),
      dark: new THREE.MeshStandardMaterial({ color: '#0b0b0c', roughness: 0.7 }),
      cloth: new THREE.MeshStandardMaterial({ map: cloth, color: finish === 'white' ? '#f1eee8' : '#2c2c2f', roughness: 1 }),
      glow: new THREE.MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false }),
      textures: [wood, cloth],
    }
  }, [finish])
  useEffect(() => () => { Object.values(m).forEach((x) => { if (Array.isArray(x)) x.forEach((t) => t.dispose()); else x.dispose() }) }, [m])
  return m
}
type Mats = ReturnType<typeof useMaterials>

/** A woofer or tweeter, facing +z. */
function Driver({ r, m, dome = false }: { r: number; m: Mats; dome?: boolean }) {
  return (
    <group>
      <mesh material={m.metal}><torusGeometry args={[r, r * 0.07, 12, 48]} /></mesh>
      <mesh position={[0, 0, -r * 0.1]} material={m.dark}><circleGeometry args={[r, 40]} /></mesh>
      {dome
        ? <mesh position={[0, 0, 0]} scale={[1, 1, 0.45]} material={m.metal}><sphereGeometry args={[r * 0.72, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
        : (
          <>
            <mesh position={[0, 0, -r * 0.12]} rotation-x={Math.PI / 2} material={m.cone}><cylinderGeometry args={[r * 0.28, r * 0.92, r * 0.34, 40, 1, true]} /></mesh>
            <mesh position={[0, 0, -r * 0.04]} scale={[1, 1, 0.5]} material={m.cone}><sphereGeometry args={[r * 0.3, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
            <mesh position={[0, 0, 0]} material={m.cone}><torusGeometry args={[r * 0.88, r * 0.1, 8, 48]} /></mesh>
          </>
        )}
    </group>
  )
}

function Cabinet({ w, h, d, m, children }: { w: number; h: number; d: number; m: Mats; children: React.ReactNode }) {
  return (
    <group>
      <RoundedBox args={[w, h, d]} radius={0.018} smoothness={4} material={m.body} position={[0, h / 2, 0]} />
      <RoundedBox args={[w - 0.03, h - 0.03, 0.012]} radius={0.01} smoothness={3} material={m.baffle} position={[0, h / 2, d / 2 + 0.002]} />
      <group position={[0, 0, d / 2 + 0.01]}>{children}</group>
    </group>
  )
}

function Body({ model, m }: { model: Model; m: Mats }) {
  if (model === 'bookshelf') {
    return (
      <Cabinet w={0.22} h={0.38} d={0.28} m={m}>
        <group position={[0, 0.3, 0]}><Driver r={0.026} m={m} dome /></group>
        <group position={[0, 0.16, 0]}><Driver r={0.07} m={m} /></group>
        <mesh position={[0, 0.045, 0]} rotation-x={Math.PI / 2} material={m.dark}><cylinderGeometry args={[0.014, 0.014, 0.02, 16]} /></mesh>
      </Cabinet>
    )
  }
  if (model === 'tower') {
    return (
      <group>
        <Cabinet w={0.24} h={1.0} d={0.3} m={m}>
          <group position={[0, 0.86, 0]}><Driver r={0.026} m={m} dome /></group>
          <group position={[0, 0.68, 0]}><Driver r={0.06} m={m} /></group>
          <group position={[0, 0.5, 0]}><Driver r={0.07} m={m} /></group>
          <group position={[0, 0.3, 0]}><Driver r={0.07} m={m} /></group>
        </Cabinet>
        <mesh position={[0, 0.012, 0.02]} material={m.dark}><boxGeometry args={[0.32, 0.024, 0.4]} /></mesh>
      </group>
    )
  }
  if (model === 'wireless') {
    return (
      <group>
        <mesh position={[0, 0.11, 0]} material={m.cloth}><cylinderGeometry args={[0.09, 0.09, 0.22, 64, 1, true]} /></mesh>
        <mesh position={[0, 0.222, 0]} material={m.body}><cylinderGeometry args={[0.094, 0.094, 0.012, 64]} /></mesh>
        <mesh position={[0, 0.003, 0]} material={m.dark}><cylinderGeometry args={[0.094, 0.094, 0.012, 64]} /></mesh>
        <mesh position={[0, 0.229, 0]} rotation-x={-Math.PI / 2} material={m.metal}><torusGeometry args={[0.05, 0.003, 8, 48]} /></mesh>
        <mesh position={[0, 0.229, 0.05]} material={m.glow}><sphereGeometry args={[0.004, 8, 8]} /></mesh>
      </group>
    )
  }
  return (
    <group>
      <RoundedBox args={[0.34, 0.36, 0.36]} radius={0.02} smoothness={4} material={m.body} position={[0, 0.18, 0]} />
      <mesh position={[0, 0.18, 0.182]} material={m.cloth}><boxGeometry args={[0.3, 0.32, 0.006]} /></mesh>
      <group position={[0, 0.18, 0.19]}><Driver r={0.12} m={m} /></group>
      {[-0.13, 0.13].map((x) => <mesh key={x} position={[x, -0.005, 0.12]} material={m.dark}><cylinderGeometry args={[0.02, 0.02, 0.014, 12]} /></mesh>)}
    </group>
  )
}

const SIZE: Record<Model, number> = { bookshelf: 0.38, tower: 1.0, wireless: 0.22, sub: 0.36 }

function Studio() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  useLayoutEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const env = pmrem.fromScene(new RoomEnvironment(), 0.03)
    scene.environment = env.texture
    scene.environmentIntensity = 0.9
    pmrem.dispose()
    return () => { scene.environment = null; env.dispose() }
  }, [gl, scene])
  return (
    <>
      <directionalLight position={[2, 3, 3]} intensity={2.2} color="#fff1e0" />
      <directionalLight position={[-3, 1.5, 1]} intensity={0.8} color="#dbe8ff" />
    </>
  )
}

function Frame({ model, still }: { model: Model; still: boolean }) {
  const camera = useThree((s) => s.camera)
  const size = SIZE[model]
  const spin = useRef<THREE.Group>(null)
  useLayoutEffect(() => {
    const d = size * (model === 'tower' ? 2.4 : model === 'wireless' ? 3.2 : model === 'sub' ? 3.4 : 2.8)
    camera.position.set(d * 0.62, size * 0.62, d * 0.8)
    camera.lookAt(0, size * 0.46, 0)
  }, [camera, model, size])
  useFrame((_, delta) => { if (!still && spin.current) spin.current.rotation.y += delta * 0.12 })
  return <group ref={spin} rotation-y={0} />
}

export function SpeakerView({ model, finish, still = false, className }: { model: Model; finish: Finish; still?: boolean; className?: string }) {
  const m = useMaterials(finish)
  return (
    <div className={className} data-ready="">
      <Canvas
        aria-label={`A three-dimensional view of the ${model} speaker. Drag to turn it.`}
        dpr={[1, 1.4]}
        camera={{ fov: 30, near: 0.05, far: 20 }}
        gl={{ antialias: true, preserveDrawingBuffer: still }}
        style={{ touchAction: 'pan-y' }}
        onCreated={({ gl, scene }) => { gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl.domElement.style.display = 'none' }); gl.toneMapping = THREE.NeutralToneMapping; scene.background = new THREE.Color('#ece6dc'); document.body.dataset.ready = '1' }}
      >
        <Studio />
        <Frame model={model} still={still} />
        <group rotation-y={still ? 0.5 : 0.4}><Body model={model} m={m} /></group>
        <ContactShadows position={[0, 0, 0]} opacity={0.45} scale={3} blur={2.4} far={1.2} resolution={256} color="#4a3a28" />
        {!still && <OrbitControls enablePan={false} enableZoom={false} autoRotate autoRotateSpeed={0.8} minPolarAngle={0.9} maxPolarAngle={1.65} target={[0, SIZE[model] * 0.46, 0]} />}
      </Canvas>
    </div>
  )
}
