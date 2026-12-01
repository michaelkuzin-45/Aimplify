import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { modestGraphics, type LiveTier } from './lib/capability'
import { warmUp } from './lib/warmUp'
import type { Shared } from './shared'
import { Building } from './scene/Building'
import { Blooms, Dust, SignalLines } from './scene/Light'
import { Martian } from './scene/Martian'
import { Rig } from './scene/Rig'
import { NovaRoom } from './scene/NovaRoom'
import { Chandelier } from './scene/Chandelier'
import { SuiteDisplays, SuiteRig } from './scene/Suite'
import type { Part } from './assets'
import { Plaques, Screens } from './scene/Screens'
import { GamesStage, Plinths } from './scene/Stage'
import { Systems } from './scene/Systems'
import { Mirrored } from './scene/fx'
import { makeRooms } from './scene/rooms'

export interface AtriumCanvasProps {
  tier: LiveTier
  shared: Shared
  /** The canvas is on screen: when false nothing is drawn. */
  active: boolean
  onReady: () => void
  onFail: () => void
  /** Which part of the building: the walk through it, or the consultation suite. */
  part?: Part
}

const MAX_DPR: Record<LiveTier, number> = { full: 1.4, lite: 1.25, mobile: 1.5 }
/**
 * On a phone the scene is drawn at full rate while the visitor is moving through it, and at half rate while they are
 * reading, which spares the battery.
 */
function Pace({ shared, active }: { shared: Shared; active: boolean }) {
  const advance = useThree((s) => s.advance)
  useEffect(() => {
    if (!active) return
    let frame = 0
    let last = 0
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      const busy = shared.shown !== shared.target || now - shared.touched < 1500
      if (!busy && now - last < 31) return
      last = now
      advance(now / 1000)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [advance, shared, active])
  return null
}

/** Dev server only: `?capture` draws at a high fixed resolution, for the room pictures (npm run stills). */
const CAPTURE = import.meta.env.DEV && new URLSearchParams(window.location.search).has('capture')

/**
 * Lowers the drawing resolution if the device cannot keep up, and gives it back when it can. Changing resolution costs a
 * long frame, so it only happens while the camera is at rest.
 */
function Governor({ shared, max, start, onDpr }: { shared: Shared; max: number; start: number; onDpr: (n: number) => void }) {
  // a phone resting between touches draws at half rate on purpose, so only moving frames are judged
  const state = useRef({ frames: 0, total: 0, dpr: start, wanted: start, settle: 90 })
  useFrame((_, delta) => {
    const s = state.current
    // the first second and a half is spent warming up and says nothing about the device
    if (s.settle > 0) { s.settle--; return }
    if (delta < 0.25 && !(shared.phone && performance.now() - shared.touched > 1500)) {
      s.frames++
      s.total += delta
      if (s.frames >= 75) {
        const mean = (s.total / s.frames) * 1000
        const next = mean > 24 ? s.dpr - 0.15 : mean > 19.5 ? s.dpr - 0.08 : mean < 17.2 ? s.dpr + 0.05 : s.dpr
        s.wanted = Math.round(Math.min(max, Math.max(0.7, next)) * 100) / 100
        s.frames = 0
        s.total = 0
      }
    }
    if (s.wanted !== s.dpr && shared.shown === shared.target) {
      s.dpr = s.wanted
      onDpr(s.dpr)
    }
  })
  return null
}

function Scene({ tier, shared, onReady, part }: Pick<AtriumCanvasProps, 'tier' | 'shared' | 'onReady'> & { part: Part }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const rooms = useMemo(() => makeRooms(gl, tier === 'full' ? 256 : 128), [gl, tier])
  const phone = tier === 'mobile'
  useEffect(() => () => rooms.dispose(), [rooms])
  const report = useRef(onReady)
  report.current = onReady
  const full = tier === 'full'

  // Everything has loaded once this runs (effects run after the children's). Photograph the rooms for their reflections
  // and prepare every shader and texture before the picture is shown, so nothing stalls mid-visit.
  useEffect(() => {
    let alive = true
    const photograph = () => {
      const hidden: THREE.Object3D[] = []
      const left: THREE.Object3D[] = []
      scene.traverse((o) => {
        if (o.userData.unreflected) left.push(o)
        else if (!o.visible) { hidden.push(o); o.visible = true }
      })
      const was = left.map((o) => o.visible)
      left.forEach((o) => (o.visible = false))
      rooms.capture(scene)
      left.forEach((o, i) => (o.visible = was[i]!))
      hidden.forEach((o) => (o.visible = false))
    }
    const prepare = async () => {
      // the lettering inside the scene is drawn with the site's typefaces
      await Promise.all(['600 40px "Syne"', '700 40px "Syne"', '400 30px "DM Sans"', '600 30px "DM Sans"'].map((f) => document.fonts.load(f))).catch(() => {})
      if (!alive) return
      photograph()
      await warmUp(gl, scene, camera)
      if (!alive) return
      requestAnimationFrame(() => alive && report.current())
    }
    void prepare()
    return () => { alive = false }
  }, [gl, scene, camera, rooms])

  if (part === 'suite') {
    return (
      <>
        <Building tier={tier} shared={shared} rooms={rooms} part="suite" />
        <SuiteDisplays shared={shared} />
        <Dust count={full ? 120 : 50} min={[-8, 0.8, 21]} max={[8, 5.4, 30]} colour="#ffe2b8" />
        <Blooms />
      </>
    )
  }

  return (
    <>
      <Building tier={tier} shared={shared} rooms={rooms} />
      <Mirrored tier={tier} floor={0}>{(mirrored) => <Chandelier share={(full ? 1 : phone ? 0.45 : 0.6) * (mirrored ? 0.4 : 1)} shared={shared} rooms={rooms} mirrored={mirrored} />}</Mirrored>
      <SignalLines />
      <Screens />
      <Plaques />
      <group userData={{ unreflected: true }}><Martian tier={tier} shared={shared} /></group>
      <Systems shared={shared} />
      <group userData={{ unreflected: true }}><GamesStage shared={shared} count={full ? 420 : 200} /></group>
      <Plinths shared={shared} rooms={rooms} />
      <NovaRoom shared={shared} phone={phone} />
      <Dust count={full ? 520 : phone ? 130 : 240} min={[-13, 0.6, -16]} max={[13, 12, 15]} colour="#ffe2b8" />
      <Blooms />
    </>
  )
}

class Boundary extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: unknown) { console.warn('[atrium] 3D failed, showing pictures', error); this.props.onFail() }
  render() { return this.state.failed ? null : this.props.children }
}

export default function AtriumCanvas({ tier, shared, active, onReady, onFail, part = 'walk' }: AtriumCanvasProps) {
  const [limit] = useState(() => (CAPTURE ? 1.5 : Math.min(window.devicePixelRatio || 1, MAX_DPR[tier])))
  const [dpr, setDpr] = useState(limit)
  return (
    <Boundary onFail={onFail}>
      <Canvas
        className="atrium-canvas"
        aria-hidden="true"
        dpr={dpr}
        frameloop={!active || tier === 'mobile' ? 'never' : 'always'}
        camera={{ fov: 60, near: 0.12, far: 120 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        // let a finger scroll the page
        style={{ touchAction: 'pan-y' }}
        onCreated={({ gl, scene }) => {
          scene.background = new THREE.Color('#0b0a0c')
          gl.toneMapping = THREE.NeutralToneMapping
          gl.toneMappingExposure = 1.13
          gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); onFail() })
          if (!CAPTURE && modestGraphics(gl.getContext())) setDpr(Math.min(limit, 1))
          if (import.meta.env.DEV) (window as unknown as { __gl: unknown }).__gl = gl
        }}
      >
        {part === 'suite' ? <SuiteRig shared={shared} /> : <Rig shared={shared} />}
        {tier === 'mobile' && <Pace shared={shared} active={active} />}
        <Suspense fallback={null}>
          <Scene tier={tier} shared={shared} onReady={onReady} part={part} />
          {!CAPTURE && <Governor shared={shared} max={limit} start={dpr} onDpr={setDpr} />}
        </Suspense>
      </Canvas>
    </Boundary>
  )
}
