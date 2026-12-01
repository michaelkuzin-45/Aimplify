import { Suspense, lazy, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useProgress } from '@react-three/drei'
import { CHAPTERS, END, LENGTH, at, uAtScroll, type ChapterId } from '@/atrium/story'
import { makeShared } from '@/atrium/shared'
import type { LiveTier } from '@/atrium/lib/capability'
import { COLOR, ROOMS, type Action } from '@/content/rooms'
import { WEBSITE_RANGE } from '@/content/packages'
import { Btn, Footer, Header } from '@/components/Chrome'
import { Packages } from '@/components/Packages'
import { RequestForm } from '@/components/RequestForm'
import { Still } from '@/components/Still'
import { usePointer } from '@/components/RoomView'
import { useStory } from './useStory'

const AtriumCanvas = lazy(() => import('@/atrium/AtriumCanvas'))

function Loading() {
  const { progress } = useProgress()
  const [shown, setShown] = useState(0)
  // the figure only ever goes forward, whatever order the files arrive in
  useEffect(() => setShown((was) => Math.max(was, progress)), [progress])
  return (
    <div className="loading" role="status">
      <span>Opening the atrium</span>
      <i><b style={{ transform: `scaleX(${Math.max(0.04, shown / 100)})` }} /></i>
    </div>
  )
}

/** Where the visitor was standing when they left for another page, so the browser's Back button returns them there. */
const LEFT = 'atrium-left-at'
const remember = (u: number) => { try { sessionStorage.setItem(LEFT, String(u)) } catch { /* private window */ } }
const cameBackTo = () => {
  const how = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type
  try { return how === 'back_forward' ? Number(sessionStorage.getItem(LEFT) ?? NaN) : NaN } catch { return NaN }
}

/** Where a link in the story leads when the address already names a room. */
const roomInAddress = () => CHAPTERS.indexOf(window.location.hash.slice(1) as ChapterId)

export default function LiveHome({ tier, onFail }: { tier: LiveTier; onFail: () => void }) {
  const shared = useMemo(() => makeShared(0), [])
  const root = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const [height, setHeight] = useState(() => window.innerHeight)
  const { view, veil, bar, goTo } = useStory(shared, root)
  usePointer(shared)

  useEffect(() => {
    const size = () => setHeight(window.innerHeight)
    window.addEventListener('resize', size)
    return () => window.removeEventListener('resize', size)
  }, [])

  // a link such as /#martian opens in that room
  useEffect(() => {
    history.scrollRestoration = 'manual'
    const go = () => {
      const i = roomInAddress()
      if (i >= 0) goTo(i)
    }
    const back = cameBackTo()
    if (Number.isFinite(back)) goTo(Math.min(END, Math.max(0, Math.round(back))))
    else go()
    window.addEventListener('hashchange', go)
    return () => window.removeEventListener('hashchange', go)
  }, [goTo])

  // dev server only: lets the capture and test scripts stand at an exact point of the walk
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const w = window as unknown as { __atrium?: unknown }
    w.__atrium = {
      shared,
      go: (u: number) => {
        // the scroll position that shows u, found by halving
        let low = 0
        let high = LENGTH
        for (let i = 0; i < 40; i++) {
          const mid = (low + high) / 2
          if (uAtScroll(mid) < u) low = mid
          else high = mid
        }
        const top = (root.current?.getBoundingClientRect().top ?? 0) + window.scrollY
        window.scrollTo(0, Math.round(top + (u >= END ? LENGTH : low) * window.innerHeight))
        window.dispatchEvent(new Event('scroll'))
        requestAnimationFrame(() => { shared.shown = shared.target = u; shared.velocity = 0; window.dispatchEvent(new Event('scroll')) })
      },
    }
    return () => { delete w.__atrium }
  }, [shared])

  // a building that never arrives gives way to the pictures
  useEffect(() => {
    if (ready) return
    // only time spent looking counts: a tab opened in the background draws nothing until it is shown
    let waited = 0
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible' && ++waited >= 45) onFail() }, 1000)
    return () => window.clearInterval(timer)
  }, [ready, onFail])

  /** Leaving for another page: a short push forward into the room first. */
  const leave = (e: React.MouseEvent<HTMLDivElement>) => {
    const link = (e.target as HTMLElement).closest('a')
    if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || link.target) return
    const url = new URL(link.href)
    if (url.origin !== window.location.origin || url.pathname === window.location.pathname || !ready) return
    remember(shared.target)
    e.preventDefault()
    const began = performance.now()
    const step = (now: number) => {
      const k = Math.min(1, (now - began) / 460)
      shared.dive = k * k
      if (k < 1) requestAnimationFrame(step)
      else window.location.assign(url.href)
    }
    document.documentElement.classList.add('is-leaving')
    requestAnimationFrame(step)
  }
  useEffect(() => {
    // coming back with the browser's Back button
    const back = () => { shared.dive = 0; document.documentElement.classList.remove('is-leaving') }
    window.addEventListener('pageshow', back)
    return () => window.removeEventListener('pageshow', back)
  }, [shared])

  const action = (a: Action, i: number) => (
    <Btn key={a.label} primary={i === 0} href={a.href} onClick={a.to ? () => goTo(at(a.to!)) : undefined}>{a.label}</Btn>
  )
  const accent = ROOMS[view.near]!.accent

  return (
    <div className={`home home--live${ready ? ' is-ready' : ''}${view.atDesk ? ' at-desk' : ''}`} style={{ '--accent': accent } as CSSProperties} onClick={leave}>
      <a className="skip" href="#start" onClick={(e) => { e.preventDefault(); goTo(END) }}>Skip to the request form</a>
      <Header home onHome={() => goTo(0)} />

      <div className="stage">
        <Still id="arrival" eager />
        <Suspense fallback={null}>
          <AtriumCanvas tier={tier} shared={shared} active onReady={() => setReady(true)} onFail={onFail} />
        </Suspense>
        <div className="shade" />
      </div>

      <div className="progress" aria-hidden="true"><div ref={bar} /></div>

      <main>
        <div className="panels">
          {ROOMS.slice(0, at('packages')).map((r, i) => (
            <section key={r.id} className={`panel panel--${r.id}${view.caption === i ? ' is-on' : ''}`} style={{ '--accent': r.accent } as CSSProperties} aria-labelledby={`h-${r.id}`}>
              {i === 0 ? <h1 id={`h-${r.id}`}>{r.title}</h1> : <h2 id={`h-${r.id}`}>{r.title}</h2>}
              <p className="panel-text">{r.text}</p>
              <div className="panel-actions">{r.actions.map(action)}</div>
              {r.note && <p className="panel-note">{r.note}</p>}
            </section>
          ))}
          <section className={`lounge${view.caption === at('packages') ? ' is-on' : ''}`} aria-labelledby="h-packages">
            <div className="lounge-head">
              <h2 id="h-packages">{ROOMS[at('packages')]!.title}</h2>
              <p>Websites are typically {WEBSITE_RANGE}, depending on scope. Monthly packages cover what comes after launch. Open one to see what it includes.</p>
              <div className="panel-actions">
                <Btn primary accent={COLOR.champagne} onClick={() => goTo(END)}>Start your project</Btn>
                <Btn href="/pricing.html">Compare packages</Btn>
              </div>
            </div>
            <Packages onLook={(i) => { shared.plan = i }} />
          </section>
        </div>

        {/* the length of the walk: scrolling through this moves the camera */}
        <div ref={root} className="walk" style={{ height: Math.round(LENGTH * height) }} />

        <section className="desk" id="start" aria-labelledby="h-start">
          <div className="desk-card">
            <h2 id="h-start">{ROOMS[END]!.title}</h2>
            <p>{ROOMS[END]!.text}</p>
            <RequestForm />
          </div>
        </section>
      </main>

      <Footer />

      <nav className="directory" aria-label="Rooms">
        <ol>
          {ROOMS.map((r, i) => (
            <li key={r.id} style={{ '--accent': r.accent } as CSSProperties}>
              <button type="button" aria-current={view.near === i ? 'step' : undefined} onClick={() => goTo(i)}>
                <span className="directory-name">{r.name}</span>
                <i aria-hidden="true" />
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <button type="button" className={`cue${view.caption === 0 ? ' is-on' : ''}`} onClick={() => goTo(1)} tabIndex={view.caption === 0 ? 0 : -1}>
        <span>Scroll to walk through</span>
        <i aria-hidden="true" />
      </button>

      {!ready && <Loading />}
      <div className={`veil${veil ? ' is-on' : ''}`} aria-hidden="true" />
    </div>
  )
}
