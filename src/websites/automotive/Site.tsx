/** Luxury Automotive Website Demo: a premium exotic-car rental site. A conceptual example, not a real business. */
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { DemoBar, DemoForm, useView } from '../shared/demo'
import { AutomationFlow, Card, Message } from '../shared/Automation'
import { Credits, creditFor } from '../shared/Credits'
import './automotive.css'

const IMG = (name: string) => `/images/websites/automotive/${name}.webp`
const usd = (n: number) => `$${n.toLocaleString('en-US')}`

type Car = 'huracan' | 'ferrari' | 'mclaren' | 'cullinan'
interface Vehicle { id: Car; name: string; kind: string; tag: string; rate: number; line: string; about: string; specs: [string, string][]; photos: [string, string][] }
/** Real cars photographed by others, shown for illustration. Rates are examples; the business and its fleet are invented. */
const FLEET: Vehicle[] = [
  {
    id: 'huracan', name: 'Lamborghini Huracán Performante', kind: 'Mid-engine V10 coupe', tag: 'Coupe', rate: 1650,
    line: 'A low, loud, all-wheel-drive coupe built to be driven.',
    about: 'The Huracán Performante is the sharpest of the Huracán family: a naturally aspirated V10 behind the seats, all-wheel drive and a cabin that wraps around the driver. A car for a clear road and an early start.',
    specs: [['Seats', 'Two'], ['Engine', 'V10, mid-mounted'], ['Drive', 'All-wheel drive'], ['Gearbox', 'Dual-clutch automatic'], ['Roof', 'Fixed'], ['Luggage', 'Small front space']],
    photos: [['huracan-front', 'Front three-quarter view'], ['huracan-rear', 'Rear view'], ['huracan-rear-grey', 'Rear three-quarter view']],
  },
  {
    id: 'ferrari', name: 'Ferrari 488 GTB', kind: 'Mid-engine twin-turbo V8 coupe', tag: 'Coupe', rate: 1550,
    line: 'Rosso, a twin-turbo V8 and a cabin made for two.',
    about: 'The 488 GTB pairs a mid-mounted twin-turbocharged V8 with rear-wheel drive and a quick-shifting dual-clutch gearbox. Compact, precise and unmistakably Italian.',
    specs: [['Seats', 'Two'], ['Engine', 'Twin-turbo V8, mid-mounted'], ['Drive', 'Rear-wheel drive'], ['Gearbox', 'Dual-clutch automatic'], ['Roof', 'Fixed'], ['Luggage', 'Small front space']],
    photos: [['ferrari-front', 'Front three-quarter view'], ['ferrari-profile', 'Side profile'], ['ferrari-rear', 'Rear detail']],
  },
  {
    id: 'mclaren', name: 'McLaren 720S', kind: 'Mid-engine twin-turbo V8 coupe', tag: 'Coupe', rate: 1500,
    line: 'Sculpted for airflow, with a view out that feels like a glasshouse.',
    about: 'The 720S is a rear-wheel-drive, twin-turbo V8 coupe with a clean, flowing body and a bright, glassy cabin. A car that rewards a long, open road.',
    specs: [['Seats', 'Two'], ['Engine', 'Twin-turbo V8, mid-mounted'], ['Drive', 'Rear-wheel drive'], ['Gearbox', 'Dual-clutch automatic'], ['Roof', 'Fixed'], ['Luggage', 'Small front space']],
    photos: [['mclaren-front', 'Front three-quarter view'], ['mclaren-side', 'Front and side'], ['mclaren-rear', 'Rear three-quarter view']],
  },
  {
    id: 'cullinan', name: 'Rolls-Royce Cullinan', kind: 'Luxury SUV', tag: 'SUV', rate: 1250,
    line: 'Room for the whole trip, and a ride that closes the world outside.',
    about: 'The Cullinan is a large luxury SUV with a twin-turbo V12, all-wheel drive and an interior of leather and wood. For arrivals, long weekends and carrying more than two.',
    specs: [['Seats', 'Four or five'], ['Engine', 'Twin-turbo V12'], ['Drive', 'All-wheel drive'], ['Gearbox', 'Automatic'], ['Body', 'Large SUV'], ['Luggage', 'Generous']],
    photos: [['cullinan-front', 'Front three-quarter view'], ['cullinan-wheel', 'Steering wheel and cockpit'], ['cullinan-seat', 'Rear seat and headrest']],
  },
]
const TERMS: [string, string][] = [['Security deposit', 'Held on a card and released after return.'], ['Cancellation', 'Free until 72 hours before pickup.'], ['Mileage', '150 miles included each day.'], ['Insurance', 'Coverage options are confirmed before the reservation.']]
const VIEWS = ['home', 'fleet', ...FLEET.map((f) => `car-${f.id}`), 'reserve', 'contact', 'automation', 'credits'] as const
type View = (typeof VIEWS)[number]
const PHONE = '(555) 010-0100'

function Terms() {
  return (
    <dl className="terms">
      {TERMS.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      <p>Illustrative terms for this demonstration.</p>
    </dl>
  )
}

function Gallery({ v }: { v: Vehicle }) {
  const [i, setI] = useState(0)
  useEffect(() => setI(0), [v.id])
  const [file, alt] = v.photos[i]!
  return (
    <div className="au-gallery">
      <figure className="au-gallery-stage">
        <img key={file} src={IMG(file)} alt={`${v.name}: ${alt}`} width="2200" height="1467" />
        <figcaption>{alt}<small>Photo: {creditFor(IMG(file))}</small></figcaption>
      </figure>
      <ul className="au-thumbs" aria-label="Photographs">
        {v.photos.map(([f, a], k) => <li key={f}><button type="button" aria-label={a} aria-current={k === i ? 'true' : undefined} onClick={() => setI(k)}><img src={IMG(f)} alt="" loading="lazy" width="200" height="130" /></button></li>)}
      </ul>
    </div>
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
        <img src={IMG(v.photos[0]![0])} alt="" width="640" height="420" />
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
  { title: 'Customer submits a rental inquiry', actor: 'Customer', detail: 'The visitor chooses a car and dates and sends the reservation request.', preview: <Card title="Reservation request" tag="Submitted" lines={[['Vehicle', 'Lamborghini Huracán Performante'], ['Dates', 'Sample dates'], ['Pickup', 'Deliver to me'], ['Contact', 'Sample customer']]} /> },
  { title: 'The request is captured', actor: 'System', detail: 'The details land in one place, already organised, instead of arriving as a loose message.', preview: <Card title="Requests inbox" tag="New" lines={[['Status', 'New request'], ['Vehicle held', 'Checked against the calendar'], ['Source', 'Website reservation form'], ['Owner', 'Unassigned']]} /> },
  { title: 'The business is notified', actor: 'System to staff', detail: 'The right person is told straight away, with everything needed to reply.', preview: <Message to="Rentals team (sample)" subject="New reservation request: Huracán Performante" body="A customer asked for the Huracán with delivery. Dates, contact details and notes are attached. Reply to confirm availability." /> },
  { title: 'The customer receives a confirmation of receipt', actor: 'System to customer', detail: 'A prepared message tells the customer their request arrived and what happens next. It does not say the car is reserved.', preview: <Message to="Sample customer" subject="We have your reservation request" body="Thank you. We are checking availability and will confirm within the hours shown on our website. Your request details are below. This is a request, not a booking." /> },
  { title: 'Staff follow up', actor: 'Staff', detail: 'A checklist keeps the human steps from being missed: confirm the car, share the terms, arrange delivery.', preview: <Card title="Follow-up checklist" tag="In progress" lines={[['Confirm availability', 'To do'], ['Share terms and deposit steps', 'To do'], ['Arrange delivery window', 'To do'], ['Send reminder before pickup', 'Scheduled']]} /> },
]

export function Site() {
  const [view, go] = useView(VIEWS)
  const [car, setCar] = useState<Car>('huracan')
  const [menu, setMenu] = useState(false)
  const [filter, setFilter] = useState('All')
  const [sort, setSort] = useState('featured')
  useEffect(() => { window.scrollTo(0, 0); setMenu(false); const m = /^car-(.+)$/.exec(view); if (m) setCar(m[1] as Car) }, [view])
  const open = (v: View) => go(v)
  const vehicle = FLEET.find((x) => `car-${x.id}` === view) ?? null
  const nav: [View, string][] = [['home', 'Home'], ['fleet', 'Fleet'], ['reserve', 'Reserve'], ['contact', 'Contact'], ['automation', 'How it works']]
  const current = vehicle ? 'fleet' : view
  const list = useMemo(() => {
    const r = FLEET.filter((v) => filter === 'All' || v.tag === filter)
    if (sort === 'low') r.sort((a, b) => a.rate - b.rate)
    if (sort === 'high') r.sort((a, b) => b.rate - a.rate)
    return r
  }, [filter, sort])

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
              <img className="au-hero-img" src={IMG('huracan-front')} alt="A grey Lamborghini Huracán Performante on a white plinth" width="2200" height="1308" fetchPriority="high" />
              <div className="au-hero-words">
                <p className="au-kicker">Exotic and luxury car rental</p>
                <h1 id="au-h">Drive something extraordinary, delivered to your door.</h1>
                <p>Four hand-picked cars, clear terms and a reservation request that takes two minutes.</p>
                <div className="au-row"><button type="button" className="au-solid" onClick={() => open('reserve')}>Check availability</button><button type="button" className="au-ghost" onClick={() => open('fleet')}>View the fleet</button></div>
              </div>
            </section>
            <section className="au-section" aria-labelledby="au-f">
              <div className="au-headrow"><h2 id="au-f">The fleet</h2><button type="button" className="au-link" onClick={() => open('fleet')}>See every car</button></div>
              <ul className="au-grid">{FLEET.map((v) => (
                <li key={v.id}><button type="button" onClick={() => open(`car-${v.id}` as View)}><img src={IMG(v.photos[0]![0])} alt={`${v.name}`} loading="lazy" width="760" height="500" /><span className="au-card-body"><strong>{v.name}</strong><small>{v.kind}</small><em>From {usd(v.rate)} a day</em></span></button></li>
              ))}</ul>
            </section>
            <section className="au-band" aria-labelledby="au-s">
              <img src={IMG('huracan-rear')} alt="" loading="lazy" width="2200" height="1467" />
              <div>
                <h2 id="au-s">Renting, simply</h2>
                <ol>{[['Choose', 'Pick the car that suits the trip and look through its photographs.'], ['Request', 'Send dates and contact details. No payment is taken at this step.'], ['Confirm', 'We check availability, confirm terms and arrange pickup or delivery.']].map(([a, b], i) => <li key={a}><b>{i + 1}</b><h3>{a}</h3><p>{b}</p></li>)}</ol>
              </div>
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
            <div className="au-tools">
              <div className="au-chips" role="group" aria-label="Filter by type">{['All', 'Coupe', 'SUV'].map((t) => <button key={t} type="button" aria-pressed={filter === t} onClick={() => setFilter(t)}>{t}</button>)}</div>
              <label className="au-sort"><span>Sort</span><select value={sort} onChange={(e) => setSort(e.target.value)}><option value="featured">Featured</option><option value="low">Daily rate, low to high</option><option value="high">Daily rate, high to low</option></select></label>
            </div>
            <ul className="au-grid">{list.map((v) => (
              <li key={v.id}><button type="button" onClick={() => open(`car-${v.id}` as View)}><img src={IMG(v.photos[0]![0])} alt={`${v.name}`} loading="lazy" width="760" height="500" /><span className="au-card-body"><strong>{v.name}</strong><small>{v.kind}</small><span>{v.line}</span><em>From {usd(v.rate)} a day</em></span></button></li>
            ))}</ul>
            <p className="au-fine">Photographs show real cars for illustration. Rates and terms are examples for this demonstration; the business and its fleet are invented.</p>
          </section>
        )}

        {vehicle && (
          <section className="au-vehicle" aria-labelledby="au-h">
            <div className="au-vehicle-media"><Gallery v={vehicle} /></div>
            <div className="au-vehicle-info">
              <button type="button" className="au-back" onClick={() => open('fleet')}>‹ Back to the fleet</button>
              <p className="au-kicker">{vehicle.kind}</p>
              <h1 id="au-h">{vehicle.name}</h1>
              <p className="au-lead">{vehicle.line}</p>
              <p className="au-price">From <strong>{usd(vehicle.rate)}</strong> a day</p>
              <div className="au-row"><button type="button" className="au-solid" onClick={() => { setCar(vehicle.id); open('reserve') }}>Reserve this car</button><button type="button" className="au-ghost" onClick={() => open('contact')}>Ask a question</button></div>
              <p className="au-about">{vehicle.about}</p>
              <dl className="au-specs">{vehicle.specs.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
              <Terms />
              <p className="au-fine">The photograph shows a real car for illustration. This demonstration business does not own it.</p>
            </div>
          </section>
        )}

        {view === 'reserve' && (
          <section className="au-section au-page" aria-labelledby="au-h">
            <h1 id="au-h">Request a reservation</h1>
            <p className="au-lead">No payment is taken, and nothing is reserved until a person confirms.</p>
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
            <aside className="au-details"><h2>Details</h2><dl><div><dt>Phone</dt><dd>{PHONE} <small>demo number</small></dd></div><div><dt>Email</dt><dd>hello@example.com <small>placeholder</small></dd></div><div><dt>Hours</dt><dd>Sample hours: 9 to 6 daily</dd></div></dl><p>These details are placeholders. This is a conceptual website demonstration.</p></aside>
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

        {view === 'credits' && <Credits folder="automotive" className="au-section au-page au-credits" />}
      </main>

      <footer className="au-foot">
        <p><strong>Luxury Automotive Website Demo.</strong> A conceptual example made by AimPlify to show what a premium rental website can be. It is not a real business, and no reservation is made. Photographs show real cars for illustration.</p>
        <button type="button" className="au-link" onClick={() => open('credits')}>Photo credits</button>
      </footer>
      <div className="au-bar" style={{ '--bar': '56px' } as CSSProperties}><button type="button" onClick={() => open('contact')}>Contact</button><button type="button" onClick={() => open('reserve')}>Check availability</button></div>
      <DemoBar name="Luxury Automotive Website Demo" />
    </div>
  )
}
