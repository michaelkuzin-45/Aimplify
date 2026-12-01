import { useLayoutEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { areas, areaVisible, atriumAssets, plan, type Area, type Part } from '../assets'
import type { LiveTier } from '../lib/capability'
import { at, ramp } from '../story'
import type { Shared } from '../shared'
import { polish, type Rooms } from './rooms'

type Std = THREE.MeshStandardMaterial
const isMesh = (o: THREE.Object3D): o is THREE.Mesh => (o as THREE.Mesh).isMesh

/** Overall brightness of each area as drawn. */
const EXPOSURE: Record<string, number> = { atrium: 2.4, upper: 2.35, gallery: 1.62, passage: 2.2, rotunda: 2.2, systems: 2.25, games: 2.6, suite: 2.5 }
/** How much of what is below shows through each polished floor (lower reflects more). */
const FLOOR_OPACITY: Record<string, number> = { atrium: 0.76, gallery: 0.86, passage: 0.74, rotunda: 0.7, systems: 0.78, games: 0.9, suite: 0.8 }
/** Lifts the darkest finishes out of the black. */
const LIFT: [RegExp, [number, number, number]][] = [
  [/^(marble_floor_night|marble_black)/, [1.3, 1.25, 1.18]],
  [/^marble_lapis/, [1.35, 1.4, 1.5]],
  [/^(ink_|graphite|stage)/, [1.18, 1.16, 1.15]],
  [/^(leather_black|velvet)/, [1.4, 1.4, 1.4]],
]
/** [reflection face-on, strength, blur] by the material's name. */
const SHEEN: [RegExp, number, number, number][] = [
  [/^marble_floor_cream/, 0.025, 0.4, 3],
  [/^marble_floor/, 0.025, 0.55, 1.8],
  [/^marble_black/, 0.05, 0.75, 2],
  [/^marble_cream/, 0.025, 0.45, 3.4],
  [/^travertine_floor/, 0.03, 0.6, 3],
  [/^marble_lapis/, 0.06, 0.9, 1.8],
  [/^stage/, 0.045, 0.8, 2.6],
  [/^(ink_lacquer)/, 0.045, 0.75, 3.4],
  [/^(travertine|walnut)$/, 0.022, 0.55, 4],
]
const MIRRORED = new Set(['atrium', 'gallery', 'passage', 'rotunda', 'systems', 'games', 'suite'])
const REFLECTED = /^(shell|furnish|metal|glow|foliage|letter\d|face\d)$/

/**
 * Turns the exported materials into cheap ones: stone and furnishings are unlit textures multiplied by their baked
 * lightmap (polished ones also reflecting their room), metals reflect, light fittings are bright colour.
 */
function dress(root: THREE.Object3D, lightmaps: Map<string, { map: THREE.Texture; scale: number }>, rooms: Rooms, tier: LiveTier, anisotropy: number) {
  const made: THREE.Material[] = []
  for (const node of root.children) {
    const group = String(node.userData.group ?? '')
    const [area = '', kind = ''] = group.split('.')
    const room = rooms.get(area)
    const cache = new Map<THREE.Material, THREE.Material>()
    node.traverse((o) => {
      if (!isMesh(o)) return
      const source = o.material as Std
      let next = cache.get(source)
      if (!next) {
        for (const t of [source.map, source.emissiveMap]) if (t) t.anisotropy = anisotropy
        if (kind === 'glow' || kind.startsWith('face')) {
          next = source.emissiveMap
            ? new THREE.MeshBasicMaterial({ map: source.emissiveMap, color: new THREE.Color(1.25, 1.12, 0.98) })
            : new THREE.MeshBasicMaterial({ color: source.emissive.clone().multiplyScalar(Math.min(2.6, source.emissiveIntensity * 0.9)) })
        } else if (/^glass/.test(source.name)) {
          const glass = new THREE.MeshStandardMaterial({ color: '#cbb596', metalness: 0, roughness: 0.03, transparent: true, opacity: 0.11, envMap: rooms.blank, envMapIntensity: 2.2, depthWrite: false, side: THREE.DoubleSide })
          room.metals.add(glass)
          next = glass
        } else if (kind === 'foliage') {
          next = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(0.8, 0.88, 0.8), side: THREE.DoubleSide })
        } else if (source.metalness > 0.5) {
          const dark = source.name === 'black_metal'
          const metal = new THREE.MeshStandardMaterial({ color: source.color, metalness: 1, roughness: source.roughness, envMap: rooms.blank, envMapIntensity: dark ? 2.2 : 1.5 })
          // the lettering carries a little light of its own, or it vanishes against the marble
          if (area === 'upper' && source.name === 'champagne') metal.emissive.copy(source.color).multiplyScalar(0.05)
          if (kind.startsWith('letter')) {
            metal.envMapIntensity = 3.4
            metal.emissive.set('#3a120c')
          }
          room.metals.add(metal)
          next = metal
        } else {
          const light = lightmaps.get(group)
          const basic = new THREE.MeshBasicMaterial({ map: source.map, color: source.color.clone(), lightMap: light?.map ?? null, lightMapIntensity: Math.PI * (light?.scale ?? 1) * (EXPOSURE[area] ?? 2) })
          const lift = LIFT.find(([name]) => name.test(source.name))
          if (lift) basic.color.multiply(new THREE.Color(...lift[1]))
          const sheen = SHEEN.find(([name]) => name.test(source.name))
          if (sheen && sheen[2] > 0) polish(basic, room, sheen[1], sheen[2], sheen[3])
          if (kind === 'floor' && MIRRORED.has(area) && tier === 'full') {
            basic.transparent = true
            basic.opacity = FLOOR_OPACITY[area] ?? 0.82
          }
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
  }
  return () => made.forEach((m) => m.dispose())
}

const LETTERS = 9

/** The whole building, its reflection in the polished floors, and the FRONTLINE title that rises in the games chamber. */
export function Building({ tier, shared, rooms, part = 'walk' }: { tier: LiveTier; shared: Shared; rooms: Rooms; part?: Part }) {
  const gl = useThree((s) => s.gl)
  const assets = useMemo(() => atriumAssets(tier, part), [tier, part])
  const model = useGLTF(assets.model, false)
  const textures = useTexture(assets.maps.map((m) => m.url))

  const built = useMemo(() => {
    const anisotropy = Math.min(tier === 'full' ? 8 : 4, gl.capabilities.getMaxAnisotropy())
    const lightmaps = new Map(
      assets.maps.map((m, i) => {
        const t = textures[i]!
        t.flipY = false
        t.channel = 1
        t.colorSpace = THREE.SRGBColorSpace
        t.needsUpdate = true
        return [m.group, { map: t, scale: m.scale }]
      }),
    )
    const root = model.scene.clone(true)
    const dispose = dress(root, lightmaps, rooms, tier, anisotropy)
    const mirror = new THREE.Group()
    const reflections = new Map<string, THREE.Group>()
    const under = (area: string) => {
      let g = reflections.get(area)
      if (!g) {
        g = new THREE.Group()
        g.scale.y = -1
        g.position.y = 2 * areas[area as Area].floor
        reflections.set(area, g)
        mirror.add(g)
      }
      return g
    }
    // `above` marks a reflection: it lies under its floor, so it is only drawn for a camera above that floor
    const byArea: { node: THREE.Object3D; area: string; above?: number }[] = []
    // reflections are not part of the rooms, so they stay out of the pictures the rooms are photographed in
    mirror.userData.unreflected = true
    // a packed model keeps each letter's size and place in its node, so both are remembered, never overwritten
    const letters: { node: THREE.Object3D; index: number; rest: THREE.Vector3; size: THREE.Vector3 }[] = []
    for (const node of [...root.children]) {
      const [area = '', kind = ''] = String(node.userData.group ?? '').split('.')
      byArea.push({ node, area })
      const letter = /^(?:letter|face)(\d)$/.exec(kind)
      if (letter) letters.push({ node, index: Number(letter[1]), rest: node.position.clone(), size: node.scale.clone() })
      else {
        node.matrixAutoUpdate = false
        node.updateMatrix()
      }
      // the upper floors are seen in the atrium's floor too
      const floor = area === 'upper' ? 'atrium' : area
      // drawn twice only where it shows: of the upper floors the walls and lights, and no planting in the great floor
      const faint = (area === 'upper' && !/^(shell|glow)$/.test(kind)) || (area === 'atrium' && kind === 'foliage')
      if (tier === 'full' && MIRRORED.has(floor) && REFLECTED.test(kind) && !faint) {
        const twin = node.clone(true)
        under(floor).add(twin)
        byArea.push({ node: twin, area, above: areas[floor as Area].floor })
        if (letter) letters.push({ node: twin, index: Number(letter[1]), rest: twin.position.clone(), size: twin.scale.clone() })
      }
    }
    return { root, mirror, byArea, letters, dispose }
  }, [model, textures, rooms, gl, tier, assets])
  useLayoutEffect(() => built.dispose, [built])

  useFrame(({ camera, size }) => {
    const { x, y, z } = camera.position
    // only the parts of the building that can be seen from here are drawn
    // a phone draws the furnished upper floors only while the visitor is up among them
    const upstairs = !shared.phone || (shared.shown > 0.4 && shared.shown < 2.7)
    for (const { node, area, above } of built.byArea) node.visible = (above === undefined || y > above + 0.3) && areaVisible(area, x, y, z) && (upstairs || !(area === 'upper' && /(furnish|foliage)$/.test(String(node.userData.group))))
    // the title comes up out of the stage one letter after another as the visitor arrives
    const arrive = ramp(shared.shown, at('games') - 0.62, at('games') - 0.02)
    for (const l of built.letters) {
      const k = Math.min(1, Math.max(0, arrive * (1 + LETTERS * 0.14) - l.index * 0.14))
      const eased = 1 - Math.pow(1 - k, 3)
      // until it starts to rise a letter is under the stage, which is also the ceiling of the room below
      if (k <= 0) l.node.visible = false
      // on a phone held upright the whole word is set smaller, about its own middle, so it fits across the screen
      const small = shared.phone && size.width < size.height * 0.9 ? 0.56 : 1
      const { y: base, z: back } = plan.games.title
      const middle = base + 0.5
      l.node.scale.copy(l.size).multiplyScalar(small)
      l.node.position.set(l.rest.x * small, middle + (l.rest.y - middle) * small - (1 - eased) * (plan.games.title.size + 0.55), back + (l.rest.z - back) * small)
    }
  })

  return (
    <>
      <primitive object={built.root} />
      <primitive object={built.mirror} />
    </>
  )
}
