/** The same visit as a page: one rendered picture per room. For reduced motion, data saving and devices without 3D. */
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { END, at } from '@/atrium/chapters'
import { COLOR, ROOMS, type Action } from '@/content/rooms'
import { WEBSITE_RANGE } from '@/content/packages'
import { Btn, Footer, Header } from '@/components/Chrome'
import { Packages } from '@/components/Packages'
import { RequestForm } from '@/components/RequestForm'
import { Still } from '@/components/Still'
import { DEMOS } from '@/content/showcase'
import { canDrawPhone3D, decideTier } from '@/atrium/lib/capability'
import { Countdown } from '@/frontline/Hero'
import { speakWith } from '@/voice/store'

export default function StaticHome({ onShow3D }: { onShow3D: () => void }) {
  const [offer3D] = useState(() => window.matchMedia('(max-width: 760px)').matches && decideTier() === 'static' && canDrawPhone3D())
  const root = useRef<HTMLDivElement>(null)
  const [dock, setDock] = useState(false)

  useEffect(() => {
    // each room settles into place the first time it is reached
    const rooms = [...(root.current?.querySelectorAll('.visit') ?? [])]
    const reveal = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-seen'); reveal.unobserve(e.target) } }), { threshold: 0.25 })
    rooms.forEach((r) => reveal.observe(r))
    // the start button waits until the first room is passed, and steps aside at the form
    const first = root.current?.querySelector('.visit')
    const desk = root.current?.querySelector('#start')
    let past = false
    let atForm = false
    const watch = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.target === first) past = !e.isIntersecting
        else atForm = e.isIntersecting
      }
      setDock(past && !atForm)
    })
    if (first) watch.observe(first)
    if (desk) watch.observe(desk)
    // a link such as /#martian
    if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView()
    return () => { reveal.disconnect(); watch.disconnect() }
  }, [])

  const action = (a: Action, i: number) => a.talk
    ? <Btn key={a.label} primary={i === 0} onClick={() => speakWith(a.talk!)}>{a.label}</Btn>
    : <Btn key={a.label} primary={i === 0} href={a.href ?? `#${a.to}`}>{a.label}</Btn>

  return (
    <div className="home home--static" ref={root}>
      <Header />
      <main>
        {ROOMS.slice(0, at('packages')).map((r, i) => (
          <section key={r.id} id={r.id} className={`visit visit--${r.id}${i === 0 ? ' is-seen' : ''}`} style={{ '--accent': r.accent } as CSSProperties} aria-labelledby={`h-${r.id}`}>
            <div className="visit-picture"><Still id={r.id} eager={i === 0} /></div>
            <div className="visit-words">
              {i === 0 ? <h1 id={`h-${r.id}`}>{r.title}</h1> : <h2 id={`h-${r.id}`}>{r.title}</h2>}
              <p className="panel-text">{r.text}</p>
              {r.id === 'games' && <Countdown />}
              {r.id === 'websites' && (
                <div className="strip" role="list" aria-label="Demonstration websites">
                  {DEMOS.map((d) => <figure key={d.id} role="listitem"><a href={d.href}><img src={`/images/websites/${d.id}.webp`} alt={`${d.name}`} loading="lazy" width={760} height={475} /></a><figcaption>{d.short}: {d.kind}</figcaption></figure>)}
                </div>
              )}
              <div className="panel-actions">{r.actions.map(action)}{i === 0 && offer3D && <Btn onClick={onShow3D}>Show the 3D tour</Btn>}</div>
              {r.note && <p className="panel-note">{r.id === 'websites' ? 'Demonstration sites for invented businesses.' : r.note.replace('on the glass', 'in the picture')}</p>}
            </div>
          </section>
        ))}
        <section id="packages" className="visit-plans" style={{ '--accent': COLOR.champagne } as CSSProperties} aria-labelledby="h-packages">
          <h2 id="h-packages">{ROOMS[at('packages')]!.title}</h2>
          <p className="panel-text">Websites are typically {WEBSITE_RANGE}, depending on scope. Monthly packages cover what comes after launch.</p>
          <Packages />
          <div className="panel-actions"><Btn href="/pricing.html">Compare packages</Btn></div>
        </section>
        <section id="start" className="desk" aria-labelledby="h-start">
          <div className="visit-picture"><Still id="start" /></div>
          <div className="desk-card">
            <h2 id="h-start">{ROOMS[END]!.title}</h2>
            <p>{ROOMS[END]!.text}</p>
            <RequestForm />
          </div>
        </section>
      </main>
      <Footer />
      <div className={`dock${dock ? ' is-on' : ''}`}>
        <a className="btn btn--primary" href="#start" tabIndex={dock ? 0 : -1}>Start your project</a>
      </div>
    </div>
  )
}
