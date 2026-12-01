/**
 * The animation playhead: a critically damped spring that follows the scroll position.
 *
 * A mouse wheel moves the page in 100 px jumps. Easing straight towards each new position makes the
 * speed jump with every notch, which reads as judder. A spring carries its velocity between frames,
 * so position and speed both stay continuous, and it never overshoots. The solution below is exact,
 * so it behaves the same at 30, 60 or 120 frames a second.
 */
export interface Playhead {
  /** Where the page asks the story to be. */
  target: number
  /** Where the story is shown. */
  shown: number
  velocity: number
}

/**
 * Advances the playhead by `dt` seconds. `response` sets how quickly it catches up: at 9 it covers
 * 95% of a step in about half a second. Returns true while it is still moving.
 */
export function advance(head: Playhead, dt: number, response = 9): boolean {
  // After a pause (nothing was being drawn) the first frame counts as an ordinary one.
  const step = dt > 0.1 ? 1 / 60 : dt
  const offset = head.shown - head.target
  const push = (head.velocity + response * offset) * step
  const decay = Math.exp(-response * step)
  head.velocity = (head.velocity - response * push) * decay
  head.shown = head.target + (offset + push) * decay
  if (Math.abs(head.shown - head.target) < 4e-4 && Math.abs(head.velocity) < 4e-3) {
    head.shown = head.target
    head.velocity = 0
    return false
  }
  return true
}

export function jump(head: Playhead, to: number) {
  head.target = head.shown = to
  head.velocity = 0
}
