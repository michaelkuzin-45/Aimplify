/**
 * The walk through the building. `u` is the position in the story: whole numbers are the rooms' viewing spots,
 * fractions are the travel between them. The route is authored here (website coordinates, metres) and keeps to the
 * doorways and the gaps in the balustrades. Phones follow the same route with their own framing at every stop.
 */
import { buildCameraPath, type CameraKey } from './lib/cameraPath'
import { monotone, smoother } from './lib/spline'
import { CHAPTERS, END, at, type ChapterId } from './chapters'

export { CHAPTERS, END, at, type ChapterId }

const key = (u: number, pos: number[], target: number[], fov: number, rest = false): CameraKey => ({ u, pos, target, fov, tall: 1, rest })

const KEYS: CameraKey[] = [
  // inside the entrance, looking up at the name beneath the chandelier
  key(0, [0, 2.1, 16.6], [0, 8.7, -12], 62, true),
  key(0.5, [4.2, 2.9, 13.4], [-0.8, 7.6, -9], 64),
  // the atrium from its south-east corner: the bronze work, the lounges, every floor
  key(1, [7.2, 4.1, 9.0], [-2.4, 6.6, -8], 66, true),
  // looking up into the chandelier, then rising beside it
  key(1.28, [7.0, 5.4, 8.6], [-0.4, 14.5, -2.6], 66),
  key(1.52, [8.2, 9.6, 6.4], [-0.4, 17.4, -2.4], 66),
  key(1.76, [3.0, 13.7, 9.8], [-0.8, 16.2, -3], 64),
  // over the balustrade to the west gallery, looking back across the lounges
  key(2, [-13.7, 14.1, 6.7], [2.0, 14.5, -5.6], 66, true),
  // back over the rail and down to the corridor
  key(2.22, [-9.2, 13.6, 4.0], [-2.0, 9.0, -9], 65),
  key(2.45, [-5.8, 8.8, -3.4], [0, 3.6, -18], 64),
  key(2.68, [-1.6, 3.5, -12.2], [0, 2.9, -26], 61),
  key(2.84, [0, 2.65, -17.6], [0, 2.75, -30], 60),
  // the Martian rotunda
  key(3, [0, 2.45, -22.4], [0, 2.75, -30], 58, true),
  // the eye lifts to what hangs above: Martian Nova
  key(3.5, [2.3, 2.25, -23.0], [0, 4.7, -30], 62),
  key(4, [3.5, 2.0, -23.2], [0, 5.25, -30], 62, true),
  // out through the corridor and up to the systems hall
  key(4.2, [1.6, 2.4, -21.2], [0.2, 3.8, -28], 62),
  key(4.36, [0.4, 2.9, -17.8], [3.4, 4.4, -8], 62),
  key(4.54, [1.8, 5.4, -11.4], [12, 7.6, -11], 65),
  key(4.76, [7.4, 8.5, -4.6], [19, 8.4, -2.8], 64),
  // the systems hall
  key(5, [17.2, 9.15, -2], [28, 7.75, -2], 62, true),
  key(5.26, [12.4, 9.5, -2.2], [23, 8.4, -3.6], 63),
  key(5.52, [7.6, 11.4, -6.2], [3, 12.9, -22], 64),
  key(5.76, [2.2, 13.9, -11], [0, 14.2, -28], 62),
  // the games chamber
  key(6, [0, 14.35, -20.9], [0, 14.05, -35], 60, true),
  // down from the third floor to the website showroom
  key(6.26, [-0.4, 14.7, -15.6], [-0.6, 13.6, -30], 62),
  key(6.5, [-6.4, 12.2, -9], [-13, 6.4, -4], 66),
  key(6.72, [-8.8, 6.2, -3.6], [-17, 2.9, -2], 64),
  key(6.86, [-11.4, 2.9, -2.1], [-26, 2.5, -2], 61),
  // the website showroom
  key(7, [-17.7, 2.4, -2], [-32, 2.55, -2], 60, true),
  // round past the screens and back out to the lounge
  key(7.2, [-17.4, 2.45, -2.4], [-23, 2.5, 8], 62),
  key(7.42, [-14.6, 2.7, -1.2], [-8, 2.2, 8], 62),
  key(7.66, [-9.2, 3.0, 1.2], [3, 1.8, 7], 61),
  key(7.84, [-4.4, 3.2, 8.2], [8, 1.2, 6], 58),
  // the package lounge
  key(8, [-0.7, 3.3, 13], [8.4, 0.8, 6.4], 56, true),
  key(8.5, [-0.9, 2.8, 13.6], [-1.6, 1.5, 1], 57),
  // the concierge desk
  key(9, [-2.1, 2.4, 13], [-9, 1.4, 7.9], 55, true),
]

/** [where to stand, what to look at, lens] at each stop on a phone held upright; the lens here is the vertical one. */
const PHONE: Record<number, [number[], number[], number]> = {
  0: [[0, 1.9, 15.8], [0, 10.4, -10], 88],
  1: [[4.4, 3.4, 10.4], [-1.2, 7.6, -7], 86],
  2: [[-13.5, 14.2, 6.9], [0.4, 15.4, -3.2], 84],
  3: [[0, 2.5, -20.9], [0, 2.7, -30], 70],
  4: [[1.5, 1.9, -21.2], [0, 5.2, -30], 76],
  5: [[17.0, 9.35, -2], [28, 8.35, -2], 74],
  6: [[0, 14.5, -19.0], [0, 14.1, -35], 82],
  7: [[-18.6, 2.45, -2], [-32, 2.7, -2], 70],
  8: [[1.0, 3.7, 14.2], [8.4, 0.4, 6.2], 80],
  9: [[-1.4, 2.6, 13.6], [-9, 1.2, 7.8], 78],
}
const PHONE_KEYS: CameraKey[] = KEYS.map((k) => {
  const own = PHONE[k.u]
  // between stops the same route is followed, a little wider
  return own ? key(k.u, own[0], own[1], own[2], k.rest) : { ...k, fov: Math.min(86, k.fov * 1.28) }
})

export const cameraAt = buildCameraPath(KEYS, { smoothing: 0.055, linger: 0.22 })
export const phoneCameraAt = buildCameraPath(PHONE_KEYS, { smoothing: 0.055, linger: 0.22 })

/** How far each viewing spot slides its subject across a wide picture (share of width, of height; + is right and up). */
const SHIFT: [number, number][] = [[0, 0.03], [0.06, 0], [0.09, 0], [0.08, 0.04], [0.15, 0], [0.132, 0.05], [0, 0.17], [0.07, 0.11], [0, 0.17], [-0.2, 0]]
const shiftX = monotone(CHAPTERS.map((_, i) => i), SHIFT.map((s) => s[0]))
const shiftY = monotone(CHAPTERS.map((_, i) => i), SHIFT.map((s) => s[1]))
export const shiftAt = (u: number) => [shiftX(u), shiftY(u)] as const

/** How far up each phone view stands (share of height), leaving the foot of the screen for words. */
const RISE = [0.1, 0.1, 0.1, 0.16, 0.16, 0.17, 0.15, 0.16, 0.2, 0.14]
export const riseAt = monotone(CHAPTERS.map((_, i) => i), RISE)

/**
 * On a window taller than it is wide that is not a phone (a tablet held upright), each room has its own framing: how
 * much wider the lens opens, and how far up the subject stands.
 */
const TALL: [number, number][] = [[1.5, 0.09], [1.55, 0.1], [1.45, 0.1], [1.4, 0.15], [1.5, 0.12], [1.98, 0.14], [2.06, 0.12], [1.6, 0.13], [1.75, 0.16], [1.35, 0.12]]
const tallFit = monotone(CHAPTERS.map((_, i) => i), TALL.map((s) => s[0]))
const tallRise = monotone(CHAPTERS.map((_, i) => i), TALL.map((s) => s[1]))
export const tallAt = (u: number) => [tallFit(u), tallRise(u)] as const

/** Scrolling, in window heights: how long each room holds, and how long each journey to the next takes. */
const HOLD = [0.35, 0.55, 0.6, 0.95, 0.75, 0.75, 0.75, 0.75, 0.7]
const TRAVEL = [0.85, 1.5, 1.6, 0.9, 1.5, 1.4, 1.5, 1.35, 1.0]
const knots: [number, number][] = [[0, 0]]
const middles: number[] = [0]
let along = 0
for (let i = 0; i < END; i++) {
  const hold = HOLD[i]!
  if (i > 0) middles.push(along + hold / 2)
  along += hold
  knots.push([along, i + 0.045])
  along += TRAVEL[i]!
  knots.push([along, i === END - 1 ? END : i + 1 - 0.045])
}
middles.push(along)
/** Total scrolling before the last room is reached, in window heights. */
export const LENGTH = along
const uCurve = monotone(knots.map((k) => k[0]), knots.map((k) => k[1]), knots.map(() => 0.75))
export const uAtScroll = (screens: number) => uCurve(screens)
/** How far down the page (window heights) chapter `i` sits. */
export const scrollOfChapter = (i: number) => middles[Math.min(END, Math.max(0, i))]!

/** The chapter whose words should be showing at `u`, or -1 while travelling between rooms. */
export function captionAt(u: number, was = -1): number {
  const nearest = Math.round(u)
  const off = Math.abs(u - nearest)
  // a little hysteresis, so words never flicker at the edge
  return off < (was === nearest ? 0.27 : 0.19) ? nearest : -1
}

/** 0 → 1 as the story passes from `from` to `to`, easing at both ends. */
export const ramp = (u: number, from: number, to: number) => smoother(Math.min(1, Math.max(0, (u - from) / (to - from))))
