/** The scroll-driven viewing: the camera moves round the car as the visitor reads. Loaded only where it is shown. */
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { CAR_URL, carStudio, dressCar } from './car'

// [position, target, fov]
const KEYS: [number[], number[], number][] = [
  [[4.9, 1.15, 4.6], [0.1, 0.5, 0], 30],
  [[0.2, 0.85, 7.6], [0, 0.55, 0], 28],
  [[-5.0, 1.65, 3.9], [-0.2, 0.55, 0], 30],
  [[3.3, 0.72, 2.5], [1.2, 0.42, 0.55], 28],
  [[2.6, 4.2, 5.6], [0, 0.3, 0], 30],
]

/** The cut-out for the opening is photographed without floor, reflection or rings (scripts/exotics-stills.mjs). */
const bare = Boolean((window as unknown as { carBare?: boolean }).carBare)

function Scene({ progress, onReady }: { progress: RefObject<number>; onReady: () => void }) {
  const gl = useThree((s) => s.gl)
  const model = useGLTF(CAR_URL, false)
  const built = useMemo(() => {
    const env = carStudio(gl)
    return { env, car: dressCar(model.scene, env, !bare) }
  }, [model, gl])
  useLayoutEffect(() => () => { built.car.dispose(); built.env.dispose() }, [built])
  useEffect(() => { const f = requestAnimationFrame(() => requestAnimationFrame(onReady)); return () => cancelAnimationFrame(f) }, [onReady])
  const now = useRef(0)
  const light = useRef<THREE.DirectionalLight>(null)
  const a = useMemo(() => new THREE.Vector3(), [])
  const b = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ camera, size, clock }, delta) => {
    now.current += (progress.current! - now.current) * (1 - Math.exp(-Math.min(delta, 0.1) * 5))
    const u = Math.min(KEYS.length - 1.0001, Math.max(0, now.current * (KEYS.length - 1)))
    const i = Math.floor(u)
    const f = Math.min(1, Math.max(0, (u - i - 0.12) / 0.76))
    const k = f * f * (3 - 2 * f)
    const [p0, t0, v0] = KEYS[i]!
    const [p1, t1, v1] = KEYS[i + 1]!
    a.fromArray(p0).lerp(b.fromArray(p1), k)
    const target = new THREE.Vector3().fromArray(t0).lerp(b.fromArray(t1), k)
    // on a narrow frame, stand further back
    const back = Math.max(1, 1.6 / (size.width / size.height))
    camera.position.copy(target).add(a.sub(target).multiplyScalar(back))
    camera.lookAt(target)
    const cam = camera as THREE.PerspectiveCamera
    cam.fov = v0 + (v1 - v0) * k
    cam.updateProjectionMatrix()
    light.current?.position.set(Math.sin(clock.elapsedTime * 0.35) * 5, 4, 3)
  })
  return (
    <>
      <primitive object={built.car.group} />
      <directionalLight ref={light} color="#fff0da" intensity={1.5} />
      <ambientLight intensity={0.15} />
      {!bare && [2.75, 3.1].map((r) => (
        <mesh key={r} rotation-x={-Math.PI / 2} position-y={0.004}>
          <ringGeometry args={[r, r + 0.014, 128]} />
          <meshBasicMaterial color="#e2ac66" transparent opacity={r > 3 ? 0.4 : 0.85} />
        </mesh>
      ))}
    </>
  )
}

export default function CarStage({ progress, active, onReady, onFail }: { progress: RefObject<number>; active: boolean; onReady: () => void; onFail: () => void }) {
  return (
    <Canvas
      className="ex-car-canvas"
      aria-hidden="true"
      frameloop={active ? 'always' : 'never'}
      dpr={[1, 1.6]}
      camera={{ fov: 30, near: 0.1, far: 60, position: [4.9, 1.15, 4.6] }}
      gl={{ antialias: true, alpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.05
        gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (gl.domElement.isConnected) onFail() })
      }}
    >
      <Suspense fallback={null}><Scene progress={progress} onReady={onReady} /></Suspense>
    </Canvas>
  )
}
