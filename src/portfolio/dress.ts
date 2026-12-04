/**
 * Dresses an exported scene in materials that cost little: the rooms, floors and furniture carry their light as a baked
 * picture over their own colours; metals and glass reflect their surroundings; fittings glow; planting carries its own
 * colour. On computers the polished floor lets a mirrored copy of the architecture show through.
 */
import * as THREE from 'three'
import type { LiveTier } from '@/atrium/lib/capability'
import { KINDS } from './assets'

export interface Look {
  exposure: Record<string, number>
  /** How much the floor hides its reflection (1 hides it). */
  floorOpacity: number
  foliage: number
}

type Std = THREE.MeshStandardMaterial
const isMesh = (o: THREE.Object3D): o is THREE.Mesh => (o as THREE.Mesh).isMesh
const TINT: [RegExp, number][] = [[/^(leather_black|black_metal|velvet_ink)$/, 1.5], [/^(travertine|travertine_floor)$/, 0.94]]

export interface Dressed {
  group: THREE.Group
  root: THREE.Object3D
  /** Light pictures' materials, so a room can be brought up out of the dark. */
  lit: { material: THREE.MeshBasicMaterial; full: number }[]
  glows: { material: THREE.MeshBasicMaterial; full: THREE.Color }[]
  /** The water's ripple pictures, to be drifted. */
  water: THREE.Texture[]
  dispose: () => void
}

export function dress(scene: THREE.Object3D, maps: THREE.Texture[], scales: number[], env: THREE.Texture, tier: LiveTier, anisotropy: number, look: Look): Dressed {
  const lightmaps = new Map<string, { map: THREE.Texture; scale: number }>()
  KINDS.forEach((k, i) => {
    const t = maps[i]!
    t.flipY = false
    t.channel = 1
    t.colorSpace = THREE.SRGBColorSpace
    t.needsUpdate = true
    lightmaps.set(k, { map: t, scale: scales[i]! })
  })
  const root = scene.clone(true)
  const made: THREE.Material[] = []
  const cache = new Map<string, THREE.Material>()
  const lit: Dressed['lit'] = []
  const glows: Dressed['glows'] = []
  const water: THREE.Texture[] = []

  const make = (source: Std, kind: string, mesh: THREE.Mesh): THREE.Material => {
    const glassy = kind === 'glass' || (kind === 'slider' && /glass/.test(source.name))
    if (source.map) source.map.anisotropy = anisotropy
    if (kind === 'glow') {
      const strength = Math.min(2.4, Math.max(0.25, source.emissiveIntensity * 0.42))
      const material = new THREE.MeshBasicMaterial({ map: source.emissiveMap, color: (source.emissiveMap ? new THREE.Color(1, 1, 1) : source.emissive.clone()).multiplyScalar(source.emissiveMap ? Math.min(1.25, strength) : strength) })
      glows.push({ material, full: material.color.clone() })
      return material
    }
    if (glassy) return new THREE.MeshStandardMaterial({ color: '#cfdde2', metalness: 0, roughness: 0.05, transparent: true, opacity: 0.11, envMap: env, envMapIntensity: 1.7, depthWrite: false, side: THREE.DoubleSide })
    if (kind === 'water') {
      // still water with the faintest movement: it shows the evening sky back
      const normal = ripples()
      water.push(normal)
      return new THREE.MeshStandardMaterial({ color: '#6e9aa6', metalness: 0.96, roughness: 0.07, envMap: env, envMapIntensity: 1.35, transparent: true, opacity: 0.9, normalMap: normal, normalScale: new THREE.Vector2(0.075, 0.075) })
    }
    if (kind === 'foliage') return new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(look.foliage, look.foliage, look.foliage), side: THREE.DoubleSide })
    if (kind === 'metal' || (kind === 'slider' && source.metalness > 0.5) || (kind === 'door' && source.metalness > 0.5)) {
      return new THREE.MeshStandardMaterial({ color: source.color, metalness: 1, roughness: Math.max(0.24, source.roughness), envMap: env, envMapIntensity: 1.35, emissive: source.color, emissiveIntensity: 0.05 })
    }
    if (kind === 'door') return new THREE.MeshStandardMaterial({ map: source.map, color: source.color, roughness: 0.42, metalness: 0, envMap: env, envMapIntensity: 0.9, emissive: '#ffffff', emissiveMap: source.map, emissiveIntensity: 0.34 })
    const light = lightmaps.get(kind)
    const basic = new THREE.MeshBasicMaterial({ map: source.map, color: source.color.clone(), lightMap: light?.map ?? null, lightMapIntensity: Math.PI * (light?.scale ?? 1) * (look.exposure[kind] ?? 2) })
    // leaves cut out of their picture
    if (source.alphaTest > 0 || source.transparent) { basic.alphaTest = 0.45; basic.side = THREE.DoubleSide }
    if (mesh.geometry.attributes.color) basic.vertexColors = true
    const tint = TINT.find(([name]) => name.test(source.name))
    if (tint) basic.color.multiplyScalar(tint[1])
    if (kind === 'floor' && tier === 'full' && look.floorOpacity < 1) { basic.transparent = true; basic.opacity = look.floorOpacity }
    lit.push({ material: basic, full: basic.lightMapIntensity })
    return basic
  }

  for (const node of [...root.children]) {
    const kind = String(node.userData.group ?? '').split('.')[1] ?? ''
    node.userData.kind = kind
    node.traverse((o) => {
      if (!isMesh(o)) return
      const source = o.material as Std
      const key = `${kind}:${source.uuid}`
      let next = cache.get(key)
      if (!next) {
        next = make(source, kind, o)
        next.name = source.name
        cache.set(key, next)
        made.push(next)
      }
      o.material = next
      if (kind === 'floor') o.renderOrder = 1
      if (kind === 'water') o.renderOrder = 3
      if (kind === 'glass' || next.name.includes('glass')) o.renderOrder = 4
    })
  }
  const group = new THREE.Group()
  group.add(root)
  if (tier === 'full' && look.floorOpacity < 1) {
    // only what is cheap and reads in a polished floor: walls, metalwork and the lights
    const mirror = new THREE.Group()
    mirror.scale.y = -1
    // the reflection exists only beneath the floor: anything built below the floor (the slab's edge) would otherwise be
    // mirrored up into the room
    const under = [new THREE.Plane(new THREE.Vector3(0, -1, 0), -0.004)]
    const twins = new Map<THREE.Material, THREE.Material>()
    for (const node of root.children) {
      if (!/^(shell|metal|glow)$/.test(String(node.userData.kind))) continue
      const copy = node.clone(true)
      copy.traverse((o) => {
        if (!isMesh(o)) return
        const source = o.material as THREE.Material
        let twin = twins.get(source)
        if (!twin) {
          twin = source.clone()
          twin.clippingPlanes = under
          twins.set(source, twin)
          made.push(twin)
          // a reflection brightens and dims with what it reflects
          const light = lit.find((l) => l.material === source)
          if (light) lit.push({ material: twin as THREE.MeshBasicMaterial, full: light.full })
          const lamp = glows.find((g) => g.material === source)
          if (lamp) glows.push({ material: twin as THREE.MeshBasicMaterial, full: lamp.full })
        }
        o.material = twin
      })
      mirror.add(copy)
    }
    group.add(mirror)
  }
  return { group, root, lit, glows, water, dispose: () => { made.forEach((m) => m.dispose()); water.forEach((t) => t.dispose()) } }
}

/** A tiling picture of small, slow ripples, as a surface direction. */
function ripples() {
  const n = 128
  const data = new Uint8Array(n * n * 4)
  const height = (x: number, y: number) => {
    const a = (x / n) * Math.PI * 2
    const b = (y / n) * Math.PI * 2
    return Math.sin(3 * a + 2 * b) + 0.7 * Math.sin(5 * b - 2 * a + 1.3) + 0.4 * Math.sin(9 * a + 7 * b + 0.4)
  }
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const v = new THREE.Vector3(height(x - 1, y) - height(x + 1, y), height(x, y - 1) - height(x, y + 1), 1.6).normalize()
      data.set([v.x * 127 + 128, v.y * 127 + 128, v.z * 127 + 128, 255], (y * n + x) * 4)
    }
  }
  const t = new THREE.DataTexture(data, n, n)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.repeat.set(1.35, 1.35)
  t.needsUpdate = true
  return t
}

/** What the terrace's metals, glass and water see: the evening sky, with the warm light of the terrace low around it. */
export function dusk(gl: THREE.WebGLRenderer, sky: THREE.Texture) {
  const scene = new THREE.Scene()
  const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide, color: new THREE.Color(1.35, 1.35, 1.45) }))
  dome.scale.x = -1
  scene.add(dome)
  for (const [x, z] of [[-14, 0], [14, 0], [0, -14], [0, 14]] as const) {
    const card = new THREE.Mesh(new THREE.PlaneGeometry(18, 3.4), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffbe7d').multiplyScalar(2.3), side: THREE.DoubleSide }))
    card.position.set(x, 0.4, z)
    card.lookAt(0, 1.2, 0)
    scene.add(card)
  }
  const pmrem = new THREE.PMREMGenerator(gl)
  const target = pmrem.fromScene(scene, 0.02, 0.1, 100)
  pmrem.dispose()
  scene.traverse((o) => {
    if (isMesh(o)) { o.geometry.dispose(); (o.material as THREE.Material).dispose() }
  })
  return target
}

/** Surroundings for a room's metals and glass: soft strips overhead and washes of the room's own colour. */
export function studio(gl: THREE.WebGLRenderer, accent: string) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#0a0c12')
  const card = (colour: string, strength: number, w: number, h: number, pos: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(strength), side: THREE.DoubleSide }))
    m.position.set(...pos)
    m.lookAt(0, 0, 0)
    scene.add(m)
  }
  card('#fff2e2', 3.6, 10, 1.0, [0, 6, 1])
  card('#fff2e2', 2.6, 10, 1.0, [0, 6, -6])
  card(accent, 1.7, 12, 1.6, [0, 1.2, -9])
  card('#ffd6a8', 1.2, 8, 2.0, [0, 2, 9])
  card(accent, 1.1, 1.0, 6, [-9, 1, 0])
  card(accent, 1.1, 1.0, 6, [9, 1, 0])
  const pmrem = new THREE.PMREMGenerator(gl)
  const target = pmrem.fromScene(scene, 0.03)
  pmrem.dispose()
  scene.traverse((o) => {
    if (isMesh(o)) { o.geometry.dispose(); (o.material as THREE.Material).dispose() }
  })
  return target
}
