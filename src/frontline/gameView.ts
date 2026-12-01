/**
 * An original concept visualisation of a modern tactical setting, drawn by this website for the monitors in the
 * showroom: an outpost town at golden hour, a road with a convoy, and three cameras (a first-person patrol, a chase
 * view and a slow aerial). It is NOT FRONTLINE footage and the showroom labels it so.
 */
import * as THREE from 'three'

const rand = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const hash = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s) }
function noise(x: number, z: number) {
  const i = Math.floor(x), j = Math.floor(z)
  const u = (x - i) ** 2 * (3 - 2 * (x - i)), v = (z - j) ** 2 * (3 - 2 * (z - j))
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(hash(i, j), hash(i + 1, j), u), THREE.MathUtils.lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v)
}
const ground = (x: number, z: number) => {
  const r = Math.hypot(x, z)
  return THREE.MathUtils.smoothstep(r, 46, 100) * (4 + noise(x * 0.04 + 3, z * 0.04) * 22)
}
/** The road: a loose ring round the town. */
const ROAD = (a: number, into = new THREE.Vector3()) => {
  const r = 31 + Math.sin(a * 3 + 0.4) * 2.2 + Math.cos(a * 2) * 1.4
  return into.set(Math.cos(a) * r, 0.05, Math.sin(a) * r)
}

export interface GameView {
  scene: THREE.Scene
  cameras: THREE.PerspectiveCamera[]
  update: (t: number) => void
  dispose: () => void
}

export function createGameView(small: boolean): GameView {
  const scene = new THREE.Scene()
  const dusk = new THREE.Color('#e3b58a')
  scene.background = new THREE.Color('#9fb0c2')
  scene.fog = new THREE.FogExp2(dusk, 0.0105)
  const owned: { dispose: () => void }[] = []
  const keep = <T extends { dispose: () => void }>(x: T) => { owned.push(x); return x }
  const mat = (color: string, roughness = 0.9, extra: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...extra }))
  const add = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = scene, shadow = true) => {
    const mesh = new THREE.Mesh(keep(g), m)
    mesh.castShadow = shadow
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  const random = rand(11)

  // sky and light, low sun
  const sky = keep(new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'varying vec3 d; void main(){ vec3 low = vec3(0.93,0.70,0.50); vec3 mid = vec3(0.62,0.70,0.80); vec3 top = vec3(0.22,0.34,0.55); float h = clamp(d.y,0.0,1.0); vec3 c = mix(low, mid, smoothstep(0.0,0.25,h)); c = mix(c, top, smoothstep(0.2,0.9,h)); float s = max(dot(d, normalize(vec3(-0.6,0.18,-0.5))),0.0); c += vec3(1.0,0.7,0.4) * (pow(s,24.0)*0.55 + pow(s,400.0)); gl_FragColor = vec4(c,1.0); }',
  }))
  const dome = add(new THREE.SphereGeometry(400, 24, 12), sky, scene, false)
  dome.receiveShadow = false
  dome.frustumCulled = false
  const sun = new THREE.DirectionalLight('#ffc48a', 3.2)
  sun.position.set(-60, 26, -50)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048)
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 190 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.06
  scene.add(sun, new THREE.HemisphereLight('#9db7d8', '#6a5844', 1.25))

  // terrain
  const land = new THREE.PlaneGeometry(260, 260, small ? 80 : 120, small ? 80 : 120)
  land.rotateX(-Math.PI / 2)
  const p = land.attributes.position as THREE.BufferAttribute
  const tint = new Float32Array(p.count * 3)
  const dry = new THREE.Color('#8b8460'), green = new THREE.Color('#5f6a3e'), dirt = new THREE.Color('#9a8468'), c = new THREE.Color()
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = ground(x, z)
    p.setY(i, y)
    c.copy(dry).lerp(green, THREE.MathUtils.smoothstep(noise(x * 0.07, z * 0.07), 0.35, 0.75)).lerp(dirt, THREE.MathUtils.smoothstep(noise(x * 0.2 + 9, z * 0.2), 0.55, 0.9) * 0.6)
    c.multiplyScalar(0.88 + noise(x, z) * 0.24)
    tint.set([c.r, c.g, c.b], i * 3)
  }
  land.setAttribute('color', new THREE.BufferAttribute(tint, 3))
  land.computeVertexNormals()
  add(land, mat('#fff', 1, { vertexColors: true }), scene, false)

  // road with a crossing street
  {
    const n = 200, verts: number[] = [], idx: number[] = [], a = new THREE.Vector3(), b = new THREE.Vector3()
    for (let i = 0; i <= n; i++) {
      ROAD((i / n) * Math.PI * 2, a); ROAD(((i + 1) / n) * Math.PI * 2, b)
      const side = b.sub(a).normalize().cross(THREE.Object3D.DEFAULT_UP).multiplyScalar(3.1)
      verts.push(a.x + side.x, 0.04, a.z + side.z, a.x - side.x, 0.04, a.z - side.z)
      if (i < n) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); g.setIndex(idx); g.computeVertexNormals()
    add(g, mat('#3d3c3b', 0.95, { side: THREE.DoubleSide }), scene, false)
    for (const [x0, z0, x1, z1] of [[-31, 0, 31, 0], [0, -31, 0, 31]]) {
      const len = Math.hypot(x1 - x0, z1 - z0)
      const m = add(new THREE.PlaneGeometry(len, 5.2), mat('#42403e', 0.95, { side: THREE.DoubleSide }), scene, false)
      m.rotation.x = -Math.PI / 2; m.rotation.z = Math.atan2(z1 - z0, x1 - x0) * (x1 === x0 ? 1 : 1); m.position.set((x0 + x1) / 2, 0.06, (z0 + z1) / 2)
      if (x1 === x0) m.rotation.z = Math.PI / 2
    }
  }

  // buildings: concrete blocks with flat roofs, a few taller, windows and rooftop plant
  const walls = ['#b9ae9a', '#a79d8b', '#c4b8a0', '#968d7f'].map((k) => mat(k))
  const roofs = mat('#6b665f')
  const glass = mat('#1b2630', 0.2, { metalness: 0.6 })
  const sites: [number, number, number, number, number, number][] = []
  for (let i = 0; i < (small ? 34 : 54); i++) {
    const a = random() * Math.PI * 2, r = 4 + random() * 22
    const x = Math.cos(a) * r, z = Math.sin(a) * r
    // keep the two streets clear
    if (Math.abs(x) < 4.6 || Math.abs(z) < 4.6) continue
    if (sites.some(([sx, sz, sw, sd]) => Math.abs(sx - x) < (sw + 7) / 2 && Math.abs(sz - z) < (sd + 7) / 2)) continue
    sites.push([x, z, 5 + random() * 5, 5 + random() * 5, random() < 0.28 ? 9 + random() * 6 : 3.4 + random() * 2.4, random() * 0.5 - 0.25])
  }
  const windowGeo = keep(new THREE.BoxGeometry(1.0, 1.3, 0.1))
  const windowSpots: THREE.Matrix4[] = []
  const o = new THREE.Object3D()
  for (const [x, z, w, d, h, turn] of sites) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = turn; scene.add(g)
    add(new THREE.BoxGeometry(w, h, d), walls[Math.floor(random() * walls.length)]!, g).position.y = h / 2
    add(new THREE.BoxGeometry(w + 0.4, 0.3, d + 0.4), roofs, g).position.y = h + 0.15
    if (random() < 0.7) add(new THREE.BoxGeometry(1.6, 1.0, 1.2), roofs, g).position.set(w * 0.2, h + 0.8, 0)
    const floors = Math.max(1, Math.floor(h / 3.2))
    for (let f = 0; f < floors; f++) for (let k = 0; k < Math.floor(w / 2.4); k++) for (const side of [1, -1]) {
      o.position.set(-w / 2 + 1.4 + k * 2.4, 1.5 + f * 3.1, (side * d) / 2); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.updateMatrix()
      windowSpots.push(g.matrix.clone().multiply(o.matrix).premultiply(new THREE.Matrix4()))
    }
    g.updateMatrix()
    // the window matrices were taken before the group's own matrix existed: redo them in world space
  }
  {
    const wins = new THREE.InstancedMesh(windowGeo, glass, windowSpots.length)
    let n = 0
    for (const [x, z, w, d, h, turn] of sites) {
      const base = new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, 0)), new THREE.Vector3(1, 1, 1))
      const floors = Math.max(1, Math.floor(h / 3.2))
      for (let f = 0; f < floors; f++) for (let k = 0; k < Math.floor(w / 2.4); k++) for (const side of [1, -1]) {
        o.position.set(-w / 2 + 1.4 + k * 2.4, 1.5 + f * 3.1, (side * d) / 2); o.rotation.set(0, 0, 0); o.updateMatrix()
        wins.setMatrixAt(n++, base.clone().multiply(o.matrix))
      }
    }
    wins.count = n
    scene.add(wins)
  }
  // low walls, sandbag lines and crates along the streets
  const sand = mat('#a89874')
  for (let i = 0; i < 14; i++) {
    const side = i % 2 ? 1 : -1, along = -26 + i * 4
    add(new THREE.BoxGeometry(2.6, 0.8, 0.8), sand).position.set(along, 0.4, side * 3.6)
    add(new THREE.BoxGeometry(2.6, 0.8, 0.8), sand).position.set(side * 3.6, 0.4, along)
  }
  // trees and scrub
  {
    const count = small ? 300 : 700
    const crown = keep(new THREE.IcosahedronGeometry(1, 0))
    const trees = new THREE.InstancedMesh(crown, mat('#5c6a3a', 1, { flatShading: true }), count)
    const trunks = new THREE.InstancedMesh(keep(new THREE.CylinderGeometry(0.12, 0.18, 2, 5).translate(0, 1, 0)), mat('#4a3a2a'), count)
    trees.castShadow = true
    let n = 0
    while (n < count) {
      const a = random() * 6.283, r = random() < 0.12 ? 12 + random() * 20 : 38 + random() * 70
      const x = Math.cos(a) * r, z = Math.sin(a) * r
      if (r < 38 && (Math.abs(x) < 6 || Math.abs(z) < 6 || sites.some(([sx, sz, sw, sd]) => Math.abs(sx - x) < sw / 2 + 2 && Math.abs(sz - z) < sd / 2 + 2))) continue
      if (Math.abs(Math.hypot(x, z) - 31) < 5) continue
      const s = 1.2 + random() * 1.6
      o.position.set(x, ground(x, z), z); o.scale.set(s, s * 1.3, s); o.rotation.set(0, random() * 6, 0); o.updateMatrix()
      trunks.setMatrixAt(n, o.matrix)
      o.position.y += 1.8 * s; o.updateMatrix()
      trees.setMatrixAt(n, o.matrix)
      trees.setColorAt(n, c.setHSL(0.24 + random() * 0.08, 0.3, 0.2 + random() * 0.1))
      n++
    }
    scene.add(trees, trunks)
  }

  // vehicles: a cargo truck and an armoured carrier, tan and olive
  const tyre = mat('#141414', 0.9), olive = mat('#5a604a', 0.6, { metalness: 0.2 }), tan = mat('#a08d68', 0.6, { metalness: 0.2 }), dark = mat('#2a2c2a', 0.6, { metalness: 0.4 })
  const truck = (paint: THREE.Material) => {
    const g = new THREE.Group()
    add(new THREE.BoxGeometry(4.2, 0.5, 2.2), dark, g).position.y = 0.95
    add(new THREE.BoxGeometry(1.5, 1.5, 2.1), paint, g).position.set(1.5, 1.85, 0)
    add(new THREE.BoxGeometry(0.1, 0.7, 1.8), glass, g, false).position.set(2.28, 2.15, 0)
    add(new THREE.BoxGeometry(2.7, 1.7, 2.2), paint, g).position.set(-0.75, 2.0, 0)
    for (const x of [-1.5, 0, 1.6]) for (const z of [-1.05, 1.05]) { const w = add(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 14).rotateX(Math.PI / 2), tyre, g); w.position.set(x, 0.55, z) }
    scene.add(g); return g
  }
  const carrier = () => {
    const g = new THREE.Group()
    add(new THREE.BoxGeometry(4.6, 1.3, 2.4), tan, g).position.y = 1.1
    const top = add(new THREE.BoxGeometry(2.6, 0.6, 2.2), tan, g); top.position.set(-0.4, 2.0, 0)
    add(new THREE.CylinderGeometry(0.55, 0.65, 0.5, 14), dark, g).position.set(-0.2, 2.5, 0)
    add(new THREE.CylinderGeometry(0.07, 0.07, 1.8, 8).rotateZ(Math.PI / 2), dark, g).position.set(0.9, 2.55, 0)
    for (const x of [-1.6, -0.55, 0.55, 1.6]) for (const z of [-1.25, 1.25]) { const w = add(new THREE.CylinderGeometry(0.58, 0.58, 0.45, 14).rotateX(Math.PI / 2), tyre, g); w.position.set(x, 0.6, z) }
    scene.add(g); return g
  }
  const convoy = [truck(olive), carrier(), truck(tan)]
  const aheadA = [0.2, 0.28, 0.36]

  // first-person rifle silhouette, so the patrol camera reads as a tactical view
  const rifle = new THREE.Group()
  add(new THREE.BoxGeometry(0.1, 0.12, 0.7), dark, rifle, false).position.set(0.22, -0.26, -0.5)
  add(new THREE.BoxGeometry(0.05, 0.05, 0.5), dark, rifle, false).position.set(0.22, -0.23, -1.05)
  add(new THREE.BoxGeometry(0.09, 0.2, 0.1), dark, rifle, false).position.set(0.22, -0.4, -0.35)

  const cameras = [0, 1, 2].map(() => new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 500))
  cameras[0]!.add(rifle)
  scene.add(cameras[0]!)
  const q = new THREE.Vector3(), r2 = new THREE.Vector3()
  const update = (t: number) => {
    convoy.forEach((v, i) => {
      const a = t * 0.045 + aheadA[i]! * 6.283
      ROAD(a, q); ROAD(a + 0.02, r2)
      v.position.set(q.x, 0, q.z); v.rotation.y = Math.atan2(-(r2.z - q.z), r2.x - q.x)
    })
    // 0: on foot along the road behind the convoy, a slow stride
    const a0 = t * 0.045 + 0.05 * 6.283
    ROAD(a0, q); ROAD(a0 + 0.05, r2)
    cameras[0]!.position.set(q.x + Math.sin(t * 1.9) * 0.03, 1.7 + Math.abs(Math.sin(t * 3.8)) * 0.035, q.z)
    cameras[0]!.lookAt(r2.x, 1.9 + Math.sin(t * 0.5) * 0.15, r2.z)
    // 1: behind the carrier
    const a1 = t * 0.045 + (aheadA[1]! - 0.012) * 6.283
    ROAD(a1, q); ROAD(a1 + 0.03, r2)
    cameras[1]!.position.set(q.x, 3.8, q.z); cameras[1]!.lookAt(r2.x, 1.5, r2.z)
    // 2: aerial over the town
    const k = t * 0.05
    cameras[2]!.position.set(Math.cos(k) * 26, 20 + Math.sin(t * 0.3) * 2, Math.sin(k) * 26); cameras[2]!.lookAt(0, 2, 0)
  }
  update(0)
  return { scene, cameras, update, dispose: () => owned.forEach((x) => x.dispose()) }
}
