/**
 * The chandelier: five champagne rings stepping down through the atrium, each hung with strands of cut crystal, and a
 * cascade falling through the middle. Light drifts down it in slow waves, warm at the top, cooling to emerald and
 * sapphire below, and it leans toward the colour of the room being visited.
 * Everything moves on the graphics card: five draw calls.
 */
import { useLayoutEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { plan } from '../assets'
import { COLOR, ROOMS } from '@/content/rooms'
import type { Shared } from '../shared'
import type { Rooms } from './rooms'
import { additive, raw } from './fx'

/** [height of the ring, its radius, strands, shortest and longest drop] */
const TIERS: [number, number, number, number, number][] = [
  [23.5, 4.45, 108, 0.7, 1.7],
  [21.4, 3.65, 90, 0.9, 2.1],
  [19.2, 2.95, 74, 1.0, 2.3],
  [17.0, 2.15, 54, 1.0, 2.4],
  [15.0, 1.35, 36, 0.9, 2.1],
]
const HUNG_FROM = 25.5
const LOWEST = 11.4

const sway = /* glsl */ `
  uniform float time;
  /* each strand swings a hair, more the further it hangs */
  vec3 swayed(vec3 p, float hang, float seed) {
    p.x += sin(time * 0.55 + seed * 41.0) * 0.011 * hang;
    p.z += cos(time * 0.47 + seed * 29.0) * 0.011 * hang;
    return p;
  }
  /* the light that travels down the whole piece */
  float wave(vec3 p, float seed) {
    float a = pow(0.5 + 0.5 * sin(p.y * 0.85 + time * 0.9 + atan(p.z + 2.0, p.x) * 1.0), 5.0);
    float b = pow(max(0.0, sin(time * (0.55 + seed * 0.9) + seed * 90.0)), 28.0);
    return a * 0.75 + b * 1.35;
  }
`

const crystalVertex = /* glsl */ `
  ${sway}
  attribute vec4 spot;  // x, y, z, hang
  attribute vec3 size;  // width, height, seed
  attribute vec3 hue;
  varying vec3 vPos;
  varying vec3 vNormal2;
  varying vec3 vHue;
  varying float vWave;
  varying float vSeed;
  varying float vUp;
  void main() {
    float turn = size.z * 6.283 + time * (size.z - 0.5) * 0.22;
    mat2 spin = mat2(cos(turn), -sin(turn), sin(turn), cos(turn));
    vec3 p = position * vec3(size.x, size.y, size.x);
    p.xz = spin * p.xz;
    vec3 n = normalize(normal / vec3(size.x, size.y, size.x));
    n.xz = spin * n.xz;
    vec3 at = swayed(spot.xyz, spot.w, size.z);
    vec4 world = modelMatrix * vec4(at + p, 1.0);
    vPos = world.xyz;
    vNormal2 = normalize(mat3(modelMatrix) * n);
    vHue = hue;
    vSeed = size.z;
    vWave = wave(spot.xyz, size.z);
    vUp = position.y + 0.5;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`
const crystalFragment = /* glsl */ `
  uniform vec3 tint;
  uniform float time;
  varying vec3 vPos;
  varying vec3 vNormal2;
  varying vec3 vHue;
  varying float vWave;
  varying float vSeed;
  varying float vUp;
  void main() {
    vec3 n = normalize(vNormal2);
    vec3 eye = normalize(cameraPosition - vPos);
    if (dot(n, eye) < 0.0) n = -n;
    vec3 r = reflect(-eye, n);
    float facing = clamp(dot(n, eye), 0.0, 1.0);
    /* what a cut face catches: the warm balconies around, the dark floor below, the deep blue of the skylight above */
    vec3 room = mix(vec3(0.10, 0.07, 0.05), vec3(0.78, 0.60, 0.40), smoothstep(-0.55, 0.15, r.y));
    room = mix(room, vec3(0.20, 0.27, 0.52), smoothstep(0.35, 0.95, r.y));
    float bands = 0.55 + 0.45 * sin(r.x * 9.0 + r.z * 7.0 + vSeed * 20.0);
    float flashA = pow(max(0.0, dot(r, normalize(vec3(0.6, 0.35, 0.72)))), 22.0);
    float flashB = pow(max(0.0, dot(r, normalize(vec3(-0.75, -0.15, 0.35)))), 30.0);
    float flashC = pow(max(0.0, dot(r, normalize(vec3(0.1, 0.5, -0.86)))), 26.0);
    float rim = pow(1.0 - facing, 2.2);
    vec3 glass = room * bands * (0.38 + 0.5 * rim);
    vec3 inner = mix(vHue, tint, 0.16) * (0.2 + 0.42 * vWave + 0.22 * (1.0 - vUp));
    vec3 flashes = vec3(1.0, 0.93, 0.8) * flashA * 1.5 + vec3(0.45, 1.0, 0.76) * flashB * 0.9 + vec3(0.55, 0.68, 1.0) * flashC * 1.0;
    gl_FragColor = vec4(glass + inner + flashes * (0.7 + vWave) + rim * 0.14, 1.0);
  }
`
const wireVertex = /* glsl */ `
  ${sway}
  attribute vec2 hang;  // how far it hangs, seed
  varying float vFade;
  void main() {
    vec3 p = swayed(position, hang.x, hang.y);
    vFade = smoothstep(26.0, 18.0, position.y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`
const wireFragment = /* glsl */ `
  varying float vFade;
  void main() { gl_FragColor = vec4(vec3(0.82, 0.66, 0.42) * (0.07 + vFade * 0.17), 1.0); }
`
const glintVertex = /* glsl */ `
  ${sway}
  uniform float scale;
  attribute vec3 hue;
  attribute vec2 hang;
  varying vec3 vHue;
  varying float vLight;
  void main() {
    vec3 p = swayed(position, hang.x, hang.y);
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    vHue = hue;
    vLight = 0.22 + wave(position, hang.y);
    gl_Position = projectionMatrix * view;
    gl_PointSize = clamp(scale * (0.07 + vLight * 0.17) / -view.z, 1.0, 54.0);
  }
`
const glintFragment = /* glsl */ `
  varying vec3 vHue;
  varying float vLight;
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = dot(p, p);
    float core = exp(-d * 150.0);
    float star = exp(-abs(p.x) * 38.0 - abs(p.y) * 7.0) + exp(-abs(p.y) * 38.0 - abs(p.x) * 7.0);
    float halo = exp(-d * 22.0) * 0.2;
    float k = (core * 0.75 + star * 0.16 * vLight + halo) * vLight * smoothstep(0.25, 0.14, d);
    gl_FragColor = vec4(mix(vHue, vec3(1.0), core) * k, 1.0);
  }
`

/** A cut drop: a six-sided point above, a longer point below. */
function drop() {
  const waist = 0.12
  const ring = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2
    return new THREE.Vector3(Math.cos(a) * 0.5, waist, Math.sin(a) * 0.5)
  })
  const top = new THREE.Vector3(0, 0.5, 0)
  const foot = new THREE.Vector3(0, -0.5, 0)
  const points: number[] = []
  for (let i = 0; i < 6; i++) {
    const a = ring[i]!
    const b = ring[(i + 1) % 6]!
    points.push(...top.toArray(), ...b.toArray(), ...a.toArray(), ...foot.toArray(), ...a.toArray(), ...b.toArray())
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  g.computeVertexNormals()
  return g
}

/** Where every crystal, wire and glint goes. `share` thins the strands for lighter devices. */
function hang(share: number) {
  const [cx, cz] = plan.sculpture.centre as [number, number]
  let s = 71
  const next = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  const spot: number[] = []
  const size: number[] = []
  const hue: number[] = []
  const wire: number[] = []
  const wireHang: number[] = []
  const glint: number[] = []
  const glintHue: number[] = []
  const glintHang: number[] = []
  const warm = new THREE.Color().setStyle('#ffe9c8', THREE.LinearSRGBColorSpace)
  const gold = new THREE.Color().setStyle('#ffc97d', THREE.LinearSRGBColorSpace)
  const emerald = raw(COLOR.emerald)
  const sapphire = raw(COLOR.sapphire)
  const shade = (y: number) => {
    // warm above; emerald and sapphire gather toward the foot
    const low = THREE.MathUtils.clamp((20.5 - y) / 8.5, 0, 1)
    const pick = next()
    const c = warm.clone().lerp(gold, next() * 0.55)
    if (pick < low * 0.42) c.lerp(emerald, 0.75)
    else if (pick < low * 0.42 + 0.07 + low * 0.12) c.lerp(sapphire, 0.8)
    return c
  }
  const crystal = (x: number, y: number, z: number, from: number, w: number, h: number, c: THREE.Color, seed: number) => {
    spot.push(x, y, z, from - y)
    size.push(w, h, seed)
    hue.push(c.r, c.g, c.b)
  }
  const line = (x: number, z: number, a: number, b: number, from: number, seed: number) => {
    wire.push(x, a, z, x, b, z)
    wireHang.push(Math.max(0, from - a), seed, Math.max(0, from - b), seed)
  }
  /** One strand from a ring: beads down a wire, a long pendant at its end. */
  const strand = (x: number, z: number, from: number, length: number, beads: number) => {
    const seed = next()
    const end = Math.max(LOWEST + 0.25, from - length)
    line(x, z, from, end, from, seed)
    for (let i = 0; i < beads; i++) {
      const y = from - ((i + 0.6) / (beads + 0.5)) * (from - end)
      crystal(x, y, z, from, 0.052 + next() * 0.03, 0.095 + next() * 0.07, shade(y), seed)
    }
    const c = shade(end)
    crystal(x, end - 0.11, z, from, 0.085 + next() * 0.045, 0.27 + next() * 0.2, c, seed)
    glint.push(x, end - 0.13, z)
    glintHue.push(c.r, c.g, c.b)
    glintHang.push(from - end, seed)
  }
  TIERS.forEach(([y, radius, strands, short, long], t) => {
    const n = Math.round(strands * share)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + t * 0.31
      // the lengths rise and fall round the ring, so its foot is scalloped
      const scallop = 0.5 + 0.5 * Math.cos(a * 6)
      const length = short + (long - short) * scallop + next() * 0.18
      strand(cx + Math.cos(a) * radius, cz + Math.sin(a) * radius, y, length, 4)
      // a second, shorter row just inside
      if (i % 2 === 0) strand(cx + Math.cos(a + 0.03) * (radius - 0.3), cz + Math.sin(a + 0.03) * (radius - 0.3), y, length * 0.62, 3)
    }
    // the rods that carry the ring
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + t * 0.5
      line(cx + Math.cos(a) * radius, cz + Math.sin(a) * radius, HUNG_FROM, y, HUNG_FROM, 0.5)
    }
  })
  // the cascade through the middle, wound as a double helix
  const middle = Math.round(130 * share)
  for (let i = 0; i < middle; i++) {
    const k = i / middle
    const a = i * 2.39996
    const r = 0.15 + 0.85 * Math.sqrt((i % 37) / 37)
    const x = cx + Math.cos(a) * r
    const z = cz + Math.sin(a) * r
    const foot = LOWEST + 0.5 + r * 3.6 + next() * 0.8
    const seed = next()
    line(x, z, HUNG_FROM - 0.2, foot, HUNG_FROM, seed)
    const beads = 5 + Math.floor(next() * 4)
    for (let b = 0; b < beads; b++) {
      const y = foot + 0.25 + Math.pow(b / beads, 1.35) * (7.5 - k * 2)
      crystal(x, y, z, HUNG_FROM, 0.05 + next() * 0.045, 0.1 + next() * 0.12, shade(y), seed)
    }
    const c = shade(foot)
    crystal(x, foot, z, HUNG_FROM, 0.11 + next() * 0.06, 0.34 + next() * 0.26, c, seed)
    glint.push(x, foot - 0.02, z)
    glintHue.push(c.r, c.g, c.b)
    glintHang.push(HUNG_FROM - foot, seed)
  }
  return { spot, size, hue, wire, wireHang, glint, glintHue, glintHang }
}

export function Chandelier({ share, shared, rooms, mirrored = false }: { share: number; shared: Shared; rooms: Rooms; mirrored?: boolean }) {
  const height = useThree((s) => s.size.height)
  const dpr = useThree((s) => s.viewport.dpr)
  const built = useMemo(() => {
    const d = hang(share)
    const uniforms = { time: { value: 0 }, scale: { value: 1000 }, tint: { value: raw(ROOMS[0]!.accent) } }
    const base = drop()
    const crystals = new THREE.InstancedBufferGeometry()
    crystals.setAttribute('position', base.getAttribute('position'))
    crystals.setAttribute('normal', base.getAttribute('normal'))
    crystals.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(d.spot), 4))
    crystals.setAttribute('size', new THREE.InstancedBufferAttribute(new Float32Array(d.size), 3))
    crystals.setAttribute('hue', new THREE.InstancedBufferAttribute(new Float32Array(d.hue), 3))
    crystals.instanceCount = d.spot.length / 4
    const wires = new THREE.BufferGeometry()
    wires.setAttribute('position', new THREE.Float32BufferAttribute(d.wire, 3))
    wires.setAttribute('hang', new THREE.Float32BufferAttribute(d.wireHang, 2))
    const glints = new THREE.BufferGeometry()
    glints.setAttribute('position', new THREE.Float32BufferAttribute(d.glint, 3))
    glints.setAttribute('hue', new THREE.Float32BufferAttribute(d.glintHue, 3))
    glints.setAttribute('hang', new THREE.Float32BufferAttribute(d.glintHang, 2))

    const [cx, cz] = plan.sculpture.centre as [number, number]
    const flat = (radius: number, tube: number, y: number) => {
      const g = new THREE.TorusGeometry(radius, tube, 10, 128)
      g.rotateX(Math.PI / 2)
      g.translate(cx, y, cz)
      return g
    }
    const parts = TIERS.flatMap(([y, r]) => [flat(r, 0.05, y + 0.06), flat(r - 0.3, 0.025, y + 0.02)])
    const rings = mergeGeometries(parts)
    const glowParts = TIERS.map(([y, r]) => flat(r, 0.014, y - 0.005))
    const glow = mergeGeometries(glowParts)
    ;[...parts, ...glowParts, base].forEach((g) => g !== base && g.dispose())

    const material = (vertexShader: string, fragmentShader: string, extra: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, ...extra })
    const brass = new THREE.MeshStandardMaterial({ color: '#d9bd8c', metalness: 1, roughness: 0.24, envMapIntensity: 1.9, emissive: '#2a1d0a' })
    return {
      uniforms, crystals, wires, glints, rings, glow, brass,
      light: new THREE.MeshBasicMaterial({ color: '#ffe3b8', toneMapped: false }),
      crystalMaterial: material(crystalVertex, crystalFragment, { side: THREE.DoubleSide }),
      wireMaterial: material(wireVertex, wireFragment, additive),
      glintMaterial: material(glintVertex, glintFragment, additive),
    }
  }, [share])
  // the rings take the upper floors as their reflection, once those have been photographed
  useLayoutEffect(() => {
    const room = rooms.get('upper')
    built.brass.envMap = rooms.blank
    room.metals.add(built.brass)
    return () => { room.metals.delete(built.brass) }
  }, [built, rooms])
  useLayoutEffect(() => () => {
    for (const x of [built.crystals, built.wires, built.glints, built.rings, built.glow, built.brass, built.light, built.crystalMaterial, built.wireMaterial, built.glintMaterial]) x.dispose()
  }, [built])
  const colours = useMemo(() => ROOMS.map((r) => raw(r.accent)), [])
  useFrame(({ clock }) => {
    built.uniforms.time.value = clock.elapsedTime
    built.uniforms.scale.value = height * dpr
    const u = Math.min(colours.length - 1, Math.max(0, shared.shown))
    const i = Math.min(colours.length - 2, Math.floor(u))
    built.uniforms.tint.value.copy(colours[i]!).lerp(colours[i + 1]!, u - i)
  })
  return (
    <group>
      <mesh geometry={built.rings} material={built.brass} frustumCulled={false} />
      <mesh geometry={built.glow} material={built.light} frustumCulled={false} />
      <mesh geometry={built.crystals} material={built.crystalMaterial} frustumCulled={false} />
      <lineSegments geometry={built.wires} material={built.wireMaterial} frustumCulled={false} renderOrder={mirrored ? 0 : 6} />
      <points geometry={built.glints} material={built.glintMaterial} frustumCulled={false} renderOrder={mirrored ? 0 : 7} />
    </group>
  )
}
