/** Home Services Website Demo: a heating and cooling company's website. A conceptual example, not a real business. */
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { DemoBar, DemoForm, useView } from '../shared/demo'
import { AutomationFlow, Card, Message } from '../shared/Automation'
import { Icon } from './Art'
import { Credits, creditFor } from '../shared/Credits'
import './home-services.css'

interface Service { id: string; name: string; short: string; intro: string; includes: string[]; signs: string[]; faq: [string, string][] }
const SERVICES: Service[] = [
  { id: 'ac-repair', name: 'Air conditioning repair', short: 'Cooling that stops, struggles or makes noise.', intro: 'A technician finds the cause, explains it plainly and gives you the options before any work begins.', includes: ['Diagnosis of the cooling system', 'A written explanation of what was found', 'Repair options with prices before work starts', 'A test of the system after the repair'], signs: ['Warm air from the vents', 'Unusual noises or smells', 'The system runs but never reaches the set temperature', 'Water around the indoor unit'], faq: [['How long does a repair visit take?', 'Many visits are completed in one appointment. Your technician will say if parts need to be ordered.'], ['Do I get a price first?', 'Yes. Options and prices are explained before work begins.']] },
  { id: 'heating-repair', name: 'Heating repair', short: 'Furnaces and heat pumps that need attention.', intro: 'From a furnace that will not start to a heat pump that is not keeping up, the problem is found and explained.', includes: ['Diagnosis of the heating system', 'Safety checks on the equipment', 'Clear repair options', 'A test of the system after the repair'], signs: ['No heat or uneven heat', 'The system turns on and off repeatedly', 'Higher bills than usual', 'Strange sounds when it starts'], faq: [['Should I wait for cold weather to call?', 'No. Problems are easier to schedule and fix before the coldest days.'], ['Can you look at a heat pump?', 'This demonstration lists heat pumps as part of heating service.']] },
  { id: 'installation', name: 'New system installation', short: 'Replacement and new heating and cooling equipment.', intro: 'An in-home assessment, a recommendation sized to the house and a scheduled installation.', includes: ['An in-home assessment', 'Equipment options in plain language', 'A written proposal', 'Scheduled installation and a walkthrough'], signs: ['An older system with repeated repairs', 'Rooms that are never comfortable', 'A system that is a different size from the home it serves', 'Planning an addition or renovation'], faq: [['How do I get a proposal?', 'Request an estimate. A visit is scheduled and the proposal is written afterward.'], ['Is financing offered?', 'This demonstration does not offer financing. A real site would say so here.']] },
  { id: 'maintenance', name: 'Seasonal maintenance', short: 'A tune-up before the busy season.', intro: 'A regular check keeps small issues from becoming service calls, and records what was done.', includes: ['Inspection and cleaning', 'Performance and safety checks', 'A written summary of the system’s condition', 'A reminder when the next visit is due'], signs: ['It has been a year since the last check', 'The system is new to you', 'You rent the property out', 'Before the first hot or cold stretch'], faq: [['How often should it be done?', 'Many homeowners schedule a visit for cooling and another for heating each year.'], ['Will I be reminded?', 'Yes. This is one of the examples in the automation demonstration.']] },
  { id: 'air-quality', name: 'Indoor air quality', short: 'Filtration, humidity and ventilation.', intro: 'Practical improvements for the air in the home, matched to what the household needs.', includes: ['An assessment of the home’s airflow', 'Filter and purifier options', 'Humidity control advice', 'Installation and a follow-up check'], signs: ['Dust that returns quickly', 'Dry or humid rooms', 'Allergy concerns', 'Stale or musty air'], faq: [['Does this replace regular filters?', 'No. It works alongside regular maintenance.']] },
]
const IMG = (name: string) => `/images/websites/home-services/${name}.webp`
/** The photograph that goes with each service (illustrative; credited on the Photo credits page). */
const PHOTO: Record<string, [string, string, string]> = {
  'ac-repair': ['indoor-unit', 'A wall-mounted indoor air conditioning unit', '50% 50%'],
  'heating-repair': ['thermostat', 'A thermostat on a heating pipe', '50% 40%'],
  installation: ['garden', 'A home with a planted garden', '50% 60%'],
  maintenance: ['electrician', 'A technician working on a control panel', '50% 40%'],
  'air-quality': ['kitchen', 'A bright, comfortable room in a home', '50% 30%'],
}
const AREAS = ['Your City', 'Nearby Town', 'North Area', 'South Area', 'County Line']
const VIEWS = ['home', 'services', ...SERVICES.map((s) => `service-${s.id}`), 'estimate', 'schedule', 'contact', 'automation', 'credits'] as const
type View = (typeof VIEWS)[number]
const WINDOWS = ['Morning (8 to 12)', 'Afternoon (12 to 4)', 'Evening (4 to 7)']
const PHONE = '(555) 010-0100'

function Faq({ items }: { items: [string, string][] }) {
  return <div className="hs-faq">{items.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
}

function Schedule({ presetService }: { presetService?: string }) {
  const [step, setStep] = useState(0)
  const [service, setService] = useState(presetService ?? '')
  const [day, setDay] = useState('')
  const [win, setWin] = useState('')
  const [sent, setSent] = useState<Record<string, string> | null>(null)
  const days = useMemo(() => Array.from({ length: 10 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i + 1); return { key: d.toISOString().slice(0, 10), label: d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) } }), [])
  const label = SERVICES.find((s) => s.id === service)?.name
  const when = days.find((d) => d.key === day)?.label
  const ok = [Boolean(service), Boolean(day && win), true]
  if (sent) {
    return (
      <div className="hs-done" role="status">
        <h2>Service request received</h2>
        <Card title="Confirmation preview" tag="Demonstration" lines={[['Service', label ?? ''], ['Requested', `${when}, ${win}`], ['Name', sent.name ?? ''], ['Next step', 'A person confirms the appointment']]} />
        <p>This is a demonstration, so no appointment was booked and nothing was sent or stored.</p>
        <button type="button" className="hs-btn" onClick={() => { setSent(null); setStep(0); setDay(''); setWin('') }}>Start again</button>
      </div>
    )
  }
  return (
    <div className="hs-schedule">
      <ol className="hs-steps" aria-label="Steps">{['Service', 'Date and time', 'Your details'].map((n, i) => <li key={n}><button type="button" aria-current={i === step ? 'step' : undefined} disabled={i > 0 && !ok.slice(0, i).every(Boolean)} onClick={() => setStep(i)}><b>{i + 1}</b>{n}</button></li>)}</ol>
      {step === 0 && <div className="hs-pick" role="radiogroup" aria-label="Service category">{SERVICES.map((s) => <button key={s.id} type="button" role="radio" aria-checked={service === s.id} onClick={() => setService(s.id)}><Icon id={s.id} /><span><strong>{s.name}</strong><small>{s.short}</small></span></button>)}</div>}
      {step === 1 && (
        <div>
          <p className="hs-label">Preferred date</p>
          <div className="hs-days" role="radiogroup" aria-label="Preferred date">{days.map((d) => <button key={d.key} type="button" role="radio" aria-checked={day === d.key} onClick={() => setDay(d.key)}>{d.label}</button>)}</div>
          <p className="hs-label">Preferred time window</p>
          <div className="hs-days" role="radiogroup" aria-label="Preferred time window">{WINDOWS.map((w) => <button key={w} type="button" role="radio" aria-checked={win === w} onClick={() => setWin(w)}>{w}</button>)}</div>
        </div>
      )}
      {step === 2 && (
        <DemoForm submit="Request this appointment" done="Service request received." onValues={(v) => setSent(v)} fields={[{ name: 'name', label: 'Full name', required: true }, { name: 'phone', label: 'Phone', type: 'tel', required: true }, { name: 'email', label: 'Email', type: 'email' }, { name: 'zip', label: 'ZIP code', required: true }, { name: 'note', label: 'What is happening', type: 'textarea' }]} />
      )}
      {step < 2 && (
        <div className="hs-next">
          {step > 0 && <button type="button" className="hs-btn hs-btn--ghost" onClick={() => setStep(step - 1)}>Back</button>}
          <button type="button" className="hs-btn" disabled={!ok[step]} onClick={() => setStep(step + 1)}>Continue</button>
          {!ok[step] && <p>{step === 0 ? 'Choose a service.' : 'Choose a date and a time window.'}</p>}
        </div>
      )}
      {step > 0 && label && <p className="hs-summary">{label}{when ? ` · ${when}` : ''}{win ? ` · ${win}` : ''}</p>}
    </div>
  )
}

const COLUMNS = ['New requests', 'Scheduling queue', 'Technician assigned', 'Follow-up']
function Board({ stage, extra }: { stage: number; extra?: ReactNode }) {
  const col = [0, 1, 1, 2, 3][stage]!
  return (
    <div>
      <div className="hs-board" role="img" aria-label={`Scheduling board: the request is in ${COLUMNS[col]}`}>
        {COLUMNS.map((c, i) => (
          <div key={c} className={i === col ? 'is-on' : undefined}>
            <h4>{c}</h4>
            {i === col ? <div className="hs-ticket"><strong>Heating repair</strong><small>Sample customer · tomorrow, morning</small>{stage === 2 && <em>Confirmation ready</em>}{stage === 3 && <em>Technician A</em>}{stage === 4 && <em>Reminder scheduled</em>}</div> : <div className="hs-ticket hs-ticket--ghost"><small>Other sample jobs</small></div>}
          </div>
        ))}
      </div>
      {extra}
    </div>
  )
}
const FLOW = [
  { title: 'Customer requests service', actor: 'Customer', detail: 'A homeowner picks a service, a date and a time window on the website.', preview: <Board stage={0} /> },
  { title: 'The request enters the scheduling queue', actor: 'System', detail: 'It is captured with every detail and placed in a queue, so nothing waits in an inbox.', preview: <Board stage={1} /> },
  { title: 'A confirmation is prepared', actor: 'System', detail: 'The customer’s confirmation is drafted from the request, ready for a person to approve or send automatically.', preview: <Board stage={2} extra={<Message to="Sample customer" subject="Your service request" body="We received your request for a heating repair visit tomorrow morning. A technician will confirm the arrival window." />} /> },
  { title: 'A technician is assigned', actor: 'Dispatcher', detail: 'The job is matched to a technician by availability and skill, and the schedule updates.', preview: <Board stage={3} extra={<Card title="Technician assignment" tag="Assigned" lines={[['Technician', 'Technician A (sample)'], ['Window', 'Tomorrow, morning'], ['Skill match', 'Heating repair'], ['Notes sent', 'Yes']]} />} /> },
  { title: 'A follow-up reminder is generated', actor: 'System', detail: 'After the visit, a reminder and a request for feedback are scheduled, and a maintenance reminder is set for next season.', preview: <Board stage={4} extra={<Message to="Sample customer" subject="How did we do?" body="Thank you for choosing us. Your next seasonal maintenance visit is due in six months. Reply to book it." />} /> },
]

export function Site() {
  const [view, go] = useView(VIEWS)
  const [menu, setMenu] = useState(false)
  const [quick, setQuick] = useState('')
  useEffect(() => { window.scrollTo(0, 0); setMenu(false) }, [view])
  const service = SERVICES.find((s) => `service-${s.id}` === view)
  const nav: [View, string][] = [['home', 'Home'], ['services', 'Services'], ['estimate', 'Request an Estimate'], ['schedule', 'Schedule Service'], ['contact', 'Contact'], ['automation', 'How it works']]
  const current = service ? 'services' : view
  const open = (v: View) => go(v)
  return (
    <div className="hs">
      <div className="hs-top"><p>Request service online any time. <span>Demonstration phone: {PHONE}</span></p></div>
      <header className="hs-head">
        <button type="button" className="hs-brand" onClick={() => open('home')}>
          <svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="9" fill="#12304f" /><path d="M10 22 L20 12 L30 22 V30 H10Z" fill="#fff" /><path d="M16 30 v-6 h8 v6" fill="#f26a1b" /></svg>
          <span>Heating and Cooling<small>Website demo</small></span>
        </button>
        <button type="button" className="hs-menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? 'Close' : 'Menu'}</button>
        <nav aria-label="Home Services Website Demo" className={menu ? 'is-open' : undefined}>
          {nav.map(([v, n]) => <button key={v} type="button" aria-current={v === current ? 'page' : undefined} onClick={() => open(v)}>{n}</button>)}
          <button type="button" className="hs-call" onClick={() => open("contact")}>Call {PHONE}</button>
        </nav>
      </header>

      <main key={view}>
        {view === 'home' && (
          <>
            <section className="hs-hero" aria-labelledby="hs-h">
              <div>
                <p className="hs-kicker">Heating, cooling and indoor air</p>
                <h1 id="hs-h">Heating and cooling service, scheduled online.</h1>
                <p>Repairs, installations and seasonal maintenance, with clear options and prices before work begins.</p>
                <div className="hs-row"><button type="button" className="hs-btn" onClick={() => open('schedule')}>Schedule service</button><button type="button" className="hs-btn hs-btn--ghost" onClick={() => open('estimate')}>Request an estimate</button></div>
                <ul className="hs-trust"><li>Credentials and license number go here</li><li>Insurance information goes here</li><li>Manufacturer certifications go here</li></ul>
              </div>
              <div className="hs-heroside">
                <figure className="hs-photo"><img src={IMG('home')} alt="A white house with a pitched roof and a lawn, on a sunny day" width="1024" height="680" fetchPriority="high" /><figcaption>Photo for illustration</figcaption></figure>
                <form className="hs-quick" onSubmit={(e) => { e.preventDefault(); open('schedule') }}>
                  <h2>Book a visit</h2>
                  <label><span>What do you need?</span><select value={quick} onChange={(e) => setQuick(e.target.value)}><option value="">Choose a service</option>{SERVICES.map((s) => <option key={s.id}>{s.name}</option>)}</select></label>
                  <button className="hs-btn" type="submit">Find a time</button>
                </form>
              </div>
            </section>
            <section className="hs-section" aria-labelledby="hs-sv">
              <h2 id="hs-sv">Our services</h2>
              <ul className="hs-cards">{SERVICES.map((s) => <li key={s.id}><button type="button" onClick={() => open(`service-${s.id}` as View)}><span className="hs-card-photo"><img src={IMG(PHOTO[s.id]![0])} alt="" loading="lazy" width="600" height="400" style={{ objectPosition: PHOTO[s.id]![2] }} /></span><Icon id={s.id} /><strong>{s.name}</strong><span>{s.short}</span><em>Learn about {s.name.toLowerCase()}</em></button></li>)}</ul>
            </section>
            <section className="hs-section hs-how" aria-labelledby="hs-how">
              <h2 id="hs-how">How it works</h2>
              <ol>{[['Tell us what is happening', 'Pick a service and a time that suits you.'], ['We confirm', 'A person confirms the appointment and the arrival window.'], ['The technician arrives', 'You get a clear diagnosis and options before work starts.'], ['We follow up', 'A summary and a reminder for next season.']].map(([a, b], i) => <li key={a}><b>{i + 1}</b><h3>{a}</h3><p>{b}</p></li>)}</ol>
            </section>
            <section className="hs-section hs-comfort" aria-labelledby="hs-c">
              <div className="hs-comfort-words"><h2 id="hs-c">A home that stays comfortable</h2><p>The work is mostly out of sight. What you notice is a house that is the right temperature in every room, with air that feels fresh and bills you can plan for.</p><button type="button" className="hs-btn" onClick={() => open('schedule')}>Schedule service</button></div>
              <img src={IMG('kitchen')} alt="A bright kitchen and dining nook with large windows" loading="lazy" width="960" height="1440" />
              <img src={IMG('garden')} alt="A gabled home with green cladding and a lawn" loading="lazy" width="1024" height="768" />
            </section>
            <section className="hs-section hs-split">
              <div><h2>Where we work</h2><p>A real site lists its cities here. These are placeholders.</p><ul className="hs-areas">{AREAS.map((a) => <li key={a}>{a}</li>)}</ul></div>
              <div className="hs-review"><h2>Customer reviews</h2><p>Reviews would appear here, with their sources. This demonstration has none, because it has no real customers.</p></div>
            </section>
            <section className="hs-section" aria-labelledby="hs-q"><h2 id="hs-q">Common questions</h2><Faq items={[['Do you charge for estimates?', 'This is placeholder text. A real business would state its estimate policy here.'], ['What areas do you serve?', 'A real site lists its service area here.'], ['Can I schedule online?', 'Yes. Use Schedule service to choose a service, a date and a time window.']]} /></section>
          </>
        )}

        {view === 'services' && (
          <section className="hs-section hs-page" aria-labelledby="hs-h">
            <h1 id="hs-h">Services</h1>
            <p className="hs-lead">Choose a service for details, or go straight to scheduling.</p>
            <ul className="hs-cards">{SERVICES.map((s) => <li key={s.id}><button type="button" onClick={() => open(`service-${s.id}` as View)}><span className="hs-card-photo"><img src={IMG(PHOTO[s.id]![0])} alt="" loading="lazy" width="600" height="400" style={{ objectPosition: PHOTO[s.id]![2] }} /></span><Icon id={s.id} /><strong>{s.name}</strong><span>{s.short}</span><em>Details</em></button></li>)}</ul>
          </section>
        )}

        {service && (
          <section className="hs-section hs-page hs-service" aria-labelledby="hs-h">
            <button type="button" className="hs-back" onClick={() => open('services')}>‹ All services</button>
            <h1 id="hs-h">{service.name}</h1>
            <p className="hs-lead">{service.intro}</p>
            <figure className="hs-service-photo"><img src={IMG(PHOTO[service.id]![0])} alt={PHOTO[service.id]![1]} width="1200" height="500" style={{ objectPosition: PHOTO[service.id]![2] }} /><figcaption>{PHOTO[service.id]![1]} · Photo: {creditFor(IMG(PHOTO[service.id]![0]))}</figcaption></figure>
            <div className="hs-cols">
              <div><h2>What is included</h2><ul className="hs-list">{service.includes.map((i) => <li key={i}>{i}</li>)}</ul></div>
              <div><h2>Signs you may need it</h2><ul className="hs-list">{service.signs.map((i) => <li key={i}>{i}</li>)}</ul></div>
            </div>
            <div className="hs-row"><button type="button" className="hs-btn" onClick={() => open('schedule')}>Schedule {service.name.toLowerCase()}</button><button type="button" className="hs-btn hs-btn--ghost" onClick={() => open('estimate')}>Request an estimate</button></div>
            <h2 className="hs-h2">Questions</h2>
            <Faq items={service.faq} />
          </section>
        )}

        {view === 'estimate' && (
          <section className="hs-section hs-page hs-narrow" aria-labelledby="hs-h">
            <h1 id="hs-h">Request an estimate</h1>
            <p className="hs-lead">Tell us about the job. A person replies to arrange a visit.</p>
            <DemoForm submit="Request my estimate" done="Estimate request received." fields={[{ name: 'service', label: 'Service category', type: 'select', options: SERVICES.map((s) => s.name), required: true }, { name: 'property', label: 'Property type', type: 'select', options: ['House', 'Townhouse', 'Condo or apartment', 'Business'] }, { name: 'name', label: 'Full name', required: true }, { name: 'email', label: 'Email', type: 'email', required: true }, { name: 'phone', label: 'Phone', type: 'tel' }, { name: 'zip', label: 'ZIP code', required: true }, { name: 'note', label: 'Describe the job', type: 'textarea' }]} />
          </section>
        )}

        {view === 'schedule' && (
          <section className="hs-section hs-page hs-narrow" aria-labelledby="hs-h">
            <h1 id="hs-h">Schedule service</h1>
            <p className="hs-lead">Pick a service, a date and a time window. This is a demonstration, so nothing is actually booked.</p>
            <Schedule presetService={SERVICES.find((s) => s.name === quick)?.id} />
          </section>
        )}

        {view === 'contact' && (
          <section className="hs-section hs-page hs-split" aria-labelledby="hs-h">
            <div><h1 id="hs-h">Contact</h1><p className="hs-lead">A question before you book?</p>
              <DemoForm submit="Send the message" done="Message received." fields={[{ name: 'name', label: 'Your name', required: true }, { name: 'email', label: 'Email', type: 'email', required: true }, { name: 'note', label: 'Your message', type: 'textarea', required: true }]} /></div>
            <aside className="hs-details"><h2>Details</h2><dl><div><dt>Phone</dt><dd>{PHONE} <small>demo number</small></dd></div><div><dt>Email</dt><dd>hello@example.com <small>placeholder</small></dd></div><div><dt>Hours</dt><dd>Sample hours: Monday to Friday, 8 to 6</dd></div><div><dt>Service area</dt><dd>{AREAS.join(', ')} <small>placeholders</small></dd></div></dl><p>These details are placeholders in a conceptual demonstration.</p></aside>
          </section>
        )}

        {view === 'credits' && <Credits folder="home-services" className="hs-section hs-page hs-credits" />}

        {view === 'automation' && (
          <AutomationFlow heading="From service request to follow-up" intro="This is the behind-the-scenes view: how a request moves through a scheduling board. Step through it, or run the simulation." steps={FLOW}
            benefits={['Fewer missed inquiries', 'Faster responses to customers', 'Scheduling that is organised in one place', 'Less administrative work for the office', 'Reminders that go out without anyone remembering']} />
        )}
      </main>

      <footer className="hs-foot"><p><strong>Home Services Website Demo.</strong> A conceptual example made by AimPlify. It is not a real business: names, numbers, areas and credentials are placeholders, and no appointment is booked. Photographs are for illustration. <button type="button" className="hs-credit-link" onClick={() => open('credits')}>Photo credits</button></p></footer>
      <div className="hs-bar" style={{ '--bar': '56px' } as CSSProperties}><button type="button" onClick={() => open('contact')}>Call</button><button type="button" onClick={() => open('schedule')}>Schedule service</button></div>
      <DemoBar name="Home Services Website Demo" />
    </div>
  )
}
