/** The frame of an inner page: a window onto its room, its words, then the practical part. */
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import type { ChapterId } from '@/atrium/chapters'
import { Btn, Footer, Header } from '@/components/Chrome'
import { RoomView } from '@/components/RoomView'

export function Page({ accent, children }: { accent: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  // a link to a part of the page lands there once the page has been drawn
  useEffect(() => {
    if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView()
  }, [])
  return (
    <div className="page" style={{ '--accent': accent } as CSSProperties} ref={root}>
      <Header />
      <main>{children}</main>
      <Footer />
    </div>
  )
}

export function Hero({ room, title, text, note, children }: { room: ChapterId; title: ReactNode; text: ReactNode; note?: string; children: ReactNode }) {
  return (
    <section className={`hero hero--${room}`}>
      <RoomView room={room} />
      <div className="hero-words">
        <h1>{title}</h1>
        <p className="panel-text">{text}</p>
        <div className="panel-actions">{children}</div>
        {note && <p className="panel-note">{note}</p>}
      </div>
    </section>
  )
}

export function Band({ id, title, intro, children, wide }: { id?: string; title: string; intro?: ReactNode; children?: ReactNode; wide?: boolean }) {
  return (
    <section id={id} className={`band${wide ? ' band--wide' : ''}`}>
      <div className="band-head">
        <h2>{title}</h2>
        {intro && <p>{intro}</p>}
      </div>
      {children}
    </section>
  )
}

/** What is included, as a ruled list: the name of the thing, then what it does. */
export function Facts({ items }: { items: [string, string][] }) {
  return (
    <dl className="facts">
      {items.map(([t, d]) => (
        <div key={t}>
          <dt>{t}</dt>
          <dd>{d}</dd>
        </div>
      ))}
    </dl>
  )
}

/** A true sequence, so it is numbered. */
export function Steps({ items }: { items: [string, string][] }) {
  return (
    <ol className="steps">
      {items.map(([t, d]) => (
        <li key={t}>
          <h3>{t}</h3>
          <p>{d}</p>
        </li>
      ))}
    </ol>
  )
}

export function Close({ title, text, href, label, second }: { title: string; text: string; href: string; label: string; second?: { label: string; href: string } }) {
  return (
    <section className="close">
      <h2>{title}</h2>
      <p>{text}</p>
      <div className="panel-actions">
        <Btn primary href={href}>{label}</Btn>
        {second && <Btn href={second.href}>{second.label}</Btn>}
      </div>
    </section>
  )
}
