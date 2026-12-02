/**
 * The pricing room's opening view. Three booths stand in the consultation suite; choosing one (a click on its screen or
 * seating in the room, or the plain buttons beneath) walks the camera to a seat in front of its screen, and the
 * package's details appear beside it. Everything the room does is also here as ordinary buttons and links, so the page
 * works with no 3D, with reduced motion and for a keyboard or a screen reader. The chosen booth is kept in the address
 * (#care) and for the visit, so it survives a reload and follows the visitor to the request form.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Btn } from '@/components/Chrome'
import { Compare } from '@/components/Compare'
import { SuiteView } from '@/components/SuiteView'
import { PLANS, WEBSITE_RANGE, type Plan } from '@/content/packages'

const KEY = 'aimplify-plan'

const fromHash = () => {
  const id = window.location.hash.replace('#', '')
  return PLANS.findIndex((p) => p.id === id)
}

/** The package a visitor chose earlier in the visit, so the request form can offer it again. */
export const rememberedPlan = () => {
  try { return sessionStorage.getItem(KEY) } catch { return null }
}

function useNarrow() {
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 760px)').matches)
  useEffect(() => {
    const q = window.matchMedia('(max-width: 760px)')
    const on = () => setNarrow(q.matches)
    q.addEventListener('change', on)
    return () => q.removeEventListener('change', on)
  }, [])
  return narrow
}

function Panel({ plan, headingRef }: { plan: Plan; headingRef: React.RefObject<HTMLHeadingElement | null> }) {
  const [compare, setCompare] = useState(false)
  const ask = `/start.html?plan=${plan.id}`
  return (
    <div className="booth-panel" key={plan.id} style={{ '--accent': plan.accent } as CSSProperties} role="region" aria-labelledby="booth-name">
      <h2 id="booth-name" ref={headingRef} tabIndex={-1}>{plan.name}</h2>
      <p className="suite-price"><strong>${plan.price}</strong>/month</p>
      <p className="suite-for">{plan.forWho}</p>
      <div className="panel-actions">
        <Btn primary href={ask}>Ask About {plan.name}</Btn>
        <button type="button" className="btn booth-compare" aria-expanded={compare} aria-controls="booth-compare" onClick={() => setCompare((c) => !c)}>{compare ? 'Hide comparison' : 'Compare packages'}</button>
      </div>
      <p className="panel-note">Asking sends an inquiry. Nothing is billed and no subscription starts.</p>
      {compare && <div id="booth-compare" className="booth-cmp"><Compare selected={plan.id} /></div>}
      <h3>What it includes</h3>
      <ul className="booth-list">{plan.details.map(([t, d]) => <li key={t}><strong>{t}</strong> {d}</li>)}</ul>
      <h3>Good to know</h3>
      <p className="booth-limits">{plan.limits}</p>
    </div>
  )
}

export function BoothHero() {
  const [seat, setSeat] = useState(fromHash)
  const [hover, setHover] = useState(-1)
  const narrow = useNarrow()
  const heading = useRef<HTMLHeadingElement>(null)
  const tabs = useRef<HTMLDivElement>(null)
  const was = useRef(seat)

  const choose = useCallback((i: number) => setSeat(i), [])
  const leave = useCallback(() => setSeat(-1), [])
  // the address and the visit's memory follow the chosen booth
  useEffect(() => {
    if (seat >= 0) {
      try { sessionStorage.setItem(KEY, PLANS[seat]!.id) } catch { /* a private window */ }
      if (window.location.hash !== `#${PLANS[seat]!.id}`) window.history.replaceState(window.history.state, '', `#${PLANS[seat]!.id}`)
    } else if (window.location.hash && PLANS.some((p) => `#${p.id}` === window.location.hash)) {
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    }
  }, [seat])
  // the browser's Back and a changed hash follow the room
  useEffect(() => {
    const moved = () => setSeat(fromHash())
    window.addEventListener('hashchange', moved)
    return () => window.removeEventListener('hashchange', moved)
  }, [])
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setSeat(-1) }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  // focus follows the move: the package's name on sitting down, the booth's button on returning
  useEffect(() => {
    if (seat >= 0 && was.current !== seat) heading.current?.focus({ preventScroll: true })
    if (seat < 0 && was.current >= 0) tabs.current?.querySelectorAll<HTMLElement>('button')[was.current]?.focus({ preventScroll: true })
    was.current = seat
  }, [seat])

  const plan = seat >= 0 ? PLANS[seat]! : null
  return (
    <section className={`hero hero--packages booth-hero${plan ? ' is-seated' : ''}`} style={plan ? ({ '--accent': plan.accent } as CSSProperties) : undefined} aria-labelledby="h-pricing">
      <SuiteView view={-1} seat={seat} hover={hover} onPick={choose} nudge={plan && !narrow ? 0.2 : 0} rise={plan ? 0 : 0.11} />
      <div className="hero-words booth-intro">
        <h1 id="h-pricing">Clear starting points.</h1>
        <p className="panel-text">A website project is typically {WEBSITE_RANGE}. A monthly package looks after it from there.</p>
        <p className="booth-hint">Choose a booth to sit down with a package.</p>
        <div className="panel-actions">
          <Btn primary href="#monthly">See monthly packages</Btn>
          <Btn href="#website">Website builds</Btn>
        </div>
      </div>
      {plan && (
        <>
          <button type="button" className="booth-back" onClick={leave}>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12 4 6 10l6 6" /></svg>
            Return to Showroom
          </button>
          <Panel plan={plan} headingRef={heading} />
        </>
      )}
      <div className="booth-tabs" ref={tabs} role="group" aria-label="Pricing booths">
        {PLANS.map((p, i) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={seat === i}
            style={{ '--accent': p.accent } as CSSProperties}
            onClick={() => choose(i)}
            onPointerEnter={() => setHover(i)}
            onPointerLeave={() => setHover(-1)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(-1)}
          >
            <span>{p.name}</span>
            <small>${p.price}/month</small>
          </button>
        ))}
      </div>
    </section>
  )
}
