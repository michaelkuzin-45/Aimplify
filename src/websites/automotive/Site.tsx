/** Luxury Automotive Website Demo: a premium exotic-car rental site. A conceptual example, not a real business. */
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DemoBar, DemoForm, Safe3D, has3D, useResting, useView } from '../shared/demo'
import { AutomationFlow, Card, Message } from '../shared/Automation'
import type { Angle, Car, Look } from './Studio'
import './automotive.css'

const Studio = lazy(() => import('./Studio'))

const VIEWS = ['home', 'fleet', 'corsa', 'aperta', 'meridian', 'reserve', 'contact', 'automation'] as const
type View = (typeof VIEWS)[number]
const CAR_IDS: Car[] = ['corsa', 'aperta', 'meridian']
const isCar = (v: string): v is Car => (CAR_IDS as string[]).includes(v)

interface Vehicle { id: Car; name: string; kind: string; rate: number; line: string; specs: [string, string][]; tag: string }
const FLEET: Vehicle[] = [
  { id: 'corsa', name: 'Corsa', kind: 'Mid-engine coupe', tag: 'Coupe', rate: 1450, line: 'Low, taut and fixed-roofed. A car for a clear road and an early start.', specs: [['Seats', 'Two'], ['Roof', 'Fixed'], ['Drive', 'Rear-wheel'], ['Output', '640 hp'], ['0 to 60 mph', '3.1 s'], ['Luggage', 'Front and rear']] },
  { id: 'aperta', name: 'Aperta', kind: 'Open spyder', tag: 'Spyder', rate: 1650, line: 'No roof and a low screen. Made for the coast road at the end of the day.', specs: [['Seats', 'Two'], ['Roof', 'Open'], ['Drive', 'Rear-wheel'], ['Output', '660 hp'], ['0 to 60 mph', '3.2 s'], ['Luggage', 'Rear']] },
  { id: 'meridian', name: 'Meridian', kind: 'Grand tourer', tag: 'Grand tourer', rate: 1250, line: 'Longer and taller, with a fastback line. Composed over a whole weekend.', specs: [['Seats', 'Two plus luggage'], ['Roof', 'Fastback'], ['Drive', 'Rear-wheel'], ['Output', '580 hp'], ['0 to 60 mph', '3.6 s'], ['Luggage', 'Generous']] },
]
const PAINTS: [string, string][] = [['Rosso', '#8c0d08'], ['Glacier', '#d5d9de'], ['Obsidian', '#0a0a0c'], ['Midnight', '#0b1c45'], ['Verde', '#0c3527'], ['Solar', '#d58a04']]
const ANGLES: [Angle, string][] = [['hero', 'Three quarter'], ['front', 'Front'], ['side', 'Profile'], ['wheel', 'Wheel'], ['rear', 'Rear'], ['above', 'Above']]
const TERMS: [string, string][] = [['Security deposit', 'Held on a card and released after return.'], ['Cancellation', 'Free until 72 hours before pickup.'], ['Mileage', '150 miles included each day.'], ['Insurance', 'Coverage options are confirmed before the reservation.']]
const PHOTO = (id: string) => `/images/websites/auto-${id}.webp`
const usd = (n: number) => `$${n.toLocaleString('en-US')}`

/** The live 3D showroom, or the picture of the car where 3D is not drawn. */
function CarStage({ car, paint, angle, shift, className, zoom }: { car: Car; paint: string; angle: Angle; shift: [number, number]; className?: string; zoom?: number }) {
  const [ready, setReady] = useState(false)
  const rest = useResting()
  const look = useRef<Look>({ car, paint, caliper: '#e07a05', rim: '#2b2c30', lamps: true, angle, shift })
  look.current = { car, paint, caliper: '#e07a05', rim: '#2b2c30', lamps: true, angle, shift, zoom }
  const onReady = useCallback(() => setReady(true), [])
  return (
    <div className={`stage${ready ? ' is-ready' : ''} ${className ?? ''}`}>
      <img src={PHOTO(car)} alt="" />
      {has3D && (
        <Safe3D fallback={null}>
          <Suspense fallback={null}><Studio look={look} active={!rest} onReady={onReady} /></Suspense>
        </Safe3D>
      )}
    </div>
  )
}

function Terms() {
  return (
    <dl className="terms">
      {TERMS.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      <p>Illustrative terms for this demonstration.</p>
    </dl>
  )
}

function Reserve({ car, setCar }: { car: Car; setCar: (c: Car) => void }) {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [delivery, setDelivery] = useState('Pick up in person')
  const v = FLEET.find((x) => x.id === car)!
  const days = useMemo(() => (from && to ? Math.max(1, Math.round((Date.parse(to) - Date.parse(from)) / 86400000)) : 0), [from, to])
  const total = days ? v.rate * days + (delivery.startsWith('Deliver') ? 150 : 0) : 0
  return (
    <div className="reserve">
      <div>
        <DemoForm
          submit="Request this reservation" done="Reservation request received."
          fields={[
            { name: 'car', label: 'Vehicle', type: 'select', options: FLEET.map((x) => x.name), value: v.name, required: true },
            { name: 'from', label: 'Pickup date', type: 'date', required: true },
            { name: 'to', label: 'Return date', type: 'date', required: true },
            { name: 'delivery', label: 'Pickup option', type: 'select', options: ['Pick up in person', 'Deliver to me'], value: delivery },
            { name: 'name', label: 'Full name', required: true },
            { name: 'email', label: 'Email', type: 'email', required: true },
            { name: 'phone', label: 'Phone', type: 'tel' },
            { name: 'note', label: 'Anything we should know', type: 'textarea' },
          ]}
          onChange={(vals) => { setFrom(vals.from ?? ''); setTo(vals.to ?? ''); setDelivery(vals.delivery || 'Pick up in person'); const c = FLEET.find((x) => x.name === vals.car); if (c && c.id !== car) setCar(c.id) }}
        />
      </div>
      <aside className="summary">
        <h3>Your request</h3>
        <p className="summary-car">{v.name}<span>{v.kind}</span></p>
        <dl>
          <div><dt>Daily rate</dt><dd>{usd(v.rate)}</dd></div>
          <div><dt>Days</dt><dd>{days || 'Choose dates'}</dd></div>
          <div><dt>Delivery</dt><dd>{delivery.startsWith('Deliver') ? usd(150) : 'None'}</dd></div>
          <div className="summary-total"><dt>Illustrative estimate</dt><dd>{total ? usd(total) : '—'}</dd></div>
        </dl>
        <Terms />
      </aside>
    </div>
  )
}

const FLOW = [
  { title: 'Customer submits a rental inquiry', actor: 'Customer', detail: 'The visitor chooses a car and dates and sends the reservation request.', preview: <Card title="Reservation request" tag="Submitted" lines={[['Vehicle', 'Corsa'], ['Dates', 'Sample dates'], ['Pickup', 'Deliver to me'], ['Contact', 'Sample customer']]} /> },
  { title: 'The request is captured', actor: 'System', detail: 'The details land in one place, already organised, instead of arriving as a loose message.', preview: <Card title="Requests inbox" tag="New" lines={[['Status', 'New request'], ['Vehicle held', 'Checked against the calendar'], ['Source', 'Website reservation form'], ['Owner', 'Unassigned']]} /> },
  { title: 'The business is notified', actor: 'System to staff', detail: 'The right person is told straight away, with everything needed to reply.', preview: <Message to="Rentals team (sample)" subject="New reservation request: Corsa" body="A customer asked for the Corsa with delivery. Dates, contact details and notes are attached. Reply to confirm availability." /> },
  { title: 'The customer receives a confirmation', actor: 'System to customer', detail: 'A prepared message tells the customer their request arrived and what happens next.', preview: <Message to="Sample customer" subject="We have your reservation request" body="Thank you. We are checking availability and will confirm within the hours shown on our website. Your request details are below." /> },
  { title: 'Staff follow up', actor: 'Staff', detail: 'A checklist keeps the human steps from being missed: confirm the car, collect the deposit details, arrange delivery.', preview: <Card title="Follow-up checklist" tag="In progress" lines={[['Confirm availability', 'To do'], ['Share terms and deposit steps', 'To do'], ['Arrange delivery window', 'To do'], ['Send reminder before pickup', 'Scheduled']]} /> },
]

function FullSite() {
  const [view, go] = useView(VIEWS)
  const [car, setCar] = useState<Car>('corsa')
  const [paint, setPaint] = useState(PAINTS[0]![1])
  const [angle, setAngle] = useState<Angle>('hero')
  const [menu, setMenu] = useState(false)
  const [filter, setFilter] = useState('All')
  const [narrow, setNarrow] = useState(() => window.innerWidth < 860)
  useEffect(() => {
    const size = () => setNarrow(window.innerWidth < 860)
    window.addEventListener('resize', size)
    return () => window.removeEventListener('resize', size)
  }, [])
  useEffect(() => { window.scrollTo(0, 0); setMenu(false); setAngle(isCar(view) ? 'side' : 'hero'); if (isCar(view)) setCar(view) }, [view])
  const open = (v: View) => go(v)
  const vehicle = isCar(view) ? FLEET.find((x) => x.id === view)! : null
  const nav: [View, string][] = [['home', 'Home'], ['fleet', 'Fleet'], ['reserve', 'Reserve'], ['contact', 'Contact'], ['automation', 'How it works']]
  const current = vehicle ? 'fleet' : view

  return (
    <div className="au">
      <header className="au-head">
        <button type="button" className="au-brand" onClick={() => open('home')}>Luxury Automotive<small>Website demo</small></button>
        <button type="button" className="au-menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? 'Close' : 'Menu'}</button>
        <nav aria-label="Luxury Automotive Website Demo" className={menu ? 'is-open' : undefined}>
          {nav.map(([v, name]) => <button key={v} type="button" aria-current={v === current ? 'page' : undefined} onClick={() => open(v)}>{name}</button>)}
          <button type="button" className="au-cta" onClick={() => open('reserve')}>Check availability</button>
        </nav>
      </header>

      <main key={view}>
        {view === 'home' && (
          <>
            <section className="au-hero" aria-labelledby="au-h">
              <div className="au-hero-words">
                <p className="au-kicker">Exotic and luxury car rental</p>
                <h1 id="au-h">Drive something extraordinary, delivered to your door.</h1>
                <p>Three hand-picked cars, clear terms and a reservation request that takes two minutes.</p>
                <div className="au-row"><button type="button" className="au-solid" onClick={() => open('reserve')}>Check availability</button><button type="button" className="au-ghost" onClick={() => open('fleet')}>View the fleet</button></div>
              </div>
              <CarStage car="corsa" paint="#8c0d08" angle="hero" shift={narrow ? [0, 0] : [0.12, 0.02]} zoom={narrow ? undefined : 1.12} className="au-hero-stage" />
              <p className="au-drag">Drag the car to turn it.</p>
            </section>
            <section className="au-section" aria-labelledby="au-f">
              <h2 id="au-f">The fleet</h2>
              <ul className="au-grid">{FLEET.map((v) => (
                <li key={v.id}><button type="button" onClick={() => open(v.id)}><img src={PHOTO(v.id)} alt={`${v.name}, ${v.kind}`} loading="lazy" width="640" height="400" /><span className="au-card-body"><strong>{v.name}</strong><small>{v.kind}</small><em>From {usd(v.rate)} a day</em></span></button></li>
              ))}</ul>
            </section>
            <section className="au-section au-steps" aria-labelledby="au-s">
              <h2 id="au-s">Renting, simply</h2>
              <ol>{[['Choose', 'Pick the car that suits the trip and see it from every angle.'], ['Request', 'Send dates and contact details. No payment is taken at this step.'], ['Confirm', 'We check availability, confirm terms and arrange pickup or delivery.']].map(([a, b], i) => <li key={a}><b>{i + 1}</b><h3>{a}</h3><p>{b}</p></li>)}</ol>
            </section>
            <section className="au-section au-split">
              <div><h2>Clear terms, up front</h2><p>Everything that matters before you reserve, in plain language.</p></div>
              <Terms />
            </section>
          </>
        )}

        {view === 'fleet' && (
          <section className="au-section au-page" aria-labelledby="au-h">
            <h1 id="au-h">The fleet</h1>
            <div className="au-chips" role="group" aria-label="Filter by type">{['All', ...FLEET.map((v) => v.tag)].map((t) => <button key={t} type="button" aria-pressed={filter === t} onClick={() => setFilter(t)}>{t}</button>)}</div>
            <ul className="au-grid">{FLEET.filter((v) => filter === 'All' || v.tag === filter).map((v) => (
              <li key={v.id}><button type="button" onClick={() => open(v.id)}><img src={PHOTO(v.id)} alt={`${v.name}, ${v.kind}`} loading="lazy" width="640" height="400" /><span className="au-card-body"><strong>{v.name}</strong><small>{v.kind}</small><span>{v.line}</span><em>From {usd(v.rate)} a day</em></span></button></li>
            ))}</ul>
            <p className="au-fine">Representative rates and specifications for this demonstration.</p>
          </section>
        )}

        {vehicle && (
          <section className="au-vehicle" aria-labelledby="au-h">
            <div className="au-vehicle-stage">
              <CarStage car={vehicle.id} paint={paint} angle={angle} shift={[0, 0.02]} />
              <div className="au-angles" role="group" aria-label="Camera angle">{ANGLES.map(([a, n]) => <button key={a} type="button" aria-pressed={a === angle} onClick={() => setAngle(a)}>{n}</button>)}</div>
            </div>
            <div className="au-vehicle-info">
              <button type="button" className="au-back" onClick={() => open('fleet')}>‹ Back to the fleet</button>
              <p className="au-kicker">{vehicle.kind}</p>
              <h1 id="au-h">{vehicle.name}</h1>
              <p>{vehicle.line}</p>
              <p className="au-price">From <strong>{usd(vehicle.rate)}</strong> a day</p>
              <fieldset className="au-paint"><legend>Paint: <strong>{PAINTS.find((p) => p[1] === paint)![0]}</strong></legend>
                <div>{PAINTS.map(([n, c]) => <button key={n} type="button" aria-label={n} title={n} aria-pressed={c === paint} style={{ '--c': c } as React.CSSProperties} onClick={() => { setPaint(c); setAngle('side') }} />)}</div>
              </fieldset>
              <div className="au-row"><button type="button" className="au-solid" onClick={() => { setCar(vehicle.id); open('reserve') }}>Reserve this car</button><button type="button" className="au-ghost" onClick={() => open('contact')}>Ask a question</button></div>
              <dl className="au-specs">{vehicle.specs.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
              <Terms />
            </div>
          </section>
        )}

        {view === 'reserve' && (
          <section className="au-section au-page" aria-labelledby="au-h">
            <h1 id="au-h">Request a reservation</h1>
            <p className="au-lead">No payment is taken. We confirm availability first.</p>
            <Reserve car={car} setCar={setCar} />
          </section>
        )}

        {view === 'contact' && (
          <section className="au-section au-page au-contact" aria-labelledby="au-h">
            <div>
              <h1 id="au-h">Contact</h1>
              <p className="au-lead">A quick question about a car, dates or delivery.</p>
              <DemoForm submit="Send the inquiry" done="Inquiry received." fields={[{ name: 'name', label: 'Your name', required: true }, { name: 'email', label: 'Email', type: 'email', required: true }, { name: 'topic', label: 'Topic', type: 'select', options: ['A car or its availability', 'Delivery', 'Terms and insurance', 'Something else'] }, { name: 'note', label: 'Your question', type: 'textarea', required: true }]} />
            </div>
            <aside className="au-details"><h2>Details</h2><dl><div><dt>Phone</dt><dd>(555) 010-0100 <small>demo number</small></dd></div><div><dt>Email</dt><dd>hello@example.com <small>placeholder</small></dd></div><div><dt>Hours</dt><dd>Sample hours: 9 to 6 daily</dd></div></dl><p>These details are placeholders. This is a conceptual website demonstration.</p></aside>
          </section>
        )}

        {view === 'automation' && (
          <AutomationFlow
            heading="From inquiry to follow-up, automatically"
            intro="Here is how AimPlify can connect a rental website to the way a team works. Step through it, or run the simulation."
            steps={FLOW}
            benefits={['Fewer inquiries lost in an inbox', 'Faster first replies to customers', 'Every request in the same format, in one place', 'Less retyping and less manual chasing', 'Follow-up steps that are scheduled, not remembered']}
          />
        )}
      </main>

      <footer className="au-foot">
        <p><strong>Luxury Automotive Website Demo.</strong> A conceptual example made by AimPlify to show what a premium rental website can be. It is not a real business, and no reservation is made.</p>
      </footer>
      <DemoBar name="Luxury Automotive Website Demo" />
    </div>
  )
}

/** Used to photograph a car for the fleet pages: just the showroom, nothing else. */
function Shot({ id }: { id: string }) {
  const q = new URLSearchParams(window.location.search)
  return <div className="au-shot"><CarStage car={isCar(id) ? id : 'corsa'} paint={q.get('paint') ?? '#8c0d08'} angle={(q.get('angle') as Angle) ?? 'hero'} shift={[0, 0.02]} zoom={0.86} /></div>
}

export function Site() {
  const still = new URLSearchParams(window.location.search).get('still')
  return still ? <Shot id={still} /> : <FullSite />
}
