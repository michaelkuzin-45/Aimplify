/**
 * The parts that give each exhibition its own character: the opening with one living moment, the walk through the work,
 * the working screens, the marked points and, for our logistics demonstration, a call told step by step. Everything is
 * ordinary HTML, CSS and a little script; motion runs only while on screen and not at all for those who ask for less.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Btn } from '@/components/Chrome'
import type { Project } from '@/content/projects'

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Marks an element `is-live` while it is on screen, so its motion rests the rest of the time. */
function useLive<T extends HTMLElement>() {
  const box = useRef<T>(null)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const watch = new IntersectionObserver(([e]) => { el.classList.toggle('is-live', e!.isIntersecting); if (e!.isIntersecting) el.classList.add('is-seen') }, { threshold: 0.12 })
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  return box
}

export function Reveal({ children, className = '' }: { children: ReactNode; className?: string }) {
  const box = useLive<HTMLDivElement>()
  return <div ref={box} className={`ex-reveal ${className}`}>{children}</div>
}

/** A drawn brake disc and caliper: an illustration of ours, turning slowly. */
function Disc() {
  const holes = (r: number, n: number, offset: number) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + offset
    return <circle key={`${r}-${i}`} cx={200 + Math.cos(a) * r} cy={200 + Math.sin(a) * r} r="6.5" />
  })
  return (
    <svg className="ex-disc" viewBox="0 0 400 400" aria-hidden="true">
      <defs>
        <radialGradient id="steel" cx="0.38" cy="0.32" r="0.8"><stop offset="0" stopColor="#d9dde2" /><stop offset="0.45" stopColor="#7d848c" /><stop offset="1" stopColor="#2a2e33" /></radialGradient>
        <linearGradient id="caliper" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff5a4e" /><stop offset="1" stopColor="#7c0b0e" /></linearGradient>
      </defs>
      <g className="ex-spin">
        <circle cx="200" cy="200" r="188" fill="url(#steel)" />
        {[176, 160, 144, 128, 112].map((r) => <circle key={r} cx="200" cy="200" r={r} fill="none" stroke="rgba(255,255,255,0.07)" />)}
        <g fill="#121417">{holes(158, 18, 0)}{holes(134, 18, 0.17)}{holes(110, 12, 0.05)}</g>
        <circle cx="200" cy="200" r="86" fill="#17191d" stroke="#4b5158" strokeWidth="3" />
        <circle cx="200" cy="200" r="34" fill="url(#steel)" />
        {[0, 1, 2, 3, 4].map((i) => <circle key={i} cx={200 + Math.cos((i / 5) * Math.PI * 2) * 60} cy={200 + Math.sin((i / 5) * Math.PI * 2) * 60} r="10" fill="url(#steel)" />)}
      </g>
      <path d="M318 74 A172 172 0 0 1 372 200 A172 172 0 0 1 318 326 L270 282 A108 108 0 0 0 304 200 A108 108 0 0 0 270 118 Z" fill="url(#caliper)" />
      <g fill="#2a0608">{[132, 200, 268].map((y) => <circle key={y} cx={y === 200 ? 340 : 316} cy={y} r="9" />)}</g>
    </svg>
  )
}

/** Routes with shipments travelling along them. */
function Routes() {
  const lines = ['M30 300 C150 170 250 330 380 190 S620 120 770 220', 'M60 90 C200 40 300 200 430 140 S640 300 760 330', 'M120 360 C230 250 420 380 520 250 S650 60 740 60']
  return (
    <svg className="ex-routes" viewBox="0 0 800 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {lines.map((d, i) => (
        <g key={d}>
          <path d={d} className="ex-route" />
          <path d={d} className="ex-run" style={{ '--i': i } as CSSProperties} pathLength="1000" />
        </g>
      ))}
      {[[30, 300], [380, 190], [770, 220], [60, 90], [430, 140], [760, 330], [520, 250], [740, 60]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="5" className="ex-node" />)}
    </svg>
  )
}

/** The opening of an exhibition: a word set large, the work standing in front of it, one thing alive. */
export function Opening({ project: p, visit }: { project: Project; visit: ReactNode }) {
  const box = useLive<HTMLElement>()
  return (
    <section className="ex-open" ref={box} aria-label={`${p.name}: opening`}>
      <p className="ex-word" aria-hidden="true">{p.word}</p>
      <div className="ex-stage">
        {p.id === 'arkommunities' && <div className="ex-sun" aria-hidden="true" />}
        {p.id === 'markov-automotive' && <figure className="ex-part"><Disc /><figcaption>Illustrative part, drawn for this exhibition</figcaption></figure>}
        {p.id === 'logistics' && <Routes />}
        {p.id === 'exotics' && <div className="ex-hero-car"><img src="/images/projects/exotics/car-hero.webp" alt="An illustrative sports car in the concept showroom’s light" width="1600" height="820" fetchPriority="high" /><span className="ex-sweep" aria-hidden="true" /></div>}
        {p.id !== 'exotics' && <>
          <div className="ex-window"><img src={p.desk[0]![1]} alt={p.desk[0]![0]} width="1200" height="750" loading="lazy" decoding="async" /></div>
          <div className="ex-hand"><img src={p.phone[0]![1]} alt={p.phone[0]![0]} width="390" height="844" loading="lazy" decoding="async" /></div>
        </>}
      </div>
      <div className="ex-line">
        {p.id === 'exotics' && <span className="ex-badge">Proposed website concept. Not a completed or commissioned project.</span>}
        <p>{p.opening}</p>
        <div className="pf-actions">
          <Btn primary href="#walk">Walk through the work</Btn>
          {visit}
        </div>
      </div>
    </section>
  )
}

/** The long walk: the screens pass inside a held frame as the page is scrolled. */
export function Walk({ project: p }: { project: Project }) {
  const box = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const picture = useRef<HTMLImageElement>(null)
  const [narrow] = useState(() => window.matchMedia('(max-width: 760px)').matches)
  const [calm] = useState(() => still() || narrow)
  useEffect(() => {
    if (calm) return
    let wait = 0
    const move = () => {
      wait = 0
      const b = box.current, f = frame.current, i = picture.current
      if (!b || !f || !i) return
      const r = b.getBoundingClientRect()
      const k = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - window.innerHeight)))
      i.style.transform = `translate3d(0, ${-k * Math.max(0, i.offsetHeight - f.offsetHeight)}px, 0)`
    }
    const ask = () => { if (!wait) wait = requestAnimationFrame(move) }
    window.addEventListener('scroll', ask, { passive: true })
    window.addEventListener('resize', ask)
    picture.current?.addEventListener('load', ask)
    ask()
    return () => { cancelAnimationFrame(wait); window.removeEventListener('scroll', ask); window.removeEventListener('resize', ask) }
  }, [calm])
  const [file, height] = narrow ? p.walk.phone : p.walk.desk
  return (
    <div className={`ex-walk${calm ? ' is-calm' : ''}`} ref={box} style={{ '--screens': height / 750 } as CSSProperties}>
      <div className="ex-held">
        <div className="ex-scroll" ref={frame} tabIndex={calm ? 0 : undefined} role={calm ? 'region' : undefined} aria-label={calm ? `${p.name}: screens in order` : undefined}>
          <img ref={picture} src={file} alt={`${p.name}: a walk through its screens`} width={narrow ? 390 : 1200} height={height} loading="lazy" decoding="async" />
        </div>
        <p className="ex-note">{p.walk.note}</p>
      </div>
    </div>
  )
}

/** A computer and a phone the visitor can scroll for themselves, and a full-screen view of either. */
export function Screens({ project: p }: { project: Project }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [full, setFull] = useState<'desk' | 'phone'>('desk')
  const concept = p.kind === 'concept'
  const open = (shape: 'desk' | 'phone') => { setFull(shape); dialog.current?.showModal() }
  // on a narrow screen a computer's layout cannot be shown live at its own width, so its pictures stand in
  const [narrow] = useState(() => window.matchMedia('(max-width: 760px)').matches)
  const view = (shape: 'desk' | 'phone', label: string) => concept && !(narrow && shape === 'desk')
    ? <iframe src={p.live} title={label} loading="lazy" />
    : <img src={p.walk[shape][0]} alt={label} width={shape === 'desk' ? 1200 : 390} height={p.walk[shape][1]} loading="lazy" decoding="async" />
  return (
    <div className="ex-screens">
      <figure className="ex-desk">
        <div className="ex-glass" tabIndex={0} role="region" aria-label={`${p.name} on a computer, scrollable`}>{view('desk', `${p.name} on a computer`)}</div>
        <figcaption><strong>On a computer.</strong> {concept ? 'The working demonstration: scroll inside the frame.' : 'Scroll inside the frame.'} <button type="button" onClick={() => open('desk')}>Full screen</button></figcaption>
      </figure>
      <figure className="ex-mobile">
        <div className="ex-glass" tabIndex={0} role="region" aria-label={`${p.name} on a phone, scrollable`}>{view('phone', `${p.name} on a phone`)}</div>
        <figcaption><strong>On a phone.</strong> <button type="button" onClick={() => open('phone')}>Full screen</button></figcaption>
      </figure>
      <dialog ref={dialog} className={`ex-full ex-full--${full}`} aria-label={`${p.name}, full screen`}>
        <button type="button" className="ex-shut" onClick={() => dialog.current?.close()}>Close</button>
        <div>{view(full, `${p.name}, full screen`)}</div>
      </dialog>
    </div>
  )
}

/** Points marked on the finished work, each opening its explanation. */
export function Callouts({ project: p }: { project: Project }) {
  const [at, setAt] = useState(0)
  const [, , title, text] = p.callouts[at]!
  return (
    <div className="ex-marks">
      <div className="ex-marked">
        <img src={p.desk[0]![1]} alt={p.desk[0]![0]} width="1200" height="750" loading="lazy" decoding="async" />
        {p.callouts.map(([x, y, name], i) => <button key={name} type="button" style={{ left: `${x}%`, top: `${y}%` }} aria-pressed={at === i} aria-label={name} onClick={() => setAt(i)}><span /></button>)}
      </div>
      <div className="ex-mark-text" aria-live="polite">
        <h3>{title}</h3>
        <p>{text}</p>
        <ul>{p.callouts.map(([, , name], i) => <li key={name}><button type="button" aria-pressed={at === i} onClick={() => setAt(i)}>{name}</button></li>)}</ul>
      </div>
    </div>
  )
}

const CALL: [who: 'caller' | 'assistant' | 'note', text: string][] = [
  ['assistant', 'Thank you for calling Sample Freight. I am an automated assistant. What needs to move?'],
  ['caller', 'Four pallets, going out of town later this week.'],
  ['assistant', 'Where are we collecting from, and where are they going?'],
  ['caller', 'From our unit by the rail yard to a warehouse across the county.'],
  ['assistant', 'When do you need them there, and what is the best number to reach you?'],
  ['caller', 'Friday morning. This number is fine.'],
  ['assistant', 'I have the route, the load, the timing and your number. A dispatcher will call you back to confirm.'],
  ['note', 'What the dispatcher receives: 4 pallets. Collect: unit by the rail yard. Deliver: warehouse across the county. Needed: Friday morning. Call back on the caller’s number.'],
]

/** An illustrative call. Written for this demonstration: not a recording, and no business’s script. */
export function CallStory() {
  const [n, setN] = useState(2)
  return (
    <div className="ex-call">
      <ol aria-live="polite">
        {CALL.slice(0, n).map(([who, text]) => <li key={text} className={`is-${who}`}><span>{who === 'caller' ? 'Caller' : who === 'assistant' ? 'Assistant' : 'Passed on'}</span><p>{text}</p></li>)}
      </ol>
      <div className="pf-actions">
        <button type="button" className="btn btn--primary" onClick={() => setN(n >= CALL.length ? 2 : n + 1)}>{n >= CALL.length ? 'Start the call again' : 'Next line'}</button>
        <button type="button" className="btn" onClick={() => setN(CALL.length)} disabled={n >= CALL.length}>Show the whole call</button>
      </div>
      <p className="ex-note">Illustrative only: written for this demonstration. Not a recording and not any business’s script. What a real receptionist handles depends on how it is set up.</p>
    </div>
  )
}

export function Workflow() {
  const steps = [['The call or form', 'Route, goods, timing and a way back.'], ['The summary', 'One tidy record, not a voicemail.'], ['The dispatcher', 'A person reviews it and quotes.'], ['The customer', 'A reply, and later the status.']]
  return <ol className="ex-flow">{steps.map(([t, d]) => <li key={t}><h3>{t}</h3><p>{d}</p></li>)}</ol>
}
