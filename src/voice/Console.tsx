/**
 * The conversation, held entirely on this site. Voice and text run over ElevenLabs' official SDK; the interface is ours.
 * The microphone is asked for only when the visitor presses a button to talk.
 */
import { ConversationProvider, useConversationControls, useConversationInput, useConversationMode, useConversationStatus } from '@elevenlabs/react'
import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { AGENTS, TERMS, type AgentKey } from './agents'
import { Visualiser, type Mood } from './Visualiser'
import './voice.css'

type Kind = 'voice' | 'text'
type Phase = 'ready' | 'mic' | 'connecting' | 'live' | 'ended' | 'problem'
type Problem = 'denied' | 'nomic' | 'unsupported' | 'offline' | 'unavailable' | 'dropped'
interface Line { id: number; from: 'agent' | 'you'; text: string }

const AGREED = 'aimplify-voice-agreed'
const agreedBefore = () => { try { return sessionStorage.getItem(AGREED) === '1' } catch { return false } }
const agree = () => { try { sessionStorage.setItem(AGREED, '1') } catch { /* private window: ask again next time */ } }
/** How long to wait for the other end before saying so. */
const PATIENCE = 25000

const PROBLEMS: Record<Problem, [string, string]> = {
  denied: ['The microphone is blocked.', 'Allow microphone access for this site in your browser’s address bar or settings, then try again. You can also type instead.'],
  nomic: ['No microphone was found.', 'Connect a microphone and try again, or type instead.'],
  unsupported: ['This browser cannot start a voice call.', 'Try an up-to-date browser, or type instead.'],
  offline: ['You appear to be offline.', 'Check your connection, then try again.'],
  unavailable: ['The assistant is unavailable right now.', 'It could not be reached. Try again in a moment.'],
  dropped: ['The conversation was cut off.', 'The connection dropped. You can reconnect.'],
}

function Session({ agentKey, onClose }: { agentKey: AgentKey; onClose: () => void }) {
  const agent = AGENTS[agentKey]
  const controls = useConversationControls()
  const { status } = useConversationStatus()
  const { isSpeaking } = useConversationMode()
  const { isMuted, setMuted } = useConversationInput()
  const [phase, setPhase] = useState<Phase>('ready')
  const [kind, setKind] = useState<Kind>('voice')
  const [problem, setProblem] = useState<Problem>('unavailable')
  const [lines, setLines] = useState<Line[]>([])
  const [draft, setDraft] = useState('')
  const [waiting, setWaiting] = useState(false)
  const [agreed, setAgreed] = useState(agreedBefore)
  const [endedBy, setEndedBy] = useState<'you' | 'them'>('you')
  const attempt = useRef(0)
  const next = useRef(0)
  const log = useRef<HTMLDivElement>(null)
  const timer = useRef(0)
  const retry = useRef(0)
  const live = phase === 'live'

  const add = (from: Line['from'], text: string) => setLines((was) => [...was, { id: ++next.current, from, text }])
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }) }, [lines, waiting])

  const fail = useCallback((why: Problem) => {
    window.clearTimeout(timer.current)
    setProblem(why)
    setPhase('problem')
    setWaiting(false)
  }, [])

  const start = async (want: Kind) => {
    if (phase === 'mic' || phase === 'connecting' || live) return
    window.clearTimeout(retry.current)
    agree()
    setAgreed(true)
    setKind(want)
    setLines([])
    const mine = ++attempt.current
    if (!navigator.onLine) return fail('offline')
    if (want === 'voice') {
      if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext) return fail('unsupported')
      setPhase('mic')
      try {
        // asked here, so a refusal is explained plainly; the call opens its own stream afterwards
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        stream.getTracks().forEach((t) => t.stop())
      } catch (error) {
        if (mine !== attempt.current) return
        const name = (error as DOMException).name
        return fail(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'nomic' : 'unsupported')
      }
      if (mine !== attempt.current) return
    }
    setPhase('connecting')
    connect(want, want === 'voice' ? agent.voiceOver : 'websocket', mine)
  }

  /**
   * Opens the session. A voice call can travel two ways (WebRTC or a web socket). If the first cannot connect, or is
   * over before the assistant has said anything, the other is tried once.
   */
  const connect = (want: Kind, over: 'webrtc' | 'websocket', mine: number, last = false) => {
    let connected = false
    let heard = false
    const again = () => {
      if (want !== 'voice' || last || !navigator.onLine) return false
      const second = ++attempt.current
      window.clearTimeout(timer.current)
      controls.endSession()
      setPhase('connecting')
      retry.current = window.setTimeout(() => { if (second === attempt.current) connect(want, over === 'webrtc' ? 'websocket' : 'webrtc', second, true) }, 400)
      return true
    }
    timer.current = window.setTimeout(() => {
      if (mine !== attempt.current || connected || again()) return
      attempt.current++
      controls.endSession()
      fail('unavailable')
    }, want === 'voice' && !last ? PATIENCE / 2 : PATIENCE)
    controls.startSession({
      agentId: agent.agentId,
      connectionType: over,
      ...(want === 'text' ? { textOnly: true } : {}),
      onConnect: () => {
        if (mine !== attempt.current) return
        connected = true
        window.clearTimeout(timer.current)
        setPhase('live')
      },
      onMessage: ({ message, role }) => {
        if (mine !== attempt.current || !message) return
        if (role !== 'user') heard = true
        // what was typed is already shown; what was spoken arrives as a transcript
        if (role === 'user' && want === 'text') return
        if (role !== 'user') setWaiting(false)
        add(role === 'user' ? 'you' : 'agent', message)
      },
      onError: () => {
        if (mine !== attempt.current || connected || again()) return
        fail(navigator.onLine ? 'unavailable' : 'offline')
      },
      onDisconnect: (details) => {
        if (mine !== attempt.current) return
        window.clearTimeout(timer.current)
        setWaiting(false)
        if ((!connected || (!heard && details.reason !== 'user')) && again()) return
        if (details.reason === 'error') return fail(connected ? 'dropped' : 'unavailable')
        if (!connected) return fail('unavailable')
        setEndedBy(details.reason === 'agent' ? 'them' : 'you')
        setPhase('ended')
      },
    })
  }

  const stop = () => {
    window.clearTimeout(timer.current)
    window.clearTimeout(retry.current)
    attempt.current++
    controls.endSession()
    setWaiting(false)
    setEndedBy('you')
    setPhase('ended')
  }
  // leaving the page or closing the window ends the call
  const end = useRef(controls.endSession)
  end.current = controls.endSession
  useEffect(() => {
    const away = () => end.current()
    window.addEventListener('pagehide', away)
    return () => {
      window.removeEventListener('pagehide', away)
      window.clearTimeout(timer.current)
      window.clearTimeout(retry.current)
      attempt.current++
      away()
    }
  }, [])

  const send = (event: FormEvent) => {
    event.preventDefault()
    const text = draft.trim()
    if (!text || !live) return
    controls.sendUserMessage(text)
    add('you', text)
    setDraft('')
    if (kind === 'text') setWaiting(true)
  }

  const sample = useCallback(() => {
    if (status !== 'connected' || kind === 'text') return { level: waiting ? 0.2 : 0, bins: null }
    try {
      return isSpeaking
        ? { level: controls.getOutputVolume(), bins: controls.getOutputByteFrequencyData() }
        : { level: isMuted ? 0 : controls.getInputVolume(), bins: isMuted ? null : controls.getInputByteFrequencyData() }
    } catch {
      return { level: 0, bins: null }
    }
  }, [status, kind, isSpeaking, isMuted, waiting, controls])

  const mood: Mood = phase === 'problem' ? 'problem' : phase === 'mic' || phase === 'connecting' ? 'connecting' : !live ? 'idle' : kind === 'text' ? (waiting ? 'connecting' : 'listening') : isSpeaking ? 'speaking' : isMuted ? 'muted' : 'listening'
  const said: Record<Phase, string> = {
    ready: 'Ready when you are',
    mic: 'Waiting for microphone permission',
    connecting: `Connecting to ${agent.called}`,
    live: kind === 'text' ? (waiting ? `${agent.name} is replying` : 'Connected. Type your message') : isSpeaking ? `${agent.name} is speaking${isMuted ? ' (you are muted)' : ''}` : isMuted ? 'Your microphone is muted' : 'Listening to you',
    ended: endedBy === 'them' ? `${agent.name} ended the conversation` : 'Conversation ended',
    problem: PROBLEMS[problem][0],
  }

  return (
    <div className={`talk talk--${agentKey} is-${phase}`} style={{ '--accent': agent.accent, '--deep': agent.deep } as CSSProperties}>
      <button type="button" className="talk-close" onClick={onClose}>
        <span className="sr-only">Close the conversation</span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>
      <div className="talk-stage">
        <p className="talk-who"><strong id="talk-title">{agent.name}</strong><span>{agent.role}</span></p>
        <Visualiser mood={mood} accent={agent.accent} deep={agent.deep} sample={sample} portrait={agentKey === 'martian' ? '/images/voice/martian.webp' : undefined} />
        <p className="talk-status" role="status"><i aria-hidden="true" className={`talk-dot talk-dot--${mood}`} />{said[phase]}</p>
      </div>

      <div className="talk-side">
        {(phase === 'ready' || (phase === 'ended' && lines.length === 0)) && (
          <div className="talk-intro">
            <p>{agent.intro}</p>
            <ul aria-label="Things to ask">{agent.ask.map((a) => <li key={a}>“{a}”</li>)}</ul>
          </div>
        )}
        {phase === 'problem' && (
          <div className="talk-problem" role="alert">
            <h3>{PROBLEMS[problem][0]}</h3>
            <p>{PROBLEMS[problem][1]}</p>
          </div>
        )}
        {(live || (phase === 'ended' && lines.length > 0) || (phase === 'connecting' && lines.length > 0)) && (
          <div className="talk-log" ref={log} role="log" aria-live="polite" aria-label="Conversation">
            {lines.length === 0 && <p className="talk-quiet">{kind === 'voice' ? 'Say hello. What you both say appears here when the assistant sends it.' : 'Say hello.'}</p>}
            {lines.map((l) => (
              <p key={l.id} className={`talk-line talk-line--${l.from}`}><span className="sr-only">{l.from === 'you' ? 'You: ' : `${agent.name}: `}</span>{l.text}</p>
            ))}
            {waiting && <p className="talk-line talk-line--agent talk-typing" aria-label={`${agent.name} is replying`}><i /><i /><i /></p>}
          </div>
        )}

        {live && (
          <form className="talk-type" onSubmit={send}>
            <label className="sr-only" htmlFor="talk-message">Message {agent.called}</label>
            <input id="talk-message" value={draft} onChange={(e) => { setDraft(e.target.value); controls.sendUserActivity() }} placeholder="Type a message" autoComplete="off" maxLength={600} enterKeyHint="send" />
            <button type="submit" className="btn" disabled={!draft.trim()}>Send</button>
          </form>
        )}

        {!agreed && (phase === 'ready') && (
          <div className="talk-terms">
            {TERMS.map((t) => <p key={t}>{t}</p>)}
            <p><a href="/privacy.html" target="_blank" rel="noopener">Read the privacy notice</a></p>
          </div>
        )}

        <div className="talk-controls">
          {(phase === 'ready' || phase === 'ended' || phase === 'problem') && (
            <>
              {!(phase === 'problem' && problem === 'unsupported') && (
                <button type="button" className="btn btn--primary talk-start" onClick={() => void start(phase === 'problem' ? kind : 'voice')}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" /></svg>
                  {phase === 'problem' ? (problem === 'dropped' ? 'Reconnect' : 'Try again') : agreed ? (phase === 'ended' ? 'Start a new conversation' : 'Start conversation') : 'Agree and start talking'}
                </button>
              )}
              <button type="button" className="btn" onClick={() => void start('text')}>{agreed ? 'Type instead' : 'Agree and type instead'}</button>
              {phase !== 'ready' && <button type="button" className="talk-link" onClick={onClose}>Close</button>}
            </>
          )}
          {(phase === 'mic' || phase === 'connecting') && <button type="button" className="btn" onClick={stop}>Cancel</button>}
          {live && (
            <>
              {kind === 'voice' && (
                <button type="button" className="btn" aria-pressed={isMuted} onClick={() => setMuted(!isMuted)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />{isMuted && <path d="M4 4l16 16" />}</svg>
                  {isMuted ? 'Unmute' : 'Mute'}
                </button>
              )}
              <button type="button" className="btn talk-end" onClick={stop}>End conversation</button>
            </>
          )}
        </div>
        <p className="talk-fine">An AI assistant, not a person. Voice technology and processing by ElevenLabs; conversations may be recorded. Please don’t share sensitive information.</p>
      </div>
    </div>
  )
}

export default function Console({ agentKey, onClose }: { agentKey: AgentKey; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = dialog.current!
    if (!d.open) d.showModal()
    document.documentElement.classList.add('talk-open')
    return () => document.documentElement.classList.remove('talk-open')
  }, [])
  return (
    <dialog ref={dialog} className="talk-dialog" aria-labelledby="talk-title" onCancel={(e) => { e.preventDefault(); onClose() }}>
      <ConversationProvider key={agentKey}>
        <Session agentKey={agentKey} onClose={onClose} />
      </ConversationProvider>
    </dialog>
  )
}
