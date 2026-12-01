/**
 * The two live assistants. Nothing from ElevenLabs is downloaded until a visitor asks for one, and the microphone is
 * only requested by the widget itself when they start talking. Each also has a plain link to ElevenLabs' own page.
 */
import { createElement, useEffect, useRef, useState, type CSSProperties } from 'react'
import { COLOR } from '@/content/rooms'

// version-pinned ElevenLabs widget, checked against its published hash
const SRC = 'https://unpkg.com/@elevenlabs/convai-widget-embed@0.25.2/dist/index.js'
const SRI = 'sha384-xcEWkdn4P7e1T6hPsjZwW3D5vuL3ywsgXbk41q33ieA8APGFiMRKFnyFf37F4jqK'

export const AGENTS = [
  {
    id: 'agent_1201kq8qbbh1ftbbrw31fxs4n0f2', anchor: 'talk-to-martian', short: 'Martian', accent: COLOR.violet,
    title: 'Talk to Martian',
    text: 'Martian is our AI receptionist character. Ask it a question the way a customer would.',
    cta: 'Talk to Martian',
  },
  {
    id: 'agent_2801kp120w8rf7684y222sf86mx5', anchor: 'aimplify-receptionist', short: 'The receptionist', accent: COLOR.champagne,
    title: 'Experience the AimPlify AI Receptionist',
    text: 'See how an AI-powered receptionist can answer questions, communicate with customers and assist with inquiries.',
    cta: 'Try the AimPlify AI Receptionist',
  },
] as const

export const talkUrl = (id: string) => `https://elevenlabs.io/app/talk-to?agent_id=${id}`

type Load = 'idle' | 'loading' | 'ready' | 'failed'

function loadWidget(done: (ok: boolean) => void) {
  if (customElements.get('elevenlabs-convai')) return done(true)
  let s = document.querySelector<HTMLScriptElement>('script[data-convai]')
  if (!s) {
    s = document.createElement('script')
    s.src = SRC
    s.integrity = SRI
    s.crossOrigin = 'anonymous'
    s.async = true
    s.dataset.convai = '1'
    document.body.appendChild(s)
  }
  s.addEventListener('load', () => done(true), { once: true })
  s.addEventListener('error', () => { s.remove(); done(false) }, { once: true })
}

export function AiDemos() {
  const [open, setOpen] = useState<string | null>(null)
  const [load, setLoad] = useState<Load>('idle')
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])

  const start = (id: string) => {
    setOpen(id)
    setLoad('loading')
    loadWidget((ok) => { if (alive.current) setLoad(ok ? 'ready' : 'failed') })
  }

  return (
    <div className="demos">
      {AGENTS.map((a) => {
        const on = open === a.id
        return (
          <article key={a.id} id={a.anchor} className={`demo${on ? ' is-on' : ''}`} style={{ '--accent': a.accent } as CSSProperties} aria-labelledby={`h-${a.anchor}`}>
            <div className="demo-voice" aria-hidden="true">{Array.from({ length: 21 }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}</div>
            <h3 id={`h-${a.anchor}`}>{a.title}</h3>
            <p>{a.text}</p>
            <div className="panel-actions">
              <button type="button" className="btn btn--primary" onClick={() => start(a.id)} disabled={on && load === 'loading'}>{on && load === 'loading' ? 'Loading' : a.cta}</button>
              <a className="btn" href={talkUrl(a.id)} target="_blank" rel="noopener noreferrer">Open on ElevenLabs<span className="sr-only"> (opens in a new tab)</span></a>
            </div>
            <p className="demo-state" role="status">
              {on && load === 'ready' && <><span className="live-dot" aria-hidden="true" /> {a.short} is ready in the panel at the bottom of your screen. Your browser asks for the microphone only if you start a voice call.</>}
              {on && load === 'failed' && <>The panel could not load here. Use “Open on ElevenLabs” instead.</>}
            </p>
            {on && load === 'ready' && createElement('elevenlabs-convai', { key: a.id, 'agent-id': a.id })}
          </article>
        )
      })}
      <p className="live-fine">These are live assistants provided through ElevenLabs. Nothing loads from ElevenLabs until you press a button. What you say or type to them is processed by that service.</p>
    </div>
  )
}
