/**
 * The phone's own way into the portfolio: a tall gallery swiped through one exhibition at a time (side by side when the
 * phone is turned), each with its own room, word and manner. Pictures only, so it opens quickly on any phone; the 3D
 * rooftop walk is offered to those whose phone can draw it.
 */
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { Btn } from '@/components/Chrome'
import { Still } from '@/components/Still'
import { PROJECTS, projectPath, type ProjectId } from '@/content/projects'
import type { Go } from './CaseStudy'

const CHOICE = 'aimplify-pf-3d'
export const chose3d = (set?: boolean) => {
  try {
    if (set !== undefined) sessionStorage.setItem(CHOICE, set ? '1' : '0')
    return sessionStorage.getItem(CHOICE) === '1'
  } catch { return false }
}

export function MobileHall({ go, offer3d }: { go: Go; offer3d: boolean }) {
  const [going, setGoing] = useState<ProjectId | null>(null)
  const list = useRef<HTMLOListElement>(null)
  const [at, setAt] = useState(0)
  useEffect(() => {
    const cards = [...(list.current?.children ?? [])]
    const watch = new IntersectionObserver((entries) => {
      for (const e of entries) {
        e.target.classList.toggle('is-here', e.isIntersecting)
        if (e.isIntersecting) setAt(cards.indexOf(e.target))
      }
    }, { threshold: 0.55 })
    cards.forEach((c) => watch.observe(c))
    return () => watch.disconnect()
  }, [])
  const enter = (id: ProjectId, e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.button !== 0) return
    e.preventDefault()
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setGoing(id)
    const event = { ...e, preventDefault() {}, button: 0 } as MouseEvent
    window.setTimeout(() => { setGoing(null); go(id, event) }, calm ? 0 : 520)
  }
  return (
    <section className={`mh${going ? ' is-going' : ''}`} aria-labelledby="mh-h">
      <div className="mh-top">
        <Still id="projects/terrace" eager />
        <div>
          <h1 id="mh-h">Past projects</h1>
          <p>Two client websites and two concepts of ours. Swipe through the exhibitions.</p>
          <div className="pf-actions">
            {offer3d && <button type="button" className="btn" onClick={() => { chose3d(true); window.location.assign(projectPath()) }}>Walk the rooftop in 3D</button>}
            <Btn href="/">Return to hotel</Btn>
          </div>
        </div>
      </div>
      <ol className="mh-list" ref={list}>
        {PROJECTS.map((p) => (
          <li key={p.id} className={`mh-card mh-card--${p.id}${going === p.id ? ' is-chosen' : ''}`} style={{ '--accent': p.accent } as CSSProperties}>
            <Still id={`projects/${p.id}`} />
            <p className="mh-word" aria-hidden="true">{p.word}</p>
            <img className="mh-hand" src={p.id === 'exotics' ? '/images/projects/exotics/car-hero.webp' : p.phone[0]![1]} alt="" width="390" height="844" loading="lazy" decoding="async" />
            <div className="mh-words">
              <p className="pf-industry">{p.industry}</p>
              <h2>{p.name}</h2>
              <p>{p.opening}</p>
              <a className="btn btn--primary" href={projectPath(p.id)} onClick={(e) => enter(p.id, e)}>Enter<span className="sr-only">: {p.name}</span></a>
            </div>
          </li>
        ))}
      </ol>
      <p className="mh-count" aria-hidden="true">{PROJECTS.map((p, i) => <i key={p.id} className={i === at ? 'is-on' : ''} />)}</p>
    </section>
  )
}
