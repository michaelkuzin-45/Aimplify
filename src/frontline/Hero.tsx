/** The top of the FRONTLINE page: the 3D showroom with its reveal, or a picture of it where 3D is not drawn. */
import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { decideTier } from '@/atrium/lib/capability'
import { Still } from '@/components/Still'
import { RELEASE_DAY, TARGET, timeLeft } from '@/content/frontline'
import type { Control, Phase } from './Showroom'

const Showroom = lazy(() => import('./Showroom'))

export function Countdown() {
  const [left, setLeft] = useState(() => timeLeft(Date.now()))
  useEffect(() => {
    const tick = window.setInterval(() => setLeft(timeLeft(Date.now())), 1000)
    return () => window.clearInterval(tick)
  }, [])
  const units: [string, number][] = [['Days', left.days], ['Hours', left.hours], ['Minutes', left.minutes], ['Seconds', left.seconds]]
  return (
    <div className="countdown" role="group" aria-labelledby="countdown-h">
      <h2 id="countdown-h">Countdown to Target Release</h2>
      {left.reached ? (
        <p className="countdown-reached">The target date, {RELEASE_DAY}, has arrived.</p>
      ) : (
        <>
          <ol aria-hidden="true">
            {units.map(([name, n]) => <li key={name}><strong>{String(n).padStart(2, '0')}</strong><span>{name}</span></li>)}
          </ol>
          <p className="sr-only">{left.days} days until the target release.</p>
        </>
      )}
      <p className="countdown-note"><time dateTime={TARGET}>{RELEASE_DAY}</time>, 12:00 a.m. US Eastern time. Target date subject to change.</p>
    </div>
  )
}

export function FrontlineHero() {
  const [tier] = useState(decideTier)
  const live = tier !== 'static'
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [phase, setPhase] = useState<Phase>(live ? 'intro' : 'settled')
  const [station, setStation] = useState(-1)
  const [seen, setSeen] = useState(true)
  const box = useRef<HTMLElement>(null)
  const control = useRef<Control>({ skip: false, replay: 0, station: -1 })
  control.current.station = station
  const onReady = useCallback(() => setReady(true), [])
  const onPhase = useCallback((p: Phase) => setPhase(p), [])
  useEffect(() => {
    const watch = new IntersectionObserver(([e]) => setSeen(e!.isIntersecting))
    watch.observe(box.current!)
    return () => watch.disconnect()
  }, [])
  // a showroom that never arrives gives way to the picture
  useEffect(() => {
    if (!live || ready) return
    const t = window.setTimeout(() => { setFailed(true); setPhase('settled') }, 50000)
    return () => window.clearTimeout(t)
  }, [live, ready])
  const showing = live && !failed
  const intro = showing && phase === 'intro'
  return (
    <section ref={box} className={`fl-hero${ready && showing ? ' is-live' : ''}${intro ? ' is-intro' : ' is-settled'}`} aria-labelledby="fl-h">
      <div className="fl-view">
        <Still id="frontline" eager />
        {showing && (
          <Suspense fallback={null}>
            <Showroom tier={tier} control={control} active={seen} onPhase={onPhase} onReady={onReady} />
          </Suspense>
        )}
      </div>
      {showing && !ready && <p className="fl-loading" role="status">Opening the showroom</p>}
      {intro && ready && <button type="button" className="fl-skip" onClick={() => { control.current.skip = true }}>Skip intro</button>}
      <div className="fl-panel">
        <p className="fl-lead">Now in development</p>
        <h1 id="fl-h">FRONTLINE</h1>
        <p className="fl-sub">A New Era of Tactical Combat</p>
        <p className="fl-about">FRONTLINE is an upcoming browser-based tactical combat game set in a fictional modern-era conflict. Featuring immersive 3D environments, vehicles, dynamic gameplay systems and a growing single-player experience.</p>
        <Countdown />
        {showing && ready && !intro && (
          <div className="fl-tools" role="group" aria-label="Showroom">
            {['Whole room', 'Station 1', 'Station 2', 'Station 3', 'Station 4'].map((n, i) => <button key={n} type="button" aria-pressed={station === i - 1} onClick={() => setStation(i - 1)}>{n}</button>)}
            <button type="button" onClick={() => { control.current.replay++; setStation(-1) }}>Replay intro</button>
          </div>
        )}
        <p className="fl-art">{showing ? 'The monitors show an original concept visualization, not FRONTLINE gameplay.' : 'Concept visualization, not FRONTLINE gameplay.'}</p>
      </div>
    </section>
  )
}
