/** Premium Real Estate Website Demo: a luxury agency's website. A conceptual example, not a real business or real listings. */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { DemoBar, DemoForm, useView } from '../shared/demo'
import { AutomationFlow, Card, Message } from '../shared/Automation'
import { Credits, creditFor } from '../shared/Credits'
import './real-estate.css'

const IMG = (name: string) => `/images/websites/real-estate/${name}.webp`
const usd = (n: number) => `$${n.toLocaleString('en-US')}`

interface Listing {
  id: string
  name: string
  area: string
  type: 'House' | 'Estate'
  price: number
  beds: number
  baths: number
  sqft: number
  lot: string
  built: number
  line: string
  about: string
  features: string[]
  photos: [string, string][]
}

/** Demonstration listings: the details are invented for the demonstration and the photographs are for illustration. */
const LISTINGS: Listing[] = [
  {
    id: 'modern-terrace', name: 'Modern residence with a pool terrace', area: 'Hillside district', type: 'House', price: 2450000, beds: 4, baths: 4, sqft: 4200, lot: '0.6 acre', built: 2021,
    line: 'Floor-to-ceiling glass, a terrace above the valley and rooms made for light.',
    about: 'A contemporary home organised around its view. The main rooms open onto a long terrace with an edge-line pool, and tall windows keep the interiors bright from morning to evening. Bedrooms sit apart from the living spaces for quiet.',
    features: ['Floor-to-ceiling glazing', 'Terrace with an edge-line pool', 'Open living and dining room', 'Primary suite with a private sitting area', 'Landscaped garden', 'Two-car garage'],
    photos: [['a-exterior', 'Street front of the modern residence'], ['a-terrace', 'The pool terrace and valley view'], ['a-living', 'The living room'], ['a-dining', 'The dining room'], ['a-bedroom', 'A bedroom']],
  },
  {
    id: 'brick-estate', name: 'Brick estate home on a wooded lane', area: 'Wooded lane', type: 'Estate', price: 1895000, beds: 5, baths: 5, sqft: 5100, lot: '1.4 acres', built: 2004,
    line: 'A warm brick façade, a circular drive and generous rooms, set back among mature trees.',
    about: 'A classic brick home with dormer windows, a covered entry and a circular drive. Inside, the principal rooms are generous and the lower level opens to the garden. Mature trees give the grounds privacy through every season.',
    features: ['Covered entry and circular drive', 'Five bedrooms', 'Formal and informal living rooms', 'Lower level opening to the garden', 'Mature trees and planting', 'Three-car garage'],
    photos: [['c-exterior', 'The front of the brick estate home'], ['c-drive', 'The circular drive'], ['c-living', 'A living room']],
  },
  {
    id: 'pool-patio', name: 'Contemporary home with a pool patio', area: 'Lakeside', type: 'House', price: 1275000, beds: 4, baths: 3, sqft: 3400, lot: '0.4 acre', built: 2016,
    line: 'A timber-screened pool patio, an outdoor room with a view and an easy flow between inside and out.',
    about: 'Designed for living outdoors. A private pool patio, screened by timber, sits beside a covered terrace with a fireplace and a view over the city. Inside, the open kitchen and living room are made for entertaining.',
    features: ['Pool patio with timber screening', 'Covered terrace with a fireplace', 'Open kitchen and living room', 'Outdoor grill and seating', 'Four bedrooms', 'Two-car garage'],
    photos: [['d-pool', 'The pool patio'], ['d-terrace', 'The covered terrace'], ['d-patio', 'Seating beside the pool'], ['d-kitchen', 'The open kitchen and living room']],
  },
  {
    id: 'garden-court', name: 'Family home with a garden court', area: 'Garden quarter', type: 'House', price: 985000, beds: 3, baths: 3, sqft: 2900, lot: '0.3 acre', built: 2009,
    line: 'Tall windows, a stucco façade and a garden court you can see from the street.',
    about: 'A comfortable family home with generous windows, a planted garden court at the front and a bright, open kitchen. A good size for everyday life, with room to grow into.',
    features: ['Tall arched windows', 'Planted front garden court', 'Open kitchen and living room', 'Three bedrooms', 'Attached garage'],
    photos: [['d-exterior', 'The front of the home and its garden court'], ['d-kitchen', 'The open kitchen and living room']],
  },
]
const byId = (id: string) => LISTINGS.find((l) => l.id === id)!
const AREAS = ['All areas', ...Array.from(new Set(LISTINGS.map((l) => l.area)))]

const VIEWS = ['home', 'listings', ...LISTINGS.map((l) => `property-${l.id}`), 'viewing', 'contact', 'automation', 'credits'] as const
type View = (typeof VIEWS)[number]
const PRICE_BANDS: [string, number][] = [['Any price', Infinity], ['Up to $1,500,000', 1500000], ['Up to $2,000,000', 2000000], ['Up to $3,000,000', 3000000]]
const PHONE = '(555) 010-0100'

function useSaved() {
  const [saved, setSaved] = useState<string[]>(() => {
    try { return JSON.parse(sessionStorage.getItem('aimplify-re-saved') ?? '[]') as string[] } catch { return [] }
  })
  const toggle = (id: string) => setSaved((s) => {
    const next = s.includes(id) ? s.filter((x) => x !== id) : [...s, id]
    try { sessionStorage.setItem('aimplify-re-saved', JSON.stringify(next)) } catch { /* private window */ }
    return next
  })
  return [saved, toggle] as const
}

function Card1({ l, open, saved, toggle }: { l: Listing; open: () => void; saved: boolean; toggle: () => void }) {
  return (
    <li className="re-card">
      <button type="button" className="re-card-main" onClick={open} aria-label={`${l.name}, ${usd(l.price)}. View the details`}>
        <span className="re-card-img"><img src={IMG(l.photos[0]![0])} alt="" loading="lazy" width="760" height="500" /><em>Demonstration listing</em></span>
        <span className="re-card-body">
          <strong className="re-price">{usd(l.price)}</strong>
          <span className="re-card-name">{l.name}</span>
          <span className="re-card-meta">{l.beds} bedrooms · {l.baths} baths · {l.sqft.toLocaleString('en-US')} sq ft</span>
          <span className="re-card-area">{l.area}</span>
        </span>
      </button>
      <button type="button" className="re-save" aria-pressed={saved} aria-label={`${saved ? 'Remove from' : 'Save to'} your saved homes: ${l.name}`} onClick={toggle}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5 4.4 13a4.9 4.9 0 0 1 6.9-7l.7.7.7-.7a4.9 4.9 0 0 1 6.9 7Z" /></svg>
      </button>
    </li>
  )
}

function Gallery({ l }: { l: Listing }) {
  const [i, setI] = useState(0)
  const [big, setBig] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => setI(0), [l.id])
  useEffect(() => {
    const d = dialog.current
    if (!d) return
    if (big && !d.open) d.showModal()
    if (!big && d.open) d.close()
  }, [big])
  const n = l.photos.length
  const step = (by: number) => setI((x) => (x + by + n) % n)
  const [file, alt] = l.photos[i]!
  const key = (e: React.KeyboardEvent) => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1) }
  return (
    <div className="re-gallery" onKeyDown={key}>
      <figure className="re-stage">
        <button type="button" className="re-stage-open" onClick={() => setBig(true)} aria-label={`Enlarge: ${alt}`}>
          <img key={file} src={IMG(file)} alt={alt} width="1024" height="683" />
        </button>
        <figcaption><span>{alt}</span><small>{i + 1} of {n} · Photo: {creditFor(IMG(file))}</small></figcaption>
        {n > 1 && (
          <>
            <button type="button" className="re-arrow re-arrow--prev" onClick={() => step(-1)} aria-label="Previous photo"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12 4 6 10l6 6" /></svg></button>
            <button type="button" className="re-arrow re-arrow--next" onClick={() => step(1)} aria-label="Next photo"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m8 4 6 6-6 6" /></svg></button>
          </>
        )}
      </figure>
      <ul className="re-thumbs" aria-label="Photographs">
        {l.photos.map(([f, a], k) => <li key={f}><button type="button" aria-current={k === i ? 'true' : undefined} aria-label={a} onClick={() => setI(k)}><img src={IMG(f)} alt="" loading="lazy" width="160" height="107" /></button></li>)}
      </ul>
      <dialog ref={dialog} className="re-lightbox" aria-label="Photograph, enlarged" onClose={() => setBig(false)} onClick={(e) => { if (e.target === e.currentTarget) setBig(false) }} onKeyDown={key}>
        {big && (
          <div>
            <img src={IMG(file)} alt={alt} />
            <p>{alt} · {i + 1} of {n}</p>
            <button type="button" className="re-lb-close" onClick={() => setBig(false)}>Close</button>
            {n > 1 && <><button type="button" className="re-arrow re-arrow--prev" onClick={() => step(-1)} aria-label="Previous photo"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12 4 6 10l6 6" /></svg></button><button type="button" className="re-arrow re-arrow--next" onClick={() => step(1)} aria-label="Next photo"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m8 4 6 6-6 6" /></svg></button></>}
          </div>
        )}
      </dialog>
    </div>
  )
}

/** A monthly-payment estimate, so the page does something useful with the price. It is labelled illustrative. */
function Payment({ price }: { price: number }) {
  const [down, setDown] = useState(20)
  const [rate, setRate] = useState(6.5)
  const [years, setYears] = useState(30)
  const monthly = useMemo(() => {
    const loan = price * (1 - down / 100)
    const r = rate / 100 / 12
    const n = years * 12
    return r === 0 ? loan / n : (loan * r) / (1 - Math.pow(1 + r, -n))
  }, [price, down, rate, years])
  return (
    <div className="re-pay">
      <h3>Estimate a monthly payment</h3>
      <div className="re-pay-grid">
        <label><span>Down payment</span><select value={down} onChange={(e) => setDown(Number(e.target.value))}>{[10, 20, 30, 40].map((d) => <option key={d} value={d}>{d}% ({usd(Math.round(price * d / 100))})</option>)}</select></label>
        <label><span>Interest rate</span><select value={rate} onChange={(e) => setRate(Number(e.target.value))}>{[5.5, 6, 6.5, 7, 7.5].map((d) => <option key={d} value={d}>{d}%</option>)}</select></label>
        <label><span>Term</span><select value={years} onChange={(e) => setYears(Number(e.target.value))}>{[15, 20, 30].map((d) => <option key={d} value={d}>{d} years</option>)}</select></label>
      </div>
      <p className="re-pay-out" aria-live="polite"><strong>{usd(Math.round(monthly))}</strong> a month<small>Principal and interest only. An illustration for this demonstration, not a quote or an offer of credit.</small></p>
    </div>
  )
}

const DAYS = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i + 1); return { key: d.toISOString().slice(0, 10), weekday: d.toLocaleDateString('en-US', { weekday: 'short' }), day: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) } })
const SLOTS = ['10:00 AM', '11:30 AM', '1:00 PM', '2:30 PM', '4:00 PM', '5:30 PM']
/** Slots that show as already taken, so the picker behaves like a real calendar. They are invented for the demonstration. */
const TAKEN = new Set(['0-1', '0-3', '1-0', '1-4', '2-2', '2-5', '3-1', '4-3', '5-0', '5-2', '6-4'])

function Viewing({ initial }: { initial: string }) {
  const [step, setStep] = useState(0)
  const [pid, setPid] = useState(initial)
  const [day, setDay] = useState(-1)
  const [slot, setSlot] = useState(-1)
  const [mode, setMode] = useState('In person')
  const [sent, setSent] = useState<Record<string, string> | null>(null)
  useEffect(() => { if (initial) setPid(initial) }, [initial])
  const l = pid ? byId(pid) : null
  const when = day >= 0 && slot >= 0 ? `${DAYS[day]!.weekday} ${DAYS[day]!.day}, ${SLOTS[slot]}` : ''
  const ok = [Boolean(pid), Boolean(when), true]
  if (sent && l) {
    return (
      <div className="re-done" role="status">
        <p className="re-badge">Demonstration. No viewing has been booked.</p>
        <h2>Viewing request received</h2>
        <p>On a real site this would reach the listing agent, who would confirm the time. Here is what would happen next.</p>
        <div className="re-done-grid">
          <Card title="Request summary" tag="Not confirmed" lines={[['Property', l.name], ['Requested time', when], ['Visit', mode], ['Name', sent.name ?? '']]} />
          <Message to={sent.email || 'Sample visitor'} subject={`Your viewing request: ${l.name}`} body={`Thank you, ${sent.name ?? ''}. We have your request for ${when} (${mode.toLowerCase()}). The listing agent will confirm the time or suggest another. Until then, this time is a request, not a booking.`} />
        </div>
        <button type="button" className="re-btn re-btn--line" onClick={() => { setSent(null); setStep(0); setDay(-1); setSlot(-1) }}>Start again</button>
      </div>
    )
  }
  return (
    <div className="re-viewing">
      <ol className="re-steps" aria-label="Steps">{['Property', 'Date and time', 'Your details'].map((n, i) => <li key={n}><button type="button" aria-current={i === step ? 'step' : undefined} disabled={i > 0 && !ok.slice(0, i).every(Boolean)} onClick={() => setStep(i)}><b>{i + 1}</b>{n}</button></li>)}</ol>
      {step === 0 && (
        <div className="re-pick" role="radiogroup" aria-label="Property">
          {LISTINGS.map((x) => <button key={x.id} type="button" role="radio" aria-checked={pid === x.id} onClick={() => setPid(x.id)}><img src={IMG(x.photos[0]![0])} alt="" loading="lazy" width="240" height="160" /><span><strong>{x.name}</strong><small>{x.area} · {usd(x.price)}</small></span></button>)}
        </div>
      )}
      {step === 1 && (
        <div className="re-cal">
          <div className="re-days" role="radiogroup" aria-label="Day">
            {DAYS.map((d, i) => <button key={d.key} type="button" role="radio" aria-checked={day === i} onClick={() => { setDay(i); setSlot(-1) }}><span>{d.weekday}</span><strong>{d.day}</strong></button>)}
          </div>
          <p className="re-label">Available times {day >= 0 ? `on ${DAYS[day]!.weekday} ${DAYS[day]!.day}` : ''}</p>
          <div className="re-slots" role="radiogroup" aria-label="Time">
            {SLOTS.map((s, i) => {
              const taken = day >= 0 && TAKEN.has(`${day}-${i}`)
              return <button key={s} type="button" role="radio" aria-checked={slot === i} disabled={day < 0 || taken} onClick={() => setSlot(i)}>{s}{taken && <small>Taken</small>}</button>
            })}
          </div>
          {day < 0 && <p className="re-hint">Choose a day first.</p>}
          <p className="re-label">How would you like to visit?</p>
          <div className="re-slots" role="radiogroup" aria-label="Visit type">{['In person', 'By video'].map((m) => <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)}>{m}</button>)}</div>
        </div>
      )}
      {step === 2 && (
        <DemoForm submit="Request this viewing" done="Viewing request received." onValues={(v) => setSent(v)} fields={[{ name: 'name', label: 'Full name', required: true }, { name: 'email', label: 'Email', type: 'email', required: true }, { name: 'phone', label: 'Phone', type: 'tel' }, { name: 'note', label: 'Anything the agent should know', type: 'textarea' }]} />
      )}
      {step < 2 && (
        <div className="re-next">
          {step > 0 && <button type="button" className="re-btn re-btn--line" onClick={() => setStep(step - 1)}>Back</button>}
          <button type="button" className="re-btn" disabled={!ok[step]} onClick={() => setStep(step + 1)}>Continue</button>
          {!ok[step] && <p>{step === 0 ? 'Choose a property.' : 'Choose a day and a time.'}</p>}
        </div>
      )}
      {step > 0 && l && <p className="re-summary">{l.name}{when ? ` · ${when}` : ''}{step === 2 ? ` · ${mode}` : ''}</p>}
    </div>
  )
}

/** The agent's day, with the new request held among the sample appointments. */
function Agenda({ hold }: { hold?: boolean }) {
  const rows: [string, string, string][] = [['10:00 AM', 'Viewing: brick estate home', 'Confirmed (sample)'], ['11:30 AM', hold ? 'Viewing request: modern residence' : 'Open', hold ? 'Held for the agent to confirm' : ''], ['1:00 PM', 'Call with a buyer (sample)', 'Confirmed (sample)'], ['2:30 PM', 'Open', ''], ['4:00 PM', 'Viewing: pool patio home', 'Confirmed (sample)']]
  return (
    <div className="pv-card">
      <div className="pv-head"><strong>Agent's calendar</strong><span>Tomorrow · sample</span></div>
      <ul className="re-agenda">{rows.map(([t, a, s]) => <li key={t} className={a.startsWith('Viewing request') ? 'is-new' : a === 'Open' ? 'is-open' : undefined}><b>{t}</b><span>{a}</span>{s && <em>{s}</em>}</li>)}</ul>
    </div>
  )
}

const FLOW = [
  { title: 'A buyer asks about a home', actor: 'Visitor', detail: 'On the property page the visitor asks for a viewing, choosing a day, a time and how they would like to visit.', preview: <Card title="Viewing request" tag="Submitted" lines={[['Property', 'Modern residence with a pool terrace'], ['Requested', 'Tomorrow, 11:30 AM'], ['Visit', 'In person'], ['Contact', 'Sample visitor']]} /> },
  { title: 'It is matched to the listing and its agent', actor: 'System', detail: 'The request is tied to the right property and the agent who looks after it, and checked against that agent’s calendar.', preview: <Card title="Routing" tag="Matched" lines={[['Listing', 'Modern residence with a pool terrace'], ['Agent', 'Listing agent (sample)'], ['Calendar', '11:30 AM is free'], ['Source', 'Property page']]} /> },
  { title: 'The visitor gets a confirmation of receipt', actor: 'System to visitor', detail: 'A prepared message says the request arrived and that the agent will confirm. It does not claim the time is booked.', preview: <Message to="Sample visitor" subject="Your viewing request" body="Thank you. We have your request to see the modern residence tomorrow at 11:30 AM. The listing agent will confirm the time or suggest another." /> },
  { title: 'The time is held on the agent’s calendar', actor: 'System', detail: 'The slot is held as a request, so it cannot be offered twice, and the agent sees it with the rest of the day.', preview: <Agenda hold /> },
  { title: 'Reminders and follow-up are scheduled', actor: 'System', detail: 'Once the agent confirms, a reminder goes to the visitor the day before, and a follow-up question goes out after the visit.', preview: <Message to="Sample visitor" subject="Tomorrow's viewing" body="A reminder that your viewing is tomorrow at 11:30 AM. Reply to this message if you need to change the time." /> },
]

export function Site() {
  const [view, go] = useView(VIEWS)
  const [menu, setMenu] = useState(false)
  const [saved, toggle] = useSaved()
  const [area, setArea] = useState('All areas')
  const [kind, setKind] = useState('All')
  const [band, setBand] = useState(0)
  const [beds, setBeds] = useState(0)
  const [sort, setSort] = useState('featured')
  const [viewingFor, setViewingFor] = useState('')
  useEffect(() => { window.scrollTo(0, 0); setMenu(false) }, [view])
  const open = (v: View) => go(v)
  const property = LISTINGS.find((l) => `property-${l.id}` === view)
  const results = useMemo(() => {
    const max = PRICE_BANDS[band]![1]
    const r = LISTINGS.filter((l) => (area === 'All areas' || l.area === area) && (kind === 'All' || l.type === kind) && l.price <= max && l.beds >= beds)
    if (sort === 'low') r.sort((a, b) => a.price - b.price)
    if (sort === 'high') r.sort((a, b) => b.price - a.price)
    if (sort === 'size') r.sort((a, b) => b.sqft - a.sqft)
    return r
  }, [area, kind, band, beds, sort])
  const nav: [View, string][] = [['home', 'Home'], ['listings', 'Properties'], ['viewing', 'Schedule a Viewing'], ['contact', 'Contact an Agent'], ['automation', 'How it works']]
  const current = property ? 'listings' : view
  const startViewing = (id: string) => { setViewingFor(id); open('viewing') }
  const clear = () => { setArea('All areas'); setKind('All'); setBand(0); setBeds(0) }

  return (
    <div className="re">
      <header className="re-head">
        <button type="button" className="re-brand" onClick={() => open('home')}>Premium Real Estate<small>Website demo</small></button>
        <button type="button" className="re-menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? 'Close' : 'Menu'}</button>
        <nav aria-label="Premium Real Estate Website Demo" className={menu ? 'is-open' : undefined}>
          {nav.map(([v, n]) => <button key={v} type="button" aria-current={v === current ? 'page' : undefined} onClick={() => open(v)}>{n}</button>)}
          {saved.length > 0 && <button type="button" className="re-nav-saved" onClick={() => { clear(); open('listings') }}>Saved ({saved.length})</button>}
        </nav>
      </header>

      <main key={view}>
        {view === 'home' && (
          <>
            <section className="re-hero" aria-labelledby="re-h">
              <div className="re-hero-words">
                <p className="re-kicker">Homes with character, presented properly</p>
                <h1 id="re-h">Find the home that fits the way you live.</h1>
                <p>Browse a hand-selected collection, see every room, and arrange a viewing in a minute.</p>
                <form className="re-search" aria-label="Search properties" onSubmit={(e) => { e.preventDefault(); open('listings') }}>
                  <label><span>Area</span><select value={area} onChange={(e) => setArea(e.target.value)}>{AREAS.map((a) => <option key={a}>{a}</option>)}</select></label>
                  <label><span>Price</span><select value={band} onChange={(e) => setBand(Number(e.target.value))}>{PRICE_BANDS.map(([n], i) => <option key={n} value={i}>{n}</option>)}</select></label>
                  <label><span>Bedrooms</span><select value={beds} onChange={(e) => setBeds(Number(e.target.value))}>{[0, 3, 4, 5].map((b) => <option key={b} value={b}>{b ? `${b}+` : 'Any'}</option>)}</select></label>
                  <button type="submit" className="re-btn">Search</button>
                </form>
              </div>
              <figure className="re-hero-img">
                <img src={IMG('a-exterior')} alt="A modern residence with a long flat roof and generous glazing, set in planting" width="1024" height="683" fetchPriority="high" />
                <figcaption><strong>{usd(LISTINGS[0]!.price)}</strong><span>{LISTINGS[0]!.name}</span><em>Demonstration listing</em></figcaption>
              </figure>
            </section>

            <section className="re-section" aria-labelledby="re-f">
              <div className="re-headrow"><h2 id="re-f">Featured properties</h2><button type="button" className="re-link" onClick={() => { clear(); open('listings') }}>See all properties</button></div>
              <ul className="re-grid">{LISTINGS.slice(0, 3).map((l) => <Card1 key={l.id} l={l} open={() => open(`property-${l.id}` as View)} saved={saved.includes(l.id)} toggle={() => toggle(l.id)} />)}</ul>
            </section>

            <section className="re-section re-values" aria-labelledby="re-v">
              <h2 id="re-v">A calmer way to look at homes</h2>
              <div>
                {[['Every room, shown properly', 'Full galleries for each property, with the photographs enlarged on request.'], ['Search that respects your time', 'Filter by area, price and bedrooms, sort the results and save the homes you like.'], ['Viewings without the back-and-forth', 'Choose a day and a time and the agent confirms. No phone tag.']].map(([a, b]) => <article key={a}><h3>{a}</h3><p>{b}</p></article>)}
              </div>
            </section>

            <section className="re-band" aria-labelledby="re-b">
              <div><h2 id="re-b">See it in person</h2><p>Pick a property, a day and a time. The agent confirms, and you get a reminder the day before.</p></div>
              <button type="button" className="re-btn re-btn--light" onClick={() => open('viewing')}>Schedule a viewing</button>
            </section>

            <section className="re-section re-faq" aria-labelledby="re-q">
              <h2 id="re-q">Common questions</h2>
              {[['Are these real listings?', 'No. They are demonstration listings made for this example website. The details are invented and the photographs are for illustration.'], ['Can I book a viewing here?', 'You can try the whole request, but this is a demonstration: nothing is booked or sent.'], ['Where would an agent’s details appear?', 'On a real site, each property would show its agent, with a direct way to get in touch.']].map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
            </section>
          </>
        )}

        {view === 'listings' && (
          <section className="re-section re-page" aria-labelledby="re-h">
            <h1 id="re-h">Properties</h1>
            <p className="re-lead">Demonstration listings. Filter, sort and save the ones you like.</p>
            <div className="re-filters" role="group" aria-label="Filters">
              <label><span>Area</span><select value={area} onChange={(e) => setArea(e.target.value)}>{AREAS.map((a) => <option key={a}>{a}</option>)}</select></label>
              <label><span>Type</span><select value={kind} onChange={(e) => setKind(e.target.value)}>{['All', 'House', 'Estate'].map((a) => <option key={a}>{a}</option>)}</select></label>
              <label><span>Price</span><select value={band} onChange={(e) => setBand(Number(e.target.value))}>{PRICE_BANDS.map(([n], i) => <option key={n} value={i}>{n}</option>)}</select></label>
              <label><span>Bedrooms</span><select value={beds} onChange={(e) => setBeds(Number(e.target.value))}>{[0, 3, 4, 5].map((b) => <option key={b} value={b}>{b ? `${b}+` : 'Any'}</option>)}</select></label>
              <label><span>Sort</span><select value={sort} onChange={(e) => setSort(e.target.value)}><option value="featured">Featured</option><option value="low">Price, low to high</option><option value="high">Price, high to low</option><option value="size">Largest first</option></select></label>
            </div>
            <p className="re-count" aria-live="polite">{results.length} {results.length === 1 ? 'property' : 'properties'}</p>
            {results.length ? <ul className="re-grid">{results.map((l) => <Card1 key={l.id} l={l} open={() => open(`property-${l.id}` as View)} saved={saved.includes(l.id)} toggle={() => toggle(l.id)} />)}</ul> : <div className="re-empty"><p>No properties match those filters.</p><button type="button" className="re-btn re-btn--line" onClick={clear}>Clear filters</button></div>}
          </section>
        )}

        {property && (
          <section className="re-property" aria-labelledby="re-h">
            <div className="re-prop-top">
              <button type="button" className="re-back" onClick={() => open('listings')}>‹ All properties</button>
              <p className="re-badge">Demonstration listing. Not a real property.</p>
            </div>
            <Gallery l={property} />
            <div className="re-prop-body">
              <div className="re-prop-main">
                <p className="re-kicker">{property.area}</p>
                <h1 id="re-h">{property.name}</h1>
                <p className="re-lead">{property.line}</p>
                <dl className="re-facts">
                  <div><dt>Bedrooms</dt><dd>{property.beds}</dd></div>
                  <div><dt>Bathrooms</dt><dd>{property.baths}</dd></div>
                  <div><dt>Living area</dt><dd>{property.sqft.toLocaleString('en-US')} sq ft</dd></div>
                  <div><dt>Lot</dt><dd>{property.lot}</dd></div>
                  <div><dt>Built</dt><dd>{property.built}</dd></div>
                </dl>
                <h2>About this home</h2>
                <p>{property.about}</p>
                <h2>Features</h2>
                <ul className="re-features">{property.features.map((f) => <li key={f}>{f}</li>)}</ul>
                <Payment price={property.price} />
                <p className="re-fine">Details are invented for this demonstration. Photographs are for illustration and are credited on the Photo credits page.</p>
              </div>
              <aside className="re-prop-side" aria-label="Arrange a viewing">
                <p className="re-price re-price--big">{usd(property.price)}</p>
                <button type="button" className="re-btn" onClick={() => startViewing(property.id)}>Schedule a viewing</button>
                <button type="button" className="re-btn re-btn--line" onClick={() => open('contact')}>Contact an agent</button>
                <button type="button" className="re-btn re-btn--ghost" aria-pressed={saved.includes(property.id)} onClick={() => toggle(property.id)}>{saved.includes(property.id) ? 'Saved' : 'Save this home'}</button>
                <p className="re-fine">Viewings are requests. The listing agent confirms the time.</p>
              </aside>
            </div>
          </section>
        )}

        {view === 'viewing' && (
          <section className="re-section re-page re-narrow" aria-labelledby="re-h">
            <h1 id="re-h">Schedule a viewing</h1>
            <p className="re-lead">Choose a property, a day and a time. This is a demonstration, so nothing is actually booked.</p>
            <Viewing initial={viewingFor} />
          </section>
        )}

        {view === 'contact' && (
          <section className="re-section re-page re-split" aria-labelledby="re-h">
            <div>
              <h1 id="re-h">Contact an agent</h1>
              <p className="re-lead">A question about a home, an area or the process of buying.</p>
              <DemoForm submit="Send the message" done="Message received." fields={[{ name: 'name', label: 'Your name', required: true }, { name: 'email', label: 'Email', type: 'email', required: true }, { name: 'phone', label: 'Phone', type: 'tel' }, { name: 'about', label: 'About', type: 'select', options: ['A property in the collection', 'Buying', 'Selling', 'Something else'] }, { name: 'note', label: 'Your message', type: 'textarea', required: true }]} />
            </div>
            <aside className="re-details"><h2>Details</h2><dl><div><dt>Phone</dt><dd>{PHONE} <small>demo number</small></dd></div><div><dt>Email</dt><dd>hello@example.com <small>placeholder</small></dd></div><div><dt>Office hours</dt><dd>Sample hours: 9 to 6, Monday to Saturday</dd></div></dl><p>These details are placeholders in a conceptual demonstration. There is no real agency, agent or address.</p></aside>
          </section>
        )}

        {view === 'automation' && (
          <AutomationFlow heading="From a viewing request to a reminder" intro="This is the behind-the-scenes view: how a viewing request becomes an organised appointment. Step through it, or run the simulation." steps={FLOW}
            benefits={['Every property inquiry reaches the right agent', 'Visitors get an immediate, honest acknowledgement', 'Appointment times cannot be offered twice', 'Reminders go out without anyone remembering', 'The agent sees the whole day in one place']} />
        )}

        {view === 'credits' && <Credits folder="real-estate" className="re-section re-page re-credits" />}
      </main>

      <footer className="re-foot">
        <p><strong>Premium Real Estate Website Demo.</strong> A conceptual example made by AimPlify. It is not a real agency: the listings, prices and details are invented, the photographs are for illustration, and no viewing is booked.</p>
        <button type="button" className="re-link" onClick={() => open('credits')}>Photo credits</button>
      </footer>
      <div className="re-bar" style={{ '--bar': '56px' } as CSSProperties}><button type="button" onClick={() => open('contact')}>Contact</button><button type="button" onClick={() => open('viewing')}>Schedule a viewing</button></div>
      <DemoBar name="Premium Real Estate Website Demo" />
    </div>
  )
}
