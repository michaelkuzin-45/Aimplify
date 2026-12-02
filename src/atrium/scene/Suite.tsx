/**
 * The consultation suite: the three presentation displays, each showing its package, a soft shaft of light over the one
 * being looked at, and the camera that moves between the bays.
 */
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { plan } from '../assets'
import type { Shared } from '../shared'
import { PLANS, type Plan } from '@/content/packages'
import { BODY, DISPLAY, additive, canvasTexture, raw } from './fx'
import { BOOTHS } from '../lib/booths'
import { Director } from '../lib/director'

const W = 1290
const H = 765

function draw(c: ReturnType<typeof canvasTexture>, p: Plan) {
  const { g, texture } = c
  const sky = g.createLinearGradient(0, 0, W, H)
  sky.addColorStop(0, '#17120d')
  sky.addColorStop(0.55, '#0c0a09')
  sky.addColorStop(1, '#14110f')
  g.fillStyle = sky
  g.fillRect(0, 0, W, H)
  const glow = g.createRadialGradient(W * 0.86, -40, 20, W * 0.86, -40, W * 0.75)
  glow.addColorStop(0, `${p.accent}55`)
  glow.addColorStop(1, `${p.accent}00`)
  g.fillStyle = glow
  g.fillRect(0, 0, W, H)
  g.strokeStyle = `${p.accent}66`
  g.lineWidth = 2
  g.strokeRect(34, 34, W - 68, H - 68)
  g.textBaseline = 'alphabetic'
  g.textAlign = 'left'
  g.fillStyle = '#f6efe2'
  g.font = `700 100px ${DISPLAY}`
  g.fillText(p.name, 86, 178)
  g.fillStyle = p.accent
  g.fillRect(90, 214, 150, 6)
  g.font = `700 190px ${DISPLAY}`
  g.fillStyle = '#fffaf0'
  const price = `$${p.price}`
  g.fillText(price, 78, 440)
  const wide = g.measureText(price).width
  g.font = `400 40px ${BODY}`
  g.fillStyle = '#c9bda8'
  g.fillText('a month', 90, 508)
  const x = Math.max(700, wide + 150)
  p.items.forEach((item, i) => {
    const y = 316 + i * 92
    g.beginPath()
    g.arc(x, y - 13, 8, 0, Math.PI * 2)
    g.fillStyle = p.accent
    g.fill()
    g.fillStyle = '#efe6d6'
    g.font = `500 40px ${BODY}`
    g.fillText(item, x + 32, y, W - x - 70)
  })
  g.fillStyle = '#8f8371'
  g.font = `400 30px ${BODY}`
  g.fillText(p.line, 90, H - 82)
  g.textAlign = 'right'
  g.font = `700 34px ${DISPLAY}`
  g.fillStyle = '#d9bd8c'
  g.fillText('AimPlify', W - 86, H - 82)
  texture.needsUpdate = true
}

const shaftVertex = /* glsl */ `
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
const shaftFragment = /* glsl */ `
  uniform float amount;
  uniform float time;
  uniform vec3 tint;
  varying vec3 vPos;
  varying vec3 vNorm;
  varying float vAlong;
  void main() {
    float facing = abs(dot(normalize(cameraPosition - vPos), normalize(vNorm)));
    float k = pow(facing, 2.6) * smoothstep(0.0, 0.55, vAlong) * (0.9 + 0.1 * sin(vAlong * 26.0 - time * 1.8)) * amount;
    gl_FragColor = vec4(tint * k * 0.16, 1.0);
  }
`

export function SuiteDisplays({ shared }: { shared: Shared }) {
  const built = useMemo(() => PLANS.map((p) => {
    const c = canvasTexture(W, H)
    draw(c, p)
    const material = new THREE.MeshBasicMaterial({ map: c.texture, toneMapped: false })
    const shaft = new THREE.ShaderMaterial({ uniforms: { amount: { value: 0.3 }, time: { value: 0 }, tint: { value: raw(p.accent) } }, vertexShader: shaftVertex, fragmentShader: shaftFragment, ...additive, side: THREE.FrontSide })
    return { c, material, shaft, p, lit: 0.8 }
  }), [])
  useEffect(() => {
    let alive = true
    // drawn again once the site's typefaces are certainly there
    Promise.all([`700 100px ${DISPLAY}`, `500 40px ${BODY}`].map((f) => document.fonts.load(f))).then(() => { if (alive) built.forEach((b) => draw(b.c, b.p)) }).catch(() => {})
    return () => { alive = false }
  }, [built])
  useLayoutEffect(() => () => built.forEach((b) => { b.c.texture.dispose(); b.material.dispose(); b.shaft.dispose() }), [built])
  useFrame(({ clock }, delta) => {
    const ease = 1 - Math.exp(-Math.min(delta, 0.1) * 3.2)
    built.forEach((b, i) => {
      // the others fall right back, so they never compete with the words beside the chosen one
      // a seated booth is the chosen one; otherwise the one under the pointer, otherwise the package page's choice
      const chosen = shared.seat >= 0 ? shared.seat : shared.hover >= 0 ? shared.hover : shared.plan
      const want = chosen < 0 ? 0.86 : chosen === i ? 1 : shared.seat >= 0 ? 0.3 : 0.45
      b.lit += (want - b.lit) * ease
      b.material.color.setScalar(b.lit)
      b.shaft.uniforms.time!.value = clock.elapsedTime
      b.shaft.uniforms.amount!.value = chosen < 0 ? 0.3 : chosen === i ? 1 : 0.15
    })
  })
  return (
    <>
      {plan.suite.displays.map((d, i) => (
        <group key={d.id}>
          <mesh position={[d.centre[0]!, d.centre[1]!, d.centre[2]! - 0.075]} rotation-y={Math.PI} material={built[i]!.material}>
            <planeGeometry args={[d.size[0]!, d.size[1]!]} />
          </mesh>
          <mesh position={[d.centre[0]!, 3, 27.5]} material={built[i]!.shaft} renderOrder={9}>
            <cylinderGeometry args={[0.55, 2.1, 6, 48, 1, true]} />
          </mesh>
          <BoothHit shared={shared} i={i} x={d.centre[0]!} />
        </group>
      ))}
    </>
  )
}

/** Invisible, clickable: a booth's screen and the seating in front of it. */
function BoothHit({ shared, i, x }: { shared: Shared; i: number; x: number }) {
  const hidden = useMemo(() => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }), [])
  useLayoutEffect(() => () => hidden.dispose(), [hidden])
  const handlers = {
    onClick: (e: { stopPropagation: () => void; delta: number }) => { if (e.delta < 8) { e.stopPropagation(); shared.pick?.(i) } },
    onPointerOver: (e: { stopPropagation: () => void }) => { e.stopPropagation(); shared.hover = i; document.body.style.cursor = 'pointer' },
    onPointerOut: () => { if (shared.hover === i) shared.hover = -1; document.body.style.cursor = '' },
  }
  return (
    <>
      <mesh position={[x, 2.6, 31.2]} material={hidden} {...handlers}><boxGeometry args={[4.5, 2.8, 0.2]} /></mesh>
      <mesh position={[x, 0.7, 28.6]} material={hidden} {...handlers}><boxGeometry args={[4.6, 1.4, 3.6]} /></mesh>
    </>
  )
}

/** [where the camera stands, what it looks at, lens] for the whole room and for each bay. */
const VIEWS: [number[], number[], number][] = [
  [[0, 2.35, 19.3], [0, 2.35, 31.3], 66],
  [[4.5, 2.2, 21.5], [6.6, 2.4, 31.3], 51],
  [[0, 2.2, 21.2], [0, 2.4, 31.3], 49],
  [[-4.5, 2.2, 21.5], [-6.6, 2.4, 31.3], 51],
]

/** Moves between the bays. `shared.plan` says which (-1 the whole room); `shared.nudge` slides it clear of the words. */
export function SuiteRig({ shared }: { shared: Shared }) {
  const now = useRef({ position: new THREE.Vector3(), target: new THREE.Vector3(), fov: 60, started: false, x: 0, y: 0, nudge: 0, rise: 0 })
  const goal = useMemo(() => ({ position: new THREE.Vector3(), target: new THREE.Vector3() }), [])
  const forward = useMemo(() => new THREE.Vector3(), [])
  const right = useMemo(() => new THREE.Vector3(), [])
  const director = useMemo(() => new Director(BOOTHS, shared.phone), [shared.phone])
  useFrame(({ camera, clock, size }, delta) => {
    const lens = camera as THREE.PerspectiveCamera
    director.go(shared.seat)
    director.update(delta)
    // a phone is told to keep drawing while the camera travels
    if (director.moving) shared.touched = performance.now()
    const seatedRoute = director.booth >= 0 || director.moving
    const devPose = import.meta.env.DEV ? (window as unknown as { __pose?: [number[], number[], number] }).__pose : undefined
    const [p, t, fov] = devPose ?? (seatedRoute ? [director.position.toArray(), director.target.toArray(), director.fov] as [number[], number[], number] : (VIEWS[shared.plan + 1] ?? VIEWS[0]!))
    goal.position.set(p[0]!, p[1]!, p[2]!)
    goal.target.set(t[0]!, t[1]!, t[2]!)
    const s = now.current
    // on a route the camera is placed exactly; the damping below takes over again at the overview
    const exact = seatedRoute || !!devPose
    if (!s.started) {
      // arrive from a step further back
      s.started = true
      s.nudge = shared.nudge
      s.rise = shared.rise
      s.position.copy(goal.position).add(right.set(goal.position.x * -0.25, 0.25, -1.6))
      s.target.copy(goal.target)
      s.fov = fov + 5
    }
    const dt = Math.min(delta, 0.1)
    const ease = 1 - Math.exp(-dt * 2.1)
    if (exact) { s.position.copy(goal.position); s.target.copy(goal.target); s.fov = fov } else {
      s.position.lerp(goal.position, ease)
      s.target.lerp(goal.target, 1 - Math.exp(-dt * 2.6))
      s.fov += (fov - s.fov) * ease
    }
    s.x += (shared.px - s.x) * ease
    s.y += (shared.py - s.y) * ease
    forward.copy(s.target).sub(s.position).normalize()
    right.set(-forward.z, 0, forward.x).normalize()
    const time = clock.elapsedTime
    lens.position.copy(s.position).addScaledVector(right, (s.x * 0.16 + Math.sin(time * 0.21) * 0.03) * (1 - director.s * 0.85)).addScaledVector(forward, shared.dive * 1.2)
    lens.position.y += (-s.y * 0.09 + Math.sin(time * 0.31) * 0.018) * (1 - director.s * 0.85)
    lens.position.z = Math.max(19.1, lens.position.z)
    // a seated visitor barely sways: the head is resting
    lens.lookAt(s.target)
    const aspect = size.width / size.height
    const tall = aspect < 0.9
    const fit = tall ? 1.5 * Math.max(1, 0.58 / aspect) : Math.max(1, (16 / 9) * 0.86 / aspect)
    lens.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(s.fov) / 2) * fit)) * (1 - shared.dive * 0.1)
    const reach = Math.min(1, Math.max(0.45, (1.78 / aspect) * 0.9 + 0.1))
    // the picture script asks for the room centred
    const centred = tall || (import.meta.env.DEV && '__nudge' in window)
    // the room slides clear of the words smoothly as the page's words change
    s.nudge += (shared.nudge - s.nudge) * ease
    s.rise += (shared.rise - s.rise) * ease
    const across = centred ? 0 : s.nudge * reach
    const up = centred ? 0 : s.rise
    lens.setViewOffset(size.width, size.height, -across * size.width, up * size.height, size.width, size.height)
  }, -1)
  return null
}
