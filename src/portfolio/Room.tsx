/**
 * One client's exhibition room. It starts nearly dark, small points of light drift in, the architecture comes up and
 * the work appears: the real website on the great display (a capture of the live site), its phone view beside it, four
 * lettered panels on the walls, and for the shipper a floor of travelling routes.
 */
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import type { LiveTier } from '@/atrium/lib/capability'
import { BODY, canvasTexture } from '@/atrium/scene/fx'
import type { Project } from '@/content/projects'
import { sceneAssets } from './assets'
import { CAR_URL, carStudio, dressCar } from './car'
import { dress, studio } from './dress'
import plan from './plan.json'
import type { Control } from './control'
import type { View } from './route'
import { between } from './path'

const SECTIONS = 4
const EXPOSURE: Record<string, Record<string, number>> = {
  arkommunities: { floor: 2.15, shell: 2.55, furnish: 2.85 },
  'markov-automotive': { floor: 3.5, shell: 4.5, furnish: 4.6 },
  logistics: { floor: 5, shell: 7.4, furnish: 6.2 },
  exotics: { floor: 3.2, shell: 3.8, furnish: 3.8 },
}

/** How each room letters its walls and what drifts in its air. */
const MANNER = {
  exotics: { wall: '#0d0b09', title: '#f7ead6', text: '#d2c2aa', list: '#eadcc5', face: "'Unbounded Variable', 'Unbounded', sans-serif", air: '#ffdcae', motes: 0.5, night: '#060504' },
  arkommunities: { wall: '#efe5d2', title: '#2f2218', text: '#4c3d2f', list: '#35281d', face: "'Cormorant Garamond Variable', Georgia, serif", air: '#ffe9c4', motes: 0.4, night: '#1a120b' },
  'markov-automotive': { wall: '#0c0d0f', title: '#f5f5f3', text: '#cfd1d5', list: '#e8e9eb', face: "'Barlow Condensed', 'Arial Narrow', sans-serif", air: '#fff2ea', motes: 0.7, night: '#050505' },
  logistics: { wall: '#081224', title: '#eef5ff', text: '#bfd0ea', list: '#dce8fa', face: "'Jost Variable', 'Jost', sans-serif", air: '#d8ebff', motes: 1, night: '#03060d' },
} as const

/** The room's plan, with any changes of its own. */
const roomOf = (id: string) => ({ ...plan.room, ...(plan.roomFor as Record<string, Partial<typeof plan.room>>)[id] })

const wrap = (g: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, line: number) => {
  let row = ''
  for (const word of text.split(' ')) {
    const next = row ? `${row} ${word}` : word
    if (g.measureText(next).width > width && row) { g.fillText(row, x, y); y += line; row = word }
    else row = next
  }
  if (row) { g.fillText(row, x, y); y += line }
  return y
}

/** The four wall panels, lettered from the case study itself. */
function panels(p: Project) {
  const items: [string, string[]][] = [
    ['Overview', [p.industry, p.objective]],
    ['The challenge', [p.challenge[0]!]],
    [p.kind === 'concept' ? 'What it shows' : 'What AimPlify built', p.built.map(([t]) => t)],
    ['Behind the build', p.behind.slice(0, 2).map(([, text]) => text)],
  ]
  const [w, h] = plan.room.panel as [number, number]
  return items.map(([title, rows], index) => {
    const c = canvasTexture(1000, Math.round((1000 * h) / w))
    const draw = () => {
      const { g, height } = c
      g.fillStyle = MANNER[p.id].wall
      g.fillRect(0, 0, 1000, height)
      g.fillStyle = p.accent
      g.fillRect(70, 64, 90, 5)
      g.textAlign = 'left'
      g.textBaseline = 'alphabetic'
      g.fillStyle = MANNER[p.id].title
      g.font = `700 66px ${MANNER[p.id].face}`
      g.fillText(title, 70, 156, 860)
      let y = 240
      const list = index === 2
      g.font = `${list ? 500 : 400} ${list ? 42 : 38}px ${BODY}`
      g.fillStyle = MANNER[p.id].text
      for (const row of rows) {
        if (list) { g.fillStyle = p.accent; g.fillRect(70, y - 16, 12, 12); g.fillStyle = MANNER[p.id].list; y = wrap(g, row, 108, y, 820, 52) + 14 }
        else y = wrap(g, row, 70, y, 860, 52) + 24
      }
      c.texture.needsUpdate = true
    }
    draw()
    return { c, draw }
  })
}

/** Routes across a dark floor, with shipments travelling along them. */
function routeMap() {
  const c = canvasTexture(640, 760)
  const stops: [number, number][] = [[90, 640], [180, 470], [330, 560], [470, 420], [560, 600], [250, 270], [450, 180], [120, 130], [560, 90], [330, 380]]
  const links: [number, number][] = [[0, 1], [1, 9], [2, 9], [9, 3], [3, 4], [9, 5], [5, 7], [5, 6], [6, 8], [3, 6]]
  const draw = (t: number) => {
    const { g } = c
    g.clearRect(0, 0, 640, 760)
    links.forEach(([a, b], i) => {
      const [x0, y0] = stops[a]!
      const [x1, y1] = stops[b]!
      const mx = (x0 + x1) / 2 + (i % 2 ? 40 : -40)
      const my = (y0 + y1) / 2 - 40
      g.strokeStyle = 'rgba(90, 170, 255, 0.4)'
      g.lineWidth = 2
      g.beginPath()
      g.moveTo(x0, y0)
      g.quadraticCurveTo(mx, my, x1, y1)
      g.stroke()
      const k = (t * 0.11 + i * 0.173) % 1
      for (let n = 0; n < 12; n++) {
        const q = k - n * 0.012
        if (q < 0) break
        const x = (1 - q) ** 2 * x0 + 2 * (1 - q) * q * mx + q * q * x1
        const y = (1 - q) ** 2 * y0 + 2 * (1 - q) * q * my + q * q * y1
        g.fillStyle = `rgba(205, 232, 255, ${0.95 - n * 0.078})`
        g.beginPath()
        g.arc(x, y, 4.5 - n * 0.3, 0, Math.PI * 2)
        g.fill()
      }
    })
    stops.forEach(([x, y]) => {
      g.strokeStyle = 'rgba(210, 228, 255, 0.85)'
      g.beginPath()
      g.arc(x, y, 9, 0, Math.PI * 2)
      g.stroke()
    })
    c.texture.needsUpdate = true
  }
  draw(0)
  return { c, draw }
}

function dot() {
  const c = canvasTexture(64, 64)
  const glow = c.g.createRadialGradient(32, 32, 0, 32, 32, 32)
  glow.addColorStop(0, 'rgba(255,255,255,1)')
  glow.addColorStop(0.28, 'rgba(255,255,255,0.55)')
  glow.addColorStop(1, 'rgba(255,255,255,0)')
  c.g.fillStyle = glow
  c.g.fillRect(0, 0, 64, 64)
  c.texture.needsUpdate = true
  return c.texture
}

/** The car on its plinth, turning very slowly. */
function Showcar({ mirror }: { mirror: boolean }) {
  const gl = useThree((s) => s.gl)
  const model = useGLTF(CAR_URL, false)
  const built = useMemo(() => { const env = carStudio(gl); return { env, car: dressCar(model.scene, env, mirror) } }, [model, gl, mirror])
  useLayoutEffect(() => () => { built.car.dispose(); built.env.dispose() }, [built])
  const turn = useRef<THREE.Group>(null)
  useFrame((_, delta) => { if (turn.current) turn.current.rotation.y += Math.min(delta, 0.1) * 0.12 })
  return (
    <group ref={turn} position={[0.15, 0.075, -2.9]} rotation-y={-0.95}>
      <primitive object={built.car.group} />
      <directionalLight color="#fff0da" intensity={1.1} position={[2, 4, 3]} />
    </group>
  )
}

export function Room({ project, tier, control, onReady, onView }: { project: Project; tier: LiveTier; control: RefObject<Control>; onReady: () => void; onView: (v: View) => void }) {
  const R = roomOf(project.id)
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const assets = useMemo(() => sceneAssets(project.id, tier), [project.id, tier])
  const model = useGLTF(assets.model, false)
  const maps = useTexture(assets.maps)
  const screenMap = useTexture(`/images/projects/${project.id}/screen.webp`)
  const phoneMaps = useTexture(project.phone.map(([, file]) => file))

  const built = useMemo(() => {
    const env = studio(gl, project.accent)
    const anisotropy = Math.min(tier === 'full' ? 8 : 4, gl.capabilities.getMaxAnisotropy())
    const dressed = dress(model.scene, maps, assets.scales, env.texture, tier, anisotropy, { exposure: EXPOSURE[project.id]!, floorOpacity: 0.82, foliage: 0.5 })
    dressed.root.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false })
    const screen = screenMap.clone()
    screen.colorSpace = THREE.SRGBColorSpace
    screen.anisotropy = 8
    screen.repeat.set(1, 1 / SECTIONS)
    screen.offset.set(0, 1 - 1 / SECTIONS)
    screen.needsUpdate = true
    phoneMaps.forEach((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true })
    const walls = panels(project)
    const map = project.id === 'logistics' ? routeMap() : null
    const count = tier === 'full' ? 340 : 160
    const spread = new Float32Array(count * 3)
    const colours = new Float32Array(count * 3)
    const accent = new THREE.Color(project.accent)
    const warm = new THREE.Color(MANNER[project.id].air)
    let n = 7
    const random = () => { n = (n * 16807) % 2147483647; return n / 2147483647 }
    for (let i = 0; i < count; i++) {
      spread.set([(random() - 0.5) * 9.4, 0.15 + random() * 3.8, -6.6 + random() * 11], i * 3)
      const c = accent.clone().lerp(warm, random() * 0.75).multiplyScalar(0.35 + random() * 0.9)
      colours.set([c.r, c.g, c.b], i * 3)
    }
    const points = new THREE.BufferGeometry()
    points.setAttribute('position', new THREE.BufferAttribute(spread, 3))
    points.setAttribute('color', new THREE.BufferAttribute(colours, 3))
    const sprite = dot()
    const dust = new THREE.PointsMaterial({ map: sprite, size: 0.05, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
    return { env, dressed, screen, walls, map, points, spread, home: spread.slice(), dust, sprite }
  }, [model, maps, screenMap, phoneMaps, gl, tier, assets, project])

  useEffect(() => {
    let gone = false
    void Promise.all([document.fonts.load(`700 66px ${MANNER[project.id].face}`), document.fonts.load(`500 42px ${BODY}`)]).then(() => { if (!gone) built.walls.forEach((w) => w.draw()) })
    return () => { gone = true }
  }, [built, project.id])
  useLayoutEffect(() => () => {
    built.dressed.dispose(); built.env.dispose(); built.screen.dispose(); built.walls.forEach((w) => w.c.texture.dispose())
    built.map?.c.texture.dispose(); built.points.dispose(); built.dust.dispose(); built.sprite.dispose()
  }, [built])
  useLayoutEffect(() => { scene.background = new THREE.Color(MANNER[project.id].night) }, [scene, project.id])
  useEffect(() => { const f = requestAnimationFrame(() => requestAnimationFrame(onReady)); return () => cancelAnimationFrame(f) }, [onReady])

  const screenMat = useRef<THREE.MeshBasicMaterial>(null)
  const phoneMat = useRef<THREE.MeshBasicMaterial>(null)
  const wallMats = useRef<(THREE.MeshBasicMaterial | null)[]>([])
  const mapMat = useRef<THREE.MeshBasicMaterial>(null)
  const age = useRef({ t: 0, key: -1, map: 0 })
  useFrame(({ clock }, delta) => {
    const c = control.current!
    const a = age.current
    if (a.key !== c.replay) { a.key = c.replay; a.t = 0 }
    if (c.ready) a.t += Math.min(delta, 0.1)
    // darkness, then the points of light, then the room, then the work
    const room = c.arriving ? between(0.5, 3.0, a.t) : 1
    const work = c.arriving ? between(1.6, 3.4, a.t) : 1
    const level = 0.06 + 0.94 * room
    for (const l of built.dressed.lit) l.material.lightMapIntensity = l.full * level
    for (const g of built.dressed.glows) g.material.color.copy(g.full).multiplyScalar(0.12 + 0.88 * room)
    screenMat.current?.color.setScalar(0.92 * work)
    phoneMat.current?.color.setScalar(0.92 * work)
    mapMat.current && (mapMat.current.opacity = work * 0.85)
    wallMats.current.forEach((m) => m?.color.setScalar(0.06 + 0.9 * work))
    built.dust.opacity = between(0, 0.8, a.t) * (c.arriving ? 0.95 - 0.4 * between(2.2, 3.6, a.t) : 0.55) * MANNER[project.id].motes
    const time = clock.elapsedTime
    const pos = built.points.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) {
      pos.setXYZ(i, built.home[i * 3]! + Math.sin(time * 0.13 + i) * 0.12, built.home[i * 3 + 1]! + Math.sin(time * 0.19 + i * 1.7) * 0.09, built.home[i * 3 + 2]! + Math.cos(time * 0.11 + i * 0.6) * 0.12)
    }
    pos.needsUpdate = true
    // down the website and back, resting at each part
    const cycle = (time % 28) / 28
    const leg = cycle < 0.5 ? cycle * 2 : 2 - cycle * 2
    const x = Math.min(SECTIONS - 1 - 1e-4, leg * (SECTIONS - 1))
    const step = Math.floor(x)
    const f = between(0.55, 1, x - step)
    built.screen.offset.y = 1 - 1 / SECTIONS - (step + f) / SECTIONS
    if (phoneMat.current) {
      const next = phoneMaps[Math.floor(time / 4.5) % phoneMaps.length]!
      if (phoneMat.current.map !== next) phoneMat.current.map = next
    }
    if (built.map && time - a.map > 0.05) { a.map = time; built.map.draw(time) }
  })

  const pick = (v: View) => ({
    onClick: (e: { delta: number; stopPropagation: () => void }) => { if (e.delta < 8) { e.stopPropagation(); onView(v) } },
    onPointerOver: () => { document.body.style.cursor = 'pointer' },
    onPointerOut: () => { document.body.style.cursor = '' },
  })
  const [sw, sh] = R.screen.size as [number, number]
  const [pw, ph] = R.phone.size as [number, number]
  const [ww, wh] = R.panel as [number, number]
  return (
    <group>
      <primitive object={built.dressed.group} />
      <mesh position={R.screen.centre as [number, number, number]} {...pick('display')}>
        <planeGeometry args={[sw, sh]} />
        <meshBasicMaterial ref={screenMat} map={built.screen} toneMapped={false} />
      </mesh>
      <mesh position={R.phone.centre as [number, number, number]} {...pick('phone')}>
        <planeGeometry args={[pw, ph]} />
        <meshBasicMaterial ref={phoneMat} map={phoneMaps[0]} toneMapped={false} />
      </mesh>
      {R.panels.map((p, i) => (
        <mesh key={i} position={p.centre as [number, number, number]} rotation-y={(p.face * Math.PI) / 2} {...pick(p.face > 0 ? 'left' : 'right')}>
          <planeGeometry args={[ww, wh]} />
          <meshBasicMaterial ref={(m) => { wallMats.current[i] = m }} map={built.walls[i]!.c.texture} toneMapped={false} />
        </mesh>
      ))}
      {built.map && (
        <mesh position={[0, 0.012, -2.5]} rotation-x={-Math.PI / 2} renderOrder={5}>
          <planeGeometry args={[4.8, 5.7]} />
          <meshBasicMaterial ref={mapMat} map={built.map.c.texture} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </mesh>
      )}
      {project.id === 'exotics' && <Suspense fallback={null}><Showcar mirror={tier === 'full'} /></Suspense>}
      <points geometry={built.points} material={built.dust} frustumCulled={false} renderOrder={8} />
    </group>
  )
}
