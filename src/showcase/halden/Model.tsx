/**
 * Halden's study model: a house on its site, lit by a sun that can be moved through the day, which lifts apart floor
 * by floor. Three schemes share one way of being drawn: walls, glass, slabs and roofs described as boxes.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

export type Scheme = 'courtyard' | 'ridge' | 'water'

export interface Study {
  scheme: Scheme
  /** Hour of the day, 6 to 20. */
  hour: number
  /** 0 together … 1 floors lifted apart. */
  lift: number
}

type Kind = 'wall' | 'glass' | 'slab' | 'timber' | 'dark' | 'water' | 'stone' | 'warm'
/** [material, x, y (underside), z, width, height, depth] */
type Box = [Kind, number, number, number, number, number, number]
interface House { floors: Box[][]; site: Box[]; trees: [number, number, number][] }

/** A rectangular storey: floor slab, glazed front with fins, solid back and sides, a few partitions and furniture. */
function storey(x: number, y: number, z: number, w: number, d: number, h: number, front: 'glass' | 'timber' = 'glass'): Box[] {
  const t = 0.14
  const out: Box[] = [
    ['slab', x, y, z, w + 0.25, 0.18, d + 0.25],
    ['wall', x, y + 0.18, z - d / 2 + t / 2, w, h, t],
    ['wall', x - w / 2 + t / 2, y + 0.18, z, t, h, d],
    ['wall', x + w / 2 - t / 2, y + 0.18, z - d / 4, t, h, d / 2],
    ['glass', x + w / 2 - t / 2, y + 0.18, z + d / 4, 0.04, h, d / 2],
    ['glass', x, y + 0.18, z + d / 2 - 0.05, w - 0.1, h, 0.04],
    ['wall', x - w * 0.08, y + 0.18, z - d * 0.22, t, h * 0.96, d * 0.5],
    ['timber', x - w * 0.3, y + 0.18, z - d * 0.18, w * 0.2, 0.32, d * 0.26],
    ['stone', x + w * 0.2, y + 0.18, z + d * 0.08, w * 0.26, 0.24, d * 0.16],
    ['warm', x + w * 0.2, y + 0.18 + h - 0.06, z - d * 0.1, w * 0.3, 0.03, 0.06],
  ]
  const fins = Math.max(3, Math.round(w / 0.75))
  for (let i = 0; i <= fins; i++) out.push([front === 'timber' ? 'timber' : 'dark', x - w / 2 + (w * i) / fins, y + 0.18, z + d / 2, front === 'timber' ? 0.1 : 0.05, h, front === 'timber' ? 0.28 : 0.07])
  return out
}
const roof = (x: number, y: number, z: number, w: number, d: number): Box[] => [
  ['slab', x, y, z, w, 0.2, d],
  ['dark', x, y - 0.03, z + d / 2 - 0.05, w - 0.1, 0.04, 0.08],
]

const HOUSES: Record<Scheme, House> = {
  courtyard: {
    floors: [
      [...storey(-1.6, 0.2, -1.1, 4.6, 2.4, 1.25), ...storey(2.1, 0.2, 0.2, 2.4, 4.6, 1.25, 'timber')],
      [...storey(-1.9, 1.63, -1.1, 3.8, 2.2, 1.15, 'timber')],
      [...roof(-1.7, 2.96, -0.9, 4.8, 3.0), ...roof(2.1, 1.63, 0.2, 3.0, 5.2)],
    ],
    site: [['stone', 0, 0, 0, 8.2, 0.2, 6.4], ['water', -1.3, 0.2, 1.65, 3.0, 0.03, 1.4], ['timber', -3.55, 0.2, 1.5, 0.12, 0.9, 2.6], ['slab', -1.3, 0.2, 0.55, 3.4, 0.07, 0.5]],
    trees: [[0.4, 1.9, 0.55], [-4.9, -1.6, 0.9], [4.9, -2.2, 0.75], [4.6, 2.8, 0.5], [-4.6, 3.2, 0.65]],
  },
  ridge: {
    floors: [
      [...storey(-0.6, 0.55, -0.7, 3.2, 2.6, 1.2, 'timber')],
      [...storey(0.6, 1.93, -0.2, 6.2, 2.4, 1.2)],
      [...storey(1.8, 3.31, -0.6, 2.8, 2.0, 1.1, 'timber')],
      [...roof(1.7, 4.59, -0.5, 3.6, 2.8)],
    ],
    site: [['stone', -0.4, 0, -0.5, 7.4, 0.35, 4.6], ['stone', -0.6, 0.35, -0.7, 3.8, 0.2, 3.2], ['dark', 3.35, 0.35, 0.6, 0.18, 1.6, 0.18], ['dark', 3.35, 0.35, -0.9, 0.18, 1.6, 0.18], ['slab', -2.9, 1.95, -0.2, 0.9, 0.12, 2.6]],
    trees: [[-4.6, -1.8, 1.15], [-3.9, 1.9, 0.7], [4.9, 1.6, 0.9], [4.3, -2.9, 1.3], [-1.9, 3.1, 0.55]],
  },
  water: {
    floors: [
      [...storey(-1.4, 0.45, -0.8, 3.6, 2.4, 1.15), ...storey(2.4, 0.45, 0.1, 2.8, 2.0, 1.15, 'timber')],
      [...roof(-1.4, 1.78, -0.7, 4.4, 3.2), ...roof(2.4, 1.78, 0.2, 3.4, 2.7)],
    ],
    site: [['water', 0, 0, 0.9, 10, 0.06, 6.4], ['timber', -0.4, 0.3, -0.5, 7.8, 0.15, 3.4], ['timber', 2.4, 0.3, 2.0, 1.4, 0.12, 1.7], ['dark', -3.6, 0, 0.9, 0.16, 0.3, 0.16], ['dark', -1.2, 0, 1.1, 0.16, 0.3, 0.16], ['dark', 1.4, 0, 1.1, 0.16, 0.3, 0.16], ['stone', 0, 0, -3.1, 10, 0.34, 1.6]],
    trees: [[-4.2, -3.1, 0.8], [-2.6, -3.3, 0.55], [3.5, -3.0, 0.95], [4.6, -3.4, 0.6]],
  },
}

function useMaterials() {
  const materials = useMemo(() => {
    const std = (color: string, roughness: number, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...extra })
    return {
      wall: std('#efe9df', 0.9),
      slab: std('#d9d2c6', 0.85),
      timber: std('#9a6a45', 0.72),
      dark: std('#38332e', 0.6, { metalness: 0.3 }),
      stone: std('#b9b1a4', 0.95),
      glass: std('#9fc0c9', 0.06, { transparent: true, opacity: 0.24, metalness: 0.4, depthWrite: false }),
      water: std('#6fa6b2', 0.12, { metalness: 0.2, emissive: '#10343c', emissiveIntensity: 0.5 }),
      warm: std('#fff0d4', 1, { emissive: '#ffca7a', emissiveIntensity: 0.2 }),
      ground: std('#cfc8ba', 1),
      leaf: std('#7d8b62', 0.95, { flatShading: true }),
      trunk: std('#6d5844', 0.9),
    }
  }, [])
  useEffect(() => () => Object.values(materials).forEach((m) => m.dispose()), [materials])
  return materials
}

const SKY: [number, string, string, number, number][] = [
  // hour, sky colour, sun colour, sun strength, sky light
  [6, '#e9c6b0', '#ffab6b', 1.1, 0.45],
  [9, '#e6e4de', '#fff0da', 2.6, 0.85],
  [13, '#e9ebe9', '#fffaf0', 3.0, 0.95],
  [17, '#ecdfcb', '#ffd9a4', 2.5, 0.8],
  [19, '#bd9390', '#ff8a50', 1.3, 0.4],
  [20, '#3e4257', '#8ea0d8', 0.35, 0.28],
]

function Scene({ study, turn }: { study: RefObject<Study>; turn: RefObject<{ az: number; el: number }> }) {
  const m = useMaterials()
  const sun = useRef<THREE.DirectionalLight>(null)
  const fill = useRef<THREE.HemisphereLight>(null)
  const houses = useRef<Record<string, THREE.Group | null>>({})
  const floors = useRef<Record<string, THREE.Group | null>>({})
  const state = useRef({ hour: 13, lift: 0, az: 40, el: 26, d: 24, shown: { courtyard: 1, ridge: 0, water: 0 } as Record<Scheme, number> })
  const box = useMemo(() => new THREE.BoxGeometry(1, 1, 1), [])
  const crown = useMemo(() => new THREE.IcosahedronGeometry(1, 1), [])
  useEffect(() => () => { box.dispose(); crown.dispose() }, [box, crown])
  const sky = useMemo(() => ({ a: new THREE.Color(), b: new THREE.Color() }), [])
  const scene = useThree((s) => s.scene)
  useLayoutEffect(() => { scene.background = new THREE.Color('#e9ebe9'); scene.fog = new THREE.Fog('#e9ebe9', 34, 70) }, [scene])

  useFrame(({ camera, size }, delta) => {
    const s = state.current
    const want = study.current!
    const ease = 1 - Math.exp(-delta * 4)
    s.hour += (want.hour - s.hour) * ease
    s.lift += (want.lift - s.lift) * ease
    // the sky between its two nearest marks
    let i = 0
    while (i < SKY.length - 2 && s.hour > SKY[i + 1]![0]) i++
    const [h0, c0, l0, p0, f0] = SKY[i]!
    const [h1, c1, l1, p1, f1] = SKY[i + 1]!
    const k = Math.min(1, Math.max(0, (s.hour - h0) / (h1 - h0)))
    ;(scene.background as THREE.Color).copy(sky.a.set(c0)).lerp(sky.b.set(c1), k)
    ;(scene.fog as THREE.Fog).color.copy(scene.background as THREE.Color)
    sun.current!.color.copy(sky.a.set(l0)).lerp(sky.b.set(l1), k)
    sun.current!.intensity = (p0 + (p1 - p0) * k) * 1.35
    fill.current!.intensity = (f0 + (f1 - f0) * k) * 1.75
    // east in the morning, high at noon, west in the evening
    const day = Math.min(1, Math.max(0, (s.hour - 5.6) / 14.8))
    const around = Math.PI * (0.04 + day * 0.92)
    const high = Math.max(0.07, Math.sin(day * Math.PI))
    sun.current!.position.set(Math.cos(around) * 14, 1 + high * 13, 4 + Math.sin(around) * 7)
    m.warm.emissiveIntensity = 0.15 + Math.max(0, (s.hour - 16.5) / 2.2) * 2.4

    for (const name of ['courtyard', 'ridge', 'water'] as const) {
      s.shown[name] += ((want.scheme === name ? 1 : 0) - s.shown[name]) * (1 - Math.exp(-delta * 6))
      const g = houses.current[name]
      if (!g) continue
      const v = s.shown[name]
      g.visible = v > 0.04
      g.scale.set(1, Math.max(0.001, v), 1)
      HOUSES[name].floors.forEach((_, level) => {
        const f = floors.current[`${name}${level}`]
        if (f) f.position.y = s.lift * level * 1.35
      })
    }
    const aspect = size.width / size.height
    const levels = HOUSES[want.scheme].floors.length - 1
    s.az += (turn.current!.az - s.az) * ease
    s.el += (turn.current!.el - s.el) * ease
    s.d += ((19 + s.lift * levels * 2.2) * Math.max(1, 1.35 / aspect) - s.d) * ease
    const a = THREE.MathUtils.degToRad(s.az)
    const e = THREE.MathUtils.degToRad(s.el)
    const look = 1.2 + s.lift * levels * 0.6
    camera.position.set(Math.sin(a) * Math.cos(e) * s.d, look + Math.sin(e) * s.d, Math.cos(a) * Math.cos(e) * s.d)
    camera.lookAt(0, look, 0)
  })

  return (
    <>
      <hemisphereLight ref={fill} args={['#dfe9f5', '#a08a70', 0.9]} />
      <directionalLight ref={sun} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={10} shadow-camera-bottom={-10} shadow-camera-near={1} shadow-camera-far={44} />
      <mesh rotation-x={-Math.PI / 2} material={m.ground} receiveShadow><circleGeometry args={[60, 64]} /></mesh>
      {(Object.keys(HOUSES) as Scheme[]).map((name) => (
        <group key={name} ref={(n) => { houses.current[name] = n }}>
          {HOUSES[name].site.map(([kind, x, y, z, w, h, d], i) => <mesh key={i} geometry={box} material={m[kind]} position={[x, y + h / 2 + 0.002, z]} scale={[w, h, d]} castShadow={kind !== 'water'} receiveShadow />)}
          {HOUSES[name].floors.map((parts, level) => (
            <group key={level} ref={(n) => { floors.current[`${name}${level}`] = n }}>
              {parts.map(([kind, x, y, z, w, h, d], i) => <mesh key={i} geometry={box} material={m[kind]} position={[x, y + h / 2, z]} scale={[w, h, d]} castShadow={kind !== 'glass'} receiveShadow={kind !== 'glass'} />)}
            </group>
          ))}
          {HOUSES[name].trees.map(([x, z, r], i) => (
            <group key={i} position={[x, 0, z]}>
              <mesh material={m.trunk} position-y={r * 0.9} castShadow><cylinderGeometry args={[r * 0.07, r * 0.11, r * 1.8, 7]} /></mesh>
              <mesh geometry={crown} material={m.leaf} position-y={r * 2.1} scale={[r * 0.85, r, r * 0.85]} castShadow />
              <mesh geometry={crown} material={m.leaf} position={[r * 0.35, r * 1.7, r * 0.2]} scale={r * 0.55} castShadow />
            </group>
          ))}
        </group>
      ))}
    </>
  )
}

export default function Model({ study, active, onReady }: { study: RefObject<Study>; active: boolean; onReady: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  const turn = useRef({ az: 36, el: 25 })
  useEffect(() => {
    const node = box.current!
    let from: { x: number; y: number; az: number; el: number } | null = null
    const down = (e: PointerEvent) => { from = { x: e.clientX, y: e.clientY, ...turn.current }; if (e.pointerType === 'mouse') node.setPointerCapture(e.pointerId) }
    const move = (e: PointerEvent) => {
      if (!from) return
      turn.current.az = from.az - (e.clientX - from.x) * 0.35
      if (e.pointerType === 'mouse') turn.current.el = Math.min(75, Math.max(6, from.el + (e.clientY - from.y) * 0.22))
    }
    const up = () => { from = null }
    const key = (e: KeyboardEvent) => {
      const step = ({ ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] } as Record<string, number[]>)[e.key]
      if (!step) return
      e.preventDefault()
      turn.current.az += step[0]!
      turn.current.el = Math.min(75, Math.max(6, turn.current.el + step[1]!))
    }
    node.addEventListener('pointerdown', down)
    node.addEventListener('pointermove', move)
    node.addEventListener('pointerup', up)
    node.addEventListener('pointercancel', up)
    node.addEventListener('keydown', key)
    return () => { node.removeEventListener('pointerdown', down); node.removeEventListener('pointermove', move); node.removeEventListener('pointerup', up); node.removeEventListener('pointercancel', up); node.removeEventListener('keydown', key) }
  }, [])
  return (
    <div ref={box} className="h-canvas" tabIndex={0} aria-label="A three-dimensional model of the house. Drag, or use the arrow keys, to walk around it.">
      <Canvas
        shadows="percentage"
        dpr={[1, 1.6]}
        frameloop={active ? 'always' : 'never'}
        camera={{ fov: 27, near: 0.5, far: 120 }}
        style={{ touchAction: 'pan-y' }}
        onCreated={({ gl }) => { gl.toneMapping = THREE.NeutralToneMapping; onReady() }}
      >
        <Scene study={study} turn={turn} />
      </Canvas>
    </div>
  )
}
