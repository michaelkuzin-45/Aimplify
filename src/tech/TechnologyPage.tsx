/** The technology demonstration page: the scene fills the screen, the controls sit over it. */
import { useEffect, useRef, useState } from 'react'
import type { Report, Settings, View, World } from './world'
import './tech.css'

const VIEWS: [View, string][] = [['overview', 'Overview'], ['drone', 'Drone'], ['road', 'Follow a truck']]
const clock = (h: number) => `${((Math.floor(h) + 11) % 12) + 1}:${String(Math.round((h % 1) * 60)).padStart(2, '0')} ${h >= 12 ? 'pm' : 'am'}`

/** What each part of the scene shows, with a way to see it. */
const OUTCOMES: [string, string, string, Partial<Settings> | 'blast'][] = [
  ['Living Environments', 'Dynamic worlds that respond to movement, light and changing conditions.', 'Show evening mist', { hour: 18.8, fog: 0.5, wind: 0.9, view: 'overview', running: true }],
  ['Real-Time Simulation', 'Interactive systems that react as the action unfolds.', 'Ride with a truck', { view: 'road', running: true }],
  ['Intelligent Environments', 'Simulated characters, moving vehicles and responsive surroundings.', 'Watch from the drone at night', { view: 'drone', hour: 20.6, fog: 0.2, running: true }],
  ['Physics and Destruction', 'Objects and environments that respond to simulated forces.', 'Set off a charge', 'blast'],
]

export function TechnologyPage() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const world = useRef<World | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'unavailable'>('loading')
  const [report, setReport] = useState<Report | null>(null)
  const [settings, setSettings] = useState<Settings>(() => ({ view: 'overview', hour: 16.5, fog: 0.25, wind: 0.45, running: !window.matchMedia('(prefers-reduced-motion: reduce)').matches }))
  const [panel, setPanel] = useState(() => window.innerWidth > 760)
  const [attempt, setAttempt] = useState(0)
  const latest = useRef(settings)
  latest.current = settings

  useEffect(() => {
    let gone = false
    const node = canvas.current!
    const lost = (e: Event) => { e.preventDefault(); setState('unavailable') }
    node.addEventListener('webglcontextlost', lost)
    setState('loading')
    ;(async () => {
      try {
        if (!document.createElement('canvas').getContext('webgl2')) throw new Error('no webgl2')
        const { createWorld } = await import('./world')
        if (gone) return
        const small = window.matchMedia('(max-width: 760px), (pointer: coarse)').matches
        const made = await createWorld(node, small, setReport)
        if (gone) return made.dispose()
        Object.assign(made.settings, latest.current)
        world.current = made
        setState('ready')
      } catch (error) {
        console.warn('The 3D demonstration could not start', error)
        if (!gone) setState('unavailable')
      }
    })()
    return () => { gone = true; node.removeEventListener('webglcontextlost', lost); world.current?.dispose(); world.current = null }
  }, [attempt])

  useEffect(() => { if (world.current) Object.assign(world.current.settings, settings) }, [settings])
  const set = (change: Partial<Settings>) => setSettings((s) => ({ ...s, ...change }))
  const show = (what: Partial<Settings> | 'blast') => {
    if (what === 'blast') { set({ view: 'overview', running: true }); world.current?.blast() } else set(what)
    if (window.innerWidth <= 760) setPanel(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const ready = state === 'ready'

  return (
    <div className="tech">
      <header className="tech-head">
        <a href="/games.html"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12 4 6 10l6 6" /></svg>FRONTLINE</a>
        <div>
          <h1>3D technology demonstration</h1>
          <p>Made by AimPlify for this site. Not FRONTLINE gameplay.</p>
        </div>
        <a href="/">AimPlify</a>
      </header>

      <div className="tech-stage">
        <canvas ref={canvas} tabIndex={0} aria-label="An interactive 3D village in a forested valley. Drag or use the arrow keys to look around, plus and minus to zoom. Tap, or press Enter, to set off a charge." />
        {state === 'loading' && <p className="tech-state" role="status">Building the valley</p>}
        {state === 'unavailable' && (
          <div className="tech-state" role="alert">
            <p>The 3D scene could not start here. It needs a browser with WebGL 2 and some free graphics memory.</p>
            <button type="button" onClick={() => setAttempt((a) => a + 1)}>Try again</button>
            <a href="/games.html">Back to FRONTLINE</a>
          </div>
        )}
        {ready && !settings.running && <button type="button" className="tech-start" onClick={() => set({ running: true })}>Start the simulation</button>}

        <div className={`tech-panel${panel ? ' is-open' : ''}`}>
          <div className="tech-quick">
            <button type="button" className="tech-main" disabled={!ready} onClick={() => { set({ running: true }); world.current?.blast() }}>Set off a charge</button>
            <button type="button" disabled={!ready} onClick={() => { set({ running: true }); world.current?.drop() }}>Drop crates</button>
            <button type="button" disabled={!ready} onClick={() => world.current?.reset()}>Rebuild</button>
            <button type="button" className="tech-more" aria-expanded={panel} aria-controls="tech-controls" onClick={() => setPanel(!panel)}>{panel ? 'Fewer controls' : 'Controls'}</button>
          </div>
          <div id="tech-controls" className="tech-controls" hidden={!panel}>
            <div className="tech-views" role="group" aria-label="Camera">
              {VIEWS.map(([v, name]) => <button key={v} type="button" aria-pressed={settings.view === v} onClick={() => set({ view: v })}>{name}</button>)}
            </div>
            <label><span>Time <strong>{clock(settings.hour)}</strong></span><input type="range" min="5.5" max="22" step="0.1" value={settings.hour} aria-valuetext={clock(settings.hour)} onChange={(e) => set({ hour: Number(e.target.value) })} /></label>
            <label><span>Mist</span><input type="range" min="0" max="1" step="0.02" value={settings.fog} onChange={(e) => set({ fog: Number(e.target.value) })} /></label>
            <label><span>Wind</span><input type="range" min="0" max="1.4" step="0.02" value={settings.wind} onChange={(e) => set({ wind: Number(e.target.value) })} /></label>
            <div className="tech-foot">
              <button type="button" aria-pressed={!settings.running} onClick={() => set({ running: !settings.running })}>{settings.running ? 'Pause' : 'Resume'}</button>
              <p>{report ? `${report.fps} frames per second here. ${report.moving} of ${report.total} blocks moving.` : ' '}</p>
            </div>
          </div>
        </div>
        <p className="tech-hint">Drag to look around. Tap the scene to set off a charge there.</p>
      </div>

      <section className="tech-outcomes" aria-label="What the demonstration shows">
        <ul>
          {OUTCOMES.map(([name, line, action, what]) => (
            <li key={name}>
              <h2>{name}</h2>
              <p>{line}</p>
              <button type="button" disabled={!ready} onClick={() => show(what)}>{action}</button>
            </li>
          ))}
        </ul>
        <p>This scene was built to demonstrate what a browser can do. The characters follow simple routines, and it is not part of FRONTLINE or any game.</p>
      </section>
    </div>
  )
}
