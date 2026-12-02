/**
 * The three consultation booths and the authored way to each seat. Coordinates are the website's (metres); the screens
 * are on the back wall (z = 31.3) and the visitor comes in from z = 18.6.
 *
 * Each route runs from the room overview (O) through an approach (A) and a lower, closer point (B) to the seat (S). The
 * four points are equally spaced in the curve's own parameter, so the camera passes them at an even pace; the easing is
 * done by the director. The route keeps clear of the bays' glass screens (x = ±3.3, z from 27 to 30.5), the tables and
 * the chairs: the checks in tests/unit/booths.test.mjs sample every route against those.
 */
export type Pose = readonly [position: readonly number[], target: readonly number[], fov: number]

export interface Booth {
  id: 'care' | 'care-plus' | 'concierge'
  /** Centre of the booth's screen. */
  x: number
  /** The way in: overview, approach, closer, seated. */
  route: readonly [Pose, Pose, Pose, Pose]
  /** The same seat for a phone held upright, where the lens is the vertical one. */
  phone: Pose
}

export const OVERVIEW: Pose = [[0, 2.35, 19.3], [0, 2.35, 31.3], 66]
/** Seated eye height above the floor: a person sitting on a lounge chair's 0.43 m seat. */
export const EYE = 1.25

const booth = (id: Booth['id'], x: number, seatX: number): Booth => ({
  id, x,
  route: [
    OVERVIEW,
    [[x * 0.9 + seatX * 0.1, 1.85, 22.3], [x, 2.2, 31.3], 64],
    [[seatX, 1.5, 24.3], [x, 2.1, 31.3], 64],
    [[seatX, EYE, 26.2], [x, 2.0, 31.3], 64],
  ],
  phone: [[seatX, EYE, 26.0], [x, 2.1, 31.3], 62],
})

export const BOOTHS: readonly Booth[] = [booth('care', 6.6, 6.9), booth('care-plus', 0, 0.6), booth('concierge', -6.6, -6.2)]
