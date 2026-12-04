/**
 * What only the exotic rental concept has: the viewing that moves round the car as the page is scrolled, the fleet, and
 * the booking experience to try. A proposed concept, with a made-up company; nothing is sent anywhere.
 */
import { Component, Suspense, lazy, useEffect, useRef, useState, type ReactNode } from 'react'
import { canDrawPhone3D, decideTier, isPhone } from '@/atrium/lib/capability'
import { creditFor } from '@/websites/shared/Credits'
import { FLEET } from '@/content/exotics'

const CarStage = lazy(() => import('./CarStage'))

class Guard extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFail() }
  render() { return this.state.failed ? null : this.props.children }
}

const STOPS = [
  ['The arrival', 'One car, large, before any list or form. The visitor sees what they came for.'],
  ['The profile', 'Each car gets room to be looked at, in the same light, so choosing between them feels fair.'],
  ['The tail', 'Details are shown where they belong, with the day rate and terms kept for the page where they are accurate.'],
  ['Up close', 'On a finished site these views would use the company’s own photographs or scans of its own cars.'],
  ['Then one step', 'A short way to ask for tonight, and a fuller reservation for those planning ahead.'],
]

export function Viewing() {
  const box = useRef<HTMLDivElement>(null)
  const progress = useRef(0)
  const [at, setAt] = useState(0)
  const [near, setNear] = useState(false)
  const [seen, setSeen] = useState(false)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  // a computer draws it live; a phone, or anyone asking for less, is given the rendered views
  const [live] = useState(() => !isPhone() && decideTier() !== 'static' && canDrawPhone3D())
  useEffect(() => {
    const el = box.current
    if (!el) return
    const soon = new IntersectionObserver(([e]) => { if (e!.isIntersecting) setNear(true) }, { rootMargin: '700px 0px' })
    const watch = new IntersectionObserver(([e]) => setSeen(e!.isIntersecting))
    soon.observe(el)
    watch.observe(el)
    let wait = 0
    const read = () => {
      wait = 0
      const r = el.getBoundingClientRect()
      const k = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - window.innerHeight)))
      progress.current = k
      setAt(Math.round(k * (STOPS.length - 1)))
    }
    const ask = () => { if (!wait) wait = requestAnimationFrame(read) }
    window.addEventListener('scroll', ask, { passive: true })
    read()
    return () => { soon.disconnect(); watch.disconnect(); cancelAnimationFrame(wait); window.removeEventListener('scroll', ask) }
  }, [])
  const drawing = live && !failed
  return (
    <div className="ex-view" ref={box}>
      <div className={`ex-view-held${ready && drawing ? ' is-ready' : ''}`}>
        <div className="ex-car">
          {STOPS.map(([name], i) => <img key={name} src={`/images/projects/exotics/car-${i + 1}.webp`} alt={i === at ? `The concept showroom’s car: ${name.toLowerCase()}` : ''} aria-hidden={i !== at} className={i === at ? 'is-on' : ''} width="1600" height="900" loading="lazy" decoding="async" />)}
          {drawing && near && <Guard onFail={() => setFailed(true)}><Suspense fallback={null}><CarStage progress={progress} active={seen} onReady={() => setReady(true)} onFail={() => setFailed(true)} /></Suspense></Guard>}
        </div>
        <ol className="ex-view-words">
          {STOPS.map(([name, text], i) => <li key={name} className={i === at ? 'is-on' : ''}><h3>{name}</h3><p>{text}</p></li>)}
        </ol>
        <p className="ex-note">An illustrative 3D car (a public-domain model, repainted). It is not part of any company’s fleet.</p>
      </div>
    </div>
  )
}

export function Fleet() {
  const [at, setAt] = useState(0)
  const car = FLEET[at]!
  return (
    <div className="ex-fleet">
      <figure>
        <img key={car.file} src={car.file} alt={car.alt} width="1400" height="933" loading="lazy" decoding="async" />
        <figcaption>Illustrative photograph: {creditFor(car.file)}. <a href="/websites/automotive#credits">Photo credits</a>. Not a car on offer.</figcaption>
      </figure>
      <ul>
        {FLEET.map((f, i) => (
          <li key={f.file}><button type="button" aria-pressed={at === i} onClick={() => setAt(i)}><strong>{f.name}</strong><span>{f.kind}</span></button></li>
        ))}
      </ul>
    </div>
  )
}

export function Booking() {
  const [step, setStep] = useState(0)
  const [way, setWay] = useState<'tonight' | 'reserve'>('tonight')
  const [car, setCar] = useState(0)
  const steps = way === 'tonight' ? ['Which way', 'Your name and number', 'Done'] : ['Which way', 'Car and dates', 'Your name and number', 'Done']
  const kind = steps[step]!
  const again = () => setStep(0)
  return (
    <div className="ex-book">
      <ol className="ex-book-steps" aria-label="Steps">{steps.map((s, i) => <li key={s} aria-current={i === step ? 'step' : undefined}>{s}</li>)}</ol>
      <div className="ex-book-body" aria-live="polite">
        {kind === 'Which way' && (
          <div className="ex-ways">
            <button type="button" onClick={() => { setWay('tonight'); setStep(1) }}><strong>Drive tonight</strong><span>Two fields. Someone calls you.</span></button>
            <button type="button" onClick={() => { setWay('reserve'); setStep(1) }}><strong>Reserve</strong><span>Choose the car and the dates first.</span></button>
          </div>
        )}
        {kind === 'Car and dates' && (
          <>
            <div className="ex-pick" role="group" aria-label="Car">{FLEET.map((f, i) => <button key={f.file} type="button" aria-pressed={car === i} onClick={() => setCar(i)}>{f.name}</button>)}</div>
            <div className="ex-fields"><label>Pick-up<input type="text" placeholder="Date" autoComplete="off" /></label><label>Return<input type="text" placeholder="Date" autoComplete="off" /></label></div>
            <button type="button" className="btn btn--primary" onClick={() => setStep(step + 1)}>Continue</button>
          </>
        )}
        {kind === 'Your name and number' && (
          <>
            <div className="ex-fields"><label>Name<input type="text" autoComplete="off" maxLength={60} /></label><label>Phone<input type="text" inputMode="tel" autoComplete="off" maxLength={30} /></label></div>
            <button type="button" className="btn btn--primary" onClick={() => setStep(step + 1)}>{way === 'tonight' ? 'Ask for tonight' : 'Send the request'}</button>
          </>
        )}
        {kind === 'Done' && (
          <div className="ex-done">
            <h3>Nothing was sent.</h3>
            <p>This is a demonstration. On a finished site your request{way === 'reserve' ? ` for the ${FLEET[car]!.name}` : ''} would reach the team, who would confirm availability, price and requirements before anything is booked.</p>
            <button type="button" className="btn" onClick={again}>Start again</button>
          </div>
        )}
      </div>
      {step > 0 && step < steps.length - 1 && <button type="button" className="ex-back" onClick={() => setStep(step - 1)}>Back</button>}
    </div>
  )
}
