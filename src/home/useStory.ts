/**
 * Scroll position to story position, with one damped spring between them. Also the guided moves: walking to a
 * neighbouring room scrolls there at a viewing pace; a far room is reached through a short veil, so the camera never
 * hurtles through the building.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { advance } from '@/atrium/lib/playhead'
import { END, LENGTH, captionAt, scrollOfChapter, uAtScroll } from '@/atrium/story'
import type { Shared } from '@/atrium/shared'

const RESPONSE = 4.6

export interface View {
  /** The room whose words are showing (-1 while walking between rooms). */
  caption: number
  /** The nearest room. */
  near: number
  /** The final room's form has taken over the screen. */
  atDesk: boolean
}

export function useStory(shared: Shared, root: React.RefObject<HTMLElement | null>, height: number) {
  const unit = useRef(height)
  unit.current = height
  const [view, setView] = useState<View>({ caption: 0, near: 0, atDesk: false })
  const [veil, setVeil] = useState(false)
  const bar = useRef<HTMLDivElement>(null)
  const walking = useRef<() => void>(() => {})
  const read = useRef<() => void>(() => {})

  useEffect(() => {
    let frame = 0
    let last = 0
    const paint = () => {
      const u = shared.shown
      bar.current?.style.setProperty('transform', `scaleX(${(u / END).toFixed(4)})`)
      setView((was) => {
        const next = { caption: captionAt(u, was.caption), near: Math.round(u), atDesk: u > END - 0.5 }
        return was.caption === next.caption && was.near === next.near && was.atDesk === next.atDesk ? was : next
      })
    }
    const tick = (time: number) => {
      frame = 0
      const dt = last ? (time - last) / 1000 : 1 / 60
      last = time
      const moving = advance(shared, dt, RESPONSE)
      paint()
      if (moving) frame = requestAnimationFrame(tick)
      else last = 0
    }
    read.current = () => {
      const top = (root.current?.getBoundingClientRect().top ?? 0) + window.scrollY
      const screens = Math.max(0, window.scrollY - top) / unit.current
      shared.target = screens >= LENGTH - 0.002 ? END : Math.min(END, uAtScroll(screens))
      if (!frame) frame = requestAnimationFrame(tick)
    }
    const onScroll = () => read.current()
    // a reload part-way down starts where it is, with no travel
    onScroll()
    shared.shown = shared.target
    shared.velocity = 0
    paint()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [shared, root])

  const yFor = useCallback((chapter: number) => {
    const top = (root.current?.getBoundingClientRect().top ?? 0) + window.scrollY
    return Math.round(top + (chapter >= END ? LENGTH : scrollOfChapter(chapter)) * unit.current)
  }, [root])

  const goTo = useCallback((chapter: number) => {
    walking.current()
    const from = shared.shown
    const to = yFor(chapter)
    const hops = Math.abs(chapter - from)
    if (hops > 1.6) {
      setVeil(true)
      const timer = window.setTimeout(() => {
        // step into the room from just short of it
        const near = chapter - Math.sign(chapter - from) * 0.24
        shared.shown = shared.target = near
        shared.velocity = 0
        window.scrollTo(0, to)
        read.current()
        setVeil(false)
      }, 420)
      walking.current = () => { window.clearTimeout(timer); setVeil(false) }
      return
    }
    const startY = window.scrollY
    const length = 1100 + 1500 * Math.min(1.4, hops)
    const began = performance.now()
    let frame = 0
    const events = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const
    const stop = () => {
      cancelAnimationFrame(frame)
      events.forEach((n) => window.removeEventListener(n, stop))
    }
    const step = (now: number) => {
      const k = Math.min(1, (now - began) / length)
      const eased = 0.5 - 0.5 * Math.cos(Math.PI * k)
      window.scrollTo(0, startY + (to - startY) * eased)
      if (k < 1) frame = requestAnimationFrame(step)
      else stop()
    }
    // the visitor can take over at any moment; listening starts after the click that asked for this
    window.setTimeout(() => events.forEach((n) => window.addEventListener(n, stop, { passive: true })), 0)
    walking.current = stop
    frame = requestAnimationFrame(step)
  }, [shared, yFor])

  useEffect(() => () => walking.current(), [])

  return { view, veil, bar, goTo }
}
