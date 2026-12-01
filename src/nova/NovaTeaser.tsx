/**
 * The Martian Nova announcement: words, and behind them the unveiling in 3D where the device can draw it. It is a future
 * concept, so it offers no demonstration and names no abilities.
 */
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { decideTier } from '@/atrium/lib/capability'
import { Btn } from '@/components/Chrome'
import { Still } from '@/components/Still'

const NovaStage = lazy(() => import('./NovaStage'))

export function NovaTeaser() {
  const [tier] = useState(decideTier)
  const [near, setNear] = useState(false)
  const [seen, setSeen] = useState(false)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const progress = useRef(0)
  const box = useRef<HTMLElement>(null)

  useEffect(() => {
    const node = box.current!
    // the stage is prepared a screen early and drawn only while it shows
    const early = new IntersectionObserver(([e]) => { if (e!.isIntersecting) setNear(true) }, { rootMargin: '700px 0px' })
    const on = new IntersectionObserver(([e]) => setSeen(e!.isIntersecting), { threshold: 0.02 })
    early.observe(node)
    on.observe(node)
    const read = () => {
      const r = node.getBoundingClientRect()
      // from "just entering" to "filling the screen"
      progress.current = Math.min(1, Math.max(0, (window.innerHeight - r.top - window.innerHeight * 0.2) / (Math.min(r.height, window.innerHeight) * 0.8)))
    }
    read()
    window.addEventListener('scroll', read, { passive: true })
    window.addEventListener('resize', read)
    return () => { early.disconnect(); on.disconnect(); window.removeEventListener('scroll', read); window.removeEventListener('resize', read) }
  }, [])

  const live = tier !== 'static' && !failed
  return (
    <section id="nova" className={`nova${ready && live ? ' is-live' : ''}${seen ? ' is-seen' : ''}`} ref={box} aria-labelledby="h-nova">
      <div className="nova-view">
        <Still id="nova" />
        {live && near && (
          <Suspense fallback={null}>
            <NovaStage progress={progress} active={seen} modest={tier !== 'full'} onReady={() => setReady(true)} onFail={() => setFailed(true)} />
          </Suspense>
        )}
      </div>
      <div className="nova-words">
        <h2 id="h-nova">Martian Nova</h2>
        <p className="nova-sub">The Next Generation of Martian AI</p>
        <p className="nova-when"><strong>Coming 2027</strong></p>
        <p>A future concept we are working toward. There is nothing to try yet: Martian, above, is the assistant you can speak with today.</p>
        <div className="panel-actions">
          <Btn primary href="#speak-martian">Speak with Martian today</Btn>
        </div>
      </div>
    </section>
  )
}
