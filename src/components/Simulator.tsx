import { useEffect, useRef, useState } from 'react'

type Line = { from: 'caller' | 'martian'; text: string }
type Scenario = {
  id: string
  label: string
  when: string
  lines: Line[]
  owner: { title: string; rows: string[] } | null
  ownerNote: string
}

const BIZ = 'Northline Auto Care'

/** Scripted, clearly-labelled sample conversations. No model is called and nothing is sent anywhere. */
const SCENARIOS: Scenario[] = [
  {
    id: 'after-hours', label: 'After-hours call', when: '9:14 pm · shop is closed',
    lines: [
      { from: 'caller', text: 'Hi, do you do oil changes? Anything open tomorrow?' },
      { from: 'martian', text: `Hi, you've reached ${BIZ}. We're closed right now, but I can help. Yes, we do oil changes. Tomorrow we have 9:00 am or 1:30 pm.` },
      { from: 'caller', text: '9 works.' },
      { from: 'martian', text: 'Booked for tomorrow at 9:00 am. Can I get your name and a number for a reminder?' },
      { from: 'caller', text: 'Sam, 555-0114.' },
      { from: 'martian', text: "Thanks, Sam. You're all set, and we'll text a reminder in the morning." },
    ],
    owner: { title: 'New booking', rows: ['Sam · 555-0114', 'Oil change', 'Tomorrow 9:00 am'] },
    ownerNote: 'The owner finds this in the morning. Nobody had to pick up at 9 pm.',
  },
  {
    id: 'quote', label: 'Quote request', when: '12:40 pm · everyone is busy',
    lines: [
      { from: 'caller', text: 'How much to detail an SUV?' },
      { from: 'martian', text: 'Detailing depends on the size and condition of the vehicle, so the owner gives exact quotes. I can take a few details so you hear back today. What kind of SUV is it?' },
      { from: 'caller', text: "A 2019 Highlander. It's pretty dirty inside." },
      { from: 'martian', text: 'Got it. What is the best number and time to reach you?' },
      { from: 'caller', text: 'Jordan, 555-0188, after 3.' },
      { from: 'martian', text: "Thanks, Jordan. I've passed this to the owner and you'll hear back after 3 today." },
    ],
    owner: { title: 'Quote request', rows: ['Jordan · 555-0188', '2019 Highlander, interior detail', 'Call after 3 pm'] },
    ownerNote: 'The details are captured so the owner can reply with a real quote, not a guess.',
  },
  {
    id: 'faq', label: 'Simple question', when: '7:05 pm · a quick one',
    lines: [
      { from: 'caller', text: 'Are you open on Saturdays?' },
      { from: 'martian', text: 'Yes, Saturdays 8 am to 2 pm. (Sample hours.) Anything else I can help with?' },
      { from: 'caller', text: "No, that's it. Thanks!" },
      { from: 'martian', text: 'You are welcome. Have a great evening!' },
    ],
    owner: null,
    ownerNote: 'Answered without interrupting anyone. No action needed, so the owner is not notified.',
  },
]

export function Simulator() {
  const [id, setId] = useState(SCENARIOS[0].id)
  const sc = SCENARIOS.find((s) => s.id === id)!
  const [shown, setShown] = useState(0)
  const [typing, setTyping] = useState(false)
  const [running, setRunning] = useState(false)
  const timer = useRef<number>(0)
  const bodyRef = useRef<HTMLDivElement>(null)
  const done = shown >= sc.lines.length

  const stop = () => { window.clearTimeout(timer.current); setTyping(false); setRunning(false) }
  const reset = (next: string) => { stop(); setShown(0); setId(next) }

  // advance one line at a time, with a typing indicator before each Martian reply
  useEffect(() => {
    if (!running || shown >= sc.lines.length) { if (running && shown >= sc.lines.length) setRunning(false); return }
    const next = sc.lines[shown]
    const wait = next.from === 'martian' ? 1100 : 700
    setTyping(next.from === 'martian')
    timer.current = window.setTimeout(() => { setTyping(false); setShown((n) => n + 1) }, wait)
    return () => window.clearTimeout(timer.current)
  }, [running, shown, sc])

  useEffect(() => { const b = bodyRef.current; if (b) b.scrollTop = b.scrollHeight }, [shown, typing])

  const play = () => { if (done) setShown(0); setRunning(true) }
  const skip = () => { stop(); setShown(sc.lines.length) }

  return (
    <div className="sim">
      <div className="sim-tabs" role="tablist" aria-label="Sample scenarios">
        {SCENARIOS.map((s) => (
          <button key={s.id} type="button" role="tab" id={`tab-${s.id}`} aria-selected={s.id === id} aria-controls="sim-panel" className={s.id === id ? 'on' : ''} onClick={() => reset(s.id)}>{s.label}</button>
        ))}
      </div>
      <div className="sim-grid" role="tabpanel" id="sim-panel" aria-labelledby={`tab-${id}`}>
        <div className="sim-phone">
          <div className="sim-head"><b>{BIZ}</b><span className="sim-demo">Sample</span></div>
          <p className="sim-when">{sc.when}</p>
          <div className="sim-body" ref={bodyRef} aria-live="polite">
            {sc.lines.slice(0, shown).map((l, i) => <div key={i} className={`sim-bubble sim-bubble--${l.from}`}>{l.text}</div>)}
            {typing && <div className="sim-bubble sim-bubble--martian sim-typing" aria-label="Martian is typing"><i /><i /><i /></div>}
            {shown === 0 && !running && <p className="sim-empty">Press play to watch Martian handle this.</p>}
          </div>
          <div className="sim-ctrls">
            <button type="button" className="btn btn--primary" onClick={play} disabled={running}>{done ? 'Replay' : shown > 0 ? 'Resume' : 'Play scenario'}</button>
            <button type="button" className="btn" onClick={skip} disabled={done}>Skip to end</button>
          </div>
        </div>
        <div className="sim-owner" aria-live="polite">
          <h3 className="sim-owner-title">What the owner sees</h3>
          {done && sc.owner ? (
            <div className="owner-card" key={sc.id}>
              <span className="sim-demo">Sample notification</span>
              <h4>{sc.owner.title}</h4>
              <ul>{sc.owner.rows.map((r) => <li key={r}>{r}</li>)}</ul>
            </div>
          ) : done ? (
            <div className="owner-card owner-card--quiet" key={sc.id}><h4>No notification needed</h4></div>
          ) : (
            <div className="owner-card owner-card--wait"><p>Nothing yet. The result appears when the conversation finishes.</p></div>
          )}
          {done && <p className="owner-note">{sc.ownerNote}</p>}
          <p className="sim-fine">Scripted sample. In a real setup Martian is trained on your services, hours and FAQs.</p>
        </div>
      </div>
    </div>
  )
}
