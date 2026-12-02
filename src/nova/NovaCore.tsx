/**
 * Martian Nova, a concept for the next generation, shown as an object not yet switched on for anyone: a core of slow
 * light sealed in a gunmetal shell, held on one axis between two plates joined by guide rods, with two rings pinned at
 * their poles turning about it. As `reveal` runs from 0 to 1 the light comes up on the metal, the shell's two halves
 * part along the rods to uncover the core, a band of light closes the gap and the rings spin up to a slow idle.
 * Everything is built here in code.
 */
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

const noise = /* glsl */ `
  float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { return noise(p) * 0.55 + noise(p * 2.1) * 0.3 + noise(p * 4.3) * 0.15; }
`
const coreVertex = /* glsl */ `
  uniform float time;
  uniform float power;
  varying vec3 vPos;
  varying vec3 vNormal2;
  varying vec3 vLocal;
  ${noise}
  void main() {
    float swell = (fbm(normal * 2.4 + time * 0.22) - 0.5) * 0.09 * power;
    vec3 p = position + normal * swell;
    vLocal = normalize(position);
    vec4 world = modelMatrix * vec4(p, 1.0);
    vPos = world.xyz;
    vNormal2 = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`
const coreFragment = /* glsl */ `
  uniform float time;
  uniform float power;
  varying vec3 vPos;
  varying vec3 vNormal2;
  varying vec3 vLocal;
  ${noise}
  void main() {
    vec3 eye = normalize(cameraPosition - vPos);
    float facing = clamp(dot(normalize(vNormal2), eye), 0.0, 1.0);
    // two layers of slow weather inside the glass, and fine bright veins between them
    vec3 q = vLocal * 2.2 + vec3(0.0, time * 0.12, 0.0);
    float deep = fbm(q + fbm(q * 1.7 - time * 0.16) * 1.8);
    float vein = pow(1.0 - abs(fbm(vLocal * 4.6 + vec3(time * 0.2, 0.0, -time * 0.13) + deep) * 2.0 - 1.0), 14.0);
    vec3 sapphire = vec3(0.08, 0.2, 0.75);
    vec3 violet = vec3(0.52, 0.24, 0.95);
    vec3 colour = mix(sapphire, violet, smoothstep(0.3, 0.72, deep)) * (0.35 + deep * 0.9);
    colour += vec3(0.62, 0.86, 1.0) * vein * 1.5;
    colour += vec3(0.75, 0.62, 1.0) * pow(1.0 - facing, 2.4) * 1.4;
    colour += vec3(0.9, 0.95, 1.0) * pow(facing, 5.0) * 0.35;
    gl_FragColor = vec4(colour * (0.12 + power * 0.95), 1.0);
  }
`
const haloFragment = /* glsl */ `
  uniform float power;
  uniform float time;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv - 0.5;
    float d = length(p) * 2.0;
    float rays = 0.82 + 0.18 * sin(atan(p.y, p.x) * 18.0 + time * 0.5) * sin(atan(p.y, p.x) * 7.0 - time * 0.3);
    float k = exp(-d * d * 7.0) * 0.8 + exp(-d * 3.2) * 0.2 * rays;
    gl_FragColor = vec4(mix(vec3(0.22, 0.3, 1.0), vec3(0.66, 0.4, 1.0), d) * k * power * smoothstep(1.0, 0.6, d), 1.0);
  }
`
const billboardVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 centre = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    float s = length(modelMatrix[0].xyz);
    gl_Position = projectionMatrix * (centre + vec4(position.xy * s, -0.9, 0.0));
  }
`
const moteVertex = /* glsl */ `
  attribute vec3 orbit;  // radius, height, phase
  uniform float time;
  uniform float power;
  uniform float scale;
  varying float vLight;
  void main() {
    float seed = orbit.z;
    // each mote spirals in from outside, then starts again
    float life = fract(time * (0.035 + 0.05 * fract(seed * 7.3)) + seed);
    float r = mix(orbit.x, 0.85, life * life);
    float a = seed * 40.0 + time * (0.18 + 0.5 / (r + 0.5));
    vec3 p = vec3(cos(a) * r, orbit.y * (1.0 - life * 0.85) + sin(time * 0.4 + seed * 20.0) * 0.12, sin(a) * r);
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    vLight = sin(life * 3.14159) * power;
    gl_Position = projectionMatrix * view;
    gl_PointSize = clamp(scale * (0.014 + 0.03 * fract(seed * 13.7)) * length(modelMatrix[0].xyz) / -view.z, 1.0, 10.0);
  }
`
const moteFragment = /* glsl */ `
  varying float vLight;
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    gl_FragColor = vec4(vec3(0.66, 0.74, 1.0) * exp(-dot(p, p) * 18.0) * vLight, 1.0);
  }
`

/** A surround of long softboxes for the metal to reflect. */
function studio(gl: THREE.WebGLRenderer) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#141026')
  const card = (colour: string, strength: number, w: number, h: number, pos: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(strength), side: THREE.DoubleSide }))
    m.position.set(...pos)
    m.lookAt(0, 0, 0)
    scene.add(m)
  }
  card('#8f7bff', 3.4, 1.2, 9, [-6, 0, 1])
  card('#4f7dff', 3.2, 1.0, 9, [6, 0, -2])
  card('#fff2e0', 4.4, 7, 1.3, [0, 6, 2])
  card('#e9d3a6', 2.0, 8, 0.6, [0, -1.5, 7])
  card('#c4b6ff', 1.6, 0.7, 8, [2.5, 0, -6.5])
  const pmrem = new THREE.PMREMGenerator(gl)
  const target = pmrem.fromScene(scene, 0.02)
  pmrem.dispose()
  scene.traverse((o) => {
    const m = o as THREE.Mesh
    if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose() }
  })
  return target
}

/** One ring: a polished band, a fine inner wire, and set round it small blocks and beads. It lies in the xy plane. */
function ring(radius: number, tube: number, studs: number) {
  const metal: THREE.BufferGeometry[] = [new THREE.TorusGeometry(radius, tube, 14, 180), new THREE.TorusGeometry(radius - tube * 2.6, tube * 0.22, 8, 160)]
  const glow: THREE.BufferGeometry[] = []
  for (let i = 0; i < studs; i++) {
    const a = (i / studs) * Math.PI * 2
    // none beside the poles, where the ring is held
    if (Math.abs(Math.cos(a)) < 0.1 && i % 2 === 0) continue
    const long = i % 6 === 0
    const block = new THREE.BoxGeometry(tube * (long ? 4.6 : 2.5), tube * (long ? 1.7 : 1.1), tube * (long ? 3.4 : 2.6))
    block.rotateZ(a)
    block.translate(Math.cos(a) * radius, Math.sin(a) * radius, 0)
    metal.push(block)
    if (long) {
      const bead = new THREE.SphereGeometry(tube * 0.62, 10, 8)
      bead.translate(Math.cos(a) * radius, Math.sin(a) * radius, tube * 1.9)
      glow.push(bead)
    }
  }
  const merged = { metal: mergeGeometries(metal), glow: mergeGeometries(glow) }
  metal.forEach((g) => g.dispose())
  glow.forEach((g) => g.dispose())
  return merged
}

/*
 * The assembly, top to bottom, all on one vertical axis and all joined:
 *   a suspension rod rising out of the dome into a collar on the upper plate; the upper and lower plates (y = ±PLATE)
 *   joined by four guide rods; a sealed sphere of two gunmetal caps that ride on those rods, the upper one up and the
 *   lower one down, to uncover the core; two meridian rings pinned at their poles to the stubs above and below the
 *   plates, turning about the axis; and a counterweight under the lower plate.
 */
const PLATE = 1.42
/** Where the stubs end, and the radii of the two rings: each ring is pinned at its poles to a stub, and wide enough to clear the plates. */
const TIP = 2.3
const RING_A = 2.2
const RING_B = 1.95
const CAP = 0.86
const TRAVEL = 0.5
const RODS = [Math.PI / 4, (Math.PI * 3) / 4, (Math.PI * 5) / 4, (Math.PI * 7) / 4]

export function NovaCore({ reveal, motes = 700 }: { reveal: () => number; motes?: number }) {
  const gl = useThree((s) => s.gl)
  const height = useThree((s) => s.size.height)
  const dpr = useThree((s) => s.viewport.dpr)
  const built = useMemo(() => {
    const uniforms = { time: { value: 0 }, power: { value: 0 }, scale: { value: 1000 } }
    const shader = (vertexShader: string, fragmentShader: string, extra: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, ...extra })
    const light = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const
    const gold = new THREE.MeshStandardMaterial({ color: '#d9bd8c', metalness: 1, roughness: 0.24, envMapIntensity: 1.3 })
    const steel = new THREE.MeshStandardMaterial({ color: '#a4a9bd', metalness: 1, roughness: 0.3, envMapIntensity: 1.4 })
    const gunmetal = new THREE.MeshStandardMaterial({ color: '#30323f', metalness: 1, roughness: 0.3, envMapIntensity: 1.8, side: THREE.DoubleSide })
    const lit = new THREE.MeshBasicMaterial({ color: '#8fc6ff', toneMapped: false })
    const band = new THREE.MeshBasicMaterial({ color: '#7fa8ff', toneMapped: false, transparent: true, opacity: 0 })
    const core = new THREE.IcosahedronGeometry(0.72, 24)
    // a hemispherical cap with a small opening at its pole, where the stub passes
    const cap = new THREE.SphereGeometry(CAP, 72, 36, 0, Math.PI * 2, 0.17, Math.PI / 2 - 0.17)
    const rim = new THREE.TorusGeometry(CAP, 0.018, 10, 128)
    rim.rotateX(Math.PI / 2)
    const seams = [0.62, 1.05].map((t) => {
      const g = new THREE.TorusGeometry(CAP * Math.sin(t) * 1.003, 0.006, 6, 128)
      g.rotateX(Math.PI / 2)
      g.translate(0, CAP * Math.cos(t), 0)
      return g
    })
    const accent = new THREE.TorusGeometry(CAP * Math.sin(1.36) * 1.004, 0.007, 6, 128)
    accent.rotateX(Math.PI / 2)
    accent.translate(0, CAP * Math.cos(1.36), 0)
    const lug = new THREE.BoxGeometry(0.15, 0.13, 0.15)
    const plate = new THREE.CylinderGeometry(1.08, 1.08, 0.05, 96)
    const plateRing = new THREE.TorusGeometry(0.98, 0.009, 6, 128)
    plateRing.rotateX(Math.PI / 2)
    const rod = new THREE.CylinderGeometry(0.018, 0.018, PLATE * 2, 10)
    const stub = new THREE.CylinderGeometry(0.034, 0.034, TIP - PLATE, 16)
    const collar = new THREE.CylinderGeometry(0.075, 0.12, 0.12, 24)
    const suspension = new THREE.CylinderGeometry(0.011, 0.011, 7, 8)
    const weight = new THREE.ConeGeometry(0.075, 0.26, 24)
    const pin = new THREE.BoxGeometry(0.1, 0.075, 0.1)
    const rings = [ring(RING_A, 0.032, 56), ring(RING_B, 0.028, 48)]
    const orbit = new Float32Array(motes * 3)
    let s = 91
    const next = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
    for (let i = 0; i < motes; i++) orbit.set([1.5 + next() * 2.2, (next() - 0.5) * 3.2, next()], i * 3)
    const cloud = new THREE.BufferGeometry()
    cloud.setAttribute('position', new THREE.BufferAttribute(new Float32Array(motes * 3), 3))
    cloud.setAttribute('orbit', new THREE.BufferAttribute(orbit, 3))
    const plane = new THREE.PlaneGeometry(7, 7)
    // the shaft of light it hangs in
    const shaft = new THREE.CylinderGeometry(0.2, 0.2, 9, 24, 1, true)
    const shaftMaterial = shader(
      `varying vec2 vUv; varying vec3 vPos; varying vec3 vN; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vPos = w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      `uniform float power; uniform float time; varying vec2 vUv; varying vec3 vPos; varying vec3 vN; void main(){ float f = pow(abs(dot(normalize(cameraPosition - vPos), normalize(vN))), 2.0); float ends = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.65, vUv.y); float run = 0.75 + 0.25 * sin(vUv.y * 60.0 - time * 3.0); gl_FragColor = vec4(vec3(0.42,0.36,1.0) * f * ends * run * power * 0.4, 1.0); }`,
      light,
    )
    const geometries = [core, cap, rim, ...seams, accent, lug, plate, plateRing, rod, stub, collar, suspension, weight, pin, cloud, plane, shaft]
    return {
      uniforms, gold, steel, gunmetal, lit, band, geometries, core, cap, rim, seams, accent, lug, plate, plateRing, rod, stub, collar, suspension, weight, pin, rings, cloud, plane, shaft,
      shaftMaterial,
      coreMaterial: shader(coreVertex, coreFragment),
      haloMaterial: shader(billboardVertex, haloFragment, light),
      moteMaterial: shader(moteVertex, moteFragment, light),
    }
  }, [motes])
  useLayoutEffect(() => {
    const env = studio(gl)
    for (const m of [built.gold, built.steel, built.gunmetal]) { m.envMap = env.texture; m.needsUpdate = true }
    return () => env.dispose()
  }, [built, gl])
  useLayoutEffect(() => () => {
    for (const x of [built.gold, built.steel, built.gunmetal, built.lit, built.band, built.coreMaterial, built.haloMaterial, built.moteMaterial, built.shaftMaterial]) x.dispose()
    built.geometries.forEach((g) => g.dispose())
    built.rings.forEach((r) => { r.metal.dispose(); r.glow.dispose() })
  }, [built])

  const upper = useRef<THREE.Group>(null)
  const lower = useRef<THREE.Group>(null)
  const turning = useRef<(THREE.Group | null)[]>([])
  const heart = useRef<THREE.Group>(null)
  const equator = useRef<THREE.Mesh>(null)
  const eased = useRef(0)
  const spin = useRef([0, 0])
  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime
    const dt = Math.min(delta, 0.1)
    eased.current += (reveal() - eased.current) * (1 - Math.exp(-dt * 3))
    const k = eased.current
    built.uniforms.time.value = t
    // 1. the light comes up on the metal and in the core
    const light = smooth(0.0, 0.5, k)
    built.uniforms.power.value = 0.14 + smooth(0.34, 0.92, k) * 0.86
    built.uniforms.scale.value = height * dpr
    for (const m of [built.gold, built.steel]) m.envMapIntensity = (m === built.gold ? 0.4 : 0.45) + light * (m === built.gold ? 0.9 : 0.95)
    built.gunmetal.envMapIntensity = 0.5 + light * 1.4
    // 2. the two halves of the shell part along the rods, the upper one up and the lower one down, with a slight settle
    const open = smooth(0.3, 0.8, k)
    const breathe = open * Math.sin(t * 0.6) * 0.008
    if (upper.current) upper.current.position.y = open * TRAVEL + breathe
    if (lower.current) lower.current.position.y = -open * TRAVEL - breathe
    // 3. the band of light between them, and the rings spin up to their own slow paces
    built.band.opacity = smooth(0.5, 0.9, k) * 0.9
    if (equator.current) equator.current.scale.setScalar(0.9 + smooth(0.5, 1, k) * 0.1)
    const settle = smooth(0.45, 1, k)
    const pace = [0.16, -0.1]
    turning.current.forEach((g, i) => {
      if (!g) return
      spin.current[i]! += dt * pace[i]! * (0.15 + settle * 0.85)
      g.rotation.y = spin.current[i]! + (i === 0 ? 0.6 : 2.2)
    })
    if (heart.current) heart.current.rotation.y = t * 0.14
  })

  // one shell half; the lower one is the upper one turned over
  const half = (group: React.RefObject<THREE.Group | null>, flip = false) => (
    <group ref={group}>
      <group rotation-x={flip ? Math.PI : 0}>
        <mesh geometry={built.cap} material={built.gunmetal} />
        <mesh geometry={built.rim} material={built.gold} />
        {built.seams.map((g, i) => <mesh key={i} geometry={g} material={built.gold} />)}
        <mesh geometry={built.accent} material={built.lit} />
        {RODS.map((a) => <mesh key={a} geometry={built.lug} material={built.steel} position={[Math.cos(a) * 0.93, 0.02, Math.sin(a) * 0.93]} rotation-y={-a} />)}
      </group>
    </group>
  )

  return (
    <group>
      {/* the fixed frame */}
      {[1, -1].map((s) => (
        <group key={s}>
          <mesh geometry={built.plate} material={built.steel} position={[0, s * PLATE, 0]} />
          <mesh geometry={built.plateRing} material={built.lit} position={[0, s * (PLATE - 0.03), 0]} />
          <mesh geometry={built.stub} material={built.steel} position={[0, s * (PLATE + TIP) / 2, 0]} />
          <mesh geometry={built.collar} material={built.gold} position={[0, s * (PLATE + 0.06), 0]} rotation-x={s > 0 ? 0 : Math.PI} />
        </group>
      ))}
      {RODS.map((a) => <mesh key={a} geometry={built.rod} material={built.steel} position={[Math.cos(a) * 0.97, 0, Math.sin(a) * 0.97]} />)}
      <mesh geometry={built.suspension} material={built.steel} position={[0, TIP + 3.5, 0]} />
      <mesh geometry={built.weight} material={built.gold} position={[0, -TIP - 0.1, 0]} rotation-x={Math.PI} />
      {/* the core and its shell */}
      <group ref={heart}>
        <mesh geometry={built.core} material={built.coreMaterial} />
      </group>
      <mesh ref={equator} material={built.band} rotation-x={Math.PI / 2}><torusGeometry args={[0.8, 0.012, 8, 128]} /></mesh>
      {half(upper)}
      {half(lower, true)}
      {/* the rings, pinned at their poles to the stubs */}
      {built.rings.map((r, i) => (
        <group key={i} ref={(g) => { turning.current[i] = g }}>
          <mesh geometry={r.metal} material={i === 0 ? built.gold : built.steel} />
          <mesh geometry={r.glow} material={built.lit} />
          {[1, -1].map((s) => <mesh key={s} geometry={built.pin} material={built.gold} position={[0, s * (i === 0 ? RING_A : RING_B), 0]} />)}
        </group>
      ))}
      <mesh geometry={built.shaft} material={built.shaftMaterial} renderOrder={9} />
      <mesh geometry={built.plane} material={built.haloMaterial} renderOrder={9} frustumCulled={false} />
      <points geometry={built.cloud} material={built.moteMaterial} renderOrder={9} frustumCulled={false} />
    </group>
  )
}
