/**
 * The soft light a lens would see: a bloom round each visible fitting (drawn as a few flat sheets, far cheaper than a
 * full-screen effect), dust turning in the atrium's light, and the pulses that run along the floor to each door.
 */
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { AREAS, areaVisible, halos, type Halo } from '../assets'
import { COLOR } from '@/content/rooms'
import { additive, raw } from './fx'

const bloomVertex = /* glsl */ `
  attribute vec2 local;
  attribute vec2 half2;
  attribute vec4 tint;
  attribute float reach;
  varying vec2 vLocal;
  varying vec2 vHalf;
  varying vec4 vTint;
  varying float vReach;
  void main() {
    vLocal = local; vHalf = half2; vTint = tint; vReach = reach;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const bloomFragment = /* glsl */ `
  varying vec2 vLocal;
  varying vec2 vHalf;
  varying vec4 vTint;
  varying float vReach;
  void main() {
    float d = length(max(abs(vLocal) - vHalf, 0.0)) / vReach;
    float k = exp(-d * d * 5.0) * 0.55 + exp(-d * 9.0) * 0.45;
    k *= smoothstep(1.0, 0.7, d);
    gl_FragColor = vec4(vTint.rgb * k * vTint.a * 0.55, 1.0);
  }
`

function bloomGeometry(list: Halo[]) {
  const position: number[] = []
  const local: number[] = []
  const half: number[] = []
  const tint: number[] = []
  const reach: number[] = []
  const index: number[] = []
  list.forEach((h, n) => {
    const box = [h.x, h.y, h.z]
    const axis = 'xyz'.indexOf(h.face[1]!)
    const sign = h.face[0] === '+' ? 1 : -1
    const [a, b] = [0, 1, 2].filter((i) => i !== axis) as [number, number]
    const centre = box.map((s) => (s[0]! + s[1]!) / 2)
    const ha = (box[a]![1]! - box[a]![0]!) / 2
    const hb = (box[b]![1]! - box[b]![0]!) / 2
    centre[axis]! += sign * ((box[axis]![1]! - box[axis]![0]!) / 2 + 0.018)
    const colour = [1, 3, 5].map((i) => parseInt(h.colour.slice(i, i + 2), 16) / 255)
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      const p = [...centre]
      const du = u * (ha + h.reach)
      const dv = v * (hb + h.reach)
      p[a]! += du
      p[b]! += dv
      position.push(p[0]!, p[1]!, p[2]!)
      local.push(du, dv)
      half.push(ha, hb)
      tint.push(colour[0]!, colour[1]!, colour[2]!, h.opacity)
      reach.push(h.reach)
    }
    const o = n * 4
    index.push(o, o + 1, o + 2, o, o + 2, o + 3)
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('local', new THREE.Float32BufferAttribute(local, 2))
  g.setAttribute('half2', new THREE.Float32BufferAttribute(half, 2))
  g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 4))
  g.setAttribute('reach', new THREE.Float32BufferAttribute(reach, 1))
  g.setIndex(index)
  return g
}

export function Blooms() {
  const material = useMemo(() => new THREE.ShaderMaterial({ vertexShader: bloomVertex, fragmentShader: bloomFragment, ...additive }), [])
  const sets = useMemo(() => AREAS.map((area) => ({ area, geometry: bloomGeometry(halos.filter((h) => h.area === area)) })).filter((s) => s.geometry.getAttribute('position').count), [])
  useLayoutEffect(() => () => { material.dispose(); sets.forEach((s) => s.geometry.dispose()) }, [material, sets])
  const meshes = useRef<(THREE.Mesh | null)[]>([])
  useFrame(({ camera }) => sets.forEach((s, i) => {
    const m = meshes.current[i]
    if (m) m.visible = areaVisible(s.area, camera.position.x, camera.position.y, camera.position.z)
  }))
  return <>{sets.map((s, i) => <mesh key={s.area} ref={(m) => { meshes.current[i] = m }} geometry={s.geometry} material={material} renderOrder={8} />)}</>
}

const dustVertex = /* glsl */ `
  attribute float seed;
  uniform float time;
  uniform float scale;
  varying float vBright;
  void main() {
    vec3 p = position;
    p.x += sin(time * 0.11 + seed * 40.0) * 0.7;
    p.z += cos(time * 0.09 + seed * 31.0) * 0.7;
    p.y += mod(time * (0.05 + seed * 0.08) + seed * 9.0, 3.0) - 1.5;
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    vBright = (0.25 + 0.75 * seed * seed) * (0.6 + 0.4 * sin(time * (0.8 + seed) + seed * 60.0));
    vBright *= smoothstep(1.0, 3.5, -view.z);
    gl_Position = projectionMatrix * view;
    gl_PointSize = clamp(scale * (0.012 + 0.022 * seed * seed) / -view.z, 1.0, 9.0);
  }
`
const dustFragment = /* glsl */ `
  uniform vec3 tint;
  varying float vBright;
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float k = exp(-dot(p, p) * 16.0);
    gl_FragColor = vec4(tint * k * vBright * 0.6, 1.0);
  }
`

/** Motes in a box of air. */
export function Dust({ count, min, max, colour, seed = 7 }: { count: number; min: [number, number, number]; max: [number, number, number]; colour: string; seed?: number }) {
  const height = useThree((s) => s.size.height)
  const dpr = useThree((s) => s.viewport.dpr)
  const built = useMemo(() => {
    const position: number[] = []
    const seeds: number[] = []
    let s = seed
    const next = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
    for (let i = 0; i < count; i++) {
      position.push(min[0] + next() * (max[0] - min[0]), min[1] + next() * (max[1] - min[1]), min[2] + next() * (max[2] - min[2]))
      seeds.push(next())
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    geometry.setAttribute('seed', new THREE.Float32BufferAttribute(seeds, 1))
    geometry.computeBoundingSphere()
    geometry.boundingSphere!.radius += 3
    const material = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, scale: { value: 1000 }, tint: { value: raw(colour) } }, vertexShader: dustVertex, fragmentShader: dustFragment, ...additive })
    return { geometry, material }
    // the box is fixed for the life of the scene
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useLayoutEffect(() => () => { built.geometry.dispose(); built.material.dispose() }, [built])
  useFrame(({ clock }) => {
    built.material.uniforms.time!.value = clock.elapsedTime
    built.material.uniforms.scale!.value = height * dpr
  })
  return <points geometry={built.geometry} material={built.material} renderOrder={9} />
}

const lineVertex = /* glsl */ `
  attribute float along;
  attribute float across;
  varying float vAlong;
  varying float vAcross;
  void main() {
    vAlong = along; vAcross = across;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const lineFragment = /* glsl */ `
  uniform float time;
  uniform float total;
  uniform vec3 tint;
  varying float vAlong;
  varying float vAcross;
  void main() {
    float side = 1.0 - abs(vAcross);
    float core = smoothstep(0.55, 0.95, side);
    float glow = side * side;
    float p = fract((vAlong - time * 3.2) / 8.5);
    float pulse = pow(p, 11.0) * smoothstep(1.0, 0.985, p);
    float ends = smoothstep(0.0, 1.2, vAlong) * smoothstep(0.0, 1.2, total - vAlong);
    gl_FragColor = vec4(tint * (core * (0.2 + pulse * 1.5) + glow * (0.05 + pulse * 0.45)) * ends, 1.0);
  }
`

/** [colour, height, the corners the line runs through (x, z)] */
const ROUTES: [string, number, [number, number][]][] = [
  [COLOR.champagne, 0, [[0, 16.4], [0, 5.4]]],
  [COLOR.cyan, 0, [[-7.3, -2], [-14.7, -2]]],
  [COLOR.cyan, 0, [[-15.6, -2], [-31.6, -2]]],
  [COLOR.violet, 0, [[0, -9.3], [0, -27.3]]],
  [COLOR.teal, 0, [[7.3, -2], [9.2, -2], [10.8, 0.4], [10.8, 15.6], [12.2, 17.8], [13.4, 18]]],
  [COLOR.teal, 6, [[13.4, 8.2], [13.4, 0.2], [15.2, -2], [19.4, -2]]],
  [COLOR.steel, 12, [[0, -18.4], [0, -32.2]]],
]

/** A ribbon on the floor with rounded corners. */
function ribbon(points: [number, number][], y: number, wide: number) {
  const path = new THREE.CurvePath<THREE.Vector3>()
  const v = (p: [number, number]) => new THREE.Vector3(p[0], y, p[1])
  let from = v(points[0]!)
  for (let i = 1; i < points.length; i++) {
    const here = v(points[i]!)
    if (i === points.length - 1) { path.add(new THREE.LineCurve3(from, here)); break }
    const next = v(points[i + 1]!)
    const radius = Math.min(1.2, from.distanceTo(here) / 2, here.distanceTo(next) / 2)
    const enter = here.clone().add(from.clone().sub(here).setLength(radius))
    const leave = here.clone().add(next.clone().sub(here).setLength(radius))
    path.add(new THREE.LineCurve3(from, enter))
    path.add(new THREE.QuadraticBezierCurve3(enter, here, leave))
    from = leave
  }
  const total = path.getLength()
  const steps = Math.ceil(total * 5)
  const position: number[] = []
  const along: number[] = []
  const across: number[] = []
  const index: number[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const p = path.getPointAt(t)
    const d = path.getTangentAt(t)
    const side = new THREE.Vector3(-d.z, 0, d.x).normalize().multiplyScalar(wide / 2)
    position.push(p.x + side.x, p.y, p.z + side.z, p.x - side.x, p.y, p.z - side.z)
    along.push(t * total, t * total)
    across.push(1, -1)
    if (i < steps) { const o = i * 2; index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('along', new THREE.Float32BufferAttribute(along, 1))
  g.setAttribute('across', new THREE.Float32BufferAttribute(across, 1))
  g.setIndex(index)
  return { geometry: g, total }
}

/** The signal: a thin line from the way in to every room, with light travelling along it. */
export function SignalLines() {
  const lines = useMemo(() => ROUTES.map(([colour, level, points]) => {
    const { geometry, total } = ribbon(points, level + 0.024, 0.2)
    const material = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, total: { value: total }, tint: { value: raw(colour) } }, vertexShader: lineVertex, fragmentShader: lineFragment, ...additive })
    return { geometry, material }
  }), [])
  useLayoutEffect(() => () => lines.forEach((l) => { l.geometry.dispose(); l.material.dispose() }), [lines])
  useFrame(({ clock }) => lines.forEach((l) => (l.material.uniforms.time!.value = clock.elapsedTime)))
  return <>{lines.map((l, i) => <mesh key={i} geometry={l.geometry} material={l.material} renderOrder={3} />)}</>
}
