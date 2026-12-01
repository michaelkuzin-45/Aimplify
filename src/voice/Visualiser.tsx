/**
 * The assistant as light: rings that breathe while it waits, gather while it listens to you, and open into a corona of
 * its own voice while it speaks. Driven by the live audio when there is any.
 */
import { useEffect, useRef } from 'react'
import { voice } from './store'

export type Mood = 'idle' | 'connecting' | 'listening' | 'speaking' | 'muted' | 'problem'

interface Props {
  mood: Mood
  accent: string
  deep: string
  /** Live loudness 0..1 and spectrum bytes, or null when there is no audio. */
  sample: () => { level: number; bins: Uint8Array | null }
  portrait?: string
}

const BARS = 96

export function Visualiser({ mood, accent, deep, sample, portrait }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const state = useRef({ mood, sample })
  state.current = { mood, sample }

  useEffect(() => {
    const c = canvas.current!
    const g = c.getContext('2d')!
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const bars = new Float32Array(BARS)
    let level = 0
    let frame = 0
    const draw = (ms: number) => {
      const t = still ? 0 : ms / 1000
      const side = Math.min(c.clientWidth, c.clientHeight)
      const ratio = Math.min(2, window.devicePixelRatio || 1)
      const size = Math.max(1, Math.round(side * ratio))
      if (c.width !== size) c.width = c.height = size
      const { mood, sample } = state.current
      const heard = sample()
      const live = mood === 'speaking' || mood === 'listening'
      level += ((live ? Math.min(1, heard.level * 2.2) : 0) - level) * 0.22
      voice.level = mood === 'speaking' ? level : 0
      voice.speaking = mood === 'speaking'
      const mid = size / 2
      const unit = size / 400
      g.clearRect(0, 0, size, size)

      const dim = mood === 'muted' || mood === 'problem' ? 0.35 : 1
      const glow = g.createRadialGradient(mid, mid, 10 * unit, mid, mid, 196 * unit)
      glow.addColorStop(0, `${accent}${mood === 'speaking' ? '66' : '3a'}`)
      glow.addColorStop(0.55, `${deep}22`)
      glow.addColorStop(1, `${deep}00`)
      g.globalAlpha = dim
      g.fillStyle = glow
      g.fillRect(0, 0, size, size)

      // the corona: one bar for each band of the voice, mirrored so it closes on itself
      g.lineCap = 'round'
      for (let i = 0; i < BARS; i++) {
        const half = i < BARS / 2 ? i : BARS - 1 - i
        let want = 0.05 + 0.04 * Math.sin(t * 1.4 + i * 0.35)
        if (live && heard.bins?.length) want += (heard.bins[Math.floor((half / (BARS / 2)) * heard.bins.length * 0.7)]! / 255) * (mood === 'speaking' ? 0.95 : 0.7)
        else if (live) want += level * (0.4 + 0.6 * Math.abs(Math.sin(t * 5 + i * 0.7)))
        if (mood === 'connecting') want = 0.06 + 0.5 * Math.pow(Math.max(0, Math.cos(i / BARS * Math.PI * 2 - t * 3.2)), 8)
        bars[i]! += (want - bars[i]!) * 0.28
        const a = (i / BARS) * Math.PI * 2 - Math.PI / 2
        const inner = (126 + level * 8) * unit
        const outer = inner + (4 + bars[i]! * 52) * unit
        g.strokeStyle = i % 2 ? accent : deep
        g.globalAlpha = dim * (0.35 + Math.min(0.65, bars[i]!))
        g.lineWidth = 3.1 * unit
        g.beginPath()
        g.moveTo(mid + Math.cos(a) * inner, mid + Math.sin(a) * inner)
        g.lineTo(mid + Math.cos(a) * outer, mid + Math.sin(a) * outer)
        g.stroke()
      }
      // thin rings turning at their own pace
      const rings: [number, number, number, number][] = [[188, 0.18, 2.2, 0.28], [114, -0.34, 4.4, 0.5], [104, 0.52, 1.4, 0.35]]
      for (const [radius, speed, sweep, alpha] of rings) {
        g.globalAlpha = dim * (alpha + level * 0.3)
        g.strokeStyle = radius === 104 ? deep : accent
        g.lineWidth = 1.4 * unit
        g.beginPath()
        g.arc(mid, mid, (radius + level * 6) * unit, t * speed, t * speed + sweep)
        g.arc(mid, mid, (radius + level * 6) * unit, t * speed + Math.PI, t * speed + Math.PI + sweep * 0.55)
        g.stroke()
      }
      if (!portrait) {
        // the core
        const r = (62 + level * 20 + Math.sin(t * 1.8) * 2) * unit
        const core = g.createRadialGradient(mid - r * 0.3, mid - r * 0.35, r * 0.08, mid, mid, r)
        core.addColorStop(0, '#fffaf0')
        core.addColorStop(0.35, accent)
        core.addColorStop(1, `${deep}00`)
        g.globalAlpha = dim
        g.fillStyle = core
        g.beginPath()
        g.arc(mid, mid, r, 0, Math.PI * 2)
        g.fill()
      }
      g.globalAlpha = 1
      c.parentElement?.style.setProperty('--level', level.toFixed(3))
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      voice.level = 0
      voice.speaking = false
    }
  }, [accent, deep, portrait])

  return (
    <div className={`vis vis--${mood}`} aria-hidden="true">
      <canvas ref={canvas} />
      {portrait && <img src={portrait} alt="" width={420} height={420} />}
    </div>
  )
}
