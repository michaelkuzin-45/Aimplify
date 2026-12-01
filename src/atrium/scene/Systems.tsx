/**
 * The automation hall: one request travels the chain from a customer's inquiry to the follow-up, lighting each stage in
 * turn. The wall screen counts them. All of it is example data, and says so.
 */
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { plan } from '../assets'
import { at } from '../story'
import type { Shared } from '../shared'
import { COLOR } from '@/content/rooms'
import { BODY, DISPLAY, additive, canvasTexture, raw, roundRect } from './fx'

const X = 23.7
const TOP = 8.14
const FOOT = 7.34
/** The chain, in order: along the top from the left, down, and back along the foot. [title, detail, height, along] */
const STAGES: [string, string, number, number][] = [
  ['Customer inquiry', 'Call, form or message', TOP, -4.75],
  ['Lead capture', 'Details saved', TOP, -1.9],
  ['AI processing', 'Sorted and answered', TOP, 0.95],
  ['Booking', 'A time is reserved', FOOT, 0.95],
  ['Notifications', 'You and your customer', FOOT, -1.9],
  ['Follow-up', 'Reminder sent', FOOT, -4.75],
]
const CARD: [number, number] = [1.98, 0.648]
/** Held upright, the chain runs straight down the middle of the room instead. */
const COLUMN: [string, string, number, number][] = STAGES.map(([title, detail], i) => [title, detail, 10.45 - i * 0.62, -2])
const NARROW: [number, number] = [1.66, 0.543]
/** Seconds the request spends reaching each stage. */
const STEP = 0.95
const LAP = STEP * STAGES.length + 0.9

function nodeTexture(title: string, detail: string, n: number) {
  const c = canvasTexture(660, 216)
  const { g, width: w, height: h } = c
  const draw = (lit: boolean) => {
    g.clearRect(0, 0, w, h)
    roundRect(g, 4, 4, w - 8, h - 8, 30)
    g.fillStyle = lit ? 'rgba(12, 66, 66, 0.97)' : 'rgba(9, 18, 22, 0.92)'
    g.fill()
    g.lineWidth = lit ? 6 : 3
    g.strokeStyle = lit ? COLOR.teal : 'rgba(217, 189, 140, 0.5)'
    g.stroke()
    g.textBaseline = 'middle'
    g.textAlign = 'center'
    g.beginPath()
    g.arc(86, h / 2, 40, 0, Math.PI * 2)
    g.fillStyle = lit ? COLOR.teal : 'rgba(217, 189, 140, 0.16)'
    g.fill()
    g.fillStyle = lit ? '#04201f' : '#e9d6b0'
    g.font = `700 42px ${DISPLAY}`
    g.fillText(String(n), 86, h / 2 + 3)
    g.textAlign = 'left'
    g.fillStyle = '#f4fbfa'
    g.font = `700 48px ${BODY}`
    g.fillText(title, 154, h / 2 - 28, w - 176)
    g.fillStyle = lit ? '#bdf1ea' : '#9fb8bd'
    g.font = `400 36px ${BODY}`
    g.fillText(detail, 154, h / 2 + 38, w - 176)
    c.texture.needsUpdate = true
  }
  draw(false)
  return { texture: c.texture, draw, lit: false }
}

const wireVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`
const wireFragment = /* glsl */ `
  uniform float head;
  uniform vec3 tint;
  varying vec2 vUv;
  void main() {
    float d = head - vUv.x;
    float pulse = d > 0.0 ? exp(-d * 9.0) : exp(d * 70.0);
    pulse *= step(-0.2, head) * step(head, 1.35);
    gl_FragColor = vec4(tint * (0.2 + pulse * 1.6), 1.0);
  }
`

/** The wire from one stage to the next, between the facing edges of their cards. */
function connection(a: [string, string, number, number], b: [string, string, number, number], card: [number, number]) {
  const level = a[2] === b[2]
  const side = Math.sign(b[3] - a[3])
  const from = level ? new THREE.Vector3(X + 0.02, a[2], a[3] + side * (card[0] / 2)) : new THREE.Vector3(X + 0.02, a[2] - card[1] / 2, a[3])
  const to = level ? new THREE.Vector3(X + 0.02, b[2], b[3] - side * (card[0] / 2)) : new THREE.Vector3(X + 0.02, b[2] + card[1] / 2, b[3])
  const geometry = new THREE.TubeGeometry(new THREE.LineCurve3(from, to), 24, 0.022, 6, false)
  const material = new THREE.ShaderMaterial({ uniforms: { head: { value: -1 }, tint: { value: raw(COLOR.teal) } }, vertexShader: wireVertex, fragmentShader: wireFragment, ...additive })
  return { geometry, material }
}

const tableFragment = /* glsl */ `
  uniform float time;
  uniform vec3 tint;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * vec2(8.4, 4.8);
    vec2 g = abs(fract(p * 1.6) - 0.5);
    float grid = smoothstep(0.47, 0.5, max(g.x, g.y));
    float r = length(p * vec2(0.7, 1.0));
    float ring = exp(-pow((r - mod(time * 1.4, 5.0)) * 5.0, 2.0)) * smoothstep(4.6, 1.0, r);
    float edge = smoothstep(0.5, 0.2, abs(vUv.x - 0.5)) * smoothstep(0.5, 0.2, abs(vUv.y - 0.5));
    gl_FragColor = vec4(tint * (grid * 0.2 + ring * 0.55) * edge, 1.0);
  }
`

export function Systems({ shared }: { shared: Shared }) {
  const upright = useThree((s) => s.size.width < s.size.height * 0.9) && shared.phone
  const card2: [number, number] = upright ? NARROW : CARD
  const built = useMemo(() => {
    const stages = upright ? COLUMN : STAGES
    const nodes = stages.map(([title, detail, y, z], i) => ({ ...nodeTexture(title, detail, i + 1), y, z }))
    const wires = stages.slice(1).map((b, i) => connection(stages[i]!, b, upright ? NARROW : CARD))
    const table = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, tint: { value: raw(COLOR.teal) } }, vertexShader: wireVertex, fragmentShader: tableFragment, ...additive })
    const screen = canvasTexture(1260, 540)
    return { nodes, wires, table, screen }
  }, [upright])
  useEffect(() => () => {
    for (const n of built.nodes) n.texture.dispose()
    for (const c of built.wires) { c.geometry.dispose(); c.material.dispose() }
    built.table.dispose()
    built.screen.texture.dispose()
  }, [built])

  const state = useRef({ step: -1, counts: [12, 7, 5], bars: [4, 6, 5, 8, 7, 9, 6], arrived: true })
  const group = useRef<THREE.Group>(null)
  const ring = useRef<THREE.Mesh>(null)

  const paint = () => {
    const { g, width: w, height: h, texture } = built.screen
    const s = state.current
    g.fillStyle = '#06171a'
    g.fillRect(0, 0, w, h)
    g.textBaseline = 'alphabetic'
    g.textAlign = 'left'
    g.fillStyle = '#eef5ff'
    g.font = `600 44px ${DISPLAY}`
    g.fillText('Today at a glance', 48, 76)
    g.textAlign = 'right'
    g.fillStyle = '#7fa6d0'
    g.font = `500 30px ${BODY}`
    g.fillText('Example data', w - 48, 74)
    g.textAlign = 'left'
    const tiles: [string, number, string][] = [['Inquiries', s.counts[0]!, COLOR.cyan], ['Booked', s.counts[1]!, COLOR.teal], ['Follow-ups sent', s.counts[2]!, COLOR.champagne]]
    tiles.forEach(([label, n, colour], i) => {
      const x = 48 + i * 396
      roundRect(g, x, 116, 372, 168, 20)
      g.fillStyle = 'rgba(67, 211, 200, 0.11)'
      g.fill()
      g.fillStyle = colour
      g.font = `700 90px ${DISPLAY}`
      g.fillText(String(n), x + 30, 214)
      g.fillStyle = '#a9c4e4'
      g.font = `400 30px ${BODY}`
      g.fillText(label, x + 30, 260)
    })
    g.fillStyle = '#a9c4e4'
    g.font = `400 28px ${BODY}`
    g.fillText('Requests this week', 48, 338)
    s.bars.forEach((v, i) => {
      const x = 48 + i * 170
      const height = v * 13
      roundRect(g, x, 486 - height, 110, height, 10)
      g.fillStyle = i === s.bars.length - 1 ? COLOR.champagne : 'rgba(67, 211, 200, 0.55)'
      g.fill()
      g.fillStyle = '#6f8fb4'
      g.font = `400 26px ${BODY}`
      g.fillText(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Today'][i]!, x + 18, 522)
    })
    texture.needsUpdate = true
  }
  useLayoutEffect(() => { paint() })

  useFrame(({ clock }, delta) => {
    const near = shared.shown > at('systems') - 1.2 && shared.shown < at('systems') + 0.9
    if (group.current) group.current.visible = near
    if (!near) return
    const t = clock.elapsedTime
    built.table.uniforms.time!.value = t
    if (ring.current) ring.current.rotation.x += delta * 0.25
    const lap = Math.floor(t / LAP)
    // where the request is, in stages
    const along = (t % LAP) / STEP
    built.wires.forEach((c, n) => (c.material.uniforms.head!.value = along > n && along < n + 1.35 ? along - n : -1))
    built.nodes.forEach((node, j) => {
      const on = along >= j && along < j + 1.15
      if (node.lit !== on) { node.lit = on; node.draw(on) }
    })
    const s = state.current
    if (lap !== s.step) { s.step = lap; s.arrived = false }
    if (!s.arrived && along > STAGES.length - 1) {
      s.arrived = true
      s.counts = s.counts[0]! > 38 ? [12, 7, 5] : [s.counts[0]! + 1, s.counts[1]! + 1, s.counts[2]! + (lap % 2)]
      s.bars[6] = Math.max(4, Math.min(11, Math.round(s.counts[0]! / 3.2)))
      paint()
    }
  })

  const card = (n: { texture: THREE.Texture; y: number; z: number }, key: number) => (
    <mesh key={key} position={[X, n.y, n.z]} rotation-y={-Math.PI / 2} renderOrder={7}>
      <planeGeometry args={card2} />
      <meshBasicMaterial map={n.texture} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  )
  const s = plan.systems.screen
  const table = plan.systems.table
  return (
    <>
      {/* on an upright phone the chain has the frame to itself */}
      <mesh visible={!upright} position={[s.centre[0]! - 0.045, s.centre[1]!, s.centre[2]!]} rotation-y={-Math.PI / 2}>
        <planeGeometry args={[s.size[0]!, s.size[1]!]} />
        <meshBasicMaterial map={built.screen.texture} toneMapped={false} color="#d8e4f4" />
      </mesh>
      <group ref={group}>
        <mesh position={[(table.x[0]! + table.x[1]!) / 2, table.top + 0.012, (table.z[0]! + table.z[1]!) / 2]} rotation={[-Math.PI / 2, 0, Math.PI / 2]} material={built.table} renderOrder={5}>
          <planeGeometry args={[table.z[1]! - table.z[0]!, table.x[1]! - table.x[0]!]} />
        </mesh>
        {built.wires.map((c, i) => <mesh key={i} geometry={c.geometry} material={c.material} renderOrder={6} />)}
        {built.nodes.map((n, i) => card(n, i))}
        <mesh ref={ring} visible={!upright} position={[X + 0.8, (TOP + FOOT) / 2, -1.9]} rotation-y={Math.PI / 2}>
          <torusGeometry args={[1.25, 0.008, 8, 96]} />
          <meshBasicMaterial color={COLOR.teal} toneMapped={false} transparent opacity={0.5} />
        </mesh>
      </group>
    </>
  )
}
