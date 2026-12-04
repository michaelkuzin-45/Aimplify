/** The written work: every case study and the list of them, in ordinary HTML that needs no 3D. */
import { useState, type MouseEvent } from 'react'
import { Btn } from '@/components/Chrome'
import { PROJECTS, projectPath, type Project, type ProjectId } from '@/content/projects'
import { CallStory, Callouts, Opening, Reveal, Screens, Walk, Workflow } from './Exhibit'
import { Booking, Fleet, Viewing } from './Showroom'

export type Go = (to: ProjectId | undefined, e: MouseEvent) => void

export function Visit({ project, primary = true }: { project: Project; primary?: boolean }) {
  const concept = project.kind === 'concept'
  return (
    <a className={`btn${primary ? ' btn--primary' : ''}`} href={project.live} target="_blank" rel="noopener noreferrer">
      {concept ? 'Open the demonstration' : `View live website: ${project.host}`}<span className="sr-only"> (opens in a new tab)</span>
    </a>
  )
}

export function ProjectList({ go, except }: { go?: Go; except?: ProjectId }) {
  return (
    <ul className="pf-list">
      {PROJECTS.filter((p) => p.id !== except).map((p) => (
        <li key={p.id} style={{ '--accent': p.accent } as React.CSSProperties}>
          <a className="pf-cover" href={projectPath(p.id)} onClick={go && ((e) => go(p.id, e))} tabIndex={-1} aria-hidden="true">
            <img src={`/images/projects/${p.id}/cover.webp`} alt="" width="1600" height="1000" loading="lazy" decoding="async" />
          </a>
          <p className="pf-industry">{p.industry}</p>
          <h3>{p.name}</h3>
          <p>{p.intro}</p>
          <div className="pf-actions">
            <a className="btn btn--primary" href={projectPath(p.id)} onClick={go && ((e) => go(p.id, e))}>Case study<span className="sr-only">: {p.name}</span></a>
            <a className="pf-live" href={p.live} target="_blank" rel="noopener noreferrer">{p.kind === 'concept' ? 'Open the demonstration' : p.host}<span className="sr-only"> ({p.kind === 'concept' ? 'our demonstration page' : 'the live website'}, opens in a new tab)</span></a>
          </div>
        </li>
      ))}
    </ul>
  )
}

export function CaseStudy({ project: p, go }: { project: Project; go: Go }) {
  const concept = p.kind === 'concept'
  return (
    <article className={`pf-case ex ex--${p.id}`} id="case" aria-label={`${p.name}: ${concept ? 'demonstration' : 'case study'}`}>
      <Opening project={p} visit={<Visit project={p} primary={false} />} />

      <section className="pf-sec ex-intro">
        <h2>Project overview</h2>
        <Reveal>
          <p className="ex-big">{p.overview}</p>
          <dl className="pf-facts">
            <div><dt>{concept ? 'Made by' : 'Client'}</dt><dd>{concept ? 'AimPlify, as a demonstration' : p.name}</dd></div>
            <div><dt>Industry</dt><dd>{p.industry}</dd></div>
            <div><dt>Objective</dt><dd>{p.objective}</dd></div>
          </dl>
        </Reveal>
      </section>

      <section className="pf-sec ex-problem">
        <h2>The challenge</h2>
        <Reveal><p className="ex-huge">{p.challenge[0]}</p><p>{p.challenge[1]}</p></Reveal>
      </section>

      <section className="pf-sec ex-built">
        <h2>{concept ? 'What the demonstration shows' : 'What AimPlify built'}</h2>
        <ul className="pf-pairs">{p.built.map(([t, text]) => <li key={t}><Reveal><h3>{t}</h3><p>{text}</p></Reveal></li>)}</ul>
      </section>

      {p.id === 'exotics' && (
        <>
          <section className="ex-wide ex-wide--view" aria-labelledby="view-h">
            <h2 id="view-h">The showroom, in motion</h2>
            <Viewing />
          </section>
          <section className="ex-wide" aria-labelledby="fleet-h">
            <h2 id="fleet-h">The fleet</h2>
            <Fleet />
          </section>
          <section className="ex-wide" aria-labelledby="book-h">
            <h2 id="book-h">Try the booking experience</h2>
            <Booking />
          </section>
        </>
      )}

      <section className="ex-wide" id="walk" aria-labelledby="walk-h">
        <h2 id="walk-h">The work, screen by screen</h2>
        <Walk project={p} />
      </section>

      <section className="ex-wide" aria-labelledby="use-h">
        <h2 id="use-h">{concept ? 'Use it yourself' : 'Scroll it yourself'}</h2>
        <Screens project={p} />
      </section>

      {p.id === 'logistics' && (
        <section className="ex-wide" aria-labelledby="call-h">
          <h2 id="call-h">A call, step by step</h2>
          <CallStory />
          <Workflow />
        </section>
      )}

      <section className="ex-wide" aria-labelledby="marks-h">
        <h2 id="marks-h">Look closer</h2>
        <Callouts project={p} />
      </section>

      <section className="pf-sec">
        <h2>Behind the build</h2>
        <div>
          <ul className="pf-pairs">{p.behind.map(([t, text]) => <li key={t}><h3>{t}</h3><p>{text}</p></li>)}</ul>
          <h3 className="pf-sub">{concept ? 'What is not ours, and not real' : 'Supplied by others'}</h3>
          {p.notOurs.map((t) => <p key={t} className="pf-note">{t}</p>)}
        </div>
      </section>

      <section className="pf-sec pf-sec--wide">
        <h2>Interactive preview</h2>
        <Preview project={p} />
      </section>

      <section className="pf-sec">
        <h2>Results and outcomes</h2>
        <ul className="pf-outcomes">{p.outcomes.map((t) => <li key={t}>{t}</li>)}</ul>
      </section>

      <section className="pf-visit">
        <h2>{concept ? 'Want one that works for your business?' : 'Want yours to be next?'}</h2>
        <p>Tell AimPlify what your website or phone has to do. {concept ? 'The demonstration opens in a new tab.' : `${p.host} is the client’s own website; it opens in a new tab.`}</p>
        <div className="pf-actions">
          <Btn primary href="/start.html">Start a project</Btn>
          <Visit project={p} primary={false} />
          <a className="btn" href={projectPath()} onClick={(e) => go(undefined, e)}>Return to rooftop</a>
        </div>
      </section>

      <section className="pf-more" aria-labelledby="more-h">
        <h2 id="more-h">Other exhibitions</h2>
        <ProjectList go={go} except={p.id} />
      </section>
    </article>
  )
}

/** The real pages as captured from the live site, on a computer or a phone. */
function Preview({ project: p }: { project: Project }) {
  const [shape, setShape] = useState<'desk' | 'phone'>('desk')
  const [at, setAt] = useState(0)
  const set = shape === 'desk' ? p.desk : p.phone
  const [alt, file] = set[at]!
  return (
    <div className={`pf-preview pf-preview--${shape}`}>
      <div className="pf-toggle" role="group" aria-label="Preview size">
        {(['desk', 'phone'] as const).map((s) => <button key={s} type="button" aria-pressed={shape === s} onClick={() => { setShape(s); setAt(0) }}>{s === 'desk' ? 'Desktop' : 'Mobile'}</button>)}
      </div>
      <figure>
        <div className="pf-frame"><img src={file} alt={alt} width={shape === 'desk' ? 1200 : 390} height={shape === 'desk' ? 750 : 844} loading="lazy" decoding="async" /></div>
        <figcaption>{alt}. {p.kind === 'concept' ? 'AimPlify demonstration.' : `Captured from ${p.host}.`}</figcaption>
      </figure>
      <div className="pf-thumbs" role="group" aria-label="Pages shown">
        {set.map(([name, src], i) => <button key={src} type="button" aria-pressed={at === i} aria-label={name} onClick={() => setAt(i)}><img src={src} alt="" loading="lazy" /></button>)}
      </div>
    </div>
  )
}
