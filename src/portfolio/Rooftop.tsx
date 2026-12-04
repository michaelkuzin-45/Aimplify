/** The upper floor in the browser: the lounge, its sliding doors, the terrace under a dusk skyline, and the three doorways. */
import { useEffect, useLayoutEffect, useMemo, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import type { LiveTier } from '@/atrium/lib/capability'
import { BODY, DISPLAY, canvasTexture } from '@/atrium/scene/fx'
import { PROJECTS } from '@/content/projects'
import { sceneAssets, skyUrl } from './assets'
import { dress, dusk } from './dress'
import plan from './plan.json'
import type { Control } from './control'

const PO = plan.portals
const FRONT = PO.z + 0.35
const HALF = plan.slider.half

function sign(name: string, industry: string, accent: string) {
  const [w, h] = PO.sign.size as [number, number]
  const c = canvasTexture(1024, Math.round((1024 * h) / w))
  const draw = () => {
    const { g, height } = c
    g.clearRect(0, 0, 1024, height)
    g.fillStyle = '#0d0b0a'
    g.fillRect(0, 0, 1024, height)
    g.textAlign = 'center'
    g.textBaseline = 'alphabetic'
    g.fillStyle = '#f4e6c8'
    g.font = `600 ${name.length > 15 ? 66 : 72}px ${DISPLAY}`
    g.fillText(name, 512, height * 0.54, 960)
    g.fillStyle = accent
    g.fillRect(462, height * 0.64, 100, 3)
    g.fillStyle = '#c9bda8'
    g.font = `500 34px ${BODY}`
    g.fillText(industry, 512, height * 0.9, 960)
    c.texture.needsUpdate = true
  }
  draw()
  return { c, draw }
}

/** What is glimpsed through an open door: the dark of the room beyond, its colour far off, and small points of light. */
function beyond(accent: string, seed: number) {
  const c = canvasTexture(512, 716)
  const { g, texture } = c
  g.fillStyle = '#030409'
  g.fillRect(0, 0, 512, 716)
  const glow = g.createRadialGradient(256, 380, 10, 256, 380, 340)
  glow.addColorStop(0, `${accent}66`)
  glow.addColorStop(0.45, `${accent}1c`)
  glow.addColorStop(1, `${accent}00`)
  g.fillStyle = glow
  g.fillRect(0, 0, 512, 716)
  let n = 11 + seed * 97
  const random = () => { n = (n * 16807) % 2147483647; return n / 2147483647 }
  for (let i = 0; i < 150; i++) {
    const x = random() * 512
    const y = random() * 716
    const r = 0.6 + random() ** 3 * 3.2
    const dot = g.createRadialGradient(x, y, 0, x, y, r * 3)
    dot.addColorStop(0, `rgba(255, 246, 230, ${0.35 + random() * 0.6})`)
    dot.addColorStop(1, 'rgba(255, 246, 230, 0)')
    g.fillStyle = dot
    g.fillRect(x - r * 3, y - r * 3, r * 6, r * 6)
  }
  texture.needsUpdate = true
  return texture
}

export function Rooftop({ tier, control, visible, onReady, onDoor }: { tier: LiveTier; control: RefObject<Control>; visible: boolean; onReady: () => void; onDoor: (i: number, how: 'over' | 'out' | 'pick') => void }) {
  const gl = useThree((s) => s.gl)
  const assets = useMemo(() => sceneAssets('rooftop', tier), [tier])
  const model = useGLTF(assets.model, false)
  const maps = useTexture(assets.maps)
  const sky = useTexture(skyUrl(tier))

  const built = useMemo(() => {
    sky.mapping = THREE.EquirectangularReflectionMapping
    sky.colorSpace = THREE.SRGBColorSpace
    sky.needsUpdate = true
    const env = dusk(gl, sky)
    const dressed = dress(model.scene, maps, assets.scales, env.texture, tier, Math.min(tier === 'full' ? 8 : 4, gl.capabilities.getMaxAnisotropy()), { exposure: { floor: 1.85, shell: 2.0, furnish: 2.25 }, floorOpacity: 0.86, foliage: 0.62 })
    // the moving pieces: glass doors slide, door leaves turn about their hinges
    const sliders: { node: THREE.Object3D; side: number; rest: number }[] = []
    const leaves: { pivot: THREE.Group; door: number; side: number }[] = []
    for (const node of [...dressed.root.children]) {
      const { kind, slide, door, side } = node.userData as { kind: string; slide?: number; door?: number; side?: number }
      if (kind === 'slider' && slide !== undefined) sliders.push({ node, side: slide, rest: node.position.x })
      if (kind === 'door' && door !== undefined && side !== undefined) {
        const pivot = new THREE.Group()
        pivot.position.set(PO.x[door]! + (side * PO.width) / 2, 0, PO.z + 0.06)
        dressed.root.add(pivot)
        pivot.updateMatrixWorld(true)
        pivot.attach(node)
        leaves.push({ pivot, door, side })
      }
    }
    dressed.root.traverse((o) => {
      if (['slider', 'door'].includes(String(o.userData.kind)) || o.parent?.userData.kind === 'slider') return
      if (o.parent === dressed.root && !(o instanceof THREE.Group && o.children.some((c) => c.userData.kind === 'door'))) { o.updateMatrix(); o.matrixAutoUpdate = false }
    })
    const signs = PROJECTS.map((p) => sign(p.name, p.industry, p.accent))
    const depths = PROJECTS.map((p, i) => beyond(p.accent, i))
    // the light each doorway throws round its frame when it is looked at
    const rims = PROJECTS.map((p) => new THREE.MeshBasicMaterial({ color: p.accent, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }))
    return { dressed, env, sliders, leaves, signs, rims, depths }
  }, [model, maps, sky, gl, tier, assets])

  useEffect(() => {
    let gone = false
    void Promise.all([document.fonts.load(`600 72px ${DISPLAY}`), document.fonts.load(`500 34px ${BODY}`)]).then(() => { if (!gone) built.signs.forEach((s) => s.draw()) })
    return () => { gone = true }
  }, [built])
  useLayoutEffect(() => () => { built.dressed.dispose(); built.env.dispose(); built.signs.forEach((s) => s.c.texture.dispose()); built.rims.forEach((m) => m.dispose()); built.depths.forEach((t) => t.dispose()) }, [built])
  useEffect(() => { const f = requestAnimationFrame(() => requestAnimationFrame(onReady)); return () => cancelAnimationFrame(f) }, [onReady])

  const scene = useThree((s) => s.scene)
  useLayoutEffect(() => {
    if (!visible) return
    scene.background = sky
    return () => { scene.background = new THREE.Color('#05060b') }
  }, [scene, sky, visible])

  useFrame((_, delta) => {
    if (!visible) return
    const c = control.current!
    const k = 1 - Math.exp(-Math.min(delta, 0.1) * 6)
    for (const t of built.dressed.water) t.offset.y = (t.offset.y + Math.min(delta, 0.1) * 0.018) % 1
    for (const s of built.sliders) s.node.position.x = s.rest + s.side * c.glass * (HALF - 0.12)
    for (const l of built.leaves) {
      const want = c.opening === l.door ? c.open : c.lookingAt === l.door ? 0.045 : 0
      l.pivot.rotation.y += ((l.side < 0 ? 1 : -1) * want * 1.66 - l.pivot.rotation.y) * (c.opening === l.door ? 1 : k)
    }
    built.rims.forEach((m, i) => { m.opacity += ((c.lookingAt === i || c.opening === i ? 0.85 : 0.0) - m.opacity) * k })
  })

  const w = PO.width
  const h = PO.height
  return (
    <group visible={visible}>
      <primitive object={built.dressed.group} />
      {PROJECTS.map((p, i) => (
        <group key={p.id} position={[PO.x[i]!, 0, FRONT]}>
          <mesh position={[0, PO.sign.y, 0.238 - 0.0]}>
            <planeGeometry args={PO.sign.size as [number, number]} />
            <meshBasicMaterial map={built.signs[i]!.c.texture} toneMapped={false} />
          </mesh>
          {[[-w / 2 + 0.055, h / 2, 0.022, h], [w / 2 - 0.055, h / 2, 0.022, h], [0, h - 0.025, w - 0.1, 0.022]].map(([x, y, bw, bh], j) => (
            <mesh key={j} position={[x!, y!, 0.222]} material={built.rims[i]}>
              <planeGeometry args={[bw!, bh!]} />
            </mesh>
          ))}
          <mesh position={[0, h / 2, PO.z - 2.9 - FRONT]}>
            <planeGeometry args={[w, h]} />
            <meshBasicMaterial map={built.depths[i]} toneMapped={false} />
          </mesh>
          {/* what a pointer or a finger touches: the whole doorway and its sign */}
          <mesh
            position={[0, (PO.sign.y + 0.4) / 2, 0.3]}
            onPointerOver={(e) => { if (!visible) return; e.stopPropagation(); onDoor(i, 'over'); document.body.style.cursor = 'pointer' }}
            onPointerOut={() => { onDoor(i, 'out'); document.body.style.cursor = '' }}
            onClick={(e) => { if (!visible || e.delta > 8) return; e.stopPropagation(); onDoor(i, 'pick') }}
          >
            <planeGeometry args={[w + 0.6, PO.sign.y + 0.4]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
