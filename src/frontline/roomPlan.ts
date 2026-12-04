/**
 * The showroom's plan, in metres (x right, y up, +z toward the entrance), matching scripts/blender/frontline/room.py,
 * and the camera's authored routes through it. No three.js here, so tests can check the routes against the furniture.
 */
export const STATIONS = [-3.9, -1.3, 1.3, 3.9]
export const DESK_Z = -3.75
export const ROOM = { x: [-6, 6], z: [-5.2, 4.6], height: 3.4 } as const

/** The countdown board on the back wall: under the sign's small lettering, above the chairs. */
export const BOARD = { position: [0.2, 1.745, -5.075], width: 2.95, phoneWidth: 3.2 } as const

export type Key = readonly [position: readonly number[], target: readonly number[], fov: number]

/** The reveal: in from the entrance, along the row, then to the view the page rests on. */
export const REVEAL: readonly Key[] = [
  [[0.0, 1.75, 4.15], [0.0, 2.2, -5.0], 60],
  [[-3.4, 1.62, 2.5], [-1.4, 1.25, -3.8], 54],
  [[-2.4, 1.45, 0.4], [0.4, 1.1, -3.8], 50],
  [[0.4, 1.6, 3.7], [0.4, 1.5, -4.8], 57],
]
export const REVEAL_PHONE: readonly Key[] = [
  [[0.0, 1.7, 4.15], [0.0, 2.1, -5.0], 76],
  [[-1.6, 1.55, 2.4], [-0.4, 1.3, -3.8], 70],
  [[0.0, 1.5, 2.1], [0.05, 1.35, -4.4], 68],
]

/** Where the camera rests at each station, and what it looks at. */
export const rest = (i: number, phone: boolean): { position: number[]; target: number[] } => {
  const x = STATIONS[Math.max(0, Math.min(STATIONS.length - 1, i))]!
  return phone
    // from the computer's side of the chair, so the chair never stands in front of it
    ? { position: [x + 1.3, 1.5, -1.35], target: [x + 0.25, 1.05, DESK_Z - 0.05] }
    : { position: [x + 1.45, 1.45, -1.75], target: [x + 0.2, 1.0, DESK_Z - 0.05] }
}
/** The view the page opens to once the reveal ends: the whole row under the sign. */
export const HERO: Key = REVEAL[REVEAL.length - 1]!
export const HERO_PHONE: Key = REVEAL_PHONE[REVEAL_PHONE.length - 1]!
