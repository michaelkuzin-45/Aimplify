/**
 * Past projects: the hotel's upper floor and rooftop, three doorways, and a room and case study for each client.
 * /projects and /projects/<client> are real pages; once here, moving between them keeps the same building loaded.
 * All words and links are ordinary HTML: the 3D is drawn behind them where the device can, and pictures where not.
 */
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { canDrawPhone3D, decideTier, isPhone, type LiveTier } from '@/atrium/lib/capability'
import { MobileHall, chose3d } from './MobileHall'
import { Btn, Footer, Header } from '@/components/Chrome'
import { Still } from '@/components/Still'
import { PROJECTS, projectById, projectPath, type ProjectId } from '@/content/projects'
import { CaseStudy, ProjectList, Visit, type Go } from './CaseStudy'
import { newControl } from './control'
import '@fontsource-variable/cormorant-garamond'
import '@fontsource-variable/cormorant-garamond/wght-italic.css'
import '@fontsource-variable/jost'
import '@fontsource/barlow/400.css'
import '@fontsource/barlow/500.css'
import '@fontsource/barlow-condensed/600.css'
import '@fontsource/barlow-condensed/700.css'
import '@fontsource-variable/unbounded'
import '@/styles/exhibits.css'
import { DOORS_STOP, STOPS, VIEWS, type View } from './route'

const Stage = lazy(() => import('./Stage'))
type Place = 'roof' | ProjectId

const placeOf = (path: string): Place => projectById(path.replace(/\/$/, '').replace(/\.html$/, '').split('/')[2] ?? '')?.id ?? 'roof'
const TITLE = (place: Place) => (place === 'roof' ? 'Past projects and case studies | AimPlify' : projectById(place)!.kind === 'concept' ? `${projectById(place)!.name}: an AimPlify demonstration` : `${projectById(place)!.name} website case study | AimPlify`)

export function ProjectsPage() {
  const [tier] = useState(decideTier)
  const [failed, setFailed] = useState(false)
  // a phone starts with its own gallery of pictures; the 3D walk is there for those who ask for it
  const [phone] = useState(() => isPhone() && !chose3d() && !new URLSearchParams(window.location.search).has('tier'))
  const live = tier !== 'static' && !failed && !phone
  const [place, setPlace] = useState<Place>(() => placeOf(window.location.pathname))
  const [ready, setReady] = useState(false)
  // the picture is only for the first wait; moving between places happens in the dark
  const [opened, setOpened] = useState(false)
  const [arriving, setArriving] = useState(true)
  const [stop, setStop] = useState(0)
  const [door, setDoor] = useState(-1)
  const [going, setGoing] = useState(-1)
  const [view, setView] = useState<View>('rest')
  const [leaving, setLeaving] = useState(false)
  const [seen, setSeen] = useState(true)
  const control = useRef(newControl(place))
  const fade = useRef<HTMLDivElement>(null)
  const walk = useRef<HTMLDivElement>(null)
  const project = place === 'roof' ? undefined : projectById(place)
  const timers = useRef<number[]>([])
  const later = (f: () => void, ms: number) => timers.current.push(window.setTimeout(f, ms))
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  /** How far down the page a stop of the walk lies. */
  const depth = (i: number) => {
    const box = walk.current
    if (!box) return 0
    return box.offsetTop + ((box.offsetHeight - window.innerHeight) * i) / (STOPS.length - 1)
  }
  const jumpScroll = (y: number) => window.scrollTo({ top: y, behavior: 'instant' })

  /** Puts the page and the camera in a place. */
  const show = useCallback((next: Place, options: { arrive?: boolean; stop?: number } = {}) => {
    const c = control.current
    const arrive = options.arrive ?? next !== 'roof'
    const at = options.stop ?? 0
    c.place = next
    c.stop = at
    c.jump = true
    c.arriving = arrive
    c.going = -1
    c.lookingAt = -1
    c.view = 'rest'
    c.ready = false
    c.replay++
    setPlace(next)
    setReady(false)
    setArriving(arrive)
    setDoor(-1)
    setGoing(-1)
    setView('rest')
    setLeaving(false)
    setStop(at)
    document.title = TITLE(next)
    requestAnimationFrame(() => requestAnimationFrame(() => jumpScroll(next === 'roof' && at ? depth(at) : 0)))
  }, [])

  const push = (next: Place) => window.history.pushState(null, '', projectPath(next === 'roof' ? undefined : next))

  useEffect(() => {
    const pop = () => {
      const next = placeOf(window.location.pathname)
      if (next !== control.current.place) show(next, { arrive: next !== 'roof', stop: next === 'roof' ? DOORS_STOP : 0 })
    }
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  }, [show])

  const chooseView = useCallback((v: View) => {
    if (control.current.arriving) return
    control.current.view = v
    setView(v)
    setLeaving(false)
  }, [])

  /** The journey in is over, whether it played out or was skipped. */
  const arrived = useCallback(() => {
    const c = control.current
    if (!c.arriving) return
    c.arriving = false
    setArriving(false)
    if (c.place === 'roof') {
      c.stop = DOORS_STOP
      setStop(DOORS_STOP)
      jumpScroll(depth(DOORS_STOP))
    }
  }, [])
  const skip = () => {
    control.current.jump = true
    arrived()
  }

  // scrolling walks; a visitor who scrolls during the opening journey takes over from it
  useEffect(() => {
    if (!live || place !== 'roof') return
    let frame = 0
    const read = () => {
      frame = 0
      const box = walk.current
      if (!box || control.current.arriving || control.current.going >= 0) return
      const span = box.offsetHeight - window.innerHeight
      const u = Math.min(1, Math.max(0, (window.scrollY - box.offsetTop) / span)) * (STOPS.length - 1)
      // each stop holds a little before the walk moves on
      const i = Math.floor(u)
      const f = Math.min(1, Math.max(0, (u - i - 0.18) / 0.64))
      control.current.stop = i + f * f * (3 - 2 * f)
      setStop(Math.round(u))
    }
    const scroll = () => { if (!frame) frame = requestAnimationFrame(read) }
    const take = () => {
      if (!control.current.arriving || !control.current.ready) return
      control.current.arriving = false
      setArriving(false)
      read()
    }
    window.addEventListener('scroll', scroll, { passive: true })
    window.addEventListener('wheel', take, { passive: true })
    window.addEventListener('touchmove', take, { passive: true })
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', scroll); window.removeEventListener('wheel', take); window.removeEventListener('touchmove', take) }
  }, [live, place])

  useEffect(() => {
    if (!live) return
    const box = document.querySelector('.pf-walk, .pf-room')
    if (!box) return
    const watch = new IntersectionObserver(([e]) => setSeen(e!.isIntersecting))
    watch.observe(box)
    return () => watch.disconnect()
  }, [live, place])

  // a stage that never arrives gives way to the pictures
  useEffect(() => {
    if (!live || ready) return
    const t = window.setTimeout(() => setFailed(true), 60000)
    return () => window.clearTimeout(t)
  }, [live, ready, place])

  const travel = (i: number) => {
    if (control.current.arriving) skip()
    window.scrollTo({ top: depth(i), behavior: 'smooth' })
  }

  /** Choosing a project from the rooftop: stand before the doors, then through its door and into its room. */
  const enter = (i: number) => {
    const c = control.current
    if (c.going >= 0) return
    const id = PROJECTS[i]!.id
    void import('./Stage').then((m) => m.preload(id, tier as LiveTier))
    const set = () => {
      c.going = i
      c.lookingAt = i
      setGoing(i)
      setDoor(i)
    }
    if (c.arriving || Math.abs(c.stop - DOORS_STOP) > 0.15) {
      // from elsewhere on the walk: a short darkness, and stand before the doors
      c.arriving = false
      c.stop = DOORS_STOP
      c.jump = true
      c.replay++
      setArriving(false)
      setStop(DOORS_STOP)
      jumpScroll(depth(DOORS_STOP))
      later(set, 750)
    } else set()
  }
  const throughDoor = useCallback((i: number) => {
    const id = PROJECTS[i]!.id
    push(id)
    show(id)
  }, [show])

  const go: Go = (to, e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    const next: Place = to ?? 'roof'
    if (live && place === 'roof' && to) {
      jumpScroll(depth(Math.round(control.current.stop)))
      enter(PROJECTS.findIndex((p) => p.id === to))
      return
    }
    push(next)
    show(next, { stop: next === 'roof' ? DOORS_STOP : 0 })
    if (!live) jumpScroll(0)
  }

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (control.current.arriving) skip()
      else if (leaving) setLeaving(false)
      else if (place !== 'roof' && view !== 'rest') chooseView('rest')
      else if (place === 'roof') { setDoor(-1); control.current.lookingAt = -1 }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  const select = (i: number) => {
    setDoor(i)
    control.current.lookingAt = i
  }
  const onDoor = useCallback((i: number, how: 'over' | 'out' | 'pick') => {
    if (control.current.going >= 0) return
    if (how === 'out') {
      // the card stays while the pointer goes to it
      control.current.lookingAt = -1
      return
    }
    control.current.lookingAt = i
    setDoor(i)
  }, [])
  const onReady = useCallback((where: string) => {
    if (where !== control.current.place) return
    control.current.ready = true
    setReady(true)
    setOpened(true)
  }, [])
  const onFail = useCallback(() => setFailed(true), [])

  const stage = useMemo(() => live && (
    <Suspense fallback={null}>
      <Stage tier={tier as LiveTier} place={place} control={control} fade={fade} active={seen} onReady={onReady} onFail={onFail} onArrived={arrived} onThrough={throughDoor} onDoor={onDoor} onView={chooseView} />
    </Suspense>
  ), [live, tier, place, seen, onReady, onFail, arrived, throughDoor, onDoor, chooseView])

  const card = door >= 0 && going < 0 ? PROJECTS[door] : undefined

  return (
    <div className={`pf${live ? ' pf--live' : ''}${ready ? ' is-ready' : ''}${project ? ` pf--${project.id}` : ''}`} style={{ '--accent': project?.accent ?? '#d9bd8c' } as CSSProperties}>
      <Header />
      <main>
        {/* One frame holds the canvas for the rooftop and every room, so walking through a door never rebuilds it */}
        {(live || project) && (
          <div className={project ? 'pf-room' : `pf-walk${going >= 0 ? ' is-passing' : ''}`} ref={walk} style={project ? undefined : { height: `${STOPS.length * 78}svh` }} role={project ? 'region' : undefined} aria-labelledby={project ? 'room-h' : undefined}>
            <div className="pf-view">
              {stage}
              {live && <div className="pf-fade" ref={fade} />}
              {(!live || !opened) && <Still id={project ? `projects/${project.id}` : 'projects/terrace'} eager />}
              {live && !ready && <p className="pf-loading" role="status">{project ? 'Opening the room' : 'Taking you upstairs'}</p>}
              {!project ? (
                <>
              <div className={`pf-title${arriving || stop > 0 ? ' is-small' : ''}`}>
                <h1>Past projects</h1>
                <p>Two client websites and two concepts of ours, each in its own room off our rooftop. The hotel is a concept; the skyline is a photograph used as a backdrop.</p>
              </div>
              <nav className="pf-menu" aria-label="Projects">
                {PROJECTS.map((p, i) => (
                  <button key={p.id} type="button" aria-pressed={door === i} style={{ '--accent': p.accent } as CSSProperties}
                    onClick={() => { select(i); if (!arriving && stop !== DOORS_STOP) travel(DOORS_STOP) }}
                    onFocus={() => select(i)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') select(i) }}>
                    {p.name}
                  </button>
                ))}
              </nav>
              {card && (
                <div className="pf-card" style={{ '--accent': card.accent } as CSSProperties} role="group" aria-label={card.name}>
                  <button type="button" className="pf-close" aria-label="Close" onClick={() => { setDoor(-1); control.current.lookingAt = -1 }}>×</button>
                  <p className="pf-industry">{card.industry}</p>
                  <h2>{card.name}</h2>
                  <p>{card.intro}</p>
                  <div className="pf-actions">
                    <button type="button" className="btn btn--primary" onClick={() => enter(door)}>View project</button>
                    <a className="pf-live" href={projectPath(card.id)}>Read as a page</a>
                  </div>
                </div>
              )}
              {going >= 0 && <p className="sr-only" role="status">Entering {PROJECTS[going]!.name}</p>}
              <div className="pf-bar">
                <div className="pf-stops" role="group" aria-label="Places on the rooftop">
                  {STOPS.map((s, i) => <button key={s.id} type="button" aria-current={!arriving && stop === i ? 'step' : undefined} onClick={() => travel(i)}>{s.name}</button>)}
                </div>
                <div className="pf-ways">
                  {arriving && ready ? <button type="button" onClick={skip}>Skip animation</button>
                    : <button type="button" onClick={() => { control.current.arriving = true; control.current.replay++; setArriving(true); setDoor(-1); control.current.lookingAt = -1; jumpScroll(depth(0)) }}>Replay arrival</button>}
                  <a href="/">Return to hotel</a>
                </div>
              </div>
                </>
              ) : (
                <>
                <div className={`pf-heading${live && view !== 'rest' ? ' is-aside' : ''}`}>
                  <p className="pf-industry">{project.industry}</p>
                  <h1 id="room-h">{project.name}</h1>
                  <p className="pf-intro">{project.intro}</p>
                  <div className="pf-actions">
                    {live && ready ? <button type="button" className="btn btn--primary" onClick={() => { if (arriving) skip(); chooseView('display'); control.current.view = 'display'; setView('display'); setLeaving(true) }}>{project.kind === 'concept' ? 'View the demonstration' : 'View live website'}</button> : <Visit project={project} />}
                    <Btn href="#case">{project.kind === 'concept' ? 'See the exhibition' : 'Read the case study'}</Btn>
                    {phone && canDrawPhone3D() && <button type="button" className="btn" onClick={() => { chose3d(true); window.location.reload() }}>See this room in 3D</button>}
                  </div>
                </div>
                {leaving && (
                  <div className="pf-portal" role="dialog" aria-label={`Visit ${project.host}`}>
                    <p>{project.kind === 'concept' ? 'This is our demonstration page.' : `This is ${project.name}’s own website.`} It opens in a new tab; this room stays open here.</p>
                    <div className="pf-actions">
                      <a className="btn btn--primary" href={project.live} target="_blank" rel="noopener noreferrer" onClick={() => later(() => setLeaving(false), 300)}>{project.kind === 'concept' ? 'Open the demonstration' : `Open ${project.host}`}</a>
                      <button type="button" className="btn" onClick={() => { setLeaving(false); chooseView('rest') }}>Stay in the room</button>
                    </div>
                  </div>
                )}
                <div className="pf-bar">
                  {live && (
                    <div className="pf-stops" role="group" aria-label="Views of the room">
                      {VIEWS.map((v) => <button key={v.id} type="button" disabled={arriving} aria-pressed={!arriving && view === v.id} onClick={() => chooseView(v.id)}>{v.name}</button>)}
                    </div>
                  )}
                  <div className="pf-ways">
                    {live && arriving && ready && <button type="button" onClick={skip}>Skip animation</button>}
                    <a href={projectPath()} onClick={(e) => go(undefined, e)}>Return to rooftop</a>
                    <a href="/">Return to hotel</a>
                  </div>
                </div>
                </>
              )}
            </div>
          </div>
        )}

        {!project && phone && <MobileHall go={go} offer3d={canDrawPhone3D()} />}

        {!project && !live && !phone && (
          <section className="pf-still" aria-labelledby="pf-h">
            <Still id="projects/terrace" eager />
            <div>
              <h1 id="pf-h">Past projects</h1>
              <p>Two client case studies and two concepts of ours. The hotel is a concept; the skyline is a photograph used as a backdrop.</p>
              <div className="pf-actions"><Btn primary href="#work">See the projects</Btn><Btn href="/">Return to hotel</Btn></div>
            </div>
          </section>
        )}

        {!project && !phone && (
          <section className="pf-work" id="work" aria-labelledby="work-h">
            <h2 id="work-h">The work</h2>
            <ProjectList go={go} />
          </section>
        )}

        {project && <CaseStudy key={project.id} project={project} go={go} />}
      </main>
      <Footer />
    </div>
  )
}
