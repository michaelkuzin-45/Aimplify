import { useSyncExternalStore } from 'react'

/**
 * Shared, mutable state for the Martian 3D scene. Written by ScrollTrigger / pointer handlers and read
 * every frame by the scene. Deliberately NOT React state: per-frame values must never trigger re-renders.
 */
export const journey = {
  /** scroll progress through the Martian section, 0..1 */
  p: 0,
  /** damped progress actually used by the camera (set by the camera rig) */
  sp: 0,
}

export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/* ---- tiny external store for the showroom's discrete UI state ---- */
export type Industry = 'car-rental' | 'restaurant' | 'accounting' | 'landscaping'
export type Direction = 'classic' | 'modern' | 'bold'
export type Highlight = 'booking' | 'chat' | 'services' | 'mobile' | 'contact' | null
export type ShowroomState = { industry: Industry; version: 'before' | 'after'; direction: Direction; highlight: Highlight }

let state: ShowroomState = { industry: 'car-rental', version: 'after', direction: 'modern', highlight: null }
const listeners = new Set<() => void>()

export const showroomStore = {
  get: () => state,
  set(patch: Partial<ShowroomState>) {
    const next = { ...state, ...patch }
    if ((Object.keys(next) as (keyof ShowroomState)[]).every((k) => next[k] === state[k])) return
    state = next
    listeners.forEach((l) => l())
  },
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
}

export const useShowroom = () => useSyncExternalStore(showroomStore.subscribe, showroomStore.get, showroomStore.get)
