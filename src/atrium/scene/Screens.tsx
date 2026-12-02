/**
 * The web gallery's screens. Each shows one tall picture of a concept website, slowly scrolling the way a visitor would
 * read it, with a small card under it saying what it is. Also the room names lettered over the doorways.
 */
import { useLayoutEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { plan, screenUrl } from '../assets'
import { COLOR } from '@/content/rooms'
import { demoById, type Demo } from '@/content/showcase'
import { BODY, DISPLAY, canvasTexture } from './fx'

type DemoId = Demo['id']
const TURN: Record<string, number> = { '+x': Math.PI / 2, '-x': -Math.PI / 2, '+z': 0, '-z': Math.PI }
const OUT: Record<string, [number, number]> = { '+x': [1, 0], '-x': [-1, 0], '+z': [0, 1], '-z': [0, -1] }

export const SCREEN_NAMES: Record<string, string> = {
  main: 'Open the Luxury Automotive demo',
  n1: 'Open the Home Services demo',
  n2: 'Open the Real Estate demo',
  s1: 'Home Services: scheduling board',
  s2: 'Real Estate: property page',
  m1: 'Luxury Automotive on a phone',
  m2: 'Real Estate on a phone',
}

/** Which demonstration site each screen shows, and so opens. */
const OPENS: Record<string, DemoId> = { main: 'automotive', n1: 'home-services', n2: 'real-estate', s1: 'home-services', s2: 'real-estate', m1: 'automotive', m2: 'real-estate' }

function Screen({ s, texture, index }: { s: (typeof plan.gallery.screens)[number]; texture: THREE.Texture; index: number }) {
  const [w, h] = s.size as [number, number]
  const [dx, dz] = OUT[s.facing]!
  const built = useMemo(() => {
    const map = texture.clone()
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 8
    const image = map.image as { width: number; height: number }
    // the share of the tall page that fits the screen at once
    const share = Math.min(1, image.width / (w / h) / image.height)
    map.repeat.set(1, share)
    map.offset.set(0, 1 - share)
    map.needsUpdate = true
    const label = canvasTexture(640, 64)
    label.g.fillStyle = 'rgba(8, 11, 22, 0.82)'
    label.g.beginPath()
    label.g.roundRect(0, 0, 640, 64, 32)
    label.g.fill()
    label.g.fillStyle = '#dfe6f4'
    label.g.font = `500 30px ${BODY}`
    label.g.textAlign = 'center'
    label.g.textBaseline = 'middle'
    label.g.fillText(SCREEN_NAMES[s.id] ?? 'Concept design', 320, 34)
    label.texture.needsUpdate = true
    return { map, share, label: label.texture }
  }, [texture, s, w, h])
  useLayoutEffect(() => () => { built.map.dispose(); built.label.dispose() }, [built])

  useFrame(({ clock }) => {
    // down the page and back, resting at each section
    const cycle = ((clock.elapsedTime + index * 5.3) % 26) / 26
    const leg = cycle < 0.5 ? cycle * 2 : 2 - cycle * 2
    const sections = 2
    const x = Math.min(sections - 1e-4, Math.max(0, (leg - 0.08) / 0.84) * sections)
    const step = Math.floor(x)
    const t = Math.min(1, Math.max(0, (x - step - 0.35) / 0.65))
    const at = (step + t * t * (3 - 2 * t)) / sections
    built.map.offset.y = (1 - built.share) * (1 - at)
  })

  const labelWidth = w < 2 ? 1.8 : Math.min(w * 0.62, 2.7)
  return (
    <group position={[s.centre[0]! - dx * 0.045, s.centre[1]!, s.centre[2]! - dz * 0.045]} rotation-y={TURN[s.facing]}>
      <mesh
        onClick={(e) => { if (e.delta < 8) { e.stopPropagation(); window.location.assign(demoById(OPENS[s.id]!).href) } }}
        onPointerOver={() => { document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { document.body.style.cursor = '' }}
      >
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={built.map} toneMapped={false} color="#e4e8f0" />
      </mesh>
      <mesh position={[0, -h / 2 - 0.36, 0.2]} renderOrder={5}>
        <planeGeometry args={[labelWidth, labelWidth / 10]} />
        <meshBasicMaterial map={built.label} transparent toneMapped={false} depthWrite={false} />
      </mesh>
    </group>
  )
}

export function Screens() {
  const textures = useTexture(plan.gallery.screens.map((s) => screenUrl(s.id)))
  return <>{plan.gallery.screens.map((s, i) => <Screen key={s.id} s={s} texture={textures[i]!} index={i} />)}</>
}

const PLAQUES: { text: string; colour: string; at: [number, number, number]; turn: number; height: number }[] = [
  { text: 'Websites', colour: COLOR.cyan, at: [-14.58, 5.34, -2], turn: Math.PI / 2, height: 0.44 },
  { text: 'Martian AI', colour: COLOR.violet, at: [0, 5.66, -17.2], turn: 0, height: 0.5 },
  { text: 'Automation', colour: COLOR.teal, at: [14.58, 11.16, -2], turn: -Math.PI / 2, height: 0.48 },
  { text: 'FRONTLINE', colour: COLOR.steel, at: [0, 17.05, -17.3], turn: 0, height: 0.56 },
]

/** The names over the doorways. */
export function Plaques() {
  const plaques = useMemo(() => PLAQUES.map((p) => {
    const c = canvasTexture(768, 128)
    c.g.font = `600 76px ${DISPLAY}`
    c.g.textAlign = 'center'
    c.g.textBaseline = 'middle'
    c.g.shadowColor = p.colour
    c.g.shadowBlur = 24
    c.g.fillStyle = '#fff6e8'
    c.g.fillText(p.text, 384, 68)
    c.g.shadowBlur = 8
    c.g.fillText(p.text, 384, 68)
    c.texture.needsUpdate = true
    return { ...p, map: c.texture }
  }), [])
  useLayoutEffect(() => () => plaques.forEach((p) => p.map.dispose()), [plaques])
  return (
    <>
      {plaques.map((p) => (
        <mesh key={p.text} position={p.at} rotation-y={p.turn} renderOrder={7}>
          <planeGeometry args={[p.height * 6, p.height]} />
          <meshBasicMaterial map={p.map} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
    </>
  )
}
