/**
 * The camera. On the rooftop it opens with a journey from the lounge, through the glass doors and onto the terrace, then
 * follows the visitor's scroll along the authored walk; choosing a project carries it up to that door and through. In a
 * room it comes in by the doorway and then rests, moving between the room's views on request.
 */
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { LiveTier } from '@/atrium/lib/capability'
import type { Control } from './control'
import { between, ease, makePath, newPose, type Pose } from './path'
import { DOORS_STOP, ROOM_VIEWS, STOPS, raised, roomEntry, through } from './route'

export const ARRIVAL = 17
export const ENTRY = 3.6
export const PASSAGE = 4.4
/** The opening journey passes these stops: the lounge, the glass doors, the balcony, the terrace and the three doors. */
export const OPENING = [0, 1, 2, 3, DOORS_STOP]

export function Rig({ tier, control, fade, onArrived, onThrough }: { tier: LiveTier; control: RefObject<Control>; fade: RefObject<HTMLDivElement | null>; onArrived: () => void; onThrough: (door: number) => void }) {
  const gl = useThree((s) => s.gl)
  const drag = useRef({ yaw: 0, on: false, x: 0, px: 0, py: 0 })
  const s = useRef({ key: '', t: 0, u: 0, slide: 0, lift: 0, passing: -1, pass: 0, pose: newPose(), goal: newPose() as Pose, told: false })
  const paths = useRef<Record<string, ReturnType<typeof makePath>>>({})
  const tmp = useMemo(() => new THREE.Vector3(), [])

  useEffect(() => {
    const move = (e: PointerEvent) => {
      drag.current.px = (e.clientX / window.innerWidth) * 2 - 1
      drag.current.py = -((e.clientY / window.innerHeight) * 2 - 1)
      if (drag.current.on) { drag.current.yaw = Math.min(0.55, Math.max(-0.55, drag.current.yaw + (e.clientX - drag.current.x) * 0.0032)); drag.current.x = e.clientX }
    }
    // a finger drawn sideways looks round; drawn up or down it scrolls the page, which walks
    const down = (e: PointerEvent) => { if (e.pointerType !== 'mouse') { drag.current.on = true; drag.current.x = e.clientX } }
    const up = () => { drag.current.on = false }
    const el = gl.domElement
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => { el.removeEventListener('pointerdown', down); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up) }
  }, [gl])

  const path = (name: string, make: () => ReturnType<typeof makePath>) => (paths.current[name] ??= make())

  useFrame(({ camera, size }, raw) => {
    const c = control.current!
    const st = s.current
    const delta = c.ready ? Math.min(raw, 0.1) : 0
    const portrait = size.width < size.height
    const tall = portrait || tier === 'mobile'
    const shape = tall ? 'tall' : 'wide'
    const key = `${c.place}:${c.replay}`
    if (key !== st.key) {
      st.key = key
      st.t = 0
      st.passing = -1
      st.told = false
      st.u = c.stop
      c.opening = -1
      c.open = 0
      drag.current.yaw = 0
    }
    let dark = 0
    const pose = st.pose
    if (c.place === 'roof') {
      const walk = path(`walk-${shape}`, () => makePath(STOPS.map((x) => x[shape])))
      if (c.going >= 0) {
        if (st.passing !== c.going) { st.passing = c.going; st.pass = 0 }
        st.pass += delta
        const run = through(c.going, tall)
        const door = path(`door${c.going}-${shape}`, () => makePath(run.keys))
        door.at(ease(Math.max(0, st.pass - 0.35) / (PASSAGE - 0.55)) * door.last, pose)
        c.opening = c.going
        c.open = ease(Math.min(1, Math.max(0, st.pass - 0.1) / 1.7))
        dark = between(PASSAGE - 1.15, PASSAGE - 0.1, st.pass)
        if (st.pass >= PASSAGE && !st.told) { st.told = true; onThrough(c.going) }
      } else {
        st.passing = -1
        c.opening = -1
        c.open = 0
        if (c.arriving) {
          st.t = Math.min(ARRIVAL, st.t + delta)
          const opening = path(`opening-${shape}`, () => makePath(OPENING.map((i) => STOPS[i]![shape])))
          // an unhurried start, a pause for the view from the balcony, and a gentle arrival
          const t = st.t / ARRIVAL
          const u = t < 0.52 ? ease(t / 0.52) * 2 : 2 + ease((t - 0.52) / 0.48) * (opening.last - 2)
          opening.at(u, pose)
          dark = 1 - between(0, 1.1, st.t)
          if (st.t >= ARRIVAL && !st.told) { st.told = true; st.u = DOORS_STOP; onArrived() }
        } else {
          if (c.jump) { st.u = c.stop; c.jump = false; drag.current.yaw = 0 }
          st.u += (c.stop - st.u) * (1 - Math.exp(-delta * 3.2))
          walk.at(st.u, pose)
          st.t += delta
          dark = c.replay > 0 ? 1 - between(0, 0.7, st.t) : 0
        }
      }
    } else {
      st.t += delta
      const entry = path(`entry-${shape}`, () => makePath(roomEntry(tall)))
      if (c.arriving) {
        entry.at(ease(st.t / ENTRY) * entry.last, pose)
        if (st.t >= ENTRY && !st.told) { st.told = true; onArrived() }
      } else {
        const view = ROOM_VIEWS[c.view][shape]
        const k = c.jump ? 1 : 1 - Math.exp(-delta * 2.8)
        c.jump = false
        // a room that hangs its pictures higher is looked at that much higher
        const lift = (c.view === 'display' || c.view === 'phone') ? raised(c.place) : 0
        pose.position.lerp(tmp.set(view[0][0], view[0][1] + lift, view[0][2]), k)
        pose.target.lerp(tmp.set(view[1][0], view[1][1] + lift, view[1][2]), k)
        pose.fov += (view[2] - pose.fov) * k
      }
      dark = 1 - between(0.05, 1.2, st.t)
    }
    if (!c.ready) dark = 1
    // the glass doors answer to how near the camera is
    c.glass = c.place === 'roof' ? 1 - between(8.4, 11.2, pose.position.z) : 0
    c.dark = dark
    if (fade.current) fade.current.style.opacity = String(dark)

    const lens = camera as THREE.PerspectiveCamera
    const still = c.going < 0 && !c.arriving
    if (!drag.current.on) drag.current.yaw *= Math.exp(-delta * 0.9)
    lens.position.copy(pose.position)
    const sway = still && tier !== 'mobile' ? 1 : 0
    lens.position.x += drag.current.px * 0.07 * sway
    lens.position.y += drag.current.py * 0.035 * sway
    // a drawn finger turns the view about where the visitor stands
    tmp.copy(pose.target).sub(pose.position)
    if (still) tmp.applyAxisAngle(THREE.Object3D.DEFAULT_UP, drag.current.yaw)
    tmp.add(lens.position)
    lens.lookAt(tmp)
    lens.fov = portrait && pose.fov < 60 ? Math.min(82, pose.fov * 1.3) : pose.fov
    // in a room at rest on a wide window the words stand at the left, so the room slides right of centre
    const aside = c.place !== 'roof' && !portrait && c.view === 'rest' ? 1 : 0
    st.slide += (aside - st.slide) * (c.arriving ? 1 : 1 - Math.exp(-delta * 4))
    // the display is lifted clear of the buttons beneath it by sliding the picture, which keeps its edges square
    const up = c.place !== 'roof' && !c.arriving && c.view === 'display' ? 1 : 0
    st.lift += (up - st.lift) * (1 - Math.exp(-delta * 4))
    lens.setViewOffset(size.width, size.height, -size.width * 0.12 * st.slide, size.height * ((portrait && c.place !== 'roof' ? 0.07 : 0) + 0.085 * st.lift), size.width, size.height)
    lens.updateProjectionMatrix()
  })
  return null
}
