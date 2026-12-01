/**
 * The workshop's three exhibits: a wheel corner that comes apart, a spring and damper that can be pushed, and a
 * four-cylinder engine turning over. All geometry is drawn here, except the wheel, which is AimPlify's own model.
 */
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

export type Exhibit = 'corner' | 'spring' | 'engine'

export interface Drive {
  exhibit: Exhibit
  /** 0 assembled … 1 fully apart. */
  apart: number
  /** 0 at rest … 1 fully compressed. */
  press: number
  bounce: number
  rpm: number
  picked: string
}

const MODEL = '/models/showcase/cars.glb?v=1'

function useShop() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  useLayoutEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const room = new RoomEnvironment()
    const env = pmrem.fromScene(room, 0.03)
    scene.environment = env.texture
    scene.environmentIntensity = 0.75
    pmrem.dispose()
    return () => { scene.environment = null; env.dispose() }
  }, [gl, scene])
  const materials = useMemo(() => {
    const std = (color: string, metalness: number, roughness: number, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra })
    return {
      tire: std('#0c0d0e', 0, 0.82),
      rim: std('#9aa1a9', 1, 0.24),
      chrome: std('#dfe3e8', 1, 0.1),
      disc: std('#8b8d90', 1, 0.34),
      caliper: std('#f2b329', 0.45, 0.35),
      steel: std('#707780', 1, 0.38),
      bright: std('#c3c9d1', 1, 0.2),
      dark: std('#23282e', 0.85, 0.45),
      pad: std('#6a4a35', 0.25, 0.75, { side: THREE.DoubleSide }),
      spring: std('#f2b329', 0.55, 0.32),
      liner: std('#9fc2d8', 0.4, 0.1, { transparent: true, opacity: 0.15, side: THREE.DoubleSide, depthWrite: false }),
      block: std('#56606b', 0.8, 0.45),
    }
  }, [])
  useEffect(() => () => Object.values(materials).forEach((m) => m.dispose()), [materials])
  return materials
}
type Shop = ReturnType<typeof useShop>

/** A part that can be picked out: it glows warm when chosen. */
function useGlow(drive: RefObject<Drive>) {
  const parts = useRef(new Map<string, THREE.Object3D>())
  useFrame(({ clock }) => {
    parts.current.forEach((node, name) => {
      const on = drive.current!.picked === name
      node.traverse((o) => {
        const m = o as THREE.Mesh
        if (!m.isMesh) return
        const own = m.userData.own as THREE.MeshStandardMaterial | undefined
        const base = (m.userData.base ??= m.material) as THREE.MeshStandardMaterial
        if (on) {
          const lit = own ?? (m.userData.own = base.clone())
          lit.emissive.set('#ff9d1f')
          lit.emissiveIntensity = 0.28 + Math.sin(clock.elapsedTime * 4) * 0.14
          m.material = lit
        } else if (m.material !== base) m.material = base
      })
    })
  })
  return (name: string) => (node: THREE.Object3D | null) => { if (node) parts.current.set(name, node) }
}

const springCurve = (turns: number, radius: number, height: number) => {
  class Coil extends THREE.Curve<THREE.Vector3> {
    constructor() { super() }
    getPoint(t: number, into = new THREE.Vector3()) {
      const a = t * Math.PI * 2 * turns
      return into.set(Math.cos(a) * radius, t * height, Math.sin(a) * radius)
    }
  }
  return new Coil()
}

function Coilover({ shop, press, part }: { shop: Shop; press: RefObject<number>; part: (n: string) => (o: THREE.Object3D | null) => void }) {
  const coil = useRef<THREE.Mesh>(null)
  const top = useRef<THREE.Group>(null)
  const geometry = useMemo(() => new THREE.TubeGeometry(springCurve(7.5, 0.34, 1.5), 360, 0.045, 12), [])
  useEffect(() => () => geometry.dispose(), [geometry])
  useFrame(() => {
    const k = press.current ?? 0
    coil.current!.scale.y = 1 - k * 0.36
    top.current!.position.y = -k * 0.54
  })
  return (
    <group>
      {/* damper body, fixed to the bottom */}
      <group ref={part('damper')}>
        <mesh material={shop.dark} position-y={-0.45}><cylinderGeometry args={[0.17, 0.17, 1.05, 40]} /></mesh>
        <mesh material={shop.bright} position-y={0.1}><cylinderGeometry args={[0.2, 0.2, 0.08, 40]} /></mesh>
        <mesh material={shop.steel} position-y={-1.12}><torusGeometry args={[0.13, 0.065, 16, 32]} /></mesh>
        <mesh material={shop.steel} position-y={-0.98}><cylinderGeometry args={[0.1, 0.12, 0.12, 24]} /></mesh>
      </group>
      <group ref={part('seat')}>
        <mesh material={shop.bright} position-y={-0.78}><cylinderGeometry args={[0.43, 0.43, 0.07, 48]} /></mesh>
        <mesh material={shop.dark} position-y={-0.86}><cylinderGeometry args={[0.24, 0.24, 0.08, 6]} /></mesh>
      </group>
      <group ref={part('spring')} position-y={-0.74}>
        <mesh ref={coil} geometry={geometry} material={shop.spring} />
      </group>
      <group ref={top}>
        <group ref={part('mount')}>
          <mesh material={shop.bright} position-y={0.8}><cylinderGeometry args={[0.43, 0.43, 0.08, 48]} /></mesh>
          <mesh material={shop.dark} position-y={0.92}><cylinderGeometry args={[0.28, 0.34, 0.16, 40]} /></mesh>
          {[0, 1, 2].map((i) => <mesh key={i} material={shop.chrome} position={[Math.cos(i * 2.094) * 0.2, 1.07, Math.sin(i * 2.094) * 0.2]}><cylinderGeometry args={[0.032, 0.032, 0.14, 12]} /></mesh>)}
        </group>
        <mesh material={shop.chrome} position-y={0.38}><cylinderGeometry args={[0.065, 0.065, 0.95, 24]} /></mesh>
      </group>
    </group>
  )
}

/** The corner assembly: tyre, wheel, nuts, caliper, pads, disc, hub, coilover. Spread along the axle. */
function Corner({ shop, drive }: { shop: Shop; drive: RefObject<Drive> }) {
  const { scene: model } = useGLTF(MODEL, false)
  const part = useGlow(drive)
  const spin = useRef<THREE.Group>(null)
  const items = useRef<Record<string, THREE.Group | null>>({})
  const press = useRef(0)
  const smooth = useRef(0)
  const pieces = useMemo(() => {
    // the node keeps its own offset and scale: that is how the packed model stores its size
    const wheel = model.getObjectByName('wheel')!.clone(true)
    const found: Record<string, THREE.Object3D[]> = {}
    wheel.updateMatrixWorld(true)
    wheel.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      const name = (m.material as THREE.Material).name
      const copy = new THREE.Mesh(m.geometry, shop[name as keyof Shop] ?? shop.dark)
      copy.applyMatrix4(m.matrixWorld)
      ;(found[name] ??= []).push(copy)
    })
    return Object.fromEntries(Object.entries(found).map(([name, list]) => [name, new THREE.Group().add(...list)]))
  }, [model, shop])

  // how far each part travels along the axle (the wheel's face looks toward -z)
  const travel: Record<string, number> = { tire: -1.02, rim: -0.62, nuts: -0.82, disc: -0.12, caliper: 0.0, pads: -0.06, hub: 0.2, strut: 0.5 }
  useFrame((_, delta) => {
    const d = drive.current!
    smooth.current += (d.apart - smooth.current) * (1 - Math.exp(-delta * 7))
    const k = smooth.current
    for (const [name, far] of Object.entries(travel)) {
      const node = items.current[name]
      if (node) node.position.z = far * k
    }
    items.current.caliper!.position.y = k * 0.34
    items.current.pads!.position.x = -k * 0.26
    // assembled, the wheel idles round; apart, it comes to rest so the parts line up
    spin.current!.rotation.z -= delta * 0.5 * (1 - Math.min(1, k * 3))
    if (k > 0.05) spin.current!.rotation.z += (Math.round(spin.current!.rotation.z / (Math.PI * 2)) * Math.PI * 2 - spin.current!.rotation.z) * Math.min(1, delta * 5)
  })
  const hold = (name: string) => (node: THREE.Group | null) => { items.current[name] = node }
  const R = 0.365
  return (
    <group scale={2.5}>
      <group ref={spin}>
        <group ref={hold('tire')}><group ref={part('tire')}>{pieces.tire && <primitive object={pieces.tire} />}</group></group>
        <group ref={hold('rim')}><group ref={part('wheel')}>{pieces.rim && <primitive object={pieces.rim} />}</group></group>
        <group ref={hold('nuts')}>{pieces.chrome && <primitive object={pieces.chrome} />}</group>
      </group>
      <group ref={hold('disc')}>
        <group ref={part('disc')}>
          {pieces.disc && <primitive object={pieces.disc} />}
          {/* drilled face */}
          {Array.from({ length: 28 }, (_, i) => {
            const a = (i / 28) * Math.PI * 2
            const r = i % 2 ? 0.145 : 0.178
            return <mesh key={i} material={shop.dark} position={[Math.cos(a) * r, Math.sin(a) * r, -0.0165]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.0075, 0.0075, 0.004, 10]} /></mesh>
          })}
        </group>
      </group>
      <group ref={hold('caliper')}><group ref={part('caliper')}>{pieces.caliper && <primitive object={pieces.caliper} />}</group></group>
      <group ref={hold('pads')}>
        <group ref={part('pads')}>
          {[-0.019, 0.024].map((z) => (
            <mesh key={z} material={shop.pad} position={[0.001, 0, z]} rotation-z={THREE.MathUtils.degToRad(130)}>
              <ringGeometry args={[0.15, 0.206, 20, 1, 0, THREE.MathUtils.degToRad(76)]} />
            </mesh>
          ))}
        </group>
      </group>
      <group ref={hold('hub')}>
        <group ref={part('hub')} position-z={0.07}>
          <mesh material={shop.steel} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.095, 0.095, 0.07, 40]} /></mesh>
          <mesh material={shop.bright} rotation-x={Math.PI / 2} position-z={-0.045}><cylinderGeometry args={[0.05, 0.05, 0.05, 32]} /></mesh>
          {Array.from({ length: 5 }, (_, i) => {
            const a = ((i + 0.5) / 5) * Math.PI * 2
            return <mesh key={i} material={shop.chrome} position={[Math.cos(a) * 0.05, Math.sin(a) * 0.05, -0.095]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.007, 0.007, 0.09, 10]} /></mesh>
          })}
          <mesh material={shop.dark} position={[0, -0.02, 0.06]}><boxGeometry args={[0.11, 0.24, 0.07]} /></mesh>
        </group>
      </group>
      <group ref={hold('strut')}>
        <group position={[0, R * 0.74, 0.19]} scale={0.29}><Coilover shop={shop} press={press} part={part} /></group>
      </group>
    </group>
  )
}

function Suspension({ shop, drive }: { shop: Shop; drive: RefObject<Drive> }) {
  const part = useGlow(drive)
  const press = useRef(0)
  const motion = useRef({ at: 0, speed: 0, hit: 0 })
  useFrame((_, delta) => {
    const d = drive.current!
    const m = motion.current
    if (d.bounce !== m.hit) { m.hit = d.bounce; m.speed += 7 }
    // a damped spring: pushed by the slider, thrown by a bump
    for (let step = Math.min(delta, 0.05); step > 0; step -= 1 / 240) {
      const h = Math.min(step, 1 / 240)
      m.speed += ((d.press - m.at) * 90 - m.speed * 5.5) * h
      m.at += m.speed * h
    }
    press.current = THREE.MathUtils.clamp(m.at, -0.18, 1.1)
  })
  return <group scale={1.35}><Coilover shop={shop} press={press} part={part} /></group>
}

const CRANK = 0.3
const ROD = 1.0
const FIRING = [0, 3, 1, 2] // when each cylinder (1-4) fires, in half turns: order 1-3-4-2

function Engine({ shop, drive }: { shop: Shop; drive: RefObject<Drive> }) {
  const part = useGlow(drive)
  const pistons = useRef<(THREE.Group | null)[]>([])
  const rods = useRef<(THREE.Group | null)[]>([])
  const throws = useRef<(THREE.Group | null)[]>([])
  const flashes = useRef<(THREE.Mesh | null)[]>([])
  const pulley = useRef<THREE.Group>(null)
  const cams = useRef<(THREE.Group | null)[]>([])
  const valves = useRef<(THREE.Mesh | null)[]>([])
  const angle = useRef(0)
  const xs = [-1.2, -0.4, 0.4, 1.2]
  const phase = [0, Math.PI, Math.PI, 0]
  const fire = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffb13b', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), [])
  const fires = useMemo(() => xs.map(() => fire.clone()), [fire])
  useEffect(() => () => { fire.dispose(); fires.forEach((f) => f.dispose()) }, [fire, fires])
  useFrame((_, delta) => {
    // shown far slower than life, so the movement can be followed
    angle.current = (angle.current + Math.min(delta, 0.05) * (0.8 + drive.current!.rpm / 750)) % (Math.PI * 4)
    const a = angle.current
    xs.forEach((_, i) => {
      const t = a + phase[i]!
      const pinY = Math.cos(t) * CRANK
      const pinZ = Math.sin(t) * CRANK
      const pistonY = pinY + Math.sqrt(ROD * ROD - pinZ * pinZ)
      pistons.current[i]!.position.y = pistonY
      const rod = rods.current[i]!
      rod.position.set(0, (pinY + pistonY) / 2, pinZ / 2)
      rod.rotation.x = Math.atan2(-pinZ, pistonY - pinY)
      throws.current[i]!.rotation.x = t
      const since = (a - FIRING[i]! * Math.PI + Math.PI * 4) % (Math.PI * 4)
      const glow = Math.max(0, 1 - since / 1.5)
      fires[i]!.opacity = glow * 0.9
      flashes.current[i]!.scale.y = 0.4 + (1 - glow) * 1.4
      // after the burn: half a turn of exhaust (the second valve), then half a turn of intake (the first)
      for (const [v, from] of [[1, Math.PI], [0, Math.PI * 2]] as const) {
        const lift = since > from && since < from + Math.PI ? Math.abs(Math.sin(since)) : 0
        const valve = valves.current[i * 2 + v]
        if (valve) valve.position.y = 1.78 - lift * 0.14
      }
    })
    pulley.current!.rotation.x = a
    cams.current.forEach((c) => { if (c) c.rotation.x = a / 2 })
  })
  return (
    <group position-y={-0.55} scale={1.02}>
      <group ref={part('crank')}>
        {[-1.6, -0.8, 0, 0.8, 1.6].map((x) => <mesh key={x} material={shop.bright} position-x={x} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.11, 0.11, 0.34, 28]} /></mesh>)}
        {xs.map((x, i) => (
          <group key={x} position-x={x} ref={(n) => { throws.current[i] = n }}>
            {[-0.17, 0.17].map((s) => (
              <group key={s} position-x={s}>
                <mesh material={shop.steel} position-y={CRANK / 2}><boxGeometry args={[0.1, CRANK + 0.16, 0.2]} /></mesh>
                <mesh material={shop.dark} position-y={-0.17} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.27, 0.27, 0.1, 32, 1, false, 0, Math.PI]} /></mesh>
              </group>
            ))}
            <mesh material={shop.chrome} position-y={CRANK} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.085, 0.085, 0.34, 24]} /></mesh>
          </group>
        ))}
      </group>
      {xs.map((x, i) => (
        <group key={x} position-x={x}>
          <group ref={(n) => { rods.current[i] = n }}>
            <group ref={i === 0 ? part('rod') : undefined}>
              <mesh material={shop.steel}><boxGeometry args={[0.09, ROD - 0.12, 0.13]} /></mesh>
              <mesh material={shop.steel} position-y={-ROD / 2} rotation-z={Math.PI / 2}><torusGeometry args={[0.115, 0.045, 12, 28]} /></mesh>
              <mesh material={shop.steel} position-y={ROD / 2} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.085, 0.085, 0.14, 20]} /></mesh>
            </group>
          </group>
          <group ref={(n) => { pistons.current[i] = n }}>
            <group ref={i === 1 ? part('piston') : undefined}>
              <mesh material={shop.bright} position-y={0.07}><cylinderGeometry args={[0.31, 0.31, 0.3, 40]} /></mesh>
              {[0.16, 0.11].map((y) => <mesh key={y} material={shop.dark} position-y={y} rotation-x={Math.PI / 2}><torusGeometry args={[0.31, 0.009, 8, 48]} /></mesh>)}
              <mesh material={shop.chrome} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.055, 0.055, 0.6, 16]} /></mesh>
            </group>
          </group>
          <mesh material={shop.liner} position-y={1.02} renderOrder={2}><cylinderGeometry args={[0.345, 0.345, 1.16, 40, 1, true]} /></mesh>
          <mesh material={shop.bright} position-y={1.6} rotation-x={Math.PI / 2}><torusGeometry args={[0.345, 0.018, 8, 48]} /></mesh>
          <mesh ref={(n) => { flashes.current[i] = n }} material={fires[i]} position-y={1.52} renderOrder={3}><sphereGeometry args={[0.26, 24, 16]} /></mesh>
          {[-0.14, 0.14].map((z, v) => (
            <mesh key={z} ref={(n) => { valves.current[i * 2 + v] = n }} position={[0, 1.78, z]} material={shop.chrome}>
              <cylinderGeometry args={[0.028, 0.1, 0.34, 20]} />
            </mesh>
          ))}
        </group>
      ))}
      <group ref={part('cams')}>
        {[-0.14, 0.14].map((z, v) => (
          <group key={z} position={[0, 2.13, z * 1.5]}>
            <mesh material={shop.steel} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.045, 0.045, 3.5, 16]} /></mesh>
            <group ref={(n) => { cams.current[v] = n }}>
              {xs.map((x, i) => (
                <group key={x} position-x={x} rotation-x={(FIRING[i]! * Math.PI) / 2 + v * 1.7}>
                  <mesh material={shop.spring} position-y={0.04} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.09, 0.09, 0.2, 20]} /></mesh>
                </group>
              ))}
            </group>
          </group>
        ))}
      </group>
      <group ref={pulley} position-x={-1.88}>
        <mesh material={shop.dark} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.42, 0.42, 0.14, 48]} /></mesh>
        <mesh material={shop.spring} position-x={-0.09}><boxGeometry args={[0.05, 0.72, 0.07]} /></mesh>
        <mesh material={shop.spring} position-x={-0.09}><boxGeometry args={[0.05, 0.07, 0.72]} /></mesh>
      </group>
      <group position-x={1.9}>
        <mesh material={shop.block} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.58, 0.58, 0.12, 64]} /></mesh>
        <mesh material={shop.bright} rotation-y={Math.PI / 2} position-x={0.07}><torusGeometry args={[0.58, 0.025, 8, 96]} /></mesh>
      </group>
      {/* the sump and bed plate */}
      <mesh material={shop.block} position-y={-0.66}><boxGeometry args={[3.5, 0.16, 1.0]} /></mesh>
      <mesh material={shop.dark} position-y={-0.82}><boxGeometry args={[3.0, 0.18, 0.8]} /></mesh>
    </group>
  )
}

/** [bearing, height, distance] for each exhibit, assembled and apart. */
function Camera({ drive, drag }: { drive: RefObject<Drive>; drag: RefObject<number> }) {
  const at = useRef({ az: -60, el: 12, d: 6, k: 0 })
  useFrame(({ camera, size, clock }, delta) => {
    const s = at.current
    const d = drive.current!
    const ease = 1 - Math.exp(-delta * 3)
    s.k += (d.apart - s.k) * ease
    const aspect = size.width / size.height
    const want = d.exhibit === 'corner'
      ? { az: -34 - s.k * 34, el: 10 + s.k * 8, d: 5.1 + s.k * 3.5 }
      : d.exhibit === 'spring'
        ? { az: 26, el: 10, d: 7.2 }
        : { az: -26, el: 15, d: 8.2 }
    // narrow frames stand further back
    const fit = Math.max(1, (d.exhibit === 'spring' ? 0.75 : d.exhibit === 'engine' ? 1.35 : 1.05) / aspect)
    s.az += (want.az - s.az) * ease
    s.el += (want.el - s.el) * ease
    s.d += (want.d * fit - s.d) * ease
    const a = THREE.MathUtils.degToRad(s.az + (drag.current ?? 0) + Math.sin(clock.elapsedTime * 0.2) * 5)
    const e = THREE.MathUtils.degToRad(s.el)
    // 0 degrees looks along +z, toward the face of the wheel from the front
    camera.position.set(Math.sin(a) * Math.cos(e) * s.d, Math.sin(e) * s.d, -Math.cos(a) * Math.cos(e) * s.d)
    if (d.exhibit === 'engine') camera.position.z = -camera.position.z
    camera.lookAt(0, d.exhibit === 'corner' ? 0.24 : 0, d.exhibit === 'corner' ? -s.k * 0.5 : 0)
  })
  return null
}

function Exhibits({ drive }: { drive: RefObject<Drive> }) {
  const shop = useShop()
  const groups = useRef<Record<Exhibit, THREE.Group | null>>({ corner: null, spring: null, engine: null })
  const grow = useRef<Record<Exhibit, number>>({ corner: 1, spring: 0, engine: 0 })
  useFrame((_, delta) => {
    for (const name of ['corner', 'spring', 'engine'] as const) {
      const on = drive.current!.exhibit === name
      grow.current[name] += ((on ? 1 : 0) - grow.current[name]) * (1 - Math.exp(-delta * 8))
      const g = groups.current[name]
      if (!g) continue
      g.visible = grow.current[name] > 0.03
      g.scale.setScalar(0.7 + grow.current[name] * 0.3)
      g.rotation.y = (1 - grow.current[name]) * 1.6
    }
  })
  return (
    <>
      <directionalLight position={[-4, 6, -5]} intensity={1.8} />
      <directionalLight position={[5, 2, 4]} intensity={0.9} color="#8fc0ff" />
      <group ref={(n) => { groups.current.corner = n }}><Suspense fallback={null}><Corner shop={shop} drive={drive} /></Suspense></group>
      <group ref={(n) => { groups.current.spring = n }}><Suspension shop={shop} drive={drive} /></group>
      <group ref={(n) => { groups.current.engine = n }}><Engine shop={shop} drive={drive} /></group>
    </>
  )
}

export default function Scene({ drive, active, onReady }: { drive: RefObject<Drive>; active: boolean; onReady: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  const drag = useRef(0)
  useEffect(() => {
    const node = box.current!
    let from: { x: number; at: number } | null = null
    const down = (e: PointerEvent) => { from = { x: e.clientX, at: drag.current }; if (e.pointerType === 'mouse') node.setPointerCapture(e.pointerId) }
    const move = (e: PointerEvent) => { if (from) drag.current = from.at - (e.clientX - from.x) * 0.35 }
    const up = () => { from = null }
    node.addEventListener('pointerdown', down)
    node.addEventListener('pointermove', move)
    node.addEventListener('pointerup', up)
    node.addEventListener('pointercancel', up)
    return () => { node.removeEventListener('pointerdown', down); node.removeEventListener('pointermove', move); node.removeEventListener('pointerup', up); node.removeEventListener('pointercancel', up) }
  }, [])
  return (
    <div ref={box} className="k-canvas">
      <Canvas
        aria-label="A three-dimensional mechanical model. Drag to turn it."
        dpr={[1, 1.6]}
        frameloop={active ? 'always' : 'never'}
        camera={{ fov: 32, near: 0.1, far: 60 }}
        gl={{ antialias: true, alpha: true }}
        style={{ touchAction: 'pan-y' }}
        onCreated={({ gl }) => { gl.toneMapping = THREE.NeutralToneMapping; onReady() }}
      >
        <Camera drive={drive} drag={drag} />
        <Exhibits drive={drive} />
      </Canvas>
    </div>
  )
}
