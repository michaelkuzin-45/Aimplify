/**
 * The authored walk through the upper floor and into each room, in the plan's metres (x right, y up, +z toward the
 * hotel). No three.js here, so tests can check the walk against the building.
 */
import plan from './plan.json' with { type: 'json' }

export type Key = readonly [position: readonly [number, number, number], target: readonly [number, number, number], fov: number]
export interface Stop { id: string; name: string; wide: Key; tall: Key }

/** The stops of the rooftop walk, in order. */
export const STOPS: readonly Stop[] = [
  { id: 'lounge', name: 'Lounge', wide: [[0, 1.65, 15.5], [0, 1.55, 6], 56], tall: [[0, 1.65, 15.8], [0, 1.35, 6], 74] },
  { id: 'doors-glass', name: 'Glass doors', wide: [[0, 1.65, 8.6], [0, 1.55, -6], 56], tall: [[0, 1.65, 8.4], [0, 1.45, -6], 74] },
  { id: 'balcony', name: 'Balcony', wide: [[0, 1.75, 3.4], [-11, 1.35, -6], 58], tall: [[1.2, 1.85, 3.2], [-9, 1.3, -6], 78] },
  { id: 'terrace', name: 'Terrace', wide: [[0.4, 2.75, 2.6], [0, 0.9, -9], 60], tall: [[0, 3.4, 3.6], [0, 0.4, -9], 78] },
  { id: 'seating', name: 'Seating', wide: [[1.9, 1.8, 1.7], [8.2, 0.65, -3.1], 56], tall: [[1.2, 2.2, 2.6], [7.4, 0.5, -3], 74] },
  { id: 'bar', name: 'Bar', wide: [[-2.9, 1.9, 0.6], [-9.5, 1.3, -3.9], 54], tall: [[-2.2, 2.0, 1.0], [-9.2, 1.2, -3.8], 74] },
  { id: 'dance', name: 'Dance floor', wide: [[1.5, 2.15, -5.7], [7.8, 0.85, -12], 56], tall: [[0.6, 2.5, -4.6], [7.4, 0.6, -12], 74] },
  { id: 'projects', name: 'Project doors', wide: [[0, 1.95, -5.9], [0, 2.2, -18], 53], tall: [[0, 2.7, 2.4], [0, 2.0, -18], 85] },
]
export const DOORS_STOP = STOPS.length - 1

const doorX = (i: number) => plan.portals.x[i]!
const FRONT = plan.portals.z

/** From where the visitor stands before the doors, up to one door and through it. */
export function through(i: number, tall: boolean): { keys: Key[]; opensAt: number } {
  const x = doorX(i)
  const from = STOPS[DOORS_STOP]![tall ? 'tall' : 'wide']
  const fov = tall ? 76 : 55
  // the outer doors are approached a little straighter, past the garden either side
  const wide = Math.abs(x) > 5
  return {
    opensAt: 0.16,
    keys: [
      from,
      [wide ? [x * 0.52, 1.85, -12.7] : [x * 0.72, 1.85, -11.8], [x, 2.0, FRONT], fov],
      [wide ? [x * 0.97, 1.75, -15.7] : [x * 1.03, 1.75, -15.2], [x, 1.8, FRONT - 3], fov],
      [[x, 1.7, FRONT - 0.9], [x, 1.7, FRONT - 6], fov],
    ],
  }
}

/** How much higher than usual a room hangs its pictures. */
export const raised = (place: string) => ((plan.roomFor as Record<string, { screen?: { centre: number[] } }>)[place]?.screen?.centre[1] ?? plan.room.screen.centre[1]!) - plan.room.screen.centre[1]!

export type View = 'rest' | 'display' | 'phone' | 'left' | 'right'
export const VIEWS: { id: View; name: string }[] = [
  { id: 'rest', name: 'Room' },
  { id: 'display', name: 'Website display' },
  { id: 'phone', name: 'Phone view' },
  { id: 'left', name: 'Left wall' },
  { id: 'right', name: 'Right wall' },
]

const [sx, sy, sz] = plan.room.screen.centre as [number, number, number]
const [px, py, pz] = plan.room.phone.centre as [number, number, number]

export const ROOM_VIEWS: Record<View, { wide: Key; tall: Key }> = {
  rest: { wide: [[0, 1.78, 3.5], [0, 1.75, -7], 53], tall: [[0.35, 1.8, 4.5], [0.35, 1.7, -7], 76] },
  display: { wide: [[sx, sy, sz + 4.4], [sx, sy, sz], 48], tall: [[sx, sy, sz + 6.9], [sx, sy, sz], 62] },
  phone: { wide: [[px - 0.35, py, pz + 3.0], [px - 0.1, py, pz], 42], tall: [[px, py, pz + 2.9], [px, py - 0.15, pz], 55] },
  left: { wide: [[0.2, 1.85, -1.85], [-4.9, 1.95, -1.85], 56], tall: [[2.6, 1.85, -1.0], [-4.9, 1.9, -2.2], 76] },
  right: { wide: [[-0.2, 1.85, -1.85], [4.9, 1.95, -1.85], 56], tall: [[-2.6, 1.85, -1.0], [4.9, 1.9, -2.2], 76] },
}

/** Coming in through the room's own doorway. */
export const roomEntry = (tall: boolean): Key[] => [
  [[0, 1.7, 6.9], [0, 1.7, -7], tall ? 70 : 50],
  [[0, 1.7, 5.1], [0, 1.72, -7], tall ? 74 : 52],
  ROOM_VIEWS.rest[tall ? 'tall' : 'wide'],
]
