import * as THREE from 'three'
import { monotone } from './spline'

/**
 * One continuous camera move. The positions form a single centripetal Catmull-Rom curve; story
 * position maps to distance travelled along it (arc length) through a monotone cubic, so speed is
 * continuous everywhere and slows at the views worth looking at. The look-at point and the lens
 * follow the same parameter, so direction changes as smoothly as position.
 */
export interface CameraKey {
  u: number
  pos: readonly number[]
  target: readonly number[]
  fov: number
  /** Share of the 16:9 view to keep sideways on tall screens. */
  tall: number
  /** A view to linger on (the camera slows here), rather than a point passed through. */
  rest?: boolean
}

export interface CameraPose {
  position: THREE.Vector3
  target: THREE.Vector3
  fov: number
  tall: number
}

export const makePose = (): CameraPose => ({ position: new THREE.Vector3(), target: new THREE.Vector3(), fov: 34, tall: 1 })

/**
 * `smoothing` (in story units) rounds off every change of speed and direction: the pose at `u` is a
 * weighted average of the poses around it, so no view is entered or left with a jolt. The ends of the
 * move stay exactly where they were authored.
 */
export function buildCameraPath(keys: readonly CameraKey[], { smoothing = 0, linger = 0.55 } = {}) {
  const vector = (v: readonly number[]) => new THREE.Vector3(v[0], v[1], v[2])
  const positions = new THREE.CatmullRomCurve3(keys.map((k) => vector(k.pos)), false, 'centripetal')
  const targets = new THREE.CatmullRomCurve3(keys.map((k) => vector(k.target)), false, 'centripetal')
  const DIVISIONS = 600
  positions.arcLengthDivisions = DIVISIONS
  const lengths = positions.getLengths(DIVISIONS)
  const total = lengths[DIVISIONS]!

  const us = keys.map((k) => k.u)
  // distance along the curve at which each key sits
  const distances = keys.map((_, i) => {
    const at = (i / (keys.length - 1)) * DIVISIONS
    const low = Math.floor(at)
    const high = Math.min(DIVISIONS, low + 1)
    return lengths[low]! + (lengths[high]! - lengths[low]!) * (at - low)
  })
  const travelled = monotone(us, distances, keys.map((k) => (k.rest ? linger : 1)))
  const fov = monotone(us, keys.map((k) => k.fov))
  const tall = monotone(us, keys.map((k) => k.tall))

  const exact = (u: number, out: CameraPose): CameraPose => {
    // the curve parameter that lies this far along it
    // (the typings ask for a distance; null means "use the fraction")
    const t = positions.getUtoTmapping(Math.min(1, Math.max(0, travelled(u) / total)), null as unknown as number)
    positions.getPoint(t, out.position)
    targets.getPoint(t, out.target)
    out.fov = fov(u)
    out.tall = tall(u)
    return out
  }
  return smoothing > 0 ? smoothed(exact, us[0]!, us[us.length - 1]!, smoothing) : exact
}

type PoseAt = (u: number, out: CameraPose) => CameraPose
const CHANNELS = 8
const STEP = 0.02
const START = 0.5

/** Samples the move once, blurs each number along it, and reads the result back as a smooth curve. */
function smoothed(source: PoseAt, from: number, to: number, sigma: number): PoseAt {
  const count = Math.round((to - from) / STEP) + 1
  const pose = makePose()
  const raw = Array.from({ length: count }, (_, i) => {
    source(from + i * STEP, pose)
    return [...pose.position.toArray(), ...pose.target.toArray(), pose.fov, pose.tall]
  })
  // past either end the move is mirrored through its end point, which leaves the end itself unmoved
  const at = (i: number, k: number): number => {
    if (i < 0) return 2 * raw[0]![k]! - raw[Math.min(count - 1, -i)]![k]!
    if (i >= count) return 2 * raw[count - 1]![k]! - raw[Math.max(0, 2 * (count - 1) - i)]![k]!
    return raw[i]![k]!
  }
  const reach = Math.ceil((sigma * 3) / STEP)
  const weights = Array.from({ length: reach * 2 + 1 }, (_, j) => Math.exp(-0.5 * (((j - reach) * STEP) / sigma) ** 2))
  const sum = weights.reduce((a, b) => a + b, 0)
  const table = raw.map((_, i) => Array.from({ length: CHANNELS }, (_, k) => weights.reduce((total, w, j) => total + w * at(i + j - reach, k), 0) / sum))

  const value = new Array<number>(CHANNELS)
  const row = (i: number) => table[Math.min(count - 1, Math.max(0, i))]!
  return (asked, out) => {
    // the move gets under way from rest: no speed at all at its first point, full speed half a unit on
    const early = Math.max(0, asked - from) / START
    const u = early < 1 ? from + START * early * early * (2 - early) : asked
    const x = Math.min(count - 1, Math.max(0, (u - from) / STEP))
    const i = Math.min(count - 2, Math.floor(x))
    const t = x - i
    const [a, b, c, d] = [row(i - 1), row(i), row(i + 1), row(i + 2)]
    for (let k = 0; k < CHANNELS; k++) {
      value[k] = b[k]! + 0.5 * t * (c[k]! - a[k]! + t * (2 * a[k]! - 5 * b[k]! + 4 * c[k]! - d[k]! + t * (3 * (b[k]! - c[k]!) + d[k]! - a[k]!)))
    }
    out.position.set(value[0]!, value[1]!, value[2]!)
    out.target.set(value[3]!, value[4]!, value[5]!)
    out.fov = value[6]!
    out.tall = value[7]!
    return out
  }
}
