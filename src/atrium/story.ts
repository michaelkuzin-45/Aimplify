/**
 * The walk through the building. `u` is the position in the story: whole numbers are the rooms' viewing spots,
 * fractions are the travel between them. The route is authored here (website coordinates, metres) and keeps to the
 * doorways and the gaps in the balustrades.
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
  key(2.24, [-9.4, 13.9, 5.2], [-3.5, 10.6, -8], 65),
  key(2.48, [-6.8, 8.8, 3.8], [-13, 4.6, -3], 63),
  key(2.74, [-9.4, 2.7, -1.2], [-24, 2.5, -2], 61),
  // the web gallery
  key(3, [-17.7, 2.4, -2], [-32, 2.55, -2], 60, true),
  key(3.26, [-16.2, 2.5, -2.3], [-21, 2.7, -14], 62),
  key(3.52, [-11.4, 2.6, -4.6], [-5.4, 3, -17], 62),
  key(3.76, [-2.8, 2.55, -12.8], [0, 2.9, -27], 60),
  // the Martian rotunda, through its corridor
  key(4, [0, 2.45, -22.4], [0, 2.75, -30], 58, true),
  key(4.26, [0, 2.9, -17.2], [0.8, 3.3, -28], 62),
  key(4.52, [1.8, 5.4, -11.4], [12, 7.6, -11], 65),
  key(4.76, [7.4, 8.5, -4.6], [19, 8.4, -2.8], 64),
  // the systems hall
  key(5, [17.2, 9.15, -2], [28, 7.75, -2], 62, true),
  key(5.26, [12.4, 9.5, -2.2], [23, 8.4, -3.6], 63),
  key(5.52, [7.6, 11.4, -6.2], [3, 12.9, -22], 64),
  key(5.76, [2.2, 13.9, -11], [0, 14.2, -28], 62),
  // the games chamber
  key(6, [0, 14.35, -20.9], [0, 14.05, -35], 60, true),
  key(6.26, [-0.4, 14.7, -15.6], [-0.6, 13.6, -30], 62),
  key(6.52, [-6.6, 12.2, -9], [3.4, 8.4, -4.4], 66),
  key(6.76, [-6, 6.4, 3.4], [7, 2.8, 5.4], 62),
  // the package lounge
  key(7, [-0.7, 3.3, 13], [8.4, 0.8, 6.4], 56, true),
  key(7.5, [-0.9, 2.8, 13.6], [-1.6, 1.5, 1], 57),
  // the concierge desk
  key(8, [-2.1, 2.4, 13], [-9, 1.4, 7.9], 55, true),
]

export const cameraAt = buildCameraPath(KEYS, { smoothing: 0.055, linger: 0.22 })

/** How far each viewing spot slides its subject across the picture (share of width, share of height; + is right and up). */
const SHIFT: [number, number][] = [[0, 0.03], [0.06, 0], [0.09, 0], [0.07, 0.11], [0.08, 0.04], [0.132, 0.05], [0, 0.17], [0, 0.17], [-0.2, 0]]
const shiftX = monotone(CHAPTERS.map((_, i) => i), SHIFT.map((s) => s[0]))
const shiftY = monotone(CHAPTERS.map((_, i) => i), SHIFT.map((s) => s[1]))
export const shiftAt = (u: number) => [shiftX(u), shiftY(u)] as const

/**
 * On a window taller than it is wide (the phone pictures, tablets held upright) each room has its own framing: how much
 * wider the lens opens, and how far up the subject stands to leave the bottom for words.
 */
const TALL: [number, number][] = [[1.5, 0.09], [1.55, 0.1], [1.45, 0.1], [1.6, 0.13], [1.4, 0.15], [1.98, 0.14], [2.06, 0.12], [1.75, 0.16], [1.35, 0.12]]
const tallFit = monotone(CHAPTERS.map((_, i) => i), TALL.map((s) => s[0]))
const tallRise = monotone(CHAPTERS.map((_, i) => i), TALL.map((s) => s[1]))
export const tallAt = (u: number) => [tallFit(u), tallRise(u)] as const

/** Scrolling, in window heights: how long each room holds, and how long each journey to the next takes. */
const HOLD = [0.35, 0.55, 0.6, 0.75, 1.0, 0.75, 0.75, 0.7]
const TRAVEL = [0.85, 1.5, 1.4, 1.3, 1.4, 1.35, 1.4, 1.0]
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
