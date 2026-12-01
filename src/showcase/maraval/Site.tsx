/** Maraval: an invented house of rare cars. Four views over one live studio. */
import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { DemoBar, DemoForm, Safe3D, has3D, useResting, useView } from '../shared/demo'
import type { Angle, Car, Look } from './Studio'
import './maraval.css'

const Studio = lazy(() => import('./Studio'))

const VIEWS = ['showroom', 'collection', 'atelier', 'reserve'] as const
const TITLES: Record<(typeof VIEWS)[number], string> = { showroom: 'Showroom', collection: 'Collection', atelier: 'Atelier', reserve: 'Reserve' }

const CARS: { id: Car; name: string; kind: string; line: string; facts: [string, string][] }[] = [
  { id: 'corsa', name: 'Corsa', kind: 'Mid-engine coupe', line: 'Low, taut and fixed-roofed. The one drawn for a clear mountain road.', facts: [['Seats', 'Two'], ['Roof', 'Fixed'], ['Character', 'Precise']] },
  { id: 'aperta', name: 'Aperta', kind: 'Open spyder', line: 'No roof, a low screen and twin fairings. For the evening, with the sea beside you.', facts: [['Seats', 'Two'], ['Roof', 'None'], ['Character', 'Unfiltered']] },
  { id: 'meridian', name: 'Meridian', kind: 'Grand tourer', line: 'Longer and taller, with a fastback line. Built to cross a country in comfort.', facts: [['Seats', 'Two and luggage'], ['Roof', 'Fastback'], ['Character', 'Composed']] },
]
const PAINTS: [string, string][] = [['Rosso Maraval', '#8c0d08'], ['Midnight', '#0b1c45'], ['Glacier', '#d5d9de'], ['Obsidian', '#0a0a0c'], ['Verde Bosco', '#0c3527'], ['Solar', '#d58a04']]
const CALIPERS: [string, string][] = [['Amber', '#e07a05'], ['Red', '#b5120b'], ['Silver', '#b9bec6']]
const RIMS: [string, string][] = [['Gunmetal', '#2b2c30'], ['Bright', '#b7bbc2'], ['Bronze', '#7a5a34']]
const ANGLES: [Angle, string][] = [['hero', 'Three quarter'], ['front', 'Front'], ['side', 'Profile'], ['wheel', 'Wheel'], ['rear', 'Rear'], ['above', 'Above']]

/** Headlines rise letter by letter. */
function Rise({ text }: { text: string }) {
  let n = 0
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="rise">
        {text.split(' ').map((word, w) => (
          <span key={w} className="rise-word">{[...word].map((c) => <i key={n} style={{ '--i': n++ } as React.CSSProperties}>{c}</i>)}</span>
        ))}
      </span>
    </>
  )
}

export function Site() {
  const [view, go] = useView(VIEWS)
  const [car, setCar] = useState<Car>('corsa')
  const [paint, setPaint] = useState(PAINTS[0]![1])
  const [caliper, setCaliper] = useState(CALIPERS[0]![1])
  const [rim, setRim] = useState(RIMS[0]![1])
  const [lamps, setLamps] = useState(true)
  const [angle, setAngle] = useState<Angle>('hero')
  const [ready, setReady] = useState(false)
  const [narrow, setNarrow] = useState(() => window.innerWidth < 800)
  const resting = useResting()
  const chosen = CARS.find((c) => c.id === car)!
  const onReady = useCallback(() => setReady(true), [])

  useEffect(() => {
    const size = () => setNarrow(window.innerWidth < 800)
    window.addEventListener('resize', size)
    return () => window.removeEventListener('resize', size)
  }, [])
  useEffect(() => { setAngle(view === 'atelier' ? 'side' : view === 'reserve' ? 'rear' : 'hero') }, [view])

  const look = useRef<Look>({ car, paint, caliper, rim, lamps, angle, shift: [0, 0] })
  const shift: Record<(typeof VIEWS)[number], [number, number]> = narrow
    ? { showroom: [0, 0.015], collection: [0, 0.2], atelier: [0, 0.2], reserve: [0, 0.28] }
    : { showroom: [0, 0.05], collection: [0.18, 0], atelier: [0, 0.08], reserve: [-0.22, 0] }
  look.current = { car, paint, caliper, rim, lamps, angle, shift: shift[view] }

  const step = (d: number) => setCar(CARS[(CARS.findIndex((c) => c.id === car) + d + CARS.length) % CARS.length]!.id)

  return (
    <div className={`mv mv--${view}`}>
      <header className="mv-head">
        <button type="button" className="mv-brand" onClick={() => go('showroom')}>Maraval</button>
        <nav aria-label="Maraval">
          {VIEWS.map((v) => <button key={v} type="button" aria-current={v === view ? 'page' : undefined} onClick={() => go(v)}>{TITLES[v]}</button>)}
        </nav>
      </header>

      <div className={`mv-stage${ready ? ' is-ready' : ''}`}>
        <img src="/images/showcase/maraval.webp" alt="" />
        {has3D && (
          <Safe3D fallback={null}>
            <Suspense fallback={null}>
              <Studio look={look} active={!resting} onReady={onReady} />
            </Suspense>
          </Safe3D>
        )}
        {has3D && !ready && <p className="studio-loading" role="status">Lighting the studio</p>}
      </div>

      <main key={view} className="mv-view">
        {view === 'showroom' && (
          <section className="mv-show" aria-labelledby="mv-h">
            <div className="mv-title">
              <h1 id="mv-h"><Rise text="Drive something rare" /></h1>
              <p>{chosen.name}. {chosen.kind}.</p>
            </div>
            <div className="mv-deck">
              <div className="mv-cars" role="group" aria-label="Choose a car">
                <button type="button" className="mv-arrow" onClick={() => step(-1)} aria-label="Previous car">‹</button>
                {CARS.map((c) => <button key={c.id} type="button" aria-pressed={c.id === car} onClick={() => setCar(c.id)}><strong>{c.name}</strong><span>{c.kind}</span></button>)}
                <button type="button" className="mv-arrow" onClick={() => step(1)} aria-label="Next car">›</button>
              </div>
              <div className="mv-angles" role="group" aria-label="Camera angle">
                {ANGLES.map(([a, name]) => <button key={a} type="button" aria-pressed={a === angle} onClick={() => setAngle(a)}>{name}</button>)}
                <button type="button" aria-pressed={lamps} onClick={() => setLamps(!lamps)}>Lights</button>
              </div>
              <p className="mv-hint">Drag the car to turn it.</p>
            </div>
          </section>
        )}

        {view === 'collection' && (
          <section className="mv-panel" aria-labelledby="mv-h">
            <h1 id="mv-h"><Rise text="The collection" /></h1>
            <ul className="mv-list">
              {CARS.map((c) => (
                <li key={c.id} className={c.id === car ? 'is-on' : undefined}>
                  <button type="button" aria-pressed={c.id === car} onClick={() => { setCar(c.id); setAngle('hero') }}><strong>{c.name}</strong><span>{c.kind}</span></button>
                  {c.id === car && (
                    <div className="mv-more">
                      <p>{c.line}</p>
                      <dl>{c.facts.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
                      <div className="mv-actions">
                        <button type="button" className="mv-solid" onClick={() => go('reserve')}>Reserve the {c.name}</button>
                        <button type="button" onClick={() => go('atelier')}>Make it yours</button>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {view === 'atelier' && (
          <section className="mv-atelier" aria-labelledby="mv-h">
            <h1 id="mv-h"><Rise text="The atelier" /></h1>
            <div className="mv-options">
              {([['Paint', PAINTS, paint, setPaint], ['Calipers', CALIPERS, caliper, setCaliper], ['Wheels', RIMS, rim, setRim]] as const).map(([label, list, value, set]) => (
                <fieldset key={label}>
                  <legend>{label}: <strong>{list.find((x) => x[1] === value)![0]}</strong></legend>
                  <div>
                    {list.map(([name, colour]) => <button key={name} type="button" className="mv-swatch" style={{ '--c': colour } as React.CSSProperties} aria-pressed={colour === value} aria-label={name} title={name} onClick={() => { set(colour); setAngle(label === 'Paint' ? 'side' : 'wheel') }} />)}
                  </div>
                </fieldset>
              ))}
              <button type="button" className="mv-solid" onClick={() => go('reserve')}>Reserve this {chosen.name}</button>
            </div>
          </section>
        )}

        {view === 'reserve' && (
          <section className="mv-panel mv-reserve" aria-labelledby="mv-h">
            <h1 id="mv-h"><Rise text="Reserve a viewing" /></h1>
            <p>{chosen.name} in {PAINTS.find((p) => p[1] === paint)![0]}.</p>
            <DemoForm
              submit="Request the viewing" done="Viewing requested."
              fields={[
                { name: 'car', label: 'Car', type: 'select', options: CARS.map((c) => c.name), value: chosen.name, required: true },
                { name: 'date', label: 'Preferred day', type: 'date' },
                { name: 'name', label: 'Your name', required: true },
                { name: 'email', label: 'Email', type: 'email', required: true },
              ]}
              onValues={(v) => { const c = CARS.find((x) => x.name === v.car); if (c) setCar(c.id) }}
            />
          </section>
        )}
      </main>
      <DemoBar name="Maraval" />
    </div>
  )
}
