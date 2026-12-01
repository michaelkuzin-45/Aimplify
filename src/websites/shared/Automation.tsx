/**
 * A workflow simulation: the steps a request goes through, one at a time, with a picture of what each step produces. It
 * is an animation only. It is plainly labelled, it sends nothing, and it makes no promise about results.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { reducedMotion } from './demo'

export interface FlowStep {
  title: string
  detail: string
  actor: string
  /** What this step produces, as it would look. */
  preview: ReactNode
}

export function AutomationFlow({ heading, intro, steps, benefits, aside }: { heading: string; intro: string; steps: FlowStep[]; benefits: string[]; aside?: ReactNode }) {
  const [at, setAt] = useState(0)
  const [playing, setPlaying] = useState(false)
  const timer = useRef(0)
  useEffect(() => {
    if (!playing) return
    timer.current = window.setInterval(() => {
      setAt((i) => {
        if (i >= steps.length - 1) { setPlaying(false); return i }
        return i + 1
      })
    }, 2400)
    return () => window.clearInterval(timer.current)
  }, [playing, steps.length])
  const start = () => { setAt(0); setPlaying(!reducedMotion()) ; if (reducedMotion()) setAt(0) }
  return (
    <section className="flow" aria-labelledby="flow-h">
      <p className="flow-badge">Simulation. Nothing here is sent, stored or connected to a real business.</p>
      <h2 id="flow-h">{heading}</h2>
      <p className="flow-intro">{intro}</p>
      <div className="flow-body">
        <ol className="flow-steps" aria-label="Steps">
          {steps.map((s, i) => (
            <li key={s.title} className={i < at ? 'is-done' : i === at ? 'is-now' : undefined}>
              <button type="button" aria-current={i === at ? 'step' : undefined} onClick={() => { setPlaying(false); setAt(i) }}>
                <b>{i + 1}</b>
                <span><strong>{s.title}</strong><small>{s.actor}</small></span>
              </button>
            </li>
          ))}
        </ol>
        <div className="flow-stage" aria-live="polite">
          <div className="flow-card" key={at}>
            <p className="flow-actor">{steps[at]!.actor}</p>
            <h3>{steps[at]!.title}</h3>
            <p>{steps[at]!.detail}</p>
            <div className="flow-preview">{steps[at]!.preview}</div>
          </div>
          <div className="flow-controls">
            <div className="flow-bar" aria-hidden="true"><i style={{ width: `${((at + 1) / steps.length) * 100}%` }} /></div>
            <button type="button" className="flow-go" onClick={start}>{playing ? 'Restart' : at === 0 && !playing ? 'Run the simulation' : 'Run again'}</button>
            <button type="button" onClick={() => { setPlaying(false); setAt((i) => Math.min(steps.length - 1, i + 1)) }} disabled={at >= steps.length - 1}>Next step</button>
            <button type="button" onClick={() => { setPlaying(false); setAt(0) }} disabled={at === 0}>Reset</button>
          </div>
        </div>
      </div>
      {aside}
      <div className="flow-benefits">
        <h3>What this can do for a business</h3>
        <ul>{benefits.map((b) => <li key={b}>{b}</li>)}</ul>
        <p>Results depend on the business and how the system is set up. This example makes no promise about numbers.</p>
      </div>
    </section>
  )
}

/** Small pieces the previews are made from. */
export function Card({ title, lines, tag }: { title: string; lines: [string, string][]; tag?: string }) {
  return (
    <div className="pv-card">
      <div className="pv-head"><strong>{title}</strong>{tag && <span>{tag}</span>}</div>
      <dl>{lines.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    </div>
  )
}
export function Message({ to, subject, body }: { to: string; subject: string; body: string }) {
  return (
    <div className="pv-mail">
      <p><b>To</b> {to}</p>
      <p><b>Subject</b> {subject}</p>
      <hr />
      <p>{body}</p>
      <small>Preview only. No message is sent.</small>
    </div>
  )
}
