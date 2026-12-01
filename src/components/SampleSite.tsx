import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { byId, type IndustryData } from '@/data/industries'
import type { Direction, Highlight, Industry } from '@/lib/journey'
import '@/styles/sample.css'

type Device = 'desktop' | 'phone'
type Props = { industry: Industry; version: 'before' | 'after'; device: Device; direction?: Direction; highlight?: Highlight }
type Page = 'home' | 'service' | 'request' | 'done'
type Msg = { from: 'bot' | 'me'; text: string }

/**
 * A working sample website for a FICTIONAL business. Navigation, service pages, a request form with
 * validation and a scripted AI-receptionist chat all work. Used in the hero, the showroom and inline on phones.
 */
export function SampleSite({ industry, version, device, direction = 'modern', highlight = null }: Props) {
  // remount per industry/version so the flow resets cleanly
  return <SiteBody key={`${industry}-${version}`} d={byId(industry)} version={version} device={device} direction={direction} highlight={highlight} />
}

function SiteBody({ d, version, device, direction, highlight }: { d: IndustryData; version: 'before' | 'after'; device: Device; direction: Direction; highlight: Highlight }) {
  const [page, setPage] = useState<Page>('home')
  const [svc, setSvc] = useState(0)
  const [slot, setSlot] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [contact, setContact] = useState('')
  const [err, setErr] = useState<{ name?: string; contact?: string; slot?: string }>({})
  const [chat, setChat] = useState(false)
  const style = { '--sa': d.accent, '--sb': d.accent2 } as CSSProperties
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }) }, [page])

  const open = (p: Page, s = svc) => { setSvc(s); setPage(p); setChat(false) }

  if (version === 'before') return <Before d={d} device={device} style={style} />

  const submit = () => {
    const e: typeof err = {}
    if (!name.trim()) e.name = 'Please add your name.'
    if (!/.+@.+\..+|\d{7,}/.test(contact.replace(/[\s()-]/g, ''))) e.contact = 'Add a phone number or email.'
    if (!slot) e.slot = 'Pick a time.'
    setErr(e)
    if (!Object.keys(e).length) setPage('done')
  }

  return (
    <div className={`sample sample--after sample--${device}`} data-dir={direction} data-hl={highlight ?? undefined} style={style}>
      <header className="sa-nav">
        <button type="button" className="sa-brand" onClick={() => open('home')} aria-label={`${d.brand} home`}>{d.brand}</button>
        {device === 'desktop' && (
          <nav aria-label="Sample site">
            <button type="button" className={page === 'home' ? 'on' : ''} onClick={() => open('home')}>Home</button>
            {d.services.map((s, i) => <button key={s.title} type="button" className={page === 'service' && svc === i ? 'on' : ''} onClick={() => open('service', i)}>{s.title}</button>)}
          </nav>
        )}
        <button type="button" className="sa-cta sa-cta--sm" onClick={() => open('request')}>Request</button>
      </header>

      <div className="sa-scroll" ref={scroller}>
        {page === 'home' && (
          <>
            <section className="sa-hero">
              <p className="sa-eyebrow">Sample brand · {d.hours}</p>
              <p className="sa-h">{d.tagline}</p>
              <p>{d.sub}</p>
              <div className="sa-row">
                <button type="button" className="sa-cta" onClick={() => open('request')}>Request a quote</button>
                <button type="button" className="sa-ghost" onClick={() => setChat(true)}>Ask a question</button>
              </div>
            </section>
            <section className="sa-cards">
              {d.services.map((s, i) => (
                <button type="button" key={s.title} className="sa-card" onClick={() => open('service', i)}>
                  <b>{s.title}</b><span>{s.text}</span><i aria-hidden="true">→</i>
                </button>
              ))}
            </section>
            <section className="sa-trust" aria-label="Why choose us">
              <div><b>Same-day replies</b><span>Every request is answered fast.</span></div>
              <div><b>Book online</b><span>Pick a time, any hour.</span></div>
              <div><b>Local team</b><span>People who know the area.</span></div>
            </section>
          </>
        )}

        {page === 'service' && (
          <section className="sa-flow sa-detail">
            <button type="button" className="sa-back" onClick={() => open('home')}>← Back</button>
            <p className="sa-eyebrow">Service</p>
            <p className="sa-h">{d.services[svc].title}</p>
            <p>{d.services[svc].detail}</p>
            <ul className="sa-list">{d.services[svc].bullets.map((b) => <li key={b}>{b}</li>)}</ul>
            <div className="sa-row">
              <button type="button" className="sa-cta" onClick={() => open('request')}>Request this</button>
              <button type="button" className="sa-ghost" onClick={() => setChat(true)}>Ask a question</button>
            </div>
          </section>
        )}

        {page === 'request' && (
          <section className="sa-flow">
            <button type="button" className="sa-back" onClick={() => open('home')}>← Back</button>
            <p className="sa-h">Request a quote</p>
            <p className="sa-label">{d.serviceLabel}</p>
            <div className="sa-chips" role="group" aria-label={d.serviceLabel}>
              {d.services.map((s, i) => <button type="button" key={s.title} aria-pressed={i === svc} className={i === svc ? 'on' : ''} onClick={() => setSvc(i)}>{s.title}</button>)}
            </div>
            <p className="sa-label">When works for you?</p>
            <div className="sa-chips" role="group" aria-label="Time">
              {d.slots.map((s) => <button type="button" key={s} aria-pressed={s === slot} className={s === slot ? 'on' : ''} onClick={() => { setSlot(s); setErr((x) => ({ ...x, slot: undefined })) }}>{s}</button>)}
            </div>
            {err.slot && <p className="sa-err">{err.slot}</p>}
            <label className="sa-field"><span>Your name</span><input value={name} onChange={(e) => { setName(e.target.value); setErr((x) => ({ ...x, name: undefined })) }} placeholder="Sample name" aria-invalid={!!err.name} /></label>
            {err.name && <p className="sa-err">{err.name}</p>}
            <label className="sa-field"><span>Phone or email</span><input value={contact} onChange={(e) => { setContact(e.target.value); setErr((x) => ({ ...x, contact: undefined })) }} placeholder="Sample contact" aria-invalid={!!err.contact} /></label>
            {err.contact && <p className="sa-err">{err.contact}</p>}
            <button type="button" className="sa-cta" onClick={submit}>Send request</button>
            <p className="sa-fine">Demo only: nothing is sent or stored.</p>
          </section>
        )}

        {page === 'done' && (
          <section className="sa-flow sa-done">
            <div className="sa-check" aria-hidden="true">✓</div>
            <p className="sa-h">Request received (demo)</p>
            <p>{d.services[svc].title} · {slot}{name ? ` · ${name}` : ''}. On a real site the owner is notified instantly and the customer gets a confirmation.</p>
            <button type="button" className="sa-ghost" onClick={() => { setPage('home'); setSlot(null); setName(''); setContact('') }}>Start over</button>
          </section>
        )}
      </div>

      {page !== 'request' && page !== 'done' && !chat && (
        <button type="button" className="sa-chat-fab" onClick={() => setChat(true)} aria-label="Open chat">Chat</button>
      )}
      {chat && <Chat d={d} onClose={() => setChat(false)} onBook={() => open('request')} />}
      <div className="sa-flag">Sample design, not a real business</div>
    </div>
  )
}

/** Scripted AI-receptionist demo: typing indicator, quick replies, no network, no model. */
function Chat({ d, onClose, onBook }: { d: IndustryData; onClose: () => void; onBook: () => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([{ from: 'bot', text: `Hi, I'm the ${d.brand} assistant (demo). How can I help?` }])
  const [typing, setTyping] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [msgs, typing])
  const reply = (q: string, a: string, action?: () => void) => {
    setMsgs((m) => [...m, { from: 'me', text: q }]); setTyping(true)
    window.setTimeout(() => { setTyping(false); setMsgs((m) => [...m, { from: 'bot', text: a }]); if (action) window.setTimeout(action, 900) }, 850)
  }
  return (
    <aside className="sa-chat" aria-label="Sample chat">
      <div className="sa-chat-head"><b>{d.brand} assistant</b><span className="sa-demo">Demo</span><button type="button" onClick={onClose} aria-label="Close chat">×</button></div>
      <div className="sa-chat-body" aria-live="polite">
        {msgs.map((m, i) => <div key={i} className={`sa-bubble sa-bubble--${m.from}`}>{m.text}</div>)}
        {typing && <div className="sa-bubble sa-bubble--bot sa-typing" aria-label="Typing"><i /><i /><i /></div>}
        <div ref={end} />
      </div>
      <div className="sa-chips sa-chat-qr">
        <button type="button" onClick={() => reply('What are your hours?', `We're open ${d.hours}. (Sample hours.)`)}>Hours</button>
        <button type="button" onClick={() => reply('Do you have availability?', `Yes. Next openings: ${d.slots.join(', ')}. Want to book one?`)}>Availability</button>
        <button type="button" onClick={() => reply('I want a quote', "Happy to help. I'll open the request form for you.", onBook)}>Get a quote</button>
      </div>
    </aside>
  )
}

function Before({ d, device, style }: { d: IndustryData; device: Device; style: CSSProperties }) {
  const [msg, setMsg] = useState('')
  const dead = (label: string) => (e: React.MouseEvent) => { e.preventDefault(); setMsg(`"${label}" page is under construction.`) }
  return (
    <div className={`sample sample--before sample--${device}`} style={style}>
      <div className="sb-top">{d.basicTitle}</div>
      <div className="sb-nav">{['Home', 'About Us', 'Services', 'Contact'].map((l, i) => <span key={l}>{i > 0 && ' | '}<a href="#!" onClick={dead(l)}>{l}</a></span>)}</div>
      <p className="sa-h">Welcome to our website</p>
      <p>We have been in business for many years. We offer many services. Please call us for more information or to make an appointment during business hours.</p>
      <ul>{d.services.map((s) => <li key={s.title}><a href="#!" onClick={dead(s.title)}>{s.title}</a></li>)}</ul>
      <p>Phone: (555) 010-0000. Email us and expect a reply in 2-3 business days.</p>
      {msg && <p className="sb-msg" role="status">{msg}</p>}
      <p className="sb-small">Last updated 2019. Best viewed in Internet Explorer. No online booking, no chat, not mobile friendly.</p>
      <div className="sb-flag">Sample design, not a real business</div>
    </div>
  )
}
