/**
 * The FRONTLINE showroom: a premium gaming lounge. A row of gaming stations (PC, monitor, keyboard, mouse, headset,
 * chair) under architectural lighting, the title lit on the back wall, and live monitors that show an original concept
 * visualisation (src/frontline/gameView.ts). A short camera reveal ends beside the central station.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { MeshReflectorMaterial, RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { LiveTier } from '@/atrium/lib/capability'
import { createGameView } from './gameView'

export interface Control {
  /** Set true to jump to the end of the reveal. */
  skip: boolean
  /** Counts up each time the reveal should play again. */
  replay: number
  /** Which station the camera rests at: 0 left, 1 centre, 2 right. */
  station: number
}
export type Phase = 'intro' | 'settled'

const EMBER = '#ff7a2a'
const STATIONS = [-4.8, -2.4, 0, 2.4, 4.8]
const DESK_Z = -3.2

function useLook(tier: LiveTier) {
  const mats = useMemo(() => {
    const std = (color: string, roughness: number, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra })
    return {
      wall: std('#26282d', 0.7),
      slat: std('#4a3626', 0.55),
      ceiling: std('#101113', 0.9),
      desk: std('#202124', 0.38, 0.1),
      deskEdge: std('#3a2e24', 0.5),
      metal: std('#34363b', 0.35, 0.85),
      black: std('#0e0e10', 0.45, 0.2),
      matte: std('#141416', 0.8),
      glass: std('#0a0f14', 0.06, 0.4, { transparent: true, opacity: 0.22, depthWrite: false }),
      board: std('#0c1016', 0.6, 0.3),
      chair: std('#17181b', 0.7),
      accent: std('#c9561a', 0.6),
      floor: std('#2a2c32', 0.28, 0.25),
      warm: new THREE.MeshBasicMaterial({ color: '#ffe2bd', toneMapped: false }),
      emberLed: new THREE.MeshBasicMaterial({ color: EMBER, toneMapped: false }),
      rgb: new THREE.MeshBasicMaterial({ color: '#4fb8ff', toneMapped: false }),
      rug: std('#0c0c0e', 1),
    }
  }, [])
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats])
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  useLayoutEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04)
    scene.environment = env.texture
    scene.environmentIntensity = tier === 'full' ? 0.6 : 0.7
    scene.background = new THREE.Color('#050506')
    scene.fog = new THREE.Fog('#050506', 14, 30)
    pmrem.dispose()
    return () => { scene.environment = null; env.dispose() }
  }, [gl, scene, tier])
  return mats
}
type Look = ReturnType<typeof useLook>

/** The title wall's lettering, drawn once the display font is ready. */
function useSign() {
  const made = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 2304
    canvas.height = 576
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8
    const draw = () => {
      const g = canvas.getContext('2d')!
      g.clearRect(0, 0, 2304, 576)
      g.fillStyle = '#0b0b0c'
      g.fillRect(0, 0, 2304, 576)
      g.textAlign = 'center'
      g.textBaseline = 'alphabetic'
      g.fillStyle = '#f4efe8'
      g.font = '800 196px Syne, system-ui, sans-serif'
      if ('letterSpacing' in g) (g as unknown as { letterSpacing: string }).letterSpacing = '18px'
      g.fillText('FRONTLINE', 1152, 280)
      const bar = g.createLinearGradient(380, 0, 1924, 0)
      bar.addColorStop(0, 'rgba(255,122,42,0)')
      bar.addColorStop(0.5, '#ff7a2a')
      bar.addColorStop(1, 'rgba(255,122,42,0)')
      g.fillStyle = bar
      g.fillRect(380, 346, 1544, 6)
      g.fillStyle = '#d6cdc2'
      g.font = '600 62px "DM Sans", system-ui, sans-serif'
      if ('letterSpacing' in g) (g as unknown as { letterSpacing: string }).letterSpacing = '10px'
      g.fillText('COMING MARCH 25, 2027', 1152, 450)
      g.fillStyle = '#ff9a55'
      g.font = '600 40px "DM Sans", system-ui, sans-serif'
      g.fillText('IN DEVELOPMENT', 1152, 520)
      texture.needsUpdate = true
    }
    draw()
    return { texture, draw }
  }, [])
  useEffect(() => {
    void Promise.all([document.fonts.load('800 100px Syne'), document.fonts.load('600 40px "DM Sans"')]).then(made.draw)
    return () => made.texture.dispose()
  }, [made])
  return made.texture
}

function Room({ look, tier }: { look: Look; tier: LiveTier }) {
  const sign = useSign()
  const slats = useMemo(() => Array.from({ length: 30 }, (_, i) => -6.6 + i * 0.44), [])
  return (
    <group>
      {/* floor */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, 0]}>
        <planeGeometry args={[16, 15]} />
        {tier === 'full' ? (
          <MeshReflectorMaterial color="#2a2c32" roughness={0.5} metalness={0.5} mirror={0.75} resolution={512} blur={[220, 80]} mixBlur={1.2} mixStrength={2.2} depthScale={0} />
        ) : <primitive object={look.floor} attach="material" />}
      </mesh>
      {/* a dark carpet under the stations */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.004, -2.4]} material={look.rug}><planeGeometry args={[13.6, 4.6]} /></mesh>
      {/* back wall, with the title installation */}
      <mesh position={[0, 2.1, -7.2]} material={look.wall}><boxGeometry args={[16, 4.2, 0.3]} /></mesh>
      <mesh position={[0, 2.55, -7.02]} material={look.black}><boxGeometry args={[9.8, 2.7, 0.14]} /></mesh>
      <mesh position={[0, 2.55, -6.94]}><planeGeometry args={[9.5, 2.375]} /><meshBasicMaterial map={sign} toneMapped={false} /></mesh>
      {[[0, 3.93, 9.8, 0.04], [0, 1.17, 9.8, 0.04]].map(([x, y, w, h], i) => <mesh key={i} position={[x!, y!, -6.93]} material={look.warm}><boxGeometry args={[w, h, 0.03]} /></mesh>)}
      <mesh position={[0, 0.08, -6.9]} material={look.rgb}><boxGeometry args={[15.6, 0.03, 0.03]} /></mesh>
      {/* side walls with slatted panels and a warm light behind them */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 8, 0, 0]}>
          <mesh position={[0, 2.1, -0.2]} material={look.wall}><boxGeometry args={[0.3, 4.2, 15]} /></mesh>
          {slats.map((z) => <mesh key={z} position={[-s * 0.2, 1.9, z]} material={look.slat}><boxGeometry args={[0.1, 3.5, 0.09]} /></mesh>)}
          <mesh position={[-s * 0.12, 3.75, -0.2]} material={look.warm}><boxGeometry args={[0.03, 0.03, 14]} /></mesh>
          <mesh position={[-s * 0.12, 0.2, -0.2]} material={look.emberLed}><boxGeometry args={[0.03, 0.03, 14]} /></mesh>
        </group>
      ))}
      {/* ceiling and linear fittings */}
      <mesh position={[0, 4.2, -0.2]} material={look.ceiling}><boxGeometry args={[16, 0.2, 15]} /></mesh>
      {[-5.6, -2.8, 0, 2.8, 5.6].map((z) => <mesh key={z} position={[0, 4.08, z - 0.6]} material={look.warm}><boxGeometry args={[11, 0.04, 0.12]} /></mesh>)}
      {[-6.5, -3.2, 0, 3.2, 6.5].map((x) => <mesh key={x} position={[x, 4.08, -3.2]} rotation-x={Math.PI / 2} material={look.warm}><circleGeometry args={[0.16, 24]} /></mesh>)}
    </group>
  )
}

/** One glowing colour for everything that lights up inside the machines, drifting slowly between cool blue and violet. */
function useRgb(look: Look) {
  const c = useMemo(() => new THREE.Color(), [])
  useFrame(({ clock }) => {
    c.setHSL(0.58 + Math.sin(clock.elapsedTime * 0.25) * 0.1, 0.8, 0.58)
    look.rgb.color.copy(c)
  })
}

function Fan({ spin, look, r = 0.05 }: { spin: RefObject<THREE.Object3D[]>; look: Look; r?: number }) {
  return (
    <group rotation-y={Math.PI / 2}>
      <mesh material={look.rgb}><torusGeometry args={[r, 0.0045, 6, 28]} /></mesh>
      <mesh rotation-x={Math.PI / 2} material={look.black}><cylinderGeometry args={[r * 0.28, r * 0.28, 0.01, 12]} /></mesh>
      <group ref={(g) => { if (g && !spin.current!.includes(g)) spin.current!.push(g) }}>
        {Array.from({ length: 7 }, (_, i) => <mesh key={i} rotation-z={(i / 7) * Math.PI * 2} position={[Math.cos((i / 7) * Math.PI * 2) * r * 0.62, Math.sin((i / 7) * Math.PI * 2) * r * 0.62, 0]} material={look.matte}><boxGeometry args={[r * 0.5, r * 0.22, 0.004]} /></mesh>)}
      </group>
    </group>
  )
}

function Tower({ look, spin }: { look: Look; spin: RefObject<THREE.Object3D[]> }) {
  // local +x is the glass side; the group is turned to show it to the room
  return (
    <group rotation-y={-Math.PI / 2}>
      <mesh position={[-0.1, 0.25, 0]} material={look.metal}><boxGeometry args={[0.02, 0.5, 0.46]} /></mesh>
      <mesh position={[0, 0.5, 0]} material={look.metal}><boxGeometry args={[0.22, 0.02, 0.46]} /></mesh>
      <mesh position={[0, 0.005, 0]} material={look.metal}><boxGeometry args={[0.22, 0.02, 0.46]} /></mesh>
      <mesh position={[0, 0.25, 0.23]} material={look.black}><boxGeometry args={[0.22, 0.5, 0.02]} /></mesh>
      <mesh position={[0, 0.25, -0.23]} material={look.black}><boxGeometry args={[0.22, 0.5, 0.02]} /></mesh>
      <mesh position={[0.112, 0.25, 0]} rotation-y={Math.PI / 2} material={look.glass}><planeGeometry args={[0.44, 0.48]} /></mesh>
      {/* board, graphics card, memory, radiator fans */}
      <mesh position={[-0.085, 0.25, -0.01]} material={look.board}><boxGeometry args={[0.012, 0.44, 0.4]} /></mesh>
      <mesh position={[0.02, 0.19, -0.02]} material={look.black}><boxGeometry args={[0.05, 0.06, 0.32]} /></mesh>
      <group position={[0.05, 0.19, -0.1]}><Fan spin={spin} look={look} r={0.04} /></group>
      <group position={[0.05, 0.19, 0.02]}><Fan spin={spin} look={look} r={0.04} /></group>
      {[0.1, 0.19].map((z) => <mesh key={z} position={[-0.06, 0.4, z - 0.2]} material={look.rgb}><boxGeometry args={[0.012, 0.07, 0.01]} /></mesh>)}
      {[0.1, 0.22, 0.34, 0.46].map((y) => <group key={y} position={[0, y - 0.02, 0.17]}><Fan spin={spin} look={look} r={0.052} /></group>)}
      <mesh position={[-0.02, 0.25, 0.2]} material={look.black}><boxGeometry args={[0.04, 0.46, 0.04]} /></mesh>
    </group>
  )
}

function Keyboard({ look }: { look: Look }) {
  const keys = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = keys.current!
    const o = new THREE.Object3D()
    let n = 0
    for (let r = 0; r < 5; r++) for (let c = 0; c < 15; c++) { o.position.set(-0.2 + c * 0.0285, 0.0165, -0.05 + r * 0.025); o.updateMatrix(); m.setMatrixAt(n++, o.matrix) }
  }, [])
  return (
    <group>
      <mesh position={[0, 0.01, 0]} material={look.black}><boxGeometry args={[0.46, 0.02, 0.15]} /></mesh>
      <mesh position={[0, 0.0215, 0]} material={look.rgb}><boxGeometry args={[0.44, 0.001, 0.13]} /></mesh>
      <instancedMesh ref={keys} args={[undefined, look.matte, 75]}><boxGeometry args={[0.024, 0.014, 0.021]} /></instancedMesh>
    </group>
  )
}

function Headset({ look }: { look: Look }) {
  return (
    <group>
      <mesh position={[0, 0.005, 0]} material={look.metal}><cylinderGeometry args={[0.07, 0.08, 0.01, 24]} /></mesh>
      <mesh position={[0, 0.14, 0]} material={look.metal}><cylinderGeometry args={[0.008, 0.008, 0.28, 8]} /></mesh>
      <mesh position={[0, 0.3, 0]} rotation-z={0} material={look.matte}><torusGeometry args={[0.09, 0.012, 8, 24, Math.PI]} /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[s * 0.09, 0.28, 0]} rotation-z={Math.PI / 2} material={look.chair}><cylinderGeometry args={[0.05, 0.05, 0.04, 20]} /></mesh>)}
      {[-1, 1].map((s) => <mesh key={s} position={[s * 0.112, 0.28, 0]} rotation-z={Math.PI / 2} material={look.emberLed}><torusGeometry args={[0.036, 0.003, 6, 20]} /></mesh>)}
    </group>
  )
}

function Chair({ look, turn }: { look: Look; turn: number }) {
  return (
    <group rotation-y={turn}>
      <mesh position={[0, 0.24, 0]} material={look.metal}><cylinderGeometry args={[0.03, 0.04, 0.34, 10]} /></mesh>
      {Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * Math.PI * 2
        return (
          <group key={i} rotation-y={a}>
            <mesh position={[0.15, 0.08, 0]} rotation-z={0.15} material={look.metal}><boxGeometry args={[0.3, 0.03, 0.045]} /></mesh>
            <mesh position={[0.29, 0.04, 0]} material={look.black}><sphereGeometry args={[0.035, 8, 8]} /></mesh>
          </group>
        )
      })}
      <RoundedBox args={[0.52, 0.11, 0.5]} radius={0.04} position={[0, 0.5, 0]} material={look.chair} />
      <RoundedBox args={[0.5, 0.82, 0.1]} radius={0.05} position={[0, 0.95, 0.24]} rotation-x={0.12} material={look.chair} />
      {[-0.19, 0.19].map((x) => <mesh key={x} position={[x, 0.93, 0.19]} rotation-x={0.12} material={look.accent}><boxGeometry args={[0.035, 0.62, 0.02]} /></mesh>)}
      <RoundedBox args={[0.3, 0.14, 0.08]} radius={0.04} position={[0, 1.42, 0.27]} rotation-x={0.12} material={look.accent} />
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.3, 0.6, 0.02]}>
          <mesh position={[0, 0.04, 0]} material={look.black}><boxGeometry args={[0.03, 0.14, 0.03]} /></mesh>
          <mesh position={[0, 0.12, 0]} material={look.matte}><boxGeometry args={[0.07, 0.03, 0.26]} /></mesh>
        </group>
      ))}
    </group>
  )
}

function Station({ x, look, screen, spin, turn, aside }: { x: number; look: Look; screen: THREE.Texture; spin: RefObject<THREE.Object3D[]>; turn: number; aside: number }) {
  return (
    <group>
      <group position={[x, 0, DESK_Z]}>
        <mesh position={[0, 0.73, 0]} material={look.desk}><boxGeometry args={[2.2, 0.04, 0.9]} /></mesh>
        <mesh position={[0, 0.712, 0.43]} material={look.deskEdge}><boxGeometry args={[2.2, 0.012, 0.04]} /></mesh>
        {[-1.02, 1.02].map((s) => <mesh key={s} position={[s, 0.355, 0]} material={look.black}><boxGeometry args={[0.05, 0.71, 0.8]} /></mesh>)}
        <mesh position={[0, 0.5, -0.38]} material={look.black}><boxGeometry args={[2, 0.4, 0.02]} /></mesh>
        <mesh position={[0, 0.69, 0.4]} material={look.rgb}><boxGeometry args={[2, 0.008, 0.008]} /></mesh>
        {/* monitor */}
        <group position={[-0.1, 0.75, -0.14]}>
          <mesh position={[0, 0.006, 0.02]} material={look.metal}><boxGeometry args={[0.34, 0.012, 0.2]} /></mesh>
          <mesh position={[0, 0.17, -0.03]} material={look.metal}><boxGeometry args={[0.06, 0.32, 0.03]} /></mesh>
          <mesh position={[0, 0.41, 0]} material={look.black}><boxGeometry args={[0.8, 0.47, 0.03]} /></mesh>
          <mesh position={[0, 0.41, 0.0165]}><planeGeometry args={[0.77, 0.433]} /><meshBasicMaterial map={screen} toneMapped={false} /></mesh>
          <mesh position={[0, 0.17, -0.056]} material={look.rgb}><boxGeometry args={[0.12, 0.01, 0.004]} /></mesh>
        </group>
        <group position={[0.74, 0.75, -0.04]}><Tower look={look} spin={spin} /></group>
        <group position={[-0.08, 0.752, 0.25]}><Keyboard look={look} /></group>
        <mesh position={[0.12, 0.752, 0.26]} material={look.matte}><boxGeometry args={[0.86, 0.004, 0.32]} /></mesh>
        <mesh position={[0.4, 0.772, 0.27]} scale={[1, 0.5, 1.7]} material={look.black}><sphereGeometry args={[0.032, 16, 12]} /></mesh>
        <group position={[-0.85, 0.75, -0.1]}><Headset look={look} /></group>
      </group>
      <group position={[x + aside, 0, DESK_Z + 1.5]}><Chair look={look} turn={turn} /></group>
    </group>
  )
}

/** Draws the game world into small screens, a few at a time, for the monitors. */
function useFeeds(tier: LiveTier) {
  const gl = useThree((s) => s.gl)
  const feed = useMemo(() => {
    const small = tier !== 'full'
    const view = createGameView(small)
    const size: [number, number] = small ? [384, 216] : [640, 360]
    const targets = [0, 1, 2].map(() => {
      const t = new THREE.WebGLRenderTarget(size[0], size[1], { colorSpace: THREE.SRGBColorSpace })
      t.texture.colorSpace = THREE.SRGBColorSpace
      return t
    })
    return { view, targets }
  }, [tier])
  useEffect(() => () => { feed.targets.forEach((t) => t.dispose()); feed.view.dispose() }, [feed])
  const n = useRef(0)
  useFrame(({ clock }) => {
    n.current++
    feed.view.update(clock.elapsedTime + 20)
    const i = n.current % 3
    const was = gl.getRenderTarget()
    const mapping = gl.toneMapping
    const shadows = gl.shadowMap.enabled
    gl.shadowMap.enabled = true
    // the sun's shadows are refreshed only now and then
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = n.current % 18 < 3
    gl.toneMapping = THREE.NoToneMapping
    gl.setRenderTarget(feed.targets[i]!)
    gl.render(feed.view.scene, feed.view.cameras[i]!)
    gl.setRenderTarget(was)
    gl.toneMapping = mapping
    gl.shadowMap.enabled = shadows
  })
  return feed.targets.map((t) => t.texture)
}

/** The camera: a reveal along a path, then rests by a station, drifting a little with the pointer. */
function Rig({ control, tier, onPhase, pointer }: { control: RefObject<Control>; tier: LiveTier; onPhase: (p: Phase) => void; pointer: RefObject<{ x: number; y: number }> }) {
  const phone = tier === 'mobile'
  const path = useMemo(() => {
    const keys: [number[], number[], number][] = phone
      ? [[[0.4, 1.7, 7.2], [0, 2.3, -7], 74], [[0.2, 1.6, 4.6], [0, 2.4, -7], 70], [[-0.8, 1.5, 2.2], [-0.6, 1.1, -3.4], 66], [[0, 1.5, 2.4], [0, 0.4, -3.4], 66]]
      : [[[2.8, 1.75, 6.9], [0, 2.5, -7], 58], [[1.2, 1.62, 4.4], [0.3, 2.2, -7], 54], [[-2.0, 1.5, 2.4], [-1.6, 1.2, -3.4], 48], [[-0.6, 1.5, 2.6], [0.4, 0.62, -3.4], 48]]
    return {
      pos: new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...k[0])), false, 'centripetal'),
      look: new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...k[1])), false, 'centripetal'),
      fov: keys.map((k) => k[2]),
    }
  }, [phone])
  const state = useRef({ t: 0, phase: 'intro' as Phase, replay: -1, pos: new THREE.Vector3(), look: new THREE.Vector3() })
  const goal = useMemo(() => ({ p: new THREE.Vector3(), l: new THREE.Vector3() }), [])
  const T = 9.6
  useFrame(({ camera, size }, delta) => {
    const s = state.current
    const c = control.current!
    if (c.replay !== s.replay) { s.replay = c.replay; s.t = 0; s.phase = 'intro'; c.skip = false; onPhase('intro') }
    if (s.phase === 'intro') {
      s.t = c.skip ? T : Math.min(T, s.t + Math.min(delta, 0.1))
      const k = THREE.MathUtils.smootherstep(s.t / T, 0, 1)
      path.pos.getPoint(k, s.pos)
      path.look.getPoint(k, s.look)
      const f = k * (path.fov.length - 1)
      const i = Math.min(path.fov.length - 2, Math.floor(f))
      ;(camera as THREE.PerspectiveCamera).fov = THREE.MathUtils.lerp(path.fov[i]!, path.fov[i + 1]!, f - i)
      if (s.t >= T) { s.phase = 'settled'; onPhase('settled') }
    } else {
      // resting by one station
      const x = [-2.4, 0, 2.4][c.station] ?? 0
      if (phone) { goal.p.set(x * 0.9, 1.5, 2.4); goal.l.set(x, 0.4, DESK_Z - 0.2) } else { goal.p.set(x * 0.8 - 0.6, 1.5, 2.6); goal.l.set(x * 0.9 + 0.4, 0.62, DESK_Z - 0.2) }
      const e = 1 - Math.exp(-delta * 3)
      s.pos.lerp(goal.p, e)
      s.look.lerp(goal.l, e)
    }
    const shift = s.phase === 'settled' ? 1 : 0
    camera.position.set(s.pos.x + pointer.current!.x * 0.18 * shift, s.pos.y + pointer.current!.y * 0.08 * shift, s.pos.z)
    ;(camera as THREE.PerspectiveCamera).fov += ((phone && size.width < size.height ? 66 : 48) - (camera as THREE.PerspectiveCamera).fov) * (shift ? 0.08 : 0)
    camera.lookAt(s.look)
    ;(camera as THREE.PerspectiveCamera).updateProjectionMatrix()
  })
  return null
}

function Scene({ tier, onReady }: { tier: LiveTier; onReady: () => void }) {
  const look = useLook(tier)
  useRgb(look)
  const screens = useFeeds(tier)
  const spin = useRef<THREE.Object3D[]>([])
  const stations = tier === 'mobile' ? STATIONS.slice(1, 4) : STATIONS
  const plate = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 512; c.height = 128
    const g = c.getContext('2d')!
    g.fillStyle = '#111'; g.fillRect(0, 0, 512, 128)
    g.fillStyle = '#e8dccd'; g.textAlign = 'center'; g.font = '600 26px "DM Sans", system-ui, sans-serif'
    g.fillText('Original concept visualization', 256, 54)
    g.fillStyle = '#ff9a55'; g.font = '500 22px "DM Sans", system-ui, sans-serif'
    g.fillText('Not FRONTLINE gameplay', 256, 92)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  useEffect(() => () => plate.dispose(), [plate])
  useFrame((_, delta) => { spin.current.forEach((g, i) => { g.rotation.z += delta * (3 + (i % 3)) }) })
  useEffect(() => { const f = requestAnimationFrame(() => requestAnimationFrame(onReady)); return () => cancelAnimationFrame(f) }, [onReady])
  return (
    <>
      <Room look={look} tier={tier} />
      {stations.map((x) => <Station key={x} x={x} look={look} screen={screens[[2, 1, 0, 2, 1][STATIONS.indexOf(x)]!]!} spin={spin} turn={[0.5, -0.4, -0.75, 0.5, -0.5][STATIONS.indexOf(x)]!} aside={[0.45, -0.6, 0.95, 0.6, -0.45][STATIONS.indexOf(x)]!} />)}
      <mesh position={[1.05, 0.79, DESK_Z + 0.38]} rotation-x={-0.5}><planeGeometry args={[0.2, 0.05]} /><meshBasicMaterial map={plate} toneMapped={false} /></mesh>
      {[-2.4, 0, 2.4].map((x) => <pointLight key={x} position={[x, 1.5, DESK_Z + 0.6]} color="#8fb4ff" intensity={3.2} distance={5} decay={2} />)}
      {STATIONS.map((x) => <pointLight key={x} position={[x, 3.4, DESK_Z + 0.8]} color="#ffe2c2" intensity={26} distance={7.5} decay={2} />)}
      <pointLight position={[0, 3.2, -5.6]} color="#ffd9b0" intensity={30} distance={10} decay={2} />
    </>
  )
}

export default function Showroom({ tier, control, active, onPhase, onReady }: { tier: LiveTier; control: RefObject<Control>; active: boolean; onPhase: (p: Phase) => void; onReady: () => void }) {
  const pointer = useRef({ x: 0, y: 0 })
  useEffect(() => {
    const move = (e: PointerEvent) => { pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1; pointer.current.y = -((e.clientY / window.innerHeight) * 2 - 1) }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [])
  return (
    <Canvas
      className="showroom-canvas"
      aria-hidden="true"
      dpr={[1, tier === 'full' ? 1.5 : 1.4]}
      frameloop={active ? 'always' : 'never'}
      camera={{ fov: 58, near: 0.1, far: 60, position: [2.8, 1.75, 6.9] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => { gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl.domElement.style.display = 'none' }); gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.15 }}
    >
      <Scene tier={tier} onReady={onReady} />
      <Rig control={control} tier={tier} onPhase={onPhase} pointer={pointer} />
    </Canvas>
  )
}
