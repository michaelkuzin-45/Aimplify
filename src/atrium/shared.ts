import type { Playhead } from './lib/playhead'

/**
 * Values the page writes and the 3D scene reads every frame. Deliberately not React state: a moving camera must never
 * re-render the page.
 */
export interface Shared extends Playhead {
  /** Pointer position over the window, -1..1 each way. */
  px: number
  py: number
  /** The monthly package the visitor is looking at (-1 none). */
  plan: number
  /** The booth the visitor sits at in the consultation suite (-1 the room overview). */
  seat: number
  /** The booth under the pointer or focus (-1 none): lit, not visited. */
  hover: number
  /** Called when a booth is clicked in the scene. */
  pick?: (booth: number) => void
  /** A short push forward as a page is left, 0..1. */
  dive: number
  /** Extra slide of the subject to the right (share of width), where a page's words are wider than the walk's. */
  nudge: number
  /** The same, upward (share of height), where the words sit along the foot of the picture. */
  rise: number
  /** Drawing for a phone: its own camera route and lighter scene. */
  phone: boolean
  /** How far a finger has turned the view sideways (radians). */
  drag: number
  /** Time (ms) of the last touch or scroll, so a still phone can draw less often. */
  touched: number
}

export const makeShared = (u = 0): Shared => ({ target: u, shown: u, velocity: 0, px: 0, py: 0, plan: -1, seat: -1, hover: -1, dive: 0, nudge: 0, rise: 0, phone: false, drag: 0, touched: 0 })
