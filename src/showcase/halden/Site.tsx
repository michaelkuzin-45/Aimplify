/** Halden Studio: an invented architecture practice. Quiet pages around a model you can handle. */
import { Suspense, lazy, useCallback, useRef, useState } from 'react'
import { DemoBar, DemoForm, Safe3D, has3D, useOnScreen, useResting } from '../shared/demo'
import type { Scheme, Study } from './Model'
import './halden.css'

const Model = lazy(() => import('./Model'))

const SCHEMES: { id: Scheme; name: string; kind: string; line: string; floors: string[] }[] = [
  { id: 'courtyard', name: 'The Courtyard House', kind: 'Two storeys around a pool', line: 'Two wings fold round still water, so every main room looks inward and the street stays behind a timber wall.', floors: ['Living, kitchen and the garden wing', 'Bedrooms above the long side', 'Deep roofs to shade the glass'] },
  { id: 'ridge', name: 'Ridge House', kind: 'Stacked on a slope', line: 'Three volumes step across a stone base. The long middle floor reaches out toward the view.', floors: ['Entry and workshop in the base', 'One long room for living', 'A quiet floor at the top', 'A roof that overhangs the south side'] },
  { id: 'water', name: 'Lake Rooms', kind: 'Single storey over water', line: 'Two pavilions on a timber deck, joined only by the walk between them.', floors: ['Two pavilions on one deck', 'Wide roofs that lift the eye to the water'] },
]

const STEPS: [string, string][] = [
  ['A first conversation', 'We listen to how you live, and walk the site with you.'],
  ['Studies', 'Models like the one above, tested against the sun and the view.'],
  ['Drawings and permits', 'The scheme is developed, priced and submitted.'],
  ['Building', 'Regular site visits until the keys are yours.'],
]

const clock = (h: number) => `${((Math.floor(h) + 11) % 12) + 1}:${String(Math.round((h % 1) * 60)).padStart(2, '0')} ${h >= 12 ? 'pm' : 'am'}`

export function Site() {
  const [scheme, setScheme] = useState<Scheme>('courtyard')
  const [hour, setHour] = useState(15.5)
  const [open, setOpen] = useState(false)
  const [ready, setReady] = useState(false)
  const [menu, setMenu] = useState(false)
  const stage = useRef<HTMLDivElement>(null)
  const seen = useOnScreen(stage)
  const resting = useResting()
  const study = useRef<Study>({ scheme, hour, lift: 0 })
  study.current = { scheme, hour, lift: open ? 1 : 0 }
  const chosen = SCHEMES.find((s) => s.id === scheme)!
  const onReady = useCallback(() => setReady(true), [])
  const links: [string, string][] = [['model', 'The model'], ['approach', 'Approach'], ['enquire', 'Enquire']]

  return (
    <div className="h">
      <header className="h-head">
        <a className="h-brand" href="#top">Halden Studio</a>
        <button type="button" className="h-menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? 'Close' : 'Menu'}</button>
        <nav aria-label="Halden Studio" className={menu ? 'is-open' : undefined}>
          {links.map(([id, name]) => <a key={id} href={`#${id}`} onClick={() => setMenu(false)}>{name}</a>)}
        </nav>
      </header>

      <main id="top">
        <section className="h-hero" aria-labelledby="h-h">
          <h1 id="h-h">Houses drawn around the light.</h1>
          <p>Halden designs homes by studying where the sun falls, hour by hour, before a single wall is fixed.</p>
        </section>

        <section id="model" className="h-model" aria-label="Study models">
          <div className="h-schemes" role="group" aria-label="Choose a project">
            {SCHEMES.map((s) => <button key={s.id} type="button" aria-pressed={s.id === scheme} onClick={() => setScheme(s.id)}><strong>{s.name}</strong><span>{s.kind}</span></button>)}
          </div>
          <div className="h-stage" ref={stage}>
            {has3D ? (
              <Safe3D fallback={<img src="/images/showcase/halden.webp" alt="A model of a house beside a pool" />}>
                <Suspense fallback={null}><Model study={study} active={seen && !resting} onReady={onReady} /></Suspense>
              </Safe3D>
            ) : <img src="/images/showcase/halden.webp" alt="A model of a house beside a pool" />}
            {has3D && !ready && <p className="h-wait" role="status">Setting out the model</p>}
          </div>
          <div className="h-tools">
            <label className="h-sun">
              <span>Sun at <strong>{clock(hour)}</strong></span>
              <input type="range" min="6" max="20" step="0.25" value={hour} onChange={(e) => setHour(Number(e.target.value))} aria-valuetext={clock(hour)} />
            </label>
            <button type="button" className="h-open" aria-pressed={open} onClick={() => setOpen(!open)}>{open ? 'Close the house' : 'Open floor by floor'}</button>
          </div>
          <div className="h-about" key={scheme}>
            <div>
              <h2>{chosen.name}</h2>
              <p>{chosen.line}</p>
            </div>
            <ol>
              {chosen.floors.map((f, i) => <li key={f}><span>{i === chosen.floors.length - 1 ? 'Roof' : i === 0 ? 'Ground' : i === 1 ? 'First' : 'Second'}</span>{f}</li>)}
            </ol>
          </div>
          <p className="h-note">An imagined project, made for this demonstration. Sun positions are illustrative.</p>
        </section>

        <section id="approach" className="h-approach" aria-labelledby="h-a">
          <h2 id="h-a">How a house gets made</h2>
          <ol>
            {STEPS.map(([name, line], i) => <li key={name}><b>{i + 1}</b><h3>{name}</h3><p>{line}</p></li>)}
          </ol>
        </section>

        <section id="enquire" className="h-enquire" aria-labelledby="h-e">
          <div>
            <h2 id="h-e">Tell us about your site</h2>
            <p>A few lines are enough to start.</p>
          </div>
          <DemoForm submit="Send the enquiry" done="Enquiry received." fields={[
            { name: 'name', label: 'Your name', required: true },
            { name: 'email', label: 'Email', type: 'email', required: true },
            { name: 'kind', label: 'What are you planning', type: 'select', options: ['A new house', 'An extension', 'A renovation', 'Not sure yet'], required: true },
            { name: 'start', label: 'When', type: 'select', options: ['This year', 'Next year', 'Later'] },
            { name: 'like', label: 'Which study speaks to you', type: 'select', options: SCHEMES.map((s) => s.name), value: chosen.name },
            { name: 'note', label: 'About the site', type: 'textarea' },
          ]} />
        </section>
      </main>
      <footer className="h-foot"><p>Halden Studio is an invented practice, shown as an AimPlify website demonstration.</p></footer>
      <DemoBar name="Halden Studio" />
    </div>
  )
}
