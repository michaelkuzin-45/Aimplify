/**
 * Martian's reveal. A curtain of light stands on the stage and lifts as the visitor comes through the arch; behind it
 * the character floats, with a ring that moves like a voice and three glass panels playing a sample call.
 * The character is the approved model. It is given small movements of its parts only: it blinks, tilts its head, perks
 * its ears, waves, and moves with the voice of a live conversation.
 */
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { atriumAssets, plan } from '../assets'
import type { LiveTier } from '../lib/capability'
import { at, ramp } from '../story'
import type { Shared } from '../shared'
import { COLOR } from '@/content/rooms'
import { BODY, DISPLAY, additive, canvasTexture, raw, roundRect } from './fx'
import { animate, rig } from './martianRig'
import { speakWith, voice } from '@/voice/store'

const [MX, MY, MZ] = plan.rotunda.martian as [number, number, number]
const ROOM = at('martian')
const reveal = (u: number) => ramp(u, ROOM - 0.3, ROOM - 0.02)

/**
 * A little photo studio for the character to reflect, bright like the room the approved design was rendered in:
 * a soft violet surround, a large warm softbox overhead and in front, cyan to one side and violet to the other.
 */
function studio(gl: THREE.WebGLRenderer) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#5a479c')
  const card = (colour: string, strength: number, w: number, h: number, pos: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(strength), side: THREE.DoubleSide }))
    m.position.set(...pos)
    m.lookAt(0, 0, 0)
    scene.add(m)
  }
  card('#b392ff', 4.2, 3.2, 8, [-6, 1, 1.5])
  card('#6fe8ff', 3.8, 2.6, 7, [6, 0.5, -0.5])
  card('#fff6ee', 5.2, 6, 3.4, [-1, 6.5, 3])
  card('#ffffff', 2.2, 3.5, 4.5, [-3.5, 2, 6])
  card('#d9ccff', 1.4, 5, 4, [3.5, 0, 6.5])
  card('#241a55', 1.0, 14, 4, [0, -6, 1])
  const pmrem = new THREE.PMREMGenerator(gl)
  const target = pmrem.fromScene(scene, 0.025)
  pmrem.dispose()
  scene.traverse((o) => {
    const m = o as THREE.Mesh
    if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose() }
  })
  return target
}

/** The glowing parts, in the colours of the approved renders. */
const GLOW: Record<string, string> = { Blue: '#46a0ff', Cyan: '#2fd4ff', Violet: '#c25cff', Highlight: '#ffffff' }

function Character({ shared, tier }: { shared: Shared; tier: LiveTier }) {
  const gl = useThree((s) => s.gl)
  const url = useMemo(() => atriumAssets(tier).martian, [tier])
  const model = useGLTF(url, false)
  const built = useMemo(() => {
    const root = model.scene.clone(true)
    const made: THREE.Material[] = []
    const cache = new Map<string, THREE.Material>()
    root.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const source = mesh.material as THREE.MeshStandardMaterial
      const name = source.name
      let m = cache.get(name)
      if (!m) {
        if (/^(Blue|Cyan|Violet|Highlight)/.test(name)) {
          m = new THREE.MeshBasicMaterial({ color: new THREE.Color(GLOW[name.split(String.fromCharCode(46))[0]] ?? '#ffffff'), toneMapped: false })
        } else if (name.startsWith('Iris')) {
          m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
        } else if (name.startsWith('Pupil')) {
          m = new THREE.MeshBasicMaterial({ color: '#05030c' })
        } else if (name.startsWith('Visor')) {
          m = new THREE.MeshStandardMaterial({ color: '#0a0818', metalness: 0.35, roughness: 0.05, envMapIntensity: 0.9 })
        } else if (name.startsWith('Graphite')) {
          m = new THREE.MeshStandardMaterial({ color: '#23222f', metalness: 0.85, roughness: 0.28, envMapIntensity: 1.1 })
        } else {
          // a glossy lacquer: the body colour under a clear coat
          const shell = new THREE.MeshPhysicalMaterial({ color: source.color.clone(), metalness: 0.05, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.15 })
          shell.emissive.copy(source.color).multiplyScalar(0.07)
          m = shell
        }
        cache.set(name, m)
        made.push(m)
      }
      // the irises run from violet below to cyan above
      if (name.startsWith('Iris')) {
        const g = mesh.geometry.clone()
        g.computeBoundingBox()
        const { min, max } = g.boundingBox!
        const p = g.getAttribute('position')
        const colours = new Float32Array(p.count * 3)
        const low = new THREE.Color('#b43cff')
        const high = new THREE.Color('#2fd0ff')
        const c = new THREE.Color()
        for (let i = 0; i < p.count; i++) c.copy(low).lerp(high, (p.getY(i) - min.y) / Math.max(1e-6, max.y - min.y)).toArray(colours, i * 3)
        g.setAttribute('color', new THREE.BufferAttribute(colours, 3))
        mesh.geometry = g
      }
      mesh.material = m
    })
    // its parts are hung on pivots so they can move; nothing about their shape changes
    const joints = rig(root)
    // centre it on its own middle and give it the height we want
    const box = new THREE.Box3().setFromObject(root)
    const size = box.getSize(new THREE.Vector3())
    const centre = box.getCenter(new THREE.Vector3())
    const scale = 3.05 / size.y
    const holder = new THREE.Group()
    root.position.set(-centre.x * scale, -centre.y * scale, -centre.z * scale)
    root.scale.multiplyScalar(scale)
    holder.add(root)
    return { holder, made, joints }
  }, [model])
  // the studio is drawn on the graphics card, so it is made (and thrown away) with the effect, not with the memo
  useLayoutEffect(() => {
    const env = studio(gl)
    for (const m of built.made) if (m instanceof THREE.MeshStandardMaterial) { m.envMap = env.texture; m.needsUpdate = true }
    return () => { env.dispose(); built.made.forEach((m) => m.dispose()) }
  }, [built, gl])

  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock, camera }, delta) => {
    const g = ref.current
    if (!g) return
    const t = clock.elapsedTime
    const k = reveal(shared.shown)
    // as the eye lifts to Martian Nova, Martian steps down out of the way
    const gone = ramp(shared.shown, ROOM + 0.3, ROOM + 0.82)
    g.visible = gone < 0.99
    g.position.set(MX, MY + 0.4 + Math.sin(t * 1.15) * 0.085 - (1 - k) * 0.45 - gone * 2.4, MZ)
    g.scale.setScalar((0.9 + k * 0.1) * (1 - gone * 0.85))
    // turns gently to face whoever is looking
    const face = Math.atan2(camera.position.x - MX, camera.position.z - MZ)
    const ease = 1 - Math.exp(-delta * 3)
    g.rotation.y += (face * 0.7 + shared.px * 0.34 + Math.sin(t * 0.4) * 0.05 - g.rotation.y) * ease
    g.rotation.x += (shared.py * -0.08 - g.rotation.x) * ease
    g.rotation.z = Math.sin(t * 0.8) * 0.018
    animate(built.joints, t, delta, voice.level, shared.px, shared.py)
  })
  return (
    <group
      ref={ref}
      // touching the character starts a conversation
      onClick={(e) => { if (e.delta < 8 && Math.abs(shared.shown - ROOM) < 0.4) { e.stopPropagation(); speakWith('martian') } }}
      onPointerOver={() => { document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
    >
      <primitive object={built.holder} />
    </group>
  )
}

const curtainVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vPos;
  varying vec3 vNorm;
  void main() {
    vUv = uv;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vPos = w.xyz;
    vNorm = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`
const curtainFragment = /* glsl */ `
  uniform float time;
  uniform float open;
  uniform vec3 tint;
  uniform vec3 tint2;
  varying vec2 vUv;
  varying vec3 vPos;
  varying vec3 vNorm;
  float hash(float n) { return fract(sin(n) * 43758.5453); }
  void main() {
    float col = floor(vUv.x * 150.0);
    float flow = fract(vUv.y * (0.7 + hash(col) * 0.9) - time * (0.12 + hash(col + 3.0) * 0.3));
    float streak = pow(flow, 5.0) * (0.35 + hash(col + 9.0));
    // the curtain lifts from the floor upward, with a bright hem
    float hem = open * 1.15 - 0.08;
    float above = smoothstep(hem, hem + 0.06, vUv.y);
    float edge = exp(-pow((vUv.y - hem - 0.03) * 22.0, 2.0)) * step(0.001, open);
    float face = abs(dot(normalize(cameraPosition - vPos), normalize(vNorm)));
    float body = (0.16 + streak * 0.6) * (0.35 + 0.65 * face) * smoothstep(1.0, 0.55, vUv.y);
    float k = (body * above + edge * 1.1) * (1.0 - smoothstep(0.82, 1.0, open));
    gl_FragColor = vec4(mix(tint, tint2, vUv.y) * k, 1.0);
  }
`

function Curtain({ shared }: { shared: Shared }) {
  const material = useMemo(() => new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, open: { value: 0 }, tint: { value: raw(COLOR.violet) }, tint2: { value: raw('#4bd8ff') } }, vertexShader: curtainVertex, fragmentShader: curtainFragment, ...additive }), [])
  useLayoutEffect(() => () => material.dispose(), [material])
  const mesh = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    const open = reveal(shared.shown)
    material.uniforms.time!.value = clock.elapsedTime
    material.uniforms.open!.value = open
    if (mesh.current) mesh.current.visible = open < 0.995
  })
  return (
    <mesh ref={mesh} position={[MX, 4.2, MZ]} material={material} renderOrder={10}>
      <cylinderGeometry args={[2.25, 2.25, 7, 96, 1, true]} />
    </mesh>
  )
}

const BARS = 120
/** A ring of fine bars behind the character that moves like a voice while it is speaking. */
function Voice({ shared, speaking }: { shared: Shared; speaking: React.RefObject<number> }) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  const material = useMemo(() => new THREE.MeshBasicMaterial({ ...additive, toneMapped: false }), [])
  useLayoutEffect(() => {
    const m = mesh.current!
    const a = new THREE.Color(COLOR.violet)
    const b = new THREE.Color('#5fe6ff')
    const c = new THREE.Color()
    for (let i = 0; i < BARS; i++) m.setColorAt(i, c.copy(a).lerp(b, 0.5 - 0.5 * Math.cos((i / BARS) * Math.PI * 4)))
    m.instanceColor!.needsUpdate = true
    return () => material.dispose()
  }, [material])
  const helper = useMemo(() => new THREE.Object3D(), [])
  const level = useRef(0)
  useFrame(({ clock }, delta) => {
    const m = mesh.current
    if (!m) return
    const t = clock.elapsedTime
    const k = reveal(shared.shown)
    // a live conversation takes over from the sample call
    const heard = voice.speaking ? Math.min(1, 0.25 + voice.level * 1.2) : (speaking.current ?? 0)
    level.current += (heard - level.current) * (1 - Math.exp(-delta * (voice.speaking ? 14 : 7)))
    for (let i = 0; i < BARS; i++) {
      const a = (i / BARS) * Math.PI * 2
      const wave = Math.abs(Math.sin(a * 7 + t * 5.1) * Math.sin(a * 3 - t * 3.4) + Math.sin(a * 13 + t * 8) * 0.4)
      const length = 0.05 + (0.07 + level.current * 0.62) * wave * k
      const r = 2.02 + length / 2
      helper.position.set(Math.cos(a) * r, Math.sin(a) * r, 0)
      helper.rotation.z = a - Math.PI / 2
      helper.scale.set(1, length, 1)
      helper.updateMatrix()
      m.setMatrixAt(i, helper.matrix)
    }
    m.instanceMatrix.needsUpdate = true
    material.opacity = (0.25 + k * 0.6) * (1 - ramp(shared.shown, ROOM + 0.25, ROOM + 0.7))
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, material, BARS]} position={[MX, MY + 0.4, MZ - 1.15]} frustumCulled={false} renderOrder={6}>
      <planeGeometry args={[0.028, 1]} />
    </instancedMesh>
  )
}

const CALL: { who: 'Caller' | 'Martian'; text: string }[] = [
  { who: 'Caller', text: 'Do you have anything open tomorrow?' },
  { who: 'Martian', text: 'Yes. 9:00 am or 1:30 pm. Which works?' },
  { who: 'Caller', text: '9 works for me.' },
  { who: 'Martian', text: 'Booked. What name and number for the reminder?' },
  { who: 'Caller', text: 'Sam, 555-0114.' },
  { who: 'Martian', text: "Thanks, Sam. You're all set." },
]
const SKILLS = ['Answers calls', 'Qualifies leads', 'Books appointments', 'Follows up']
const TYPE = 34 // letters a second
const GAP = 0.9
const times = CALL.reduce<{ from: number; to: number }[]>((list, l) => {
  const from = (list.at(-1)?.to ?? 0.4) + GAP
  list.push({ from, to: from + l.text.length / TYPE })
  return list
}, [])
const LOOP = times.at(-1)!.to + 5

function glassPanel(g: CanvasRenderingContext2D, w: number, h: number) {
  g.clearRect(0, 0, w, h)
  roundRect(g, 3, 3, w - 6, h - 6, 30)
  const fill = g.createLinearGradient(0, 0, w, h)
  fill.addColorStop(0, 'rgba(24, 18, 54, 0.86)')
  fill.addColorStop(1, 'rgba(8, 10, 26, 0.8)')
  g.fillStyle = fill
  g.fill()
  const edge = g.createLinearGradient(0, 0, w, h)
  edge.addColorStop(0, 'rgba(180, 150, 255, 0.95)')
  edge.addColorStop(0.5, 'rgba(150, 130, 255, 0.18)')
  edge.addColorStop(1, 'rgba(100, 230, 255, 0.7)')
  g.strokeStyle = edge
  g.lineWidth = 3
  g.stroke()
}

function wrap(g: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word
    if (g.measureText(next).width > width && line) { lines.push(line); line = word } else line = next
  }
  if (line) lines.push(line)
  return lines
}

function Panels({ shared, speaking }: { shared: Shared; speaking: React.RefObject<number> }) {
  const built = useMemo(() => ({ call: canvasTexture(720, 760), booking: canvasTexture(640, 340), skills: canvasTexture(640, 420) }), [])
  useEffect(() => () => Object.values(built).forEach((c) => c.texture.dispose()), [built])
  const group = useRef<THREE.Group>(null)
  const call = useRef({ t: -1, since: 1 })
  const drawn = useRef({ call: '', booking: '', skills: '' })

  useFrame(({ clock, size }, delta) => {
    const k = ramp(shared.shown, ROOM - 0.16, ROOM + 0.02)
    const g = group.current
    if (!g) return
    // a tall window has no room beside the character for the glass panels
    g.visible = k > 0.01 && shared.shown < ROOM + 0.5 && size.width > size.height * 0.9
    if (!g.visible) { call.current.t = -1; speaking.current = 0; return }
    g.children.forEach((child, i) => {
      const side = i === 0 ? -1 : 1
      child.position.x = (child.userData.x as number) + side * (1 - k) * 1.5
      child.position.y = (child.userData.y as number) + Math.sin(clock.elapsedTime * 0.7 + i * 2) * 0.05
      const m = (child as THREE.Mesh).material as THREE.MeshBasicMaterial
      m.opacity = ramp(k, i * 0.18, 0.64 + i * 0.18)
    })
    // the visitor walks in on a call already under way, with the first exchange on the glass
    // The call keeps its own count of seconds: the scene's clock starts again whenever drawing pauses.
    const c0 = call.current
    const step = Math.min(delta, 0.1)
    if (c0.t < 0) { c0.t = times[2]!.from; c0.since = 1 } else { c0.t = (c0.t + step) % LOOP; c0.since += step }
    const t = c0.t
    const talking = times.findIndex((x) => t >= x.from && t < x.to)
    speaking.current = talking < 0 ? 0.04 : CALL[talking]!.who === 'Martian' ? 1 : 0.35
    // the pictures are redrawn a dozen times a second at most
    if (c0.since < 0.08) return
    c0.since = 0
    const typed = CALL.map((l, i) => Math.max(0, Math.min(l.text.length, Math.floor((t - times[i]!.from) * TYPE)))).join()
    const state = `${t > times[3]!.from}${t > times[4]!.to}`
    const skill = String(Math.min(SKILLS.length - 1, Math.floor((t / LOOP) * SKILLS.length)))
    const was = drawn.current
    const changed = { call: was.call !== typed, booking: was.booking !== state, skills: was.skills !== skill }
    drawn.current = { call: typed, booking: state, skills: skill }

    if (changed.call) {
      const { g: c, width: w, height: h, texture } = built.call
      glassPanel(c, w, h)
      c.textBaseline = 'alphabetic'
      c.fillStyle = '#f3efff'
      c.font = `600 40px ${DISPLAY}`
      c.fillText('Sample call', 40, 74)
      c.fillStyle = '#a99fd0'
      c.font = `400 28px ${BODY}`
      c.fillText('9:14 pm, after closing', 40, 114)
      c.font = `500 30px ${BODY}`
      const shown = CALL.map((l, i) => ({ ...l, text: l.text.slice(0, Math.max(0, Math.floor((t - times[i]!.from) * TYPE))), full: l.text })).filter((l) => l.text)
      // newest at the bottom; older ones leave by the top
      let y = h - 30
      for (let i = shown.length - 1; i >= 0; i--) {
        const l = shown[i]!
        const lines = wrap(c, l.full, 480)
        const boxH = lines.length * 40 + 34
        const boxW = Math.max(...lines.map((x) => c.measureText(x).width)) + 52
        y -= boxH + 16
        if (y < 138) break
        const mine = l.who === 'Martian'
        const x = mine ? 40 : w - 40 - boxW
        roundRect(c, x, y, boxW, boxH, 22)
        c.fillStyle = mine ? 'rgba(139, 104, 255, 0.42)' : 'rgba(255, 255, 255, 0.09)'
        c.fill()
        c.fillStyle = '#f6f3ff'
        let left = l.text.length
        lines.forEach((line, n) => {
          c.fillText(line.slice(0, Math.max(0, left)), x + 26, y + 46 + n * 40)
          left -= line.length + 1
        })
      }
      texture.needsUpdate = true
    }
    if (changed.booking) {
      const { g: c, width: w, height: h, texture } = built.booking
      glassPanel(c, w, h)
      const booked = t > times[3]!.from
      const named = t > times[4]!.to
      c.fillStyle = '#f3efff'
      c.font = `600 38px ${DISPLAY}`
      c.fillText(booked ? 'New booking' : 'Listening', 40, 72)
      c.beginPath()
      c.arc(w - 56, 58, 11, 0, Math.PI * 2)
      c.fillStyle = booked ? '#43d3c8' : '#a98fff'
      c.fill()
      const rows = [['When', booked ? 'Tomorrow, 9:00 am' : ''], ['Who', named ? 'Sam, 555-0114' : ''], ['Reminder', named ? 'Scheduled' : '']]
      rows.forEach(([a, b], i) => {
        const y = 140 + i * 66
        c.fillStyle = '#a99fd0'
        c.font = `400 28px ${BODY}`
        c.fillText(a!, 40, y)
        if (b) {
          c.fillStyle = '#ffffff'
          c.font = `600 30px ${BODY}`
          c.fillText(b, 220, y)
        } else {
          roundRect(c, 220, y - 20, 230 - i * 40, 16, 8)
          c.fillStyle = 'rgba(255, 255, 255, 0.1)'
          c.fill()
        }
      })
      texture.needsUpdate = true
    }
    if (changed.skills) {
      const { g: c, width: w, texture, height: h } = built.skills
      glassPanel(c, w, h)
      const on = Math.min(SKILLS.length - 1, Math.floor((t / LOOP) * SKILLS.length))
      SKILLS.forEach((s, i) => {
        const y = 50 + i * 86
        if (i === on) {
          roundRect(c, 24, y - 8, w - 48, 74, 20)
          c.fillStyle = 'rgba(139, 104, 255, 0.3)'
          c.fill()
        }
        c.beginPath()
        c.arc(66, y + 29, 9, 0, Math.PI * 2)
        c.fillStyle = i === on ? '#7ff2ff' : '#6d5fb0'
        c.fill()
        c.fillStyle = i === on ? '#ffffff' : '#c3bbe4'
        c.font = `600 34px ${BODY}`
        c.fillText(s, 102, y + 41)
      })
      texture.needsUpdate = true
    }
  })

  const panel = (map: THREE.Texture, w: number, h: number, x: number, y: number, z: number, turn: number) => (
    <mesh position={[x, y, z]} rotation-y={turn} userData={{ x, y }} renderOrder={11}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={map} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  )
  return (
    <group ref={group}>
      {panel(built.call.texture, 2.6, 2.74, -3.55, 3.05, MZ + 0.5, 0.36)}
      {panel(built.booking.texture, 2.4, 1.27, 3.55, 4.02, MZ + 0.35, -0.36)}
      {panel(built.skills.texture, 2.4, 1.575, 3.6, 2.3, MZ + 0.55, -0.36)}
    </group>
  )
}

export function Martian({ tier, shared }: { tier: LiveTier; shared: Shared }) {
  const speaking = useRef(0)
  const group = useRef<THREE.Group>(null)
  // nothing here is drawn until the rotunda can be seen
  useFrame(() => { if (group.current) group.current.visible = shared.shown > ROOM - 1.4 && shared.shown < ROOM + 1.5 })
  return (
    <group ref={group}>
      <Character shared={shared} tier={tier} />
      <Voice shared={shared} speaking={speaking} />
      <Curtain shared={shared} />
      <Panels shared={shared} speaking={speaking} />
    </group>
  )
}
