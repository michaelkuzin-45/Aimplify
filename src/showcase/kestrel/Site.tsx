/** Kestrel Motorworks: an invented performance workshop. The page scrolls; the machinery answers. */
import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { DemoBar, DemoForm, Safe3D, has3D, useOnScreen, useResting } from '../shared/demo'
import type { Drive, Exhibit } from './Scene'
import './kestrel.css'

const Scene = lazy(() => import('./Scene'))

const PARTS: Record<Exhibit, [string, string, string][]> = {
  corner: [
    ['tire', 'Tyre', 'Tread depth, age and pressures, checked at every visit.'],
    ['wheel', 'Wheel', 'Trued, refinished and torqued to the maker’s figure.'],
    ['caliper', 'Caliper', 'Pistons, seals and slides. A sticking caliper shows up as heat and a pull.'],
    ['pads', 'Pads', 'Matched to how you drive: quiet for town, harder compounds for track days.'],
    ['disc', 'Brake disc', 'Measured for thickness and run-out before anything is replaced.'],
    ['hub', 'Hub and bearing', 'Play or a rising hum here means it is time.'],
    ['spring', 'Spring and damper', 'Holds the tyre on the road. Covered in detail below.'],
  ],
  spring: [
    ['mount', 'Top mount', 'Where the unit meets the body. Worn mounts knock over broken surfaces.'],
    ['spring', 'Spring', 'Carries the car. Its rate decides how far a bump moves it.'],
    ['seat', 'Height collar', 'Sets ride height, corner by corner.'],
    ['damper', 'Damper', 'Takes the energy out of the spring so the car settles at once.'],
  ],
  engine: [
    ['cams', 'Camshafts', 'Open and close the valves in time with the pistons.'],
    ['piston', 'Piston', 'Turns the burn into movement, thousands of times a minute.'],
    ['rod', 'Connecting rod', 'Links each piston to the crankshaft.'],
    ['crank', 'Crankshaft', 'Turns four up-and-down strokes into one rotation.'],
  ],
}

const SERVICES: { id: string; name: string; line: string; time: string }[] = [
  { id: 'brakes', name: 'Brake service', line: 'Pads, discs, fluid and a road test.', time: 'Half a day' },
  { id: 'suspension', name: 'Suspension setup', line: 'Fitting, ride height and four-wheel alignment.', time: 'One day' },
  { id: 'engine', name: 'Engine health check', line: 'Compression, leaks, timing and a written report.', time: 'Half a day' },
  { id: 'performance', name: 'Performance upgrade', line: 'Planned with you, fitted, then tested.', time: 'By estimate' },
  { id: 'service', name: 'Scheduled service', line: 'Fluids, filters and a full inspection.', time: 'Same day' },
  { id: 'track', name: 'Track-day preparation', line: 'The checks to make before and after a hard weekend.', time: 'One day' },
]
const SLOTS = ['Tuesday, 8:00', 'Tuesday, 13:00', 'Wednesday, 8:00', 'Thursday, 10:30', 'Friday, 8:00']

function Parts({ exhibit, picked, pick }: { exhibit: Exhibit; picked: string; pick: (p: string) => void }) {
  const list = PARTS[exhibit]
  const on = list.find((p) => p[0] === picked)
  return (
    <div className="k-parts">
      <div role="group" aria-label="Parts">
        {list.map(([id, name]) => <button key={id} type="button" aria-pressed={id === picked} onClick={() => pick(id === picked ? '' : id)}>{name}</button>)}
      </div>
      <p aria-live="polite">{on ? on[2] : 'Choose a part to light it up.'}</p>
    </div>
  )
}

function Booking({ chosen, setChosen }: { chosen: string[]; setChosen: (c: string[]) => void }) {
  const [step, setStep] = useState(0)
  const [car, setCar] = useState('')
  const [slot, setSlot] = useState('')
  const names = SERVICES.filter((s) => chosen.includes(s.id)).map((s) => s.name)
  const steps = ['Work', 'Car', 'Time', 'You']
  const ok = [chosen.length > 0, car.trim().length > 1, Boolean(slot), true]
  return (
    <div className="k-booking">
      <ol className="k-steps" aria-label="Booking steps">
        {steps.map((s, i) => <li key={s}><button type="button" aria-current={i === step ? 'step' : undefined} disabled={i > 0 && !ok.slice(0, i).every(Boolean)} onClick={() => setStep(i)}><b>{i + 1}</b>{s}</button></li>)}
      </ol>
      {step === 0 && (
        <div className="k-choose">
          {SERVICES.map((s) => (
            <label key={s.id}><input type="checkbox" checked={chosen.includes(s.id)} onChange={(e) => setChosen(e.target.checked ? [...chosen, s.id] : chosen.filter((c) => c !== s.id))} /><span>{s.name}</span></label>
          ))}
        </div>
      )}
      {step === 1 && (
        <label className="k-car"><span>Year, make and model</span><input value={car} onChange={(e) => setCar(e.target.value)} placeholder="For example, 2019 coupe" autoComplete="off" /></label>
      )}
      {step === 2 && (
        <div className="k-slots" role="radiogroup" aria-label="Drop-off time">
          {SLOTS.map((s) => <button key={s} type="button" role="radio" aria-checked={s === slot} onClick={() => setSlot(s)}>{s}</button>)}
          <p>Sample times for this demonstration.</p>
        </div>
      )}
      {step === 3 && (
        <>
          <p className="k-sum">{names.join(', ')}. {car}. {slot}.</p>
          <DemoForm submit="Book it" done="Booking requested." fields={[
            { name: 'name', label: 'Your name', required: true },
            { name: 'email', label: 'Email', type: 'email', required: true },
            { name: 'note', label: 'Anything we should know', type: 'textarea' },
          ]} />
        </>
      )}
      {step < 3 && (
        <div className="k-next">
          {step > 0 && <button type="button" onClick={() => setStep(step - 1)}>Back</button>}
          <button type="button" className="k-solid" disabled={!ok[step]} onClick={() => setStep(step + 1)}>Continue</button>
          {!ok[step] && <p>{['Choose at least one job.', 'Tell us the car.', 'Pick a time.'][step]}</p>}
        </div>
      )}
    </div>
  )
}

export function Site() {
  const resting = useResting()
  const [exhibit, setExhibit] = useState<Exhibit>('corner')
  const [apart, setApart] = useState(0)
  const [press, setPress] = useState(0)
  const [bounce, setBounce] = useState(0)
  const [rpm, setRpm] = useState(1200)
  const [picked, setPicked] = useState('')
  const [chosen, setChosen] = useState<string[]>([])
  const [ready, setReady] = useState(false)
  const [menu, setMenu] = useState(false)
  const bench = useRef<HTMLDivElement>(null)
  const brakes = useRef<HTMLElement>(null)
  const seen = useOnScreen(bench)
  const onReady = useCallback(() => setReady(true), [])
  const drive = useRef<Drive>({ exhibit, apart, press, bounce, rpm, picked })
  drive.current = { exhibit, apart, press, bounce, rpm, picked }

  // scrolling chooses the exhibit, and opens the corner assembly
  useEffect(() => {
    let frame = 0
    const read = () => {
      frame = 0
      const middle = window.innerHeight * 0.72
      let on: Exhibit = 'corner'
      for (const id of ['suspension', 'engine'] as const) {
        if (document.getElementById(id)!.getBoundingClientRect().top < middle) on = id === 'suspension' ? 'spring' : 'engine'
      }
      setExhibit((was) => { if (was !== on) setPicked(''); return on })
      const box = brakes.current!.getBoundingClientRect()
      // on a narrow screen the model sits above the words, so it opens while the card rises into view
      const phone = window.innerWidth <= 860
      const open = phone ? (window.innerHeight * 0.96 - box.top) / (window.innerHeight * 0.34) : (middle - box.top) / (box.height * 0.6)
      setApart(Math.min(1, Math.max(0, open)))
    }
    const scrolled = () => { frame ||= requestAnimationFrame(read) }
    window.addEventListener('scroll', scrolled, { passive: true })
    window.addEventListener('resize', scrolled)
    read()
    return () => { window.removeEventListener('scroll', scrolled); window.removeEventListener('resize', scrolled); cancelAnimationFrame(frame) }
  }, [])

  const book = (id: string) => {
    setChosen((c) => (c.includes(id) ? c : [...c, id]))
    document.getElementById('book')!.scrollIntoView({ behavior: 'smooth' })
  }
  const links: [string, string][] = [['brakes', 'Brakes'], ['suspension', 'Suspension'], ['engine', 'Engine'], ['services', 'Services'], ['book', 'Book']]

  return (
    <div className="k">
      <header className="k-head">
        <a className="k-brand" href="#top">Kestrel <span>Motorworks</span></a>
        <button type="button" className="k-menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? 'Close' : 'Menu'}</button>
        <nav aria-label="Kestrel Motorworks" className={menu ? 'is-open' : undefined}>
          {links.map(([id, name]) => <a key={id} href={`#${id}`} onClick={() => setMenu(false)}>{name}</a>)}
        </nav>
      </header>

      <div className="k-run" id="top">
        <div className="k-bench" ref={bench}>
          {has3D ? (
            <Safe3D fallback={<img src="/images/showcase/kestrel.webp" alt="" />}>
              <Suspense fallback={null}><Scene drive={drive} active={seen && !resting} onReady={onReady} /></Suspense>
            </Safe3D>
          ) : <img src="/images/showcase/kestrel.webp" alt="" />}
          {has3D && !ready && <p className="k-wait" role="status">Opening the workshop</p>}
        </div>

        <main className="k-flow">
          <section className="k-hero" aria-labelledby="k-h">
            <h1 id="k-h">Taken apart properly. Put back better.</h1>
            <p>Service and performance work for people who want to know what was done to their car, and why.</p>
            <div className="k-row"><a className="k-solid" href="#book">Book the car in</a><a href="#brakes">Scroll to take it apart</a></div>
          </section>

          <section id="brakes" className="k-brakes" ref={brakes} aria-labelledby="k-b">
            <div className="k-card">
              <h2 id="k-b">One corner, seven parts</h2>
              <p>Keep scrolling and the wheel, brake and suspension separate in the order we would remove them.</p>
              <label className="k-range"><span>Apart</span><input type="range" min="0" max="100" value={Math.round(apart * 100)} onChange={(e) => setApart(Number(e.target.value) / 100)} /></label>
              <Parts exhibit="corner" picked={exhibit === 'corner' ? picked : ''} pick={setPicked} />
            </div>
          </section>

          <section id="suspension" aria-labelledby="k-s">
            <div className="k-card">
              <h2 id="k-s">Suspension you can push</h2>
              <p>Load the spring with the control, or hit a bump and watch the damper settle it.</p>
              <label className="k-range"><span>Load</span><input type="range" min="0" max="100" value={Math.round(press * 100)} onChange={(e) => setPress(Number(e.target.value) / 100)} /></label>
              <button type="button" className="k-solid" onClick={() => setBounce((b) => b + 1)}>Hit a bump</button>
              <Parts exhibit="spring" picked={exhibit === 'spring' ? picked : ''} pick={setPicked} />
            </div>
          </section>

          <section id="engine" aria-labelledby="k-e">
            <div className="k-card">
              <h2 id="k-e">Four cylinders, firing 1, 3, 4, 2</h2>
              <p>Raise the revs. The movement is shown far slower than life so you can follow it.</p>
              <label className="k-range"><span>Revs</span><input type="range" min="700" max="7000" step="100" value={rpm} onChange={(e) => setRpm(Number(e.target.value))} /></label>
              <p className="k-rpm"><strong>{rpm.toLocaleString('en-US')}</strong> rpm</p>
              <Parts exhibit="engine" picked={exhibit === 'engine' ? picked : ''} pick={setPicked} />
            </div>
          </section>
        </main>
      </div>

      <section id="services" className="k-services" aria-labelledby="k-v">
        <h2 id="k-v">What we do</h2>
        <ul>
          {SERVICES.map((s) => (
            <li key={s.id}>
              <h3>{s.name}</h3>
              <p>{s.line}</p>
              <span>{s.time}</span>
              <button type="button" aria-label={`Book ${s.name}`} onClick={() => book(s.id)}>{chosen.includes(s.id) ? 'Added' : 'Add to booking'}</button>
            </li>
          ))}
        </ul>
      </section>

      <section id="book" className="k-book" aria-labelledby="k-k">
        <h2 id="k-k">Book the car in</h2>
        <Booking chosen={chosen} setChosen={setChosen} />
      </section>
      <DemoBar name="Kestrel Motorworks" />
    </div>
  )
}
