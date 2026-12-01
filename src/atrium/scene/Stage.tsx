/** The games stage (beams, embers, a sweep of light across the title) and the three package plinths. */
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { plan } from '../assets'
import { at, ramp } from '../story'
import type { Shared } from '../shared'
import { COLOR } from '@/content/rooms'
import { Dust } from './Light'
import { additive, raw } from './fx'

const beamVertex = /* glsl */ `
  varying vec3 vPos;
  varying vec3 vNorm;
  varying float vAlong;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPos = world.xyz;
    vNorm = normalize(mat3(modelMatrix) * normal);
    vAlong = uv.y;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`
const beamFragment = /* glsl */ `
  uniform float amount;
  uniform vec3 tint;
  varying vec3 vPos;
  varying vec3 vNorm;
  varying float vAlong;
  void main() {
    float facing = abs(dot(normalize(cameraPosition - vPos), normalize(vNorm)));
    float k = pow(facing, 2.4) * pow(vAlong, 1.3) * smoothstep(0.0, 0.3, vAlong) * amount;
    gl_FragColor = vec4(tint * k * 0.22, 1.0);
  }
`

const sweepFragment = /* glsl */ `
  uniform float time;
  uniform float amount;
  uniform vec3 tint;
  varying vec2 vUv;
  void main() {
    float x = fract(time / 5.5) * 1.8 - 0.4;
    float band = exp(-pow((vUv.x - x - (vUv.y - 0.5) * 0.08) * 22.0, 2.0));
    float line = exp(-pow((vUv.y - 0.06) * 26.0, 2.0)) * smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
    float soft = smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.6, vUv.y);
    gl_FragColor = vec4(tint * (band * soft * 0.3 + line * 0.55) * amount, 1.0);
  }
`
const uvVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`

export function GamesStage({ shared, count }: { shared: Shared; count: number }) {
  const t = plan.games.title
  const built = useMemo(() => {
    const root = new THREE.Group()
    const geometries: THREE.BufferGeometry[] = []
    const materials: THREE.ShaderMaterial[] = []
    const beams = ([[-7.5, '#8fb8e8'], [-2.5, '#ffe6c8'], [2.5, '#ffe6c8'], [7.5, '#8fb8e8']] as [number, string][]).map(([x, colour], i) => {
      const material = new THREE.ShaderMaterial({ uniforms: { amount: { value: 0 }, tint: { value: raw(colour) } }, vertexShader: beamVertex, fragmentShader: beamFragment, ...additive, side: THREE.FrontSide })
      const a = new THREE.Vector3(x, 20.1, -30.6)
      const length = 8.6
      const geometry = new THREE.CylinderGeometry(0.1, 1.5, length, 40, 1, true)
      geometry.translate(0, -length / 2, 0)
      const cone = new THREE.Mesh(geometry, material)
      cone.position.copy(a)
      cone.renderOrder = 9
      root.add(cone)
      geometries.push(geometry)
      materials.push(material)
      return { cone, material, x, i }
    })
    const sweep = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, amount: { value: 0 }, tint: { value: raw('#ffc890') } }, vertexShader: uvVertex, fragmentShader: sweepFragment, ...additive })
    materials.push(sweep)
    return { root, beams, sweep, geometries, materials }
  }, [])
  useLayoutEffect(() => () => { built.geometries.forEach((g) => g.dispose()); built.materials.forEach((m) => m.dispose()) }, [built])
  const group = useRef<THREE.Group>(null)
  const down = useMemo(() => new THREE.Vector3(0, -1, 0), [])
  const aim = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ clock }) => {
    const u = shared.shown
    const near = u > at('games') - 1.1 && u < at('games') + 0.8
    if (group.current) group.current.visible = near
    if (!near) return
    const on = ramp(u, at('games') - 0.5, at('games'))
    const time = clock.elapsedTime
    for (const b of built.beams) {
      // the beams cross the title as it rises, then breathe over it
      const swing = Math.sin(time * 0.42 + b.i * 1.7) * 1.8 * on + (1 - on) * b.x * 1.1
      aim.set(b.x * 0.45 + swing, 12.7, -35.2).sub(b.cone.position).normalize()
      b.cone.quaternion.setFromUnitVectors(down, aim)
      b.material.uniforms.amount!.value = 0.2 + on * 0.8
    }
    built.sweep.uniforms.time!.value = time
    built.sweep.uniforms.amount!.value = ramp(u, at('games') - 0.2, at('games') + 0.02)
  })
  return (
    <group ref={group}>
      <primitive object={built.root} />
      <mesh position={[0, t.y + 0.9, t.z + 0.55]} material={built.sweep} renderOrder={9}>
        <planeGeometry args={[20.5, 2.7]} />
      </mesh>
      <Dust count={count} min={[-10, 12.8, -38]} max={[10, 18.5, -27]} colour="#ffc48a" seed={23} />
    </group>
  )
}

const columnFragment = /* glsl */ `
  uniform float amount;
  uniform float time;
  uniform vec3 tint;
  varying vec3 vPos;
  varying vec3 vNorm;
  varying float vAlong;
  void main() {
    float facing = abs(dot(normalize(cameraPosition - vPos), normalize(vNorm)));
    float k = pow(facing, 1.8) * pow(1.0 - vAlong, 2.2) * (0.85 + 0.15 * sin(vAlong * 40.0 - time * 3.0)) * amount;
    gl_FragColor = vec4(tint * k * 0.34, 1.0);
  }
`
const TINTS = [COLOR.emerald, COLOR.sapphire, COLOR.champagne]

/** A turning shape of light above each plinth; the package being looked at stands brighter and taller. */
export function Plinths({ shared }: { shared: Shared }) {
  const built = useMemo(() => plan.lounge.plinths.map((p, i) => {
    const colour = new THREE.Color(TINTS[i]!)
    const edges = new THREE.EdgesGeometry(i === 0 ? new THREE.OctahedronGeometry(0.38) : i === 1 ? new THREE.IcosahedronGeometry(0.46) : new THREE.IcosahedronGeometry(0.55, 1))
    const core = i === 0 ? new THREE.OctahedronGeometry(0.17) : new THREE.IcosahedronGeometry(i === 1 ? 0.22 : 0.27)
    const line = new THREE.LineBasicMaterial({ color: colour, toneMapped: false, transparent: true, opacity: 0.9 })
    const solid = new THREE.MeshBasicMaterial({ color: colour.clone().lerp(new THREE.Color('#ffffff'), 0.45), toneMapped: false })
    const column = new THREE.ShaderMaterial({ uniforms: { amount: { value: 0.6 }, time: { value: 0 }, tint: { value: raw(TINTS[i]!) } }, vertexShader: beamVertex, fragmentShader: columnFragment, ...additive, side: THREE.FrontSide })
    return { at: p as [number, number, number], top: 0.52 + 0.14 * i, radius: 0.72 + 0.08 * i, edges, core, line, solid, column, lift: 0 }
  }), [])
  useLayoutEffect(() => () => built.forEach((b) => [b.edges, b.core, b.line, b.solid, b.column].forEach((x) => x.dispose())), [built])
  const refs = useRef<(THREE.Group | null)[]>([])
  const group = useRef<THREE.Group>(null)
  useFrame(({ clock }, delta) => {
    const u = shared.shown
    const near = u > at('games') + 0.45
    if (group.current) group.current.visible = near
    if (!near) return
    const time = clock.elapsedTime
    built.forEach((b, i) => {
      const g = refs.current[i]
      if (!g) return
      const chosen = shared.plan === i ? 1 : 0
      b.lift += (chosen - b.lift) * (1 - Math.exp(-delta * 6))
      g.position.y = b.top + 0.9 + i * 0.06 + Math.sin(time * 0.9 + i * 1.9) * 0.07 + b.lift * 0.22
      g.rotation.y = time * (0.28 + i * 0.06) + b.lift * 0.8
      g.rotation.x = Math.sin(time * 0.5 + i) * 0.25
      g.scale.setScalar(1 + b.lift * 0.24)
      b.column.uniforms.time!.value = time
      b.column.uniforms.amount!.value = 0.55 + b.lift * 0.75
    })
  })
  return (
    <group ref={group}>
      {built.map((b, i) => (
        <group key={i}>
          <mesh position={[b.at[0], b.top + 1.2, b.at[2]]} material={b.column} renderOrder={9}>
            <cylinderGeometry args={[b.radius * 0.55, b.radius * 0.86, 2.4, 48, 1, true]} />
          </mesh>
          <group ref={(g) => { refs.current[i] = g }} position={[b.at[0], b.top + 0.9, b.at[2]]}>
            <lineSegments geometry={b.edges} material={b.line} />
            <mesh geometry={b.core} material={b.solid} />
          </group>
        </group>
      ))}
    </group>
  )
}
