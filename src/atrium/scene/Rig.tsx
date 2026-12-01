/** The camera: follows the authored route, frames it for the window's shape, and answers the pointer a little. */
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { makePose } from '../lib/cameraPath'
import { cameraAt, phoneCameraAt, riseAt, shiftAt, tallAt } from '../story'
import type { Shared } from '../shared'

export function Rig({ shared }: { shared: Shared }) {
  const pose = useMemo(() => makePose(), [])
  const forward = useMemo(() => new THREE.Vector3(), [])
  const right = useMemo(() => new THREE.Vector3(), [])
  const look = useRef({ x: 0, y: 0 })
  const turned = useRef(0)
  const aim = useMemo(() => new THREE.Vector3(), [])
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), [])

  useFrame(({ camera, clock, size }, delta) => {
    const lens = camera as THREE.PerspectiveCamera
    const aspect = size.width / size.height
    // composed for a wide screen: a squarer one widens the lens to keep most of the view sideways
    const tall = aspect < 0.9
    // a phone held upright has framing of its own
    const phone = shared.phone && tall
    ;(phone ? phoneCameraAt : cameraAt)(shared.shown, pose)
    const [opening, tallRise] = tallAt(shared.shown)
    const rise = phone ? riseAt(shared.shown) : tallRise
    // a narrower window than the one these were set for opens the lens further, keeping the same view sideways
    const fit = phone ? Math.min(1.12, Math.max(0.92, 0.5 / aspect)) : tall ? opening * Math.max(1, 0.58 / aspect) : Math.max(1, (16 / 9) * 0.84 / aspect)
    const fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(pose.fov) / 2) * fit))

    const ease = 1 - Math.exp(-Math.min(delta, 0.1) * 2.6)
    look.current.x += (shared.px - look.current.x) * ease
    look.current.y += (shared.py - look.current.y) * ease
    const t = clock.elapsedTime

    forward.copy(pose.target).sub(pose.position).normalize()
    right.set(-forward.z, 0, forward.x).normalize()
    lens.position
      .copy(pose.position)
      .addScaledVector(right, look.current.x * 0.2 + Math.sin(t * 0.21) * 0.035)
      .addScaledVector(forward, shared.dive * 1.5)
    lens.position.y += -look.current.y * 0.12 + Math.sin(t * 0.33) * 0.022
    // a finger dragged sideways turns the head; it comes back as the walk moves on
    if (Math.abs(shared.velocity) > 0.04) shared.drag *= Math.exp(-delta * 3)
    turned.current += (shared.drag - turned.current) * (1 - Math.exp(-delta * 9))
    lens.lookAt(aim.copy(pose.target).sub(lens.position).applyAxisAngle(up, turned.current).add(lens.position))
    lens.fov = fov * (1 - shared.dive * 0.12)

    const [sx, sy] = shiftAt(shared.shown)
    // the words take less of a wide window, so the picture needs to move less
    const reach = Math.min(1, Math.max(0.4, (1.78 / aspect) * 0.9 + 0.1))
    // on a tall window the words are underneath, not beside: the subject stays centred and stands higher
    const across = tall ? 0 : (sx + shared.nudge) * reach
    lens.setViewOffset(size.width, size.height, -across * size.width, (tall ? rise : sy) * size.height, size.width, size.height)
  }, -1)
  return null
}
