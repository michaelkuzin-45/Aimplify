/**
 * Technology visualisations for the FRONTLINE page. All of them are drawn by this website to explain an idea: none is
 * game footage, a screenshot or the game's own code, and each says so.
 */
import { useEffect, useRef, useState } from 'react'

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Draws once straight away, then runs `frame(seconds)` while the element is on screen. With reduced motion it stays still. */
function useVisibleLoop(ref: React.RefObject<Element | null>, frame: (t: number) => void) {
  const latest = useRef(frame)
  latest.current = frame
  useEffect(() => {
    const node = ref.current
    if (!node) return
    latest.current(1.4)
    if (reduced()) return
    let id = 0
    let began = 0
    const step = (now: number) => {
      began ||= now
      latest.current((now - began) / 1000)
      id = requestAnimationFrame(step)
    }
    const watch = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(id)
      if (e!.isIntersecting) id = requestAnimationFrame(step)
    })
    watch.observe(node)
    return () => { watch.disconnect(); cancelAnimationFrame(id) }
  }, [ref])
}

/** How the parts fit: both kinds of soldier give the same commands to one simulation, which the renderer then draws. */
export function Architecture() {
  return (
    <figure className="viz">
      <div className="arch">
        <div className="arch-col">
          <div className="arch-node"><b>Player</b><span>keyboard and mouse</span></div>
          <div className="arch-node"><b>AI soldiers</b><span>decide each step</span></div>
        </div>
        <div className="arch-wire" aria-hidden="true"><i /><i /></div>
        <div className="arch-node arch-node--shared"><b>Input commands</b><span>one shared format</span></div>
        <div className="arch-wire" aria-hidden="true"><i /></div>
        <div className="arch-node arch-node--core">
          <b>Simulation</b>
          <ul><li>Fixed 60 Hz steps</li><li>Deterministic</li><li>Serializable state</li><li>Rapier physics (WebAssembly)</li></ul>
        </div>
        <div className="arch-wire" aria-hidden="true"><i /></div>
        <div className="arch-node">
          <b>Presentation</b>
          <ul><li>Three.js and WebGL</li><li>Procedural environments</li><li>Procedural audio</li><li>Adaptive quality</li></ul>
        </div>
      </div>
      <figcaption>Diagram drawn for this page. The simulation and the rendering are separate layers.</figcaption>
    </figure>
  )
}

const WINDOW = 200 // milliseconds shown
const RATES = [30, 60, 144]

/** Two clocks: the simulation always steps 60 times a second; the screen draws at its own pace. */
export function Clocks() {
  const [rate, setRate] = useState(144)
  const svg = useRef<SVGSVGElement>(null)
  const head = useRef<SVGLineElement>(null)
  const ticks = Array.from({ length: Math.floor(WINDOW / (1000 / 60)) + 1 }, (_, i) => (i * 1000) / 60)
  const frames = Array.from({ length: Math.floor(WINDOW / (1000 / rate)) + 1 }, (_, i) => (i * 1000) / rate)
  const x = (ms: number) => 24 + (ms / WINDOW) * 952
  useVisibleLoop(svg, (t) => {
    // shown thirty times slower than life
    const ms = ((t * 1000) / 30) % WINDOW
    head.current?.setAttribute('transform', `translate(${x(ms) - 24} 0)`)
    svg.current?.querySelectorAll<SVGElement>('[data-at]').forEach((n) => n.classList.toggle('is-past', Number(n.dataset.at) <= ms))
  })
  return (
    <figure className="viz">
      <div className="toggle" role="group" aria-label="Example screen refresh">
        {RATES.map((r) => <button key={r} type="button" aria-pressed={r === rate} onClick={() => setRate(r)}>{r} Hz screen</button>)}
      </div>
      <svg ref={svg} className="clocks" viewBox="0 0 1000 220" role="img" aria-label={`In the same fifth of a second the simulation steps ${ticks.length - 1} times, while a ${rate} hertz screen draws ${frames.length - 1} frames.`}>
        <text x="24" y="26">Simulation, 60 steps a second</text>
        {ticks.map((ms) => <rect key={ms} data-at={ms} className="tick" x={x(ms) - 5} y="46" width="10" height="46" rx="3" />)}
        <text x="24" y="140">Screen, example of {rate} frames a second</text>
        {frames.map((ms) => <circle key={ms} data-at={ms} className="draw" cx={x(ms)} cy="178" r={rate > 60 ? 7 : 10} />)}
        <line ref={head} className="head-line" x1="24" x2="24" y1="36" y2="206" />
      </svg>
      <figcaption>Illustration, slowed thirty times. The 60 Hz figure is how often the simulation updates, not a rendering frame rate, and the screen rates here are examples rather than measurements.</figcaption>
    </figure>
  )
}

/** A stand of trees drawn from rules, swaying in an adjustable wind: the idea behind procedural forests and wind shaders. */
export function Forest() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [wind, setWind] = useState(45)
  const [light, setLight] = useState(60)
  const trees = useRef<{ x: number; h: number; layer: number; seed: number }[]>([])
  if (!trees.current.length) {
    let s = 17
    const next = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
    for (let layer = 0; layer < 4; layer++) {
      for (let i = 0; i < 34 - layer * 5; i++) trees.current.push({ x: next() * 1.1 - 0.05, h: 0.16 + layer * 0.1 + next() * 0.12, layer, seed: next() * 10 })
    }
  }
  const draw = (t: number) => {
    const c = canvas.current
    const g = c?.getContext('2d')
    if (!c || !g) return
    const w = c.width
    const h = c.height
    const day = light / 100
    const mix = (a: number[], b: number[], k: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i]! - v) * k)).join(',')})`
    const sky = g.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, mix([8, 12, 22], [92, 128, 170], day))
    sky.addColorStop(1, mix([28, 26, 36], [232, 188, 128], day))
    g.fillStyle = sky
    g.fillRect(0, 0, w, h)
    const gust = (wind / 100) * (0.75 + 0.25 * Math.sin(t * 0.7))
    for (let layer = 0; layer < 4; layer++) {
      const depth = layer / 3
      g.fillStyle = mix(mix_(day, [40, 52, 66], [128, 142, 148], depth), [6, 12, 11], depth)
      const base = h * (0.66 + layer * 0.115)
      g.beginPath()
      g.moveTo(0, h)
      for (let i = 0; i <= 24; i++) g.lineTo((i / 24) * w, base + Math.sin(i * 0.7 + layer * 2) * h * 0.018)
      g.lineTo(w, h)
      g.fill()
      for (const tree of trees.current) {
        if (tree.layer !== layer) continue
        const foot = base + 4
        const tall = tree.h * h
        const lean = Math.sin(t * (1.1 + (tree.seed % 1)) + tree.seed + tree.x * 6) * gust * tall * 0.09 + gust * tall * 0.06
        const px = tree.x * w
        const tiers = 7
        g.beginPath()
        for (let k = 0; k < tiers; k++) {
          const low = k / tiers
          const high = Math.min(1, (k + 1.7) / tiers)
          const half = tall * 0.2 * (1 - low * 0.78)
          g.moveTo(px - half + lean * low * low, foot - tall * low)
          g.lineTo(px + lean * high * high, foot - tall * high)
          g.lineTo(px + half + lean * low * low, foot - tall * low)
          g.closePath()
        }
        g.fill()
      }
    }
  }
  useVisibleLoop(canvas, draw)
  // a still picture still answers the sliders
  useEffect(() => { if (reduced()) draw(1.4) })
  return (
    <figure className="viz">
      <canvas ref={canvas} width={1280} height={520} role="img" aria-label="An illustration of rows of conifer silhouettes swaying in the wind." />
      <div className="viz-controls">
        <label><span>Wind</span><input type="range" min="0" max="100" value={wind} onChange={(e) => setWind(Number(e.target.value))} /></label>
        <label><span>Light</span><input type="range" min="0" max="100" value={light} onChange={(e) => setLight(Number(e.target.value))} /></label>
      </div>
      <figcaption>A small illustration written for this page to show the idea of rule-built forests, wind movement and changing light. It is not game footage or the game's renderer.</figcaption>
    </figure>
  )
}

/** The distant ranks are paler, as haze makes them. */
function mix_(day: number, night: number[], noon: number[], depth: number) {
  return night.map((v, i) => (v + (noon[i]! - v) * day) * (1 - depth * 0.35))
}
