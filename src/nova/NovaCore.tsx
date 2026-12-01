/**
 * Martian Nova, a concept for the next generation, shown as an object not yet switched on for anyone: a core of slow
 * light sealed in metal petals, three jewelled rings turning about it, and motes drawn inward. As `reveal` runs from
 * 0 to 1 the rings swing into place, the petals open and the light inside comes up. Everything is built here in code.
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

/** One ring: a polished band, a fine inner wire, and set round it small blocks and beads. */
function ring(radius: number, tube: number, studs: number) {
  const metal: THREE.BufferGeometry[] = [new THREE.TorusGeometry(radius, tube, 14, 180), new THREE.TorusGeometry(radius - tube * 2.6, tube * 0.22, 8, 160)]
  const glow: THREE.BufferGeometry[] = []
  for (let i = 0; i < studs; i++) {
    const a = (i / studs) * Math.PI * 2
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

export function NovaCore({ reveal, motes = 700 }: { reveal: () => number; motes?: number }) {
  const gl = useThree((s) => s.gl)
  const height = useThree((s) => s.size.height)
  const dpr = useThree((s) => s.viewport.dpr)
  const built = useMemo(() => {
    const uniforms = { time: { value: 0 }, power: { value: 0 }, scale: { value: 1000 } }
    const shader = (vertexShader: string, fragmentShader: string, extra: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, ...extra })
    const light = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const
    const gold = new THREE.MeshStandardMaterial({ color: '#d9bd8c', metalness: 1, roughness: 0.22, envMapIntensity: 1.35 })
    const steel = new THREE.MeshStandardMaterial({ color: '#8f93a8', metalness: 1, roughness: 0.26, envMapIntensity: 1.4 })
    const shell = new THREE.MeshStandardMaterial({ color: '#57507f', metalness: 0.95, roughness: 0.18, envMapIntensity: 2.3, side: THREE.DoubleSide })
    const lit = new THREE.MeshBasicMaterial({ color: '#9fd6ff', toneMapped: false })
    const core = new THREE.IcosahedronGeometry(0.72, 24)
    // eight petals that close over the core: slices of a slightly larger sphere, each hinged at its foot
    const petals = Array.from({ length: 8 }, (_, i) => {
      const across = (Math.PI * 2) / 8
      const body = new THREE.SphereGeometry(0.93, 20, 28, i * across + 0.025, across - 0.05, 0.16, Math.PI - 0.62)
      const rim = new THREE.TorusGeometry(0.935, 0.008, 6, 48, Math.PI - 0.62)
      rim.rotateZ(-(Math.PI / 2) + 0.46)
      rim.rotateY(-(i * across + 0.025) + Math.PI)
      const mid = i * across + across / 2
      // the sphere's own convention: x = -cos(phi), z = sin(phi)
      const out = new THREE.Vector3(-Math.cos(mid), 0, Math.sin(mid))
      const hinge = new THREE.Vector3(out.x * 0.52, -0.77, out.z * 0.52)
      body.translate(-hinge.x, -hinge.y, -hinge.z)
      rim.translate(-hinge.x, -hinge.y, -hinge.z)
      return { body, rim, hinge, axis: new THREE.Vector3(out.z, 0, -out.x) }
    })
    const rings = [ring(1.32, 0.036, 36), ring(1.66, 0.03, 48), ring(2.04, 0.024, 60)]
    const orbit = new Float32Array(motes * 3)
    let s = 91
    const next = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
    for (let i = 0; i < motes; i++) orbit.set([1.4 + next() * 2.2, (next() - 0.5) * 3.2, next()], i * 3)
    const cloud = new THREE.BufferGeometry()
    cloud.setAttribute('position', new THREE.BufferAttribute(new Float32Array(motes * 3), 3))
    cloud.setAttribute('orbit', new THREE.BufferAttribute(orbit, 3))
    const plane = new THREE.PlaneGeometry(7, 7)
    // the shaft of light it hangs in
    const shaft = new THREE.CylinderGeometry(0.2, 0.2, 9, 24, 1, true)
    const shaftMaterial = shader(
      `varying vec2 vUv; varying vec3 vPos; varying vec3 vN; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vPos = w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      `uniform float power; uniform float time; varying vec2 vUv; varying vec3 vPos; varying vec3 vN; void main(){ float f = pow(abs(dot(normalize(cameraPosition - vPos), normalize(vN))), 2.0); float ends = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.65, vUv.y); float run = 0.75 + 0.25 * sin(vUv.y * 60.0 - time * 3.0); gl_FragColor = vec4(vec3(0.42,0.36,1.0) * f * ends * run * power * 0.55, 1.0); }`,
      light,
    )
    return {
      uniforms, gold, steel, shell, lit, core, petals, rings, cloud, plane, shaft,
      shaftMaterial,
      coreMaterial: shader(coreVertex, coreFragment),
      haloMaterial: shader(billboardVertex, haloFragment, light),
      moteMaterial: shader(moteVertex, moteFragment, light),
    }
  }, [motes])
  useLayoutEffect(() => {
    const env = studio(gl)
    for (const m of [built.gold, built.steel, built.shell]) { m.envMap = env.texture; m.needsUpdate = true }
    return () => env.dispose()
  }, [built, gl])
  useLayoutEffect(() => () => {
    for (const x of [built.gold, built.steel, built.shell, built.lit, built.core, built.cloud, built.plane, built.shaft, built.coreMaterial, built.haloMaterial, built.moteMaterial, built.shaftMaterial]) x.dispose()
    built.petals.forEach((p) => { p.body.dispose(); p.rim.dispose() })
    built.rings.forEach((r) => { r.metal.dispose(); r.glow.dispose() })
  }, [built])

  const petals = useRef<(THREE.Group | null)[]>([])
  const rings = useRef<(THREE.Group | null)[]>([])
  const heart = useRef<THREE.Group>(null)
  const eased = useRef(0)
  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime
    eased.current += (reveal() - eased.current) * (1 - Math.exp(-Math.min(delta, 0.1) * 3))
    const k = eased.current
    built.uniforms.time.value = t
    built.uniforms.power.value = 0.14 + smooth(0.28, 0.92, k) * 0.86
    built.uniforms.scale.value = height * dpr
    const open = smooth(0.32, 0.94, k)
    built.petals.forEach((p, i) => {
      const g = petals.current[i]
      if (!g) return
      const bloom = open * (1.18 + 0.05 * Math.sin(t * 0.7 + i * 0.8))
      g.quaternion.setFromAxisAngle(p.axis, -bloom)
      g.position.set(p.hinge.x * (1 + open * 0.42), p.hinge.y - open * 0.22, p.hinge.z * (1 + open * 0.42))
    })
    const settle = smooth(0, 0.7, k)
    const aim: [number, number, number][] = [[1.32, 0.25, 0.1], [0.42, 0.75, 0.2], [1.72, -0.3, -0.55]]
    rings.current.forEach((g, i) => {
      if (!g) return
      const [x, y, z] = aim[i]!
      // from lying flat and still to their own tilts, each turning at its own pace
      g.rotation.set(Math.PI / 2 + (x - Math.PI / 2) * settle + Math.sin(t * 0.23 + i * 2) * 0.12 * settle, y * settle + t * (0.12 - i * 0.07) * settle, z * settle)
      g.children.forEach((c) => (c.rotation.z = t * (i % 2 ? -0.16 : 0.2) * (0.3 + settle)))
      g.scale.setScalar(0.72 + 0.28 * settle)
    })
    if (heart.current) {
      heart.current.rotation.y = t * 0.14
      heart.current.position.y = Math.sin(t * 0.55) * 0.05
    }
  })

  return (
    <group>
      <group ref={heart}>
        <mesh geometry={built.core} material={built.coreMaterial} />
        {built.petals.map((p, i) => (
          <group key={i} ref={(g) => { petals.current[i] = g }} position={p.hinge}>
            <mesh geometry={p.body} material={built.shell} />
            <mesh geometry={p.rim} material={built.gold} />
          </group>
        ))}
        <mesh position={[0, -1.02, 0]} material={built.gold}><cylinderGeometry args={[0.2, 0.07, 0.34, 32]} /></mesh>
        <mesh position={[0, 1.06, 0]} material={built.gold}><cylinderGeometry args={[0.05, 0.16, 0.26, 32]} /></mesh>
      </group>
      {built.rings.map((r, i) => (
        <group key={i} ref={(g) => { rings.current[i] = g }}>
          <group>
            <mesh geometry={r.metal} material={i === 1 ? built.steel : built.gold} />
            <mesh geometry={r.glow} material={built.lit} />
          </group>
        </group>
      ))}
      <mesh geometry={built.shaft} material={built.shaftMaterial} renderOrder={9} />
      <mesh geometry={built.plane} material={built.haloMaterial} renderOrder={9} frustumCulled={false} />
      <points geometry={built.cloud} material={built.moteMaterial} renderOrder={9} frustumCulled={false} />
    </group>
  )
}
