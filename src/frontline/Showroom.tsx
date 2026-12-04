/**
 * The FRONTLINE showroom: an esports studio modelled and lit in Blender (scripts/blender/frontline), then drawn here. The
 * room, desks, chairs and computers are baked: their light is a picture laid over their own colours, which is what gives
 * them soft shadows and bounced light at a cost of almost nothing. Metals reflect a small studio, glass is clear, light
 * fittings are bright, and the screens show an original concept visualisation (src/frontline/gameView.ts) drawn a few
 * frames at a time. A camera reveal runs along the row and ends on the whole room under the sign.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useGLTF, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import type { LiveTier } from '@/atrium/lib/capability'
import { CountdownBoard } from './CountdownBoard'
import { createGameView } from './gameView'
import generated from './room.generated.json'
import { BOARD, HERO, HERO_PHONE, REVEAL, REVEAL_PHONE, rest, type Key } from './roomPlan'

export interface Control {
  /** Set true to jump to the end of the reveal. */
  skip: boolean
  /** Counts up each time the reveal should play again. */
  replay: number
  /** Which station the camera rests at (0 to 3), or -1 for the whole room. */
  station: number
}
export type Phase = 'intro' | 'settled'

const base = import.meta.env.BASE_URL
const url = (file: string) => `${base}models/frontline/${file}?v=${generated.version}`
const KINDS = ['floor', 'shell', 'furnish'] as const
/** Overall brightness of the baked light. */
const EXPOSURE: Record<string, number> = { floor: 2.5, shell: 3.0, furnish: 3.4 }
/** Lifts the darkest finishes out of the black, so their shape can be read, and settles the floor. */
const TINT: [RegExp, number][] = [[/^(leather|plastic|keycap|rubber|heatsink)$/, 1.9], [/^leather_orange$/, 0.62], [/^floor$/, 0.72]]
/** Which of the three views each screen shows, by its number in the model (four wall displays, then the four desks):
 *  the desk monitors get the two open landscapes, which read best close up. */
const FEED = [2, 1, 0, 1, 0, 2, 0, 2]
const isMesh = (o: THREE.Object3D): o is THREE.Mesh => (o as THREE.Mesh).isMesh

/** A small studio for the metals and glass to reflect: long soft ceiling strips, a warm wall wash, dark floor and sides. */
function studio(gl: THREE.WebGLRenderer) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#15161a')
  const card = (colour: string, strength: number, w: number, h: number, pos: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(strength), side: THREE.DoubleSide }))
    m.position.set(...pos)
    m.lookAt(0, 0, 0)
    scene.add(m)
  }
  card('#fff2e2', 4.2, 12, 1.0, [0, 6, 1])
  card('#fff2e2', 3.2, 12, 1.0, [0, 6, -6])
  card('#ffd6a8', 1.8, 12, 2.5, [0, 1.5, -9])
  card('#cfe0ff', 1.4, 8, 2.0, [0, 2, 9])
  card('#ff9a55', 0.9, 1.0, 6, [-9, 1, 0])
  card('#ff9a55', 0.9, 1.0, 6, [9, 1, 0])
  const pmrem = new THREE.PMREMGenerator(gl)
  const target = pmrem.fromScene(scene, 0.03)
  pmrem.dispose()
  scene.traverse((o) => {
    const m = o as THREE.Mesh
    if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose() }
  })
  return target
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

type Std = THREE.MeshStandardMaterial

/** The room: the exported model dressed in cheap materials, its screens, and its reflection in the polished floor. */
function Room({ tier, screens, onReady }: { tier: LiveTier; screens: THREE.Texture[]; onReady: () => void }) {
  const gl = useThree((s) => s.gl)
  const half = tier !== 'full'
  const model = useGLTF(url('room.glb'), false)
  const maps = useTexture(KINDS.map((k) => url(`lm_${k}${half ? '_s' : ''}.webp`)))
  const glow = useRef<{ m: THREE.MeshBasicMaterial; base: THREE.Color }[]>([])

  const built = useMemo(() => {
    const env = studio(gl)
    const anisotropy = Math.min(tier === 'full' ? 8 : 4, gl.capabilities.getMaxAnisotropy())
    const lightmaps = new Map<string, { map: THREE.Texture; scale: number }>()
    KINDS.forEach((k, i) => {
      const t = maps[i]!
      t.flipY = false
      t.channel = 1
      t.colorSpace = THREE.SRGBColorSpace
      t.needsUpdate = true
      lightmaps.set(k, { map: t, scale: (generated.light as Record<string, number>)[k] ?? 1 })
    })
    const root = model.scene.clone(true)
    const made: THREE.Material[] = []
    const cache = new Map<THREE.Material, THREE.Material>()
    const screenNodes: THREE.Mesh[] = []
    const glows: { m: THREE.MeshBasicMaterial; base: THREE.Color }[] = []
    for (const node of [...root.children]) {
      const kind = String(node.userData.group ?? '').split('.')[1] ?? ''
      if (node.userData.screen_index !== undefined) { screenNodes.push(node as THREE.Mesh); continue }
      node.traverse((o) => {
        if (!isMesh(o)) return
        const source = o.material as Std
        let next = cache.get(source)
        if (!next) {
          for (const t of [source.map]) if (t) t.anisotropy = anisotropy
          if (kind === 'glow') {
            const m = new THREE.MeshBasicMaterial({ color: source.emissive.clone().multiplyScalar(Math.min(2.2, source.emissiveIntensity * 0.9)) })
            glows.push({ m, base: m.color.clone() })
            next = m
          } else if (kind === 'glass') {
            next = new THREE.MeshStandardMaterial({ color: '#cfe0e8', metalness: 0, roughness: 0.04, transparent: true, opacity: 0.12, envMap: env.texture, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide })
          } else if (kind === 'letter') {
            // the sign's brushed letters carry a little light of their own, so they read from across the room
            next = new THREE.MeshStandardMaterial({ color: '#e9e4da', metalness: 0.55, roughness: 0.36, envMap: env.texture, envMapIntensity: 1.1, emissive: '#cfc6b6', emissiveIntensity: 0.62 })
          } else if (kind === 'metal') {
            next = new THREE.MeshStandardMaterial({ color: source.color, metalness: 1, roughness: Math.max(0.24, source.roughness), envMap: env.texture, envMapIntensity: 1.5 })
          } else {
            const light = lightmaps.get(kind)
            const basic = new THREE.MeshBasicMaterial({ map: source.map, color: source.color.clone(), lightMap: light?.map ?? null, lightMapIntensity: Math.PI * (light?.scale ?? 1) * (EXPOSURE[kind] ?? 3) })
            const tint = TINT.find(([name]) => name.test(source.name))
            if (tint) basic.color.multiplyScalar(tint[1])
            if (kind === 'floor' && tier === 'full') { basic.transparent = true; basic.opacity = 0.8 }
            next = basic
          }
          next.name = source.name
          cache.set(source, next)
          made.push(next)
        }
        o.material = next
        if (kind === 'floor') o.renderOrder = 1
        if (kind === 'glass') o.renderOrder = 4
      })
      node.matrixAutoUpdate = false
      node.updateMatrix()
    }
    // the screens: a live plane laid on the front of each exported panel
    const planes: THREE.Mesh[] = []
    screenNodes.forEach((node) => {
      node.visible = false
      node.updateWorldMatrix(true, false)
      const box = new THREE.Box3().setFromObject(node)
      const size = box.getSize(new THREE.Vector3())
      const centre = box.getCenter(new THREE.Vector3())
      const wall = Number(node.userData.wall ?? 0)
      const material = new THREE.MeshBasicMaterial({ map: screens[FEED[Number(node.userData.screen_index) % FEED.length]!]!, color: new THREE.Color(0.86, 0.9, 0.88), toneMapped: false })
      made.push(material)
      const w = wall ? size.z : size.x
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, size.y), material)
      if (wall) {
        plane.rotation.y = wall > 0 ? Math.PI / 2 : -Math.PI / 2
        plane.position.set(wall > 0 ? box.max.x + 0.0006 : box.min.x - 0.0006, centre.y, centre.z)
      } else {
        plane.position.set(centre.x, centre.y, box.max.z + 0.0006)
      }
      planes.push(plane)
    })
    const group = new THREE.Group()
    group.add(root, ...planes)
    // the reflection: the room again, upside down beneath the floor, which lets a little of it show through
    let mirror: THREE.Group | null = null
    if (tier === 'full') {
      mirror = new THREE.Group()
      mirror.scale.y = -1
      for (const node of root.children) {
        const kind = String(node.userData.group ?? '').split('.')[1] ?? ''
        if (/^(shell|furnish|metal|glow|letter)$/.test(kind)) mirror.add(node.clone(true))
      }
      for (const p of planes) mirror.add(p.clone())
      mirror.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix() })
    }
    return { group, mirror, made, glows, env }
  }, [gl, tier, model, maps, screens])
  glow.current = built.glows
  useLayoutEffect(() => () => { built.made.forEach((m) => m.dispose()); built.env.dispose() }, [built])
  // a slow breath in the computers' light, never a flash
  useFrame(({ clock }) => {
    const k = 0.92 + 0.08 * Math.sin(clock.elapsedTime * 0.7)
    glow.current.forEach(({ m, base }) => m.color.copy(base).multiplyScalar(k))
  })
  useEffect(() => { const f = requestAnimationFrame(() => requestAnimationFrame(onReady)); return () => cancelAnimationFrame(f) }, [onReady])
  return (
    <>
      <primitive object={built.group} />
      {built.mirror && <primitive object={built.mirror} />}
      {/* the countdown hangs under the sign, and shows in the floor like the rest of the wall */}
      <group position={[...BOARD.position]}><CountdownBoard width={tier === 'mobile' ? BOARD.phoneWidth : BOARD.width} /></group>
      {built.mirror && <group scale-y={-1}><group position={[...BOARD.position]}><CountdownBoard width={tier === 'mobile' ? BOARD.phoneWidth : BOARD.width} /></group></group>}
    </>
  )
}

/** The camera: a reveal along a path, then a rest on the whole room or one station, drifting a little with the pointer. */
function Rig({ control, tier, onPhase, pointer }: { control: RefObject<Control>; tier: LiveTier; onPhase: (p: Phase) => void; pointer: RefObject<{ x: number; y: number }> }) {
  const phone = tier === 'mobile'
  const path = useMemo(() => {
    const keys: readonly Key[] = phone ? REVEAL_PHONE : REVEAL
    return {
      pos: new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...(k[0] as [number, number, number]))), false, 'centripetal'),
      look: new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...(k[1] as [number, number, number]))), false, 'centripetal'),
      fov: keys.map((k) => k[2]),
    }
  }, [phone])
  const state = useRef({ t: 0, phase: 'intro' as Phase, replay: -1, pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 60 })
  const goal = useMemo(() => ({ p: new THREE.Vector3(), l: new THREE.Vector3() }), [])
  const T = 10.5
  useFrame(({ camera, size }, delta) => {
    const s = state.current
    const c = control.current!
    const lens = camera as THREE.PerspectiveCamera
    const portrait = size.width < size.height
    if (c.replay !== s.replay) { s.replay = c.replay; s.t = 0; s.phase = 'intro'; c.skip = false; onPhase('intro') }
    if (s.phase === 'intro') {
      s.t = c.skip ? T : Math.min(T, s.t + Math.min(delta, 0.1))
      const k = THREE.MathUtils.smootherstep(s.t / T, 0, 1)
      path.pos.getPoint(k, s.pos)
      path.look.getPoint(k, s.look)
      const f = k * (path.fov.length - 1)
      const i = Math.min(path.fov.length - 2, Math.floor(f))
      s.fov = THREE.MathUtils.lerp(path.fov[i]!, path.fov[i + 1]!, f - i)
      if (s.t >= T) { s.phase = 'settled'; onPhase('settled') }
    } else {
      const hero = phone ? HERO_PHONE : HERO
      if (c.station < 0) { goal.p.set(...(hero[0] as [number, number, number])); goal.l.set(...(hero[1] as [number, number, number])) }
      else { const r = rest(c.station, phone); goal.p.set(...(r.position as [number, number, number])); goal.l.set(...(r.target as [number, number, number])) }
      const e = 1 - Math.exp(-delta * 2.4)
      s.pos.lerp(goal.p, e)
      s.look.lerp(goal.l, e)
      s.fov += ((c.station < 0 ? hero[2] : phone ? 62 : 44) - s.fov) * e
    }
    const shift = s.phase === 'settled' ? 1 : 0
    lens.position.set(s.pos.x + pointer.current!.x * 0.12 * shift, s.pos.y + pointer.current!.y * 0.05 * shift, s.pos.z)
    // a tall window opens the lens further, so the same width of room still shows
    lens.fov = portrait ? Math.min(86, s.fov * 1.32) : s.fov
    lens.lookAt(s.look)
    // on a wide window the words stand at the left, so the room slides right of centre; on a tall one it rises
    const wide = size.width / size.height > 1.15
    lens.setViewOffset(size.width, size.height, wide ? -size.width * 0.24 * shift : 0, portrait ? size.height * 0.12 * shift : 0, size.width, size.height)
    lens.updateProjectionMatrix()
  })
  return null
}

function Scene({ tier, onReady }: { tier: LiveTier; onReady: () => void }) {
  const screens = useFeeds(tier)
  return <Room tier={tier} screens={screens} onReady={onReady} />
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
      dpr={[1, tier === 'full' ? 1.5 : 1.35]}
      frameloop={active ? 'always' : 'never'}
      camera={{ fov: 60, near: 0.08, far: 60, position: [0, 1.75, 4.15] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl, scene }) => {
        scene.background = new THREE.Color('#07080a')
        gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl.domElement.style.display = 'none' })
        gl.toneMapping = THREE.NeutralToneMapping
        gl.toneMappingExposure = 1.05
      }}
    >
      <Scene tier={tier} onReady={onReady} />
      <Rig control={control} tier={tier} onPhase={onPhase} pointer={pointer} />
    </Canvas>
  )
}
