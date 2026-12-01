/**
 * The technology demonstration: a small valley village drawn and simulated in the browser. Terrain and forest are
 * generated, light moves with the hour, vehicles and a drone follow their routes, people walk and run from blasts,
 * and the brickwork is real rigid-body physics (Rapier). It is AimPlify's own scene, not part of any game.
 */
import RAPIER from '@dimforge/rapier3d-compat'
import * as THREE from 'three'

export type View = 'overview' | 'drone' | 'road'

export interface Settings {
  view: View
  hour: number
  /** 0 clear … 1 thick. */
  fog: number
  /** 0 still … 1 gusting. */
  wind: number
  running: boolean
}

export interface World {
  settings: Settings
  /** Sets off a charge: at a chosen point, or against whichever structure is still standing. */
  blast: (at?: THREE.Vector3) => void
  drop: () => void
  reset: () => void
  turn: (az: number, el: number, zoom: number) => void
  dispose: () => void
}

export interface Report { fps: number; moving: number; total: number }

const rand = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

function noise(x: number, z: number) {
  const hash = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s) }
  const i = Math.floor(x)
  const j = Math.floor(z)
  const u = (x - i) ** 2 * (3 - 2 * (x - i))
  const v = (z - j) ** 2 * (3 - 2 * (z - j))
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(hash(i, j), hash(i + 1, j), u), THREE.MathUtils.lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v)
}

/** The valley floor is level; hills rise round it. */
export function height(x: number, z: number) {
  const r = Math.hypot(x, z)
  const rise = THREE.MathUtils.smoothstep(r, 33, 78)
  return rise * (3 + noise(x * 0.045 + 9, z * 0.045) * 15 + noise(x * 0.13, z * 0.13 + 4) * 4)
}

/** The road's centre line, a loose ring round the village. */
const roadAt = (a: number, into = new THREE.Vector3()) => {
  const r = 24.5 + Math.sin(a * 3 + 0.6) * 1.7 + Math.cos(a * 2) * 1.1
  return into.set(Math.cos(a) * r, 0.04, Math.sin(a) * r)
}

/** [hour, sky top, horizon, sun colour, sun strength, sky light] */
const HOURS: [number, string, string, string, number, number][] = [
  [5, '#0c1226', '#33344f', '#8a9ad0', 0.35, 0.3],
  [7, '#42618f', '#e5a778', '#ffb070', 1.9, 0.6],
  [12, '#4f86c4', '#bcd3e4', '#fff4e2', 3.1, 1.0],
  [17, '#48699f', '#e8bd8b', '#ffcd8f', 2.5, 0.75],
  [19.5, '#25294d', '#c06a52', '#ff7a45', 1.2, 0.42],
  [22, '#050816', '#151b33', '#7f93d6', 0.4, 0.24],
]

export async function createWorld(canvas: HTMLCanvasElement, small: boolean, report: (r: Report) => void): Promise<World> {
  await RAPIER.init()
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.4 : 1.5))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  const scene = new THREE.Scene()
  const fog = new THREE.FogExp2('#bcd3e4', 0.008)
  scene.fog = fog
  const camera = new THREE.PerspectiveCamera(46, 1, 0.5, 400)
  const settings: Settings = { view: 'overview', hour: 16.5, fog: 0.25, wind: 0.45, running: true }
  const random = rand(20)
  const owned: { dispose: () => void }[] = []
  const keep = <T extends { dispose: () => void }>(x: T) => { owned.push(x); return x }
  const mat = (color: string, roughness = 0.9, extra: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness, ...extra }))
  const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D = scene, shadow = true) => {
    const m = new THREE.Mesh(keep(geometry), material)
    m.castShadow = shadow
    m.receiveShadow = true
    parent.add(m)
    return m
  }

  // ---- light and sky
  const sky = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, glow: { value: new THREE.Color() }, night: { value: 0 } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 top, low, sun, glow; uniform float night; varying vec3 vD;
      float h(vec3 p){ return fract(sin(dot(p, vec3(17.1,113.7,57.3))) * 43758.5453); }
      void main(){ vec3 d = normalize(vD); vec3 c = mix(low, top, pow(clamp(d.y * 1.6, 0.0, 1.0), 0.7));
        float s = max(dot(d, normalize(sun)), 0.0); c += glow * (pow(s, 900.0) * 3.0 + pow(s, 8.0) * 0.22);
        c += vec3(step(0.9975, h(floor(d * 180.0)))) * night * smoothstep(0.05, 0.35, d.y);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const dome = mesh(new THREE.SphereGeometry(300, 32, 16), keep(sky), scene, false)
  dome.receiveShadow = false
  dome.frustumCulled = false
  const sun = new THREE.DirectionalLight('#fff', 3)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048)
  Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 180 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.0005
  sun.shadow.normalBias = 0.05
  const skylight = new THREE.HemisphereLight('#cfe2ff', '#4a4034', 1)
  scene.add(sun, skylight)

  // ---- ground
  const ground = new THREE.PlaneGeometry(190, 190, small ? 96 : 150, small ? 96 : 150)
  ground.rotateX(-Math.PI / 2)
  const spots = ground.attributes.position as THREE.BufferAttribute
  const tints = new Float32Array(spots.count * 3)
  const grass = new THREE.Color('#566236')
  const soil = new THREE.Color('#7b6a4b')
  const rock = new THREE.Color('#6d6a66')
  const c = new THREE.Color()
  for (let i = 0; i < spots.count; i++) {
    const x = spots.getX(i)
    const z = spots.getZ(i)
    const y = height(x, z)
    spots.setY(i, y)
    c.copy(grass).lerp(soil, THREE.MathUtils.smoothstep(noise(x * 0.12, z * 0.12), 0.45, 0.8))
    c.lerp(rock, THREE.MathUtils.smoothstep(y, 12, 19))
    if (Math.hypot(x, z) < 8.5) c.lerp(soil.clone().multiplyScalar(1.15), 0.75)
    c.multiplyScalar(0.9 + noise(x * 0.9, z * 0.9) * 0.22)
    tints.set([c.r, c.g, c.b], i * 3)
  }
  ground.setAttribute('color', new THREE.BufferAttribute(tints, 3))
  ground.computeVertexNormals()
  const land = mesh(ground, mat('#ffffff', 1, { vertexColors: true }), scene, false)

  // the road ribbon
  {
    const n = 220
    const verts: number[] = []
    const index: number[] = []
    const a = new THREE.Vector3()
    const b = new THREE.Vector3()
    for (let i = 0; i <= n; i++) {
      roadAt((i / n) * Math.PI * 2, a)
      roadAt(((i + 1) / n) * Math.PI * 2, b)
      const side = b.sub(a).normalize().cross(THREE.Object3D.DEFAULT_UP).multiplyScalar(1.7)
      verts.push(a.x + side.x, 0.035, a.z + side.z, a.x - side.x, 0.035, a.z - side.z)
      if (i < n) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3))
    g.setIndex(index)
    g.computeVertexNormals()
    mesh(g, mat('#44413d', 0.95, { side: THREE.DoubleSide }), scene, false)
    const dash = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(0.9, 0.01, 0.09)), mat('#c9c0a8'), 56)
    const o = new THREE.Object3D()
    for (let i = 0; i < 56; i++) {
      roadAt((i / 56) * Math.PI * 2, a)
      roadAt((i / 56) * Math.PI * 2 + 0.01, b)
      o.position.copy(a).setY(0.05)
      o.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x)
      o.updateMatrix()
      dash.setMatrixAt(i, o.matrix)
    }
    scene.add(dash)
  }

  // ---- forest, swaying in the wind
  const air = { time: { value: 0 }, wind: { value: 0.45 } }
  const sway = (m: THREE.MeshStandardMaterial) => {
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = air.time
      shader.uniforms.uWind = air.wind
      shader.vertexShader = `uniform float uTime; uniform float uWind;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec2 root = vec2(instanceMatrix[3].x, instanceMatrix[3].z);
        float bend = max(position.y, 0.0); bend *= bend * 0.022;
        float gust = sin(uTime * 1.7 + root.x * 0.17 + root.y * 0.11) + 0.4 * sin(uTime * 4.3 + root.x * 0.6);
        transformed.x += gust * bend * uWind; transformed.z += cos(uTime * 1.3 + root.y * 0.2) * bend * uWind * 0.6;`)
    }
    return m
  }
  {
    const pine = new THREE.BufferGeometry()
    const parts = [[1.5, 2.2, 2.0], [1.15, 2.0, 3.2], [0.75, 1.8, 4.4]].map(([r, h, y]) => new THREE.ConeGeometry(r!, h!, 8).translate(0, y!, 0).toNonIndexed())
    const join = (name: 'position' | 'normal') => new THREE.Float32BufferAttribute(parts.flatMap((p) => Array.from(p.attributes[name]!.array)), 3)
    pine.setAttribute('position', join('position'))
    pine.setAttribute('normal', join('normal'))
    parts.forEach((p) => p.dispose())
    const count = small ? 600 : 1200
    const crownLook = sway(mat('#ffffff', 1, { flatShading: true }))
    const bark = mat('#4a3626')
    const stem = keep(new THREE.CylinderGeometry(0.14, 0.22, 1.6, 6).translate(0, 0.8, 0))
    keep(pine)
    const o = new THREE.Object3D()
    const near: { at: THREE.Matrix4; tint: THREE.Color }[] = []
    const far: typeof near = []
    let made = 0
    while (made < count) {
      const a = random() * Math.PI * 2
      const r = made < count * 0.05 ? 13 + random() * 8 : 28.5 + Math.pow(random(), 0.8) * 60
      const x = Math.cos(a) * r
      const z = Math.sin(a) * r
      if (r < 28 && noise(x * 0.3, z * 0.3) < 0.55) continue
      const s = 0.55 + random() * 0.75
      o.position.set(x, height(x, z) - 0.15, z)
      o.scale.set(s, s * (0.85 + random() * 0.4), s)
      o.rotation.y = random() * 7
      o.updateMatrix()
      ;(r < 39 ? near : far).push({ at: o.matrix.clone(), tint: new THREE.Color().setHSL(0.27 + random() * 0.07, 0.28 + random() * 0.2, 0.14 + random() * 0.1) })
      made++
    }
    // only the trees by the village throw shadows: the sun's picture of them is what costs most
    for (const [trees, shadows] of [[near, true], [far, false]] as const) {
      const crowns = new THREE.InstancedMesh(pine, crownLook, trees.length)
      const trunks = new THREE.InstancedMesh(stem, bark, trees.length)
      trees.forEach((t, i) => { crowns.setMatrixAt(i, t.at); trunks.setMatrixAt(i, t.at); crowns.setColorAt(i, t.tint) })
      crowns.castShadow = trunks.castShadow = shadows
      crowns.receiveShadow = true
      scene.add(crowns, trunks)
    }
    const blades = small ? 1100 : 3200
    const tuft = new THREE.InstancedMesh(keep(new THREE.ConeGeometry(0.09, 0.55, 3).translate(0, 0.27, 0)), sway(mat('#74803f', 1, { flatShading: true })), blades)
    for (let i = 0; i < blades; i++) {
      let x = 0
      let z = 0
      do { const a = random() * Math.PI * 2; const r = 9.5 + random() * 29; x = Math.cos(a) * r; z = Math.sin(a) * r } while (Math.abs(Math.hypot(x, z) - 24.5) < 4.4)
      o.position.set(x, height(x, z), z)
      o.scale.setScalar(0.5 + random())
      o.updateMatrix()
      tuft.setMatrixAt(i, o.matrix)
    }
    tuft.receiveShadow = true
    scene.add(tuft)
  }

  // ---- physics
  const physics = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  physics.createCollider(RAPIER.ColliderDesc.cuboid(60, 0.5, 60).setTranslation(0, -0.5, 0).setFriction(0.9))

  // ---- houses, which stand through everything
  const windows = mat('#27313b', 0.25, { emissive: '#ffbb66', emissiveIntensity: 0 })
  const plaster = ['#c8bba4', '#a9a89c', '#b89a82', '#d4ccbb'].map((k) => mat(k))
  const tile = ['#6c3b2c', '#3e4650', '#5c4636'].map((k) => mat(k, 0.8))
  const timber = mat('#4b3626')
  const HOUSES: [number, number, number, number, number, number][] = [
    // x, z, turn, width, depth, height
    [-11, -8, 0.5, 5.4, 4, 3.2], [10.5, -10, -0.65, 4.4, 4.4, 4.4], [-13.5, 7.5, -0.45, 4.2, 3.4, 2.8], [12.5, 8, 0.8, 6, 3.8, 3.0], [-1, -15, 0.05, 4.8, 3.6, 3.4], [1.5, 15.5, 3.2, 4, 3.4, 2.7],
  ]
  HOUSES.forEach(([x, z, turn, w, d, h], i) => {
    const g = new THREE.Group()
    g.position.set(x, 0, z)
    g.rotation.y = turn
    scene.add(g)
    mesh(new THREE.BoxGeometry(w, h, d), plaster[i % plaster.length]!, g).position.y = h / 2
    const gable = new THREE.Shape([new THREE.Vector2(-d / 2 - 0.35, 0), new THREE.Vector2(d / 2 + 0.35, 0), new THREE.Vector2(0, d * 0.42)])
    const roof = mesh(new THREE.ExtrudeGeometry(gable, { depth: w + 0.5, bevelEnabled: false }), tile[i % tile.length]!, g)
    roof.rotation.y = Math.PI / 2
    roof.position.set(-(w + 0.5) / 2, h, 0)
    mesh(new THREE.BoxGeometry(0.9, 1.8, 0.12), timber, g).position.set(0, 0.9, d / 2)
    for (const wx of [-w * 0.31, w * 0.31]) {
      for (const side of [1, -1]) {
        mesh(new THREE.BoxGeometry(0.75, 0.8, 0.1), windows, g, false).position.set(wx, Math.min(h - 0.7, 1.75), (side * d) / 2)
      }
    }
    mesh(new THREE.BoxGeometry(0.5, 1.2, 0.5), plaster[(i + 1) % plaster.length]!, g).position.set(w * 0.25, h + d * 0.3, 0)
    physics.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, h / 2, z).setRotation({ x: 0, y: Math.sin(turn / 2), z: 0, w: Math.cos(turn / 2) }))
  })
  // the well in the square
  const stone = mat('#8d867a')
  mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.9, 24), stone).position.set(0, 0.45, 0)
  physics.createCollider(RAPIER.ColliderDesc.cylinder(0.45, 1.15).setTranslation(0, 0.45, 0))
  // street lamps
  const bulb = mat('#554a38', 0.5, { emissive: '#ffcf85', emissiveIntensity: 0 })
  const lamps: THREE.PointLight[] = []
  for (const [x, z] of [[-5.5, -4.5], [5.5, 4.5], [5.5, -5.5], [-5.5, 5]]) {
    mesh(new THREE.CylinderGeometry(0.07, 0.1, 3.2, 8), timber).position.set(x!, 1.6, z!)
    mesh(new THREE.SphereGeometry(0.2, 12, 8), bulb, scene, false).position.set(x!, 3.3, z!)
    if (small && lamps.length >= 2) continue
    const l = new THREE.PointLight('#ffc27a', 0, 15, 1.8)
    l.position.set(x!, 3.2, z!)
    scene.add(l)
    lamps.push(l)
  }

  // ---- brickwork and crates, which do not
  interface Loose { body: RAPIER.RigidBody; kind: number; slot: number; home: [number, number, number, number] }
  const KINDS: { size: [number, number, number]; colour: string[]; density: number }[] = [
    { size: [0.9, 0.45, 0.45], colour: ['#a4583c', '#8f4a34', '#b5694a'], density: 1.6 },
    { size: [0.9, 0.45, 0.5], colour: ['#9a9284', '#847d71', '#aca493'], density: 2.0 },
    { size: [0.7, 0.7, 0.7], colour: ['#9a7142', '#83603a'], density: 0.5 },
  ]
  const plan: [number, number, number, number, number][] = [] // kind, x, y, z, turn
  const wall = (x: number, z: number, turn: number, long: number, high: number, kind: number) => {
    for (let row = 0; row < high; row++) {
      const count = row % 2 ? long - 1 : long
      for (let i = 0; i < count; i++) {
        const along = (i - (count - 1) / 2) * 0.91
        plan.push([kind, x + Math.cos(turn) * along, 0.226 + row * 0.451, z - Math.sin(turn) * along, turn])
      }
    }
  }
  wall(-7.5, 1.5, 1.35, small ? 6 : 8, small ? 5 : 7, 0)
  wall(7.6, -1.2, 1.75, small ? 6 : 8, small ? 5 : 7, 0)
  wall(-1, -7.8, 0, small ? 7 : 9, small ? 4 : 5, 1)
  {
    // a round tower, wide enough that neighbouring blocks never start inside one another
    const around = 12
    const radius = 1.98
    for (let row = 0; row < (small ? 10 : 15); row++) {
      for (let i = 0; i < around; i++) {
        const a = ((i + (row % 2) * 0.5) / around) * Math.PI * 2
        plan.push([1, 3.4 + Math.cos(a) * radius, 0.226 + row * 0.451, 9 + Math.sin(a) * radius, Math.PI / 2 - a])
      }
    }
  }
  for (const [x, z, n] of [[-5, 10, 3], [9, 2.8, 2]] as const) {
    for (let row = 0; row < n; row++) for (let i = 0; i < n - row; i++) plan.push([2, x + (i - (n - row - 1) / 2) * 0.72, 0.351 + row * 0.701, z, 0])
  }
  const SPARE = 24
  const counts = KINDS.map((_, k) => plan.filter((p) => p[0] === k).length + (k === 2 ? SPARE : 0))
  const stacks = KINDS.map((kind, k) => {
    const im = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(...kind.size)), mat('#ffffff', 0.92), counts[k]!)
    im.castShadow = true
    im.receiveShadow = true
    im.frustumCulled = false
    for (let i = 0; i < counts[k]!; i++) im.setColorAt(i, c.set(kind.colour[Math.floor(random() * kind.colour.length)]!))
    scene.add(im)
    return im
  })
  const loose: Loose[] = []
  const used = [0, 0, 0]
  const dummy = new THREE.Object3D()
  const draw = (l: Loose) => {
    const p = l.body.translation()
    const q = l.body.rotation()
    dummy.position.set(p.x, p.y, p.z)
    dummy.quaternion.set(q.x, q.y, q.z, q.w)
    dummy.scale.setScalar(1)
    dummy.updateMatrix()
    stacks[l.kind]!.setMatrixAt(l.slot, dummy.matrix)
    stacks[l.kind]!.instanceMatrix.needsUpdate = true
  }
  const make = (kind: number, x: number, y: number, z: number, turn: number, asleep: boolean) => {
    const { size, density } = KINDS[kind]!
    const body = physics.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setRotation({ x: 0, y: Math.sin(turn / 2), z: 0, w: Math.cos(turn / 2) }).setCanSleep(true))
    physics.createCollider(RAPIER.ColliderDesc.cuboid(size[0] / 2 - 0.004, size[1] / 2, size[2] / 2 - 0.004).setDensity(density).setFriction(0.85), body)
    if (asleep) body.sleep()
    const l: Loose = { body, kind, slot: used[kind]!++, home: [x, y, z, turn] }
    loose.push(l)
    draw(l)
    return l
  }
  const build = () => {
    for (const l of loose) physics.removeRigidBody(l.body)
    loose.length = 0
    used.fill(0)
    dummy.scale.setScalar(0)
    dummy.updateMatrix()
    stacks.forEach((s, k) => { for (let i = 0; i < counts[k]!; i++) s.setMatrixAt(i, dummy.matrix); s.instanceMatrix.needsUpdate = true })
    for (const [k, x, y, z, t] of plan) make(k, x, y, z, t, true)
    // let the courses bed down out of sight, then leave everything perfectly at rest until something touches it
    physics.timestep = 1 / 60
    for (let i = 0; i < 90; i++) physics.step()
    const none = { x: 0, y: 0, z: 0 }
    for (const l of loose) {
      l.body.setLinvel(none, false)
      l.body.setAngvel(none, false)
      l.body.sleep()
      draw(l)
    }
  }
  build()

  // ---- vehicles on the road; they are solid, so they push rubble aside
  const tyre = mat('#151515', 0.85)
  const glass = mat('#14202a', 0.15, { metalness: 0.5 })
  const headlight = mat('#fff2cc', 0.4, { emissive: '#fff0c4', emissiveIntensity: 0.2 })
  const trucks = ['#51604a', '#8a4a32', '#4a5a6a'].slice(0, small ? 2 : 3).map((colour, i, all) => {
    const g = new THREE.Group()
    const paint = mat(colour, 0.55, { metalness: 0.2 })
    mesh(new THREE.BoxGeometry(3.4, 0.45, 1.7), paint, g).position.y = 0.75
    mesh(new THREE.BoxGeometry(1.15, 0.95, 1.65), paint, g).position.set(0.65, 1.42, 0)
    mesh(new THREE.BoxGeometry(0.08, 0.5, 1.45), glass, g, false).position.set(1.24, 1.55, 0)
    mesh(new THREE.BoxGeometry(1.5, 0.85, 1.65), mat('#6f6a58'), g).position.set(-0.85, 1.4, 0)
    const wheels: THREE.Mesh[] = []
    for (const x of [-1.15, 1.15]) {
      for (const z of [-0.88, 0.88]) {
        const w = mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.34, 18).rotateX(Math.PI / 2), tyre, g)
        w.position.set(x, 0.46, z)
        mesh(new THREE.BoxGeometry(0.5, 0.1, 0.36), stone, w, false)
        wheels.push(w)
      }
    }
    for (const z of [-0.55, 0.55]) mesh(new THREE.BoxGeometry(0.06, 0.18, 0.3), headlight, g, false).position.set(1.73, 0.85, z)
    const beam = new THREE.SpotLight('#ffe9bb', 0, 22, 0.5, 0.6, 1.4)
    beam.position.set(1.8, 1.1, 0)
    beam.target.position.set(8, 0, 0)
    if (!small || i === 0) g.add(beam, beam.target)
    scene.add(g)
    const body = physics.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased())
    physics.createCollider(RAPIER.ColliderDesc.cuboid(1.75, 0.8, 0.95), body)
    return { g, body, beam, wheels, a: (i / all.length) * Math.PI * 2, speed: 0, wait: 0 }
  })

  // ---- people who walk their rounds, and run when something goes off
  const coats = ['#b8863e', '#46607a', '#7a4350', '#5b6b45', '#8a8178', '#394a4a', '#9a5a38']
  const head = mat('#c9a084')
  const legsMat = mat('#2c2a2c')
  const walkers = coats.slice(0, small ? 5 : 7).map((coat, i) => {
    const g = new THREE.Group()
    mesh(new THREE.CapsuleGeometry(0.22, 0.45, 4, 10), mat(coat), g).position.y = 0.95
    mesh(new THREE.SphereGeometry(0.17, 12, 10), head, g).position.y = 1.5
    const legs = [-0.11, 0.11].map((z) => {
      const hip = new THREE.Group()
      hip.position.set(0, 0.62, z)
      g.add(hip)
      mesh(new THREE.BoxGeometry(0.14, 0.62, 0.14), legsMat, hip).position.y = -0.31
      return hip
    })
    scene.add(g)
    const ring = 3.4 + (i % 3) * 1.25
    const start = (i / 7) * Math.PI * 2
    g.position.set(Math.cos(start) * ring, 0, Math.sin(start) * ring)
    return { g, legs, ring, a: start, way: i % 2 ? 1 : -1, fear: 0, from: new THREE.Vector3(), step: 0 }
  })

  // ---- the drone and its lamp
  const drone = new THREE.Group()
  const shell = mat('#23282e', 0.4, { metalness: 0.6 })
  mesh(new THREE.BoxGeometry(0.9, 0.28, 0.6), shell, drone)
  const rotors: THREE.Mesh[] = []
  for (const x of [-0.75, 0.75]) {
    for (const z of [-0.65, 0.65]) {
      const arm = mesh(new THREE.BoxGeometry(1.0, 0.06, 0.08), shell, drone)
      arm.position.set(x / 2, 0.05, z / 2)
      arm.rotation.y = Math.atan2(-z, x)
      const r = mesh(new THREE.BoxGeometry(0.85, 0.015, 0.07), stone, drone, false)
      r.position.set(x, 0.2, z)
      rotors.push(r)
    }
  }
  mesh(new THREE.SphereGeometry(0.09, 8, 8), mat('#400', 0.4, { emissive: '#ff4a30', emissiveIntensity: 3 }), drone, false).position.set(-0.5, 0.1, 0)
  const lamp = new THREE.SpotLight('#cfe4ff', 0, 34, 0.34, 0.55, 1.2)
  lamp.castShadow = false
  const lampAt = new THREE.Object3D()
  scene.add(drone, lamp, lampAt)
  lamp.target = lampAt
  const shaft = new THREE.Mesh(keep(new THREE.ConeGeometry(1, 1, 24, 1, true).translate(0, -0.5, 0)), keep(new THREE.MeshBasicMaterial({ color: '#9fc4ff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })))
  scene.add(shaft)
  let flight = 0

  // ---- particles: sparks, dust, smoke
  const MAX = small ? 700 : 1800
  const grains = { at: new Float32Array(MAX * 3), vel: new Float32Array(MAX * 3), life: new Float32Array(MAX), span: new Float32Array(MAX), data: new Float32Array(MAX * 4), size: new Float32Array(MAX), spark: new Uint8Array(MAX) }
  const cloud = (additive: boolean) => {
    const g = keep(new THREE.BufferGeometry())
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3))
    g.setAttribute('look', new THREE.BufferAttribute(new Float32Array(MAX * 2), 2))
    const m = keep(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { tint: { value: new THREE.Color(additive ? '#ffb45a' : '#9b9082') }, scale: { value: 600 } },
      vertexShader: `attribute vec2 look; uniform float scale; varying float vA; void main(){ vA = look.y; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = look.x * scale / max(-mv.z, 1.0); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 tint; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.2, 1.0, d)) * vA; if (a < 0.004) discard; gl_FragColor = vec4(tint, a);\n#include <colorspace_fragment>\n}`,
    }))
    const p = new THREE.Points(g, m)
    p.frustumCulled = false
    scene.add(p)
    return { g, m }
  }
  const sparks = cloud(true)
  const dust = cloud(false)
  let next = 0
  const grain = (x: number, y: number, z: number, vx: number, vy: number, vz: number, span: number, size: number, spark: boolean) => {
    const i = next++ % MAX
    grains.at.set([x, y, z], i * 3)
    grains.vel.set([vx, vy, vz], i * 3)
    grains.life[i] = span
    grains.span[i] = span
    grains.size[i] = size
    grains.spark[i] = spark ? 1 : 0
  }
  const flash = new THREE.PointLight('#ffb064', 0, 30, 1.4)
  scene.add(flash)
  const scorchMat = keep(new THREE.MeshBasicMaterial({ color: '#17110c', transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }))
  const scorchGeo = keep(new THREE.CircleGeometry(1.7, 24).rotateX(-Math.PI / 2))
  const scorches: THREE.Mesh[] = []
  let shake = 0

  const TARGETS: [number, number][] = [[3.4, 9], [-7.5, 1.5], [7.6, -1.2], [-1, -7.8], [-5, 10]]
  let aimed = 0
  const blast = (at?: THREE.Vector3) => {
    let p = at?.clone()
    if (!p) {
      const [x, z] = TARGETS[aimed++ % TARGETS.length]!
      p = new THREE.Vector3(x + (random() - 0.5), 0.5, z + (random() - 0.5))
    }
    const R = 5.5
    for (const l of loose) {
      const t = l.body.translation()
      const dx = t.x - p.x
      const dy = t.y - p.y
      const dz = t.z - p.z
      const d = Math.hypot(dx, dy, dz)
      if (d > R) continue
      const k = (1 - d / R) ** 1.2 * l.body.mass()
      const inv = 1 / Math.max(d, 0.4)
      l.body.wakeUp()
      l.body.applyImpulse({ x: dx * inv * k * 11, y: (dy * inv + 0.9) * k * 7, z: dz * inv * k * 11 }, true)
      l.body.applyTorqueImpulse({ x: (random() - 0.5) * k, y: (random() - 0.5) * k, z: (random() - 0.5) * k }, true)
    }
    for (let i = 0; i < (small ? 70 : 150); i++) {
      const a = random() * 7
      const v = 4 + random() * 13
      const up = random()
      grain(p.x, p.y, p.z, Math.cos(a) * v * (1 - up * 0.5), up * v, Math.sin(a) * v * (1 - up * 0.5), 0.4 + random() * 0.9, 0.12 + random() * 0.14, true)
    }
    for (let i = 0; i < (small ? 40 : 90); i++) {
      const a = random() * 7
      const v = random() * 4.5
      grain(p.x + Math.cos(a) * 0.6, p.y * random(), p.z + Math.sin(a) * 0.6, Math.cos(a) * v, 0.4 + random() * 2.6, Math.sin(a) * v, 2 + random() * 3.5, 0.8 + random() * 1.3, false)
    }
    flash.position.copy(p).y += 1.2
    flash.intensity = 190
    shake = settings.view === 'overview' ? 0.35 : 0.18
    if (p.y < 1.2) {
      const s = new THREE.Mesh(scorchGeo, scorchMat)
      s.position.set(p.x, 0.012 + scorches.length * 0.0004, p.z)
      scene.add(s)
      scorches.push(s)
      if (scorches.length > 12) scene.remove(scorches.shift()!)
    }
    for (const w of walkers) if (w.g.position.distanceTo(p) < 17) { w.fear = 3.2 + random(); w.from.copy(p) }
    for (const t of trucks) if (t.g.position.distanceTo(p) < 14) t.wait = 2.4
  }

  let dropped = 0
  const drop = () => {
    const spare = loose.filter((l) => l.kind === 2).slice(-SPARE)
    for (let i = 0; i < 6; i++) {
      const x = (random() - 0.5) * 9
      const z = 3 + (random() - 0.5) * 7
      const y = 9 + i * 1.1
      if (used[2]! < counts[2]!) make(2, x, y, z, random() * 3, false)
      else {
        const l = spare[dropped++ % spare.length]!
        l.body.setTranslation({ x, y, z }, true)
        l.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
      }
    }
  }
  const reset = () => {
    build()
    scorches.splice(0).forEach((s) => scene.remove(s))
    grains.life.fill(0)
    walkers.forEach((w) => { w.fear = 0 })
    aimed = 0
  }

  // ---- the camera
  const orbit = { az: 0.7, el: 0.46, d: small ? 52 : 44 }
  const eye = new THREE.Vector3(30, 22, 30)
  const aim = new THREE.Vector3(0, 1, 0)
  const wantEye = new THREE.Vector3()
  const wantAim = new THREE.Vector3()
  const look = { az: 0, el: 0 }
  let snap = true
  const turn = (az: number, el: number, zoom: number) => {
    if (settings.view === 'overview') {
      orbit.az += az
      orbit.el = THREE.MathUtils.clamp(orbit.el + el, 0.1, 1.35)
      orbit.d = THREE.MathUtils.clamp(orbit.d * zoom, 14, 80)
    } else {
      look.az = THREE.MathUtils.clamp(look.az + az, -2, 2)
      look.el = THREE.MathUtils.clamp(look.el + el, -0.5, 0.7)
    }
  }

  const resize = () => {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.fov = w / h < 0.8 ? 62 : 46
    camera.updateProjectionMatrix()
    for (const m of [sparks.m, dust.m]) m.uniforms.scale!.value = (h * renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))
  }
  const sized = new ResizeObserver(resize)
  sized.observe(canvas)
  resize()

  // a tap (not a drag) on the scene sets off a charge there
  const ray = new THREE.Raycaster()
  const pointers = new Map<number, { x: number; y: number }>()
  let travelled = 0
  let pinch = 0
  const down = (e: PointerEvent) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.size === 1) travelled = 0
    else { travelled = 99; pinch = 0 }
    canvas.setPointerCapture(e.pointerId)
  }
  const move = (e: PointerEvent) => {
    const was = pointers.get(e.pointerId)
    if (!was) return
    const dx = e.clientX - was.x
    const dy = e.clientY - was.y
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.size === 1) {
      travelled += Math.abs(dx) + Math.abs(dy)
      turn(-dx * 0.006, dy * 0.004, 1)
    } else {
      const [a, b] = [...pointers.values()]
      const gap = Math.hypot(a!.x - b!.x, a!.y - b!.y)
      if (pinch) turn(0, 0, pinch / gap)
      pinch = gap
    }
  }
  const up = (e: PointerEvent) => {
    if (!pointers.delete(e.pointerId)) return
    if (e.type !== 'pointerup' || travelled > 9 || pointers.size) return
    const box = canvas.getBoundingClientRect()
    ray.setFromCamera(new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, -((e.clientY - box.top) / box.height) * 2 + 1), camera)
    stacks.forEach((s) => s.computeBoundingSphere())
    const hit = ray.intersectObjects([...stacks, land], false)[0]
    if (hit) blast(hit.point.clone().setY(Math.max(0.3, hit.point.y)))
  }
  const wheel = (e: WheelEvent) => { e.preventDefault(); turn(0, 0, Math.exp(e.deltaY * 0.001)) }
  const keys = (e: KeyboardEvent) => {
    const step = ({ ArrowLeft: [0.15, 0, 1], ArrowRight: [-0.15, 0, 1], ArrowUp: [0, 0.08, 1], ArrowDown: [0, -0.08, 1], '+': [0, 0, 0.9], '=': [0, 0, 0.9], '-': [0, 0, 1.1] } as Record<string, [number, number, number]>)[e.key]
    if (step) { e.preventDefault(); turn(...step) }
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); blast() }
  }
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', up)
  canvas.addEventListener('wheel', wheel, { passive: false })
  canvas.addEventListener('keydown', keys)

  // ---- one frame
  const skyA = new THREE.Color()
  const skyB = new THREE.Color()
  const low = new THREE.Color()
  let hour = settings.hour
  const light = (dt: number) => {
    hour += (settings.hour - hour) * Math.min(1, dt * 4)
    let i = 0
    while (i < HOURS.length - 2 && hour > HOURS[i + 1]![0]) i++
    const [h0, t0, l0, s0, p0, a0] = HOURS[i]!
    const [h1, t1, l1, s1, p1, a1] = HOURS[i + 1]!
    const k = THREE.MathUtils.clamp((hour - h0) / (h1 - h0), 0, 1)
    ;(sky.uniforms.top!.value as THREE.Color).copy(skyA.set(t0)).lerp(skyB.set(t1), k)
    low.copy(skyA.set(l0)).lerp(skyB.set(l1), k)
    ;(sky.uniforms.low!.value as THREE.Color).copy(low)
    fog.color.copy(low)
    fog.density = 0.002 + settings.fog * settings.fog * 0.04 + settings.fog * 0.004
    // thick air hides the sky too
    ;(sky.uniforms.top!.value as THREE.Color).lerp(low, settings.fog * 0.75)
    sun.color.copy(skyA.set(s0)).lerp(skyB.set(s1), k)
    sun.intensity = THREE.MathUtils.lerp(p0, p1, k) * (1 - settings.fog * 0.45)
    skylight.intensity = THREE.MathUtils.lerp(a0, a1, k) * 1.15
    skylight.color.copy(low).lerp(skyA.set('#ffffff'), 0.4)
    const day = (hour - 5.6) / 15.4
    const a = Math.PI * THREE.MathUtils.clamp(day, 0.03, 0.97)
    sun.position.set(Math.cos(a) * 70, 8 + Math.sin(a) * 62, 26)
    ;(sky.uniforms.sun!.value as THREE.Vector3).copy(sun.position)
    ;(sky.uniforms.glow!.value as THREE.Color).copy(sun.color)
    const night = Math.max(THREE.MathUtils.smoothstep(hour, 17.8, 20.2), 1 - THREE.MathUtils.smoothstep(hour, 5.8, 7.2))
    sky.uniforms.night!.value = night * (1 - settings.fog)
    sky.uniforms.glow!.value.multiplyScalar(1 - settings.fog * 0.8)
    windows.emissiveIntensity = night * 2.2
    bulb.emissiveIntensity = night * 3
    headlight.emissiveIntensity = 0.2 + night * 3
    lamps.forEach((l) => { l.intensity = night * 26 })
    trucks.forEach((t) => { t.beam.intensity = night * 90 })
    lamp.intensity = 25 + night * 420
    ;(shaft.material as THREE.MeshBasicMaterial).opacity = night * 0.035 + settings.fog * night * 0.08
    renderer.toneMappingExposure = 1 + night * 0.25
  }

  const point = new THREE.Vector3()
  const ahead = new THREE.Vector3()
  const simulate = (dt: number) => {
    for (const t of trucks) {
      t.wait = Math.max(0, t.wait - dt)
      t.speed += ((t.wait ? 0 : 0.19) - t.speed) * Math.min(1, dt * 2.5)
      t.a += t.speed * dt
      roadAt(t.a, point)
      roadAt(t.a + 0.02, ahead)
      const heading = Math.atan2(-(ahead.z - point.z), ahead.x - point.x)
      t.g.position.set(point.x, 0, point.z)
      t.g.rotation.y = heading
      t.wheels.forEach((w) => { w.rotation.z -= (t.speed * 24.5 * dt) / 0.46 })
      t.body.setNextKinematicTranslation({ x: point.x, y: 0.85, z: point.z })
      t.body.setNextKinematicRotation({ x: 0, y: Math.sin(heading / 2), z: 0, w: Math.cos(heading / 2) })
    }
    for (const w of walkers) {
      const p = w.g.position
      if (w.fear > 0) {
        w.fear -= dt
        ahead.set(p.x - w.from.x, 0, p.z - w.from.z).normalize()
        // run away, but stay in the square's reach
        if (Math.hypot(p.x, p.z) > 17) ahead.set(-p.z, 0, p.x).normalize()
        ahead.multiplyScalar(4.4 * dt)
        w.a = Math.atan2(p.z, p.x)
      } else {
        w.a += (w.way * 1.15 * dt) / w.ring
        ahead.set(Math.cos(w.a + w.way * 0.35) * w.ring - p.x, 0, Math.sin(w.a + w.way * 0.35) * w.ring - p.z)
        const far = ahead.length()
        ahead.multiplyScalar((Math.min(far, 1.4 * dt)) / Math.max(far, 0.001))
      }
      p.add(ahead)
      const pace = ahead.length() / Math.max(dt, 0.001)
      if (pace > 0.1) {
        const face = Math.atan2(-ahead.z, ahead.x)
        w.g.rotation.y += Math.atan2(Math.sin(face - w.g.rotation.y), Math.cos(face - w.g.rotation.y)) * Math.min(1, dt * 8)
      }
      w.step += pace * dt * 4.2
      w.legs.forEach((l, i) => { l.rotation.z = Math.sin(w.step + i * Math.PI) * Math.min(0.75, pace * 0.28) })
      w.g.rotation.z = w.fear > 0 ? -0.18 : 0
    }
    flight += dt * 0.22
    drone.position.set(Math.sin(flight) * 17, 10.5 + Math.sin(flight * 2.7) * 0.9, Math.sin(flight * 2) * 10)
    const hx = Math.cos(flight) * 17
    const hz = Math.cos(flight * 2) * 20
    drone.rotation.set(0, Math.atan2(-hz, hx), -0.12, 'YXZ')
    rotors.forEach((r, i) => { r.rotation.y += dt * (i % 2 ? 41 : -37) })
    lampAt.position.set(drone.position.x + hx * 0.18, 0, drone.position.z + hz * 0.18)
    lamp.position.copy(drone.position).y -= 0.3

    physics.step()

    for (let i = 0; i < MAX; i++) {
      if (grains.life[i]! <= 0) continue
      grains.life[i]! -= dt
      const j = i * 3
      const drag = grains.spark[i] ? 0.985 : 0.955
      grains.vel[j]! *= drag
      grains.vel[j + 1] = grains.vel[j + 1]! * drag - (grains.spark[i] ? 13 : -0.35) * dt
      grains.vel[j + 2]! *= drag
      grains.at[j]! += (grains.vel[j]! + (grains.spark[i] ? 0 : settings.wind * 1.6)) * dt
      grains.at[j + 1] = Math.max(0.06, grains.at[j + 1]! + grains.vel[j + 1]! * dt)
      grains.at[j + 2]! += grains.vel[j + 2]! * dt
    }
  }

  const particles = () => {
    for (const [layer, spark] of [[sparks, 1], [dust, 0]] as const) {
      const pos = layer.g.attributes.position as THREE.BufferAttribute
      const lk = layer.g.attributes.look as THREE.BufferAttribute
      for (let i = 0; i < MAX; i++) {
        const alive = grains.life[i]! > 0 && grains.spark[i] === spark
        const k = alive ? grains.life[i]! / grains.span[i]! : 0
        pos.setXYZ(i, grains.at[i * 3]!, grains.at[i * 3 + 1]!, grains.at[i * 3 + 2]!)
        lk.setXY(i, alive ? grains.size[i]! * (spark ? 1 : 1 + (1 - k) * 2.2) : 0, spark ? k : Math.min(1, k * 1.4) * 0.34 * Math.min(1, (1 - k) * 8))
      }
      pos.needsUpdate = true
      lk.needsUpdate = true
    }
  }

  const STEP = 1 / 60
  physics.timestep = STEP
  let before = performance.now()
  let owed = 0
  let frames = 0
  let since = before
  let id = 0
  let shown: View = settings.view
  const frame = (now: number) => {
    id = requestAnimationFrame(frame)
    const dt = Math.min(0.1, (now - before) / 1000)
    before = now
    if (settings.running) {
      // the simulation advances in fixed steps, however fast frames are drawn
      owed = Math.min(owed + dt, STEP * 4)
      let stepped = false
      while (owed >= STEP) { simulate(STEP); owed -= STEP; stepped = true }
      if (stepped) {
        for (const l of loose) {
          if (l.body.isSleeping()) continue
          if (l.body.translation().y < -8) { l.body.setTranslation({ x: 0, y: 8, z: 4 }, true); l.body.setLinvel({ x: 0, y: 0, z: 0 }, true) }
          draw(l)
        }
        particles()
      }
      air.time.value += dt
      flash.intensity *= Math.exp(-dt * 11)
      shake *= Math.exp(-dt * 6)
    }
    air.wind.value += (settings.wind - air.wind.value) * Math.min(1, dt * 3)
    light(dt)
    if (shown !== settings.view) { shown = settings.view; look.az = 0; look.el = 0 }
    if (settings.view === 'overview') {
      const d = orbit.d * (camera.aspect < 0.8 ? 1.15 : 1)
      wantEye.set(Math.sin(orbit.az) * Math.cos(orbit.el) * d, Math.sin(orbit.el) * d + 1, Math.cos(orbit.az) * Math.cos(orbit.el) * d)
      wantAim.set(0, 1.5, 0)
    } else if (settings.view === 'drone') {
      const a = drone.rotation.y + look.az
      wantEye.set(drone.position.x - Math.cos(a) * 5.5, drone.position.y + 2.2 + look.el * 5, drone.position.z + Math.sin(a) * 5.5)
      wantAim.set(drone.position.x + Math.cos(a) * 6, drone.position.y - 4.5, drone.position.z - Math.sin(a) * 6)
    } else {
      const t = trucks[0]!.g
      const a = t.rotation.y + look.az
      wantEye.set(t.position.x - Math.cos(a) * 8, 3.6 + look.el * 6, t.position.z + Math.sin(a) * 8)
      wantAim.set(t.position.x + Math.cos(a) * 4, 1.4, t.position.z - Math.sin(a) * 4)
    }
    const ease = snap ? 1 : 1 - Math.exp(-dt * (settings.view === 'overview' ? 7 : 3.5))
    snap = false
    eye.lerp(wantEye, ease)
    aim.lerp(wantAim, ease)
    eye.y = Math.max(eye.y, height(eye.x, eye.z) + 1.5)
    camera.position.copy(eye)
    camera.position.x += (Math.random() - 0.5) * shake
    camera.position.y += (Math.random() - 0.5) * shake
    camera.lookAt(aim)
    dome.position.copy(camera.position)
    const span = shaft.position.copy(drone.position).distanceTo(lampAt.position)
    shaft.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, point.copy(drone.position).sub(lampAt.position).normalize())
    shaft.scale.set(span * 0.34, span, span * 0.34)
    renderer.render(scene, camera)
    frames++
    if (now - since > 800) {
      const fps = Math.round((frames * 1000) / (now - since))
      pace(fps)
      report({ fps, moving: loose.filter((l) => !l.body.isSleeping()).length, total: loose.length })
      frames = 0
      since = now
    }
  }
  // one step so everything stands where it starts, even if the visitor begins paused
  simulate(STEP)
  particles()
  let seen = true
  // a machine that cannot keep up draws a little smaller, step by step
  const ratio = renderer.getPixelRatio()
  let sharp = 1
  let slow = 0
  const pace = (fps: number) => {
    slow = fps < 40 ? slow + 1 : 0
    if (slow < 3 || sharp <= 0.65) return
    slow = 0
    sharp -= 0.12
    renderer.setPixelRatio(ratio * sharp)
    resize()
  }
  const run = () => {
    cancelAnimationFrame(id)
    if (seen && !document.hidden) { before = performance.now(); since = before; frames = 0; id = requestAnimationFrame(frame) }
  }
  const watch = new IntersectionObserver(([e]) => { seen = e!.isIntersecting; run() })
  watch.observe(canvas)
  document.addEventListener('visibilitychange', run)
  run()

  return {
    settings, blast, drop, reset, turn,
    dispose() {
      cancelAnimationFrame(id)
      sized.disconnect()
      watch.disconnect()
      document.removeEventListener('visibilitychange', run)
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
      canvas.removeEventListener('wheel', wheel)
      canvas.removeEventListener('keydown', keys)
      physics.free()
      owned.forEach((o) => o.dispose())
      renderer.dispose()
    },
  }
}
