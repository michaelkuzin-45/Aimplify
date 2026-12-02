/**
 * A window onto the consultation suite. Its picture shows at once; where the device can draw it the live room fades in
 * over it and the camera walks to whichever package is chosen.
 */
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { decideTier } from '@/atrium/lib/capability'
import { makeShared } from '@/atrium/shared'
import { PLANS } from '@/content/packages'
import { usePointer, useSettled } from './RoomView'
import { Still } from './Still'

const AtriumCanvas = lazy(() => import('@/atrium/AtriumCanvas'))

/** `view` is a package's place in the list, or -1 for the whole room. `nudge` and `rise` slide the room clear of the words. */
export function SuiteView({ view, nudge = 0, rise = 0, seat = -1, hover = -1, onPick }: { view: number; nudge?: number; rise?: number; seat?: number; hover?: number; onPick?: (booth: number) => void }) {
  const [tier] = useState(decideTier)
  const phone = tier === 'mobile'
  const shared = useMemo(() => ({ ...makeShared(0), phone }), [phone])
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [seen, setSeen] = useState(true)
  const box = useRef<HTMLDivElement>(null)
  const settled = useSettled(phone ? 900 : 0)
  usePointer(shared)
  // read by the camera every frame, so it is written straight in
  if (shared.plan !== view) shared.touched = performance.now()
  shared.plan = view
  // a seat is walked to by the director; the hover only lights a booth
  if (shared.seat !== seat) shared.touched = performance.now()
  shared.seat = seat
  if (hover >= 0 || shared.hover < 0 || onPick === undefined) shared.hover = hover
  shared.pick = onPick
  shared.nudge = nudge
  shared.rise = rise
  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => setSeen(entry!.isIntersecting))
    if (box.current) watch.observe(box.current)
    return () => watch.disconnect()
  }, [])
  const live = (tier === 'full' || phone) && !failed
  const picture = seat >= 0 ? `suite-${PLANS[seat]!.id}` : view < 0 ? 'suite' : `suite-${PLANS[view]!.id}`
  return (
    <div className={`room-view suite-view${ready && live ? ' is-live' : ''}`} ref={box} aria-hidden="true">
      <Still key={picture} id={picture} eager wide />
      {live && settled && (
        <Suspense fallback={null}>
          <AtriumCanvas tier={phone ? 'mobile' : 'full'} part="suite" shared={shared} active={seen} onReady={() => setReady(true)} onFail={() => setFailed(true)} />
        </Suspense>
      )}
    </div>
  )
}
