/**
 * The announcement artwork, painted here: ridges and pine forest at first light, mist between them, a watchtower,
 * a drone crossing, distant flashes. An illustration for the page, not a picture of the game.
 */
import { useEffect, useRef } from 'react'

/** The same numbers every time, so the painting does not change between visits. */
function dice(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** [height of the ridge line (share of the frame), its roughness, colour, tree height, parallax] */
const LAYERS: [number, number, string, number, number][] = [
  [0.52, 0.2, '#52606a', 0, 4],
  [0.6, 0.13, '#36444d', 0.012, 8],
  [0.69, 0.09, '#222e35', 0.026, 15],
  [0.8, 0.06, '#121a1f', 0.05, 26],
  [0.93, 0.045, '#07090b', 0.095, 44],
]

function ridge(w: number, h: number, i: number) {
  const [base, rough, colour, tree] = LAYERS[i]!
  const c = document.createElement('canvas')
  const pad = 60
  c.width = w + pad * 2
  c.height = h
  const g = c.getContext('2d')!
  const r = dice(41 + i * 17)
  const waves = Array.from({ length: 4 }, (_, k) => [r() * 7, (1.3 + k * 2.3) * (0.7 + r() * 0.6), rough / (1.4 + k * k)] as const)
  const at = (x: number) => h * (base - waves.reduce((s, [p, f, a]) => s + Math.abs(Math.sin(p + (x / c.width) * f * 2.4)) * a, 0) * 0.8 + rough * 0.35)
  g.fillStyle = colour
  g.beginPath()
  g.moveTo(0, h)
  for (let x = 0; x <= c.width; x += 6) g.lineTo(x, at(x))
  g.lineTo(c.width, h)
  g.fill()
  if (tree) {
    const size = tree * Math.max(h, 520)
    for (let x = -4; x < c.width; x += size * (0.16 + r() * 0.3)) {
      const th = size * (0.45 + r() * 0.8) * (Math.sin(x * 0.011 + i) > -0.35 ? 1 : 0.35)
      const y = at(x) + size * 0.12
      g.beginPath()
      g.moveTo(x, y - th)
      for (let k = 1; k <= 4; k++) {
        const s = th * 0.075 * k
        g.lineTo(x + s, y - th + (th * k) / 4)
        g.lineTo(x + s * 0.45, y - th + (th * k) / 4)
      }
      for (let k = 4; k >= 1; k--) {
        const s = th * 0.075 * k
        g.lineTo(x - s * 0.45, y - th + (th * k) / 4)
        g.lineTo(x - s, y - th + (th * k) / 4)
      }
      g.fill()
    }
  }
  if (i === 2) {
    // a watchtower on the middle ridge
    const x = c.width * 0.74
    const y = at(x)
    const s = h * 0.11
    g.strokeStyle = colour
    g.lineWidth = Math.max(2, s * 0.045)
    g.beginPath()
    g.moveTo(x - s * 0.24, y + 6); g.lineTo(x - s * 0.1, y - s)
    g.moveTo(x + s * 0.24, y + 6); g.lineTo(x + s * 0.1, y - s)
    g.moveTo(x - s * 0.2, y - s * 0.25); g.lineTo(x + s * 0.13, y - s * 0.62)
    g.moveTo(x + s * 0.2, y - s * 0.25); g.lineTo(x - s * 0.13, y - s * 0.62)
    g.moveTo(x, y - s * 1.25); g.lineTo(x, y - s * 1.6)
    g.stroke()
    g.fillRect(x - s * 0.19, y - s * 1.26, s * 0.38, s * 0.27)
    g.fillStyle = '#ffc56a'
    g.fillRect(x - s * 0.12, y - s * 1.17, s * 0.07, s * 0.08)
  }
  return c
}

export function Horizon() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const node = canvas.current!
    const g = node.getContext('2d')!
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let w = 0
    let h = 0
    let ratio = 1
    let layers: HTMLCanvasElement[] = []
    let frame = 0
    let last = 0
    let seen = true
    const pointer = { x: 0, at: 0 }
    const r = dice(7)
    const embers = Array.from({ length: 70 }, () => ({ x: r(), y: r(), v: 0.012 + r() * 0.03, s: 0.6 + r() * 1.8, p: r() * 7 }))
    const draw = (t: number) => {
      pointer.at += (pointer.x - pointer.at) * 0.05
      const sky = g.createLinearGradient(0, 0, 0, h)
      sky.addColorStop(0, '#0a1016')
      sky.addColorStop(0.34, '#25333f')
      sky.addColorStop(0.52, '#8b7a6c')
      sky.addColorStop(0.62, '#c99366')
      sky.addColorStop(1, '#3a2d26')
      g.fillStyle = sky
      g.fillRect(0, 0, w, h)
      const sun = g.createRadialGradient(w * 0.68, h * 0.5, 0, w * 0.68, h * 0.5, h * 0.55)
      sun.addColorStop(0, 'rgba(255,214,160,0.85)')
      sun.addColorStop(0.12, 'rgba(255,170,100,0.34)')
      sun.addColorStop(1, 'rgba(255,150,90,0)')
      g.fillStyle = sun
      g.fillRect(0, 0, w, h)
      // far flashes on the horizon, a few seconds apart
      for (const [x, every, offset] of [[0.18, 7.3, 1.2], [0.44, 11.1, 4.0], [0.9, 9.2, 6.5]] as const) {
        const k = (t + offset) % every
        if (still || k > 0.5) continue
        const a = Math.sin((k / 0.5) * Math.PI) * (0.5 + 0.5 * Math.sin(k * 60))
        const f = g.createRadialGradient(w * x, h * 0.55, 0, w * x, h * 0.55, h * 0.17)
        f.addColorStop(0, `rgba(255,226,170,${0.75 * a})`)
        f.addColorStop(1, 'rgba(255,160,80,0)')
        g.fillStyle = f
        g.fillRect(0, 0, w, h)
      }
      layers.forEach((layer, i) => {
        g.drawImage(layer, -60 - pointer.at * LAYERS[i]![4], 0)
        if (i < 4) {
          // mist lying in front of each ridge, drifting
          const y = h * (LAYERS[i]![0] + 0.04)
          for (let m = 0; m < 3; m++) {
            const x = (((m / 3 + (still ? 0 : t * 0.006 * (i + 1) * (i % 2 ? -1 : 1))) % 1) + 1) % 1
            const cx = x * (w * 1.6) - w * 0.3
            g.save()
            g.translate(cx, y)
            g.scale(1, 0.16)
            const mist = g.createRadialGradient(0, 0, 0, 0, 0, w * 0.34)
            mist.addColorStop(0, `rgba(188,176,166,${0.2 - i * 0.032})`)
            mist.addColorStop(1, 'rgba(188,176,166,0)')
            g.fillStyle = mist
            g.fillRect(-w * 0.34, -w * 0.34, w * 0.68, w * 0.68)
            g.restore()
          }
        }
        if (i === 1) {
          // a small drone crossing the valley, its lamp blinking
          const k = still ? 0.34 : (t * 0.028) % 1.3
          const x = w * (k * 1.1 - 0.05)
          const y = h * (0.4 + Math.sin(t * 0.7) * 0.012)
          const s = Math.max(7, w * 0.008)
          g.strokeStyle = '#0b1014'
          g.lineWidth = Math.max(1.5, s * 0.16)
          g.beginPath()
          g.moveTo(x - s * 1.6, y - s * 0.35); g.lineTo(x + s * 1.6, y - s * 0.35)
          g.stroke()
          g.fillStyle = '#0b1014'
          g.fillRect(x - s * 0.55, y - s * 0.4, s * 1.1, s * 0.65)
          g.fillRect(x - s * 2.1, y - s * 0.55, s, s * 0.12)
          g.fillRect(x + s * 1.1, y - s * 0.55, s, s * 0.12)
          if (t % 1.4 < 0.16) {
            g.fillStyle = '#ff6a4a'
            g.beginPath()
            g.arc(x, y + s * 0.4, s * 0.18, 0, 7)
            g.fill()
          }
        }
      })
      g.fillStyle = '#ffb366'
      for (const e of embers) {
        const y = (((e.y - (still ? 0 : t * e.v)) % 1) + 1) % 1
        g.globalAlpha = y * (0.35 + 0.35 * Math.sin(t * 2 + e.p))
        g.fillRect(e.x * w + Math.sin(t * 0.6 + e.p) * 12, h * (0.45 + y * 0.55), e.s, e.s)
      }
      g.globalAlpha = 1
    }
    const size = () => {
      const box = node.getBoundingClientRect()
      ratio = Math.min(window.devicePixelRatio || 1, 1.5)
      w = Math.round(box.width * ratio)
      h = Math.round(box.height * ratio)
      if (!w || !h) return
      node.width = w
      node.height = h
      layers = LAYERS.map((_, i) => ridge(w, h, i))
      draw(still ? 3 : last / 1000)
    }
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop)
      if (now - last < 32 || !layers.length) return
      last = now
      draw(now / 1000)
    }
    const run = () => {
      cancelAnimationFrame(frame)
      if (seen && !still) frame = requestAnimationFrame(loop)
    }
    const sized = new ResizeObserver(size)
    sized.observe(node)
    const watch = new IntersectionObserver(([e]) => { seen = e!.isIntersecting; run() })
    watch.observe(node)
    const moved = (e: PointerEvent) => { pointer.x = (e.clientX / window.innerWidth) * 2 - 1 }
    window.addEventListener('pointermove', moved, { passive: true })
    return () => { cancelAnimationFrame(frame); sized.disconnect(); watch.disconnect(); window.removeEventListener('pointermove', moved) }
  }, [])
  return <canvas ref={canvas} className="horizon" role="img" aria-label="Concept artwork: forested ridges in morning mist, a watchtower and a drone" />
}
