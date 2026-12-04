/**
 * The countdown as a lit board inside a 3D room: the same clock as the page's own countdown, drawn onto a picture that is
 * redrawn once a second. It is left out of the photographs taken of the rooms (?capture), which must not freeze a time.
 */
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BODY, canvasTexture } from '@/atrium/scene/fx'
import { RELEASE_DAY, timeLeft } from '@/content/frontline'

const W = 1536
const H = 224

function draw(c: ReturnType<typeof canvasTexture>, now: number) {
  const { g, texture } = c
  const left = timeLeft(now)
  g.fillStyle = '#0b0b0d'
  g.fillRect(0, 0, W, H)
  g.strokeStyle = 'rgba(255, 150, 80, 0.55)'
  g.lineWidth = 3
  g.strokeRect(1.5, 1.5, W - 3, H - 3)
  g.textAlign = 'center'
  g.textBaseline = 'alphabetic'
  if (left.reached) {
    g.fillStyle = '#fff6ea'
    g.font = `700 76px ${BODY}`
    g.fillText(`The target date, ${RELEASE_DAY}, has arrived.`, W / 2, H / 2 + 26, W - 80)
  } else {
    const units: [string, number][] = [['Days', left.days], ['Hours', left.hours], ['Minutes', left.minutes], ['Seconds', left.seconds]]
    units.forEach(([name, n], i) => {
      const x = (W / 4) * (i + 0.5)
      g.fillStyle = '#fff6ea'
      g.font = `700 132px ${BODY}`
      g.fillText(String(n).padStart(2, '0'), x, 124)
      g.fillStyle = '#ffa766'
      g.font = `700 66px ${BODY}`
      g.fillText(name, x, 197)
      if (i) {
        g.fillStyle = 'rgba(255, 246, 234, 0.16)'
        g.fillRect((W / 4) * i - 1, 44, 2, H - 88)
      }
    })
  }
  texture.needsUpdate = true
}

export function CountdownBoard({ width }: { width: number }) {
  const hidden = useMemo(() => new URLSearchParams(window.location.search).has('capture'), [])
  const board = useMemo(() => canvasTexture(W, H), [])
  const second = useRef(-1)
  useLayoutEffect(() => { second.current = -1; draw(board, Date.now()) }, [board])
  useEffect(() => {
    // drawn again once the page's lettering has arrived
    let gone = false
    void document.fonts.load(`700 132px ${BODY}`).then(() => { if (!gone) second.current = -1 })
    return () => { gone = true; board.texture.dispose() }
  }, [board])
  useFrame(() => {
    const now = Date.now()
    const s = Math.floor(now / 1000)
    if (s === second.current) return
    second.current = s
    draw(board, now)
  })
  if (hidden) return null
  const height = (width * H) / W
  return (
    <mesh renderOrder={10}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={board.texture} toneMapped={false} />
    </mesh>
  )
}
