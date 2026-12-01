/**
 * A window onto one room, for the inner pages: its picture shows at once, and on a capable computer the live room fades
 * in over it. Nothing is drawn while it is scrolled out of sight.
 */
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { at, type ChapterId } from '@/atrium/chapters'
import { decideTier } from '@/atrium/lib/capability'
import { makeShared } from '@/atrium/shared'
import { Still } from './Still'

const AtriumCanvas = lazy(() => import('@/atrium/AtriumCanvas'))

/** On the inner pages the headline is wider than on the walk, so some rooms stand a little further right. */
const NUDGE: Partial<Record<ChapterId, number>> = { martian: 0.08, systems: 0.12, packages: 0.05 }

export function usePointer(shared: { px: number; py: number }) {
  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      shared.px = (e.clientX / window.innerWidth) * 2 - 1
      shared.py = (e.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [shared])
}

export function RoomView({ room }: { room: ChapterId }) {
  const [tier] = useState(decideTier)
  // the camera arrives: it starts a little short of the viewing spot and settles into it
  const shared = useMemo(() => ({ ...makeShared(at(room)), nudge: NUDGE[room] ?? 0 }), [room])
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [seen, setSeen] = useState(true)
  const box = useRef<HTMLDivElement>(null)
  usePointer(shared)
  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => setSeen(entry!.isIntersecting))
    if (box.current) watch.observe(box.current)
    return () => watch.disconnect()
  }, [])
  useEffect(() => {
    if (!ready) return
    const to = at(room)
    const from = Math.max(0, to - 0.2)
    const began = performance.now()
    let frame = 0
    const step = (now: number) => {
      const k = Math.min(1, (now - began) / 2600)
      shared.shown = shared.target = from + (to - from) * (1 - Math.pow(1 - k, 3))
      if (k < 1) frame = requestAnimationFrame(step)
    }
    step(began)
    return () => cancelAnimationFrame(frame)
  }, [ready, room, shared])
  const live = tier === 'full' && !failed
  return (
    <div className={`room-view${ready && live ? ' is-live' : ''}`} ref={box} aria-hidden="true">
      <Still id={room} eager />
      {live && (
        <Suspense fallback={null}>
          <AtriumCanvas tier="full" shared={shared} active={seen} onReady={() => setReady(true)} onFail={() => setFailed(true)} />
        </Suspense>
      )}
    </div>
  )
}
