/**
 * FRONTLINE's target single-player date. The countdown runs to the first moment of March 25, 2027 in US Eastern time,
 * which is on daylight saving by then (UTC−4). Every visitor sees the same instant, wherever they are.
 */
export const TARGET = '2027-03-25T00:00:00-04:00'
export const RELEASE_DAY = 'March 25, 2027'

export function timeLeft(now: number, target = Date.parse(TARGET)) {
  const ms = Math.max(0, target - now)
  const whole = Math.floor(ms / 1000)
  return {
    reached: ms === 0,
    days: Math.floor(whole / 86400),
    hours: Math.floor(whole / 3600) % 24,
    minutes: Math.floor(whole / 60) % 60,
    seconds: whole % 60,
  }
}

/** When the public countdown was established: the timeline's calendar starts here (midnight, US Eastern, standard time). */
export const COUNTDOWN_BEGAN = '2026-12-01T00:00:00-05:00'

/**
 * How far the calendar has moved from the day the countdown began to the target date, from 0 to 1. This is time, not
 * how much of the game is finished.
 */
export function calendarProgress(now: number, began = Date.parse(COUNTDOWN_BEGAN), target = Date.parse(TARGET)) {
  if (target <= began) return 1
  return Math.min(1, Math.max(0, (now - began) / (target - began)))
}
