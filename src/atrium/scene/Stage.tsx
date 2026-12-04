/** The games stage (beams, embers, a sweep of light across the title) and the stones over the package plinths. */
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { plan } from '../assets'
import { at, ramp } from '../story'
import type { Shared } from '../shared'
import { COLOR } from '@/content/rooms'
import { Dust } from './Light'
import { additive, raw } from './fx'
import type { Rooms } from './rooms'
import { CountdownBoard } from '@/frontline/CountdownBoard'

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

/** The height of the countdown board's middle, clear above the standing title. */
const COUNTDOWN_Y = 16.45
const COUNTDOWN_Y_UPRIGHT = 15.6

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
  const clock = useRef<THREE.Group>(null)
  const down = useMemo(() => new THREE.Vector3(0, -1, 0), [])
  const aim = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ clock: elapsed, size }) => {
    const u = shared.shown
    const near = u > at('games') - 1.1 && u < at('games') + 0.8
    if (group.current) group.current.visible = near
    if (!near) return
    const on = ramp(u, at('games') - 0.5, at('games'))
    // the countdown comes in over the title; on a phone held upright it sits closer, over the smaller word
    if (clock.current) {
      const upright = shared.phone && size.width < size.height * 0.9
      const shown = ramp(u, at('games') - 0.4, at('games') - 0.05)
      clock.current.visible = shown > 0
      clock.current.position.set(0, upright ? COUNTDOWN_Y_UPRIGHT : COUNTDOWN_Y, t.z)
      clock.current.scale.setScalar((upright ? 0.78 : 1) * (0.9 + 0.1 * shown))
    }
    const time = elapsed.elapsedTime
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
      <group ref={clock}><CountdownBoard width={8.4} /></group>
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
    float k = pow(facing, 2.2) * pow(1.0 - vAlong, 2.4) * (0.9 + 0.1 * sin(vAlong * 34.0 - time * 2.4)) * amount;
    gl_FragColor = vec4(tint * k * 0.2, 1.0);
  }
`
const TINTS = [COLOR.emerald, COLOR.sapphire, COLOR.champagne]

/** A cut stone in the package's colour, turning inside a fine gold ring above each plinth. */
export function Plinths({ shared, rooms }: { shared: Shared; rooms: Rooms }) {
  const built = useMemo(() => {
    const gold = new THREE.MeshStandardMaterial({ color: '#d9bd8c', metalness: 1, roughness: 0.2, envMapIntensity: 2, envMap: rooms.blank })
    const items = plan.lounge.plinths.map((p, i) => {
      const colour = new THREE.Color(TINTS[i]!)
      const stone = new THREE.OctahedronGeometry(0.2 + i * 0.045, 0)
      stone.scale(1, 1.55, 1)
      const jewel = new THREE.MeshStandardMaterial({ color: colour, metalness: 0.9, roughness: 0.08, envMapIntensity: 2.6, envMap: rooms.blank, emissive: colour.clone().multiplyScalar(0.16), flatShading: true })
      const ring = new THREE.TorusGeometry(0.42 + i * 0.05, 0.008, 8, 80)
      const column = new THREE.ShaderMaterial({ uniforms: { amount: { value: 0.6 }, time: { value: 0 }, tint: { value: raw(TINTS[i]!) } }, vertexShader: beamVertex, fragmentShader: columnFragment, ...additive, side: THREE.FrontSide })
      return { at: p as [number, number, number], top: 0.52 + 0.14 * i, radius: 0.72 + 0.08 * i, stone, jewel, ring, column, lift: 0 }
    })
    return { gold, items }
  }, [rooms])
  useLayoutEffect(() => {
    const room = rooms.get('atrium')
    const metals = [built.gold, ...built.items.map((b) => b.jewel)]
    metals.forEach((m) => room.metals.add(m))
    return () => {
      metals.forEach((m) => room.metals.delete(m))
      built.gold.dispose()
      built.items.forEach((b) => [b.stone, b.jewel, b.ring, b.column].forEach((x) => x.dispose()))
    }
  }, [built, rooms])
  const refs = useRef<(THREE.Group | null)[]>([])
  const group = useRef<THREE.Group>(null)
  useFrame(({ clock }, delta) => {
    const near = shared.shown > at('packages') - 0.7
    if (group.current) group.current.visible = near
    if (!near) return
    const time = clock.elapsedTime
    built.items.forEach((b, i) => {
      const g = refs.current[i]
      if (!g) return
      const chosen = shared.plan === i ? 1 : 0
      b.lift += (chosen - b.lift) * (1 - Math.exp(-delta * 6))
      g.position.y = b.top + 0.75 + i * 0.05 + Math.sin(time * 0.8 + i * 1.9) * 0.045 + b.lift * 0.2
      g.children[0]!.rotation.y = time * (0.34 + i * 0.06) + b.lift * 0.8
      g.children[1]!.rotation.set(Math.PI / 2 + Math.sin(time * 0.5 + i) * 0.35, time * 0.22 + i, 0)
      g.scale.setScalar(1 + b.lift * 0.22)
      b.column.uniforms.time!.value = time
      b.column.uniforms.amount!.value = 0.45 + b.lift * 0.9
    })
  })
  return (
    <group ref={group}>
      {built.items.map((b, i) => (
        <group key={i}>
          <mesh position={[b.at[0], b.top + 0.95, b.at[2]]} material={b.column} renderOrder={9}>
            <cylinderGeometry args={[b.radius * 0.5, b.radius * 0.86, 1.9, 48, 1, true]} />
          </mesh>
          <group ref={(g) => { refs.current[i] = g }} position={[b.at[0], b.top + 0.75, b.at[2]]}>
            <mesh geometry={b.stone} material={b.jewel} />
            <mesh geometry={b.ring} material={built.gold} />
          </group>
        </group>
      ))}
    </group>
  )
}
