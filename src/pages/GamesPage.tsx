/**
 * FRONTLINE, announced. Only what is settled is said: the setting, that it is in development, the target date and that
 * multiplayer is meant to follow. Nothing here is gameplay footage.
 */
import { useEffect, useState } from 'react'
import { Btn } from '@/components/Chrome'
import { Horizon } from '@/components/frontline/Horizon'
import { COLOR } from '@/content/rooms'
import { RELEASE_DAY, TARGET, timeLeft } from '@/content/frontline'
import { Band, Close, Page } from './shared'

function Countdown() {
  const [left, setLeft] = useState(() => timeLeft(Date.now()))
  useEffect(() => {
    const tick = window.setInterval(() => setLeft(timeLeft(Date.now())), 1000)
    return () => window.clearInterval(tick)
  }, [])
  const units: [string, number][] = [['Days', left.days], ['Hours', left.hours], ['Minutes', left.minutes], ['Seconds', left.seconds]]
  return (
    <div className="countdown">
      <h2 id="countdown-h">Countdown to Target Release</h2>
      {left.reached ? (
        <p className="countdown-reached">The target date, {RELEASE_DAY}, has arrived.</p>
      ) : (
        <>
          {/* the figures change every second, so they are not announced; the sentence after them is */}
          <ol aria-hidden="true">
            {units.map(([name, n]) => <li key={name}><strong>{String(n).padStart(2, '0')}</strong><span>{name}</span></li>)}
          </ol>
          <p className="sr-only">{left.days} days until the target release.</p>
        </>
      )}
      <p><time dateTime={TARGET}>{RELEASE_DAY}</time>, 12:00 a.m. US Eastern time. Target date subject to change.</p>
    </div>
  )
}

export function GamesPage() {
  return (
    <Page accent={COLOR.steel}>
      <section className="announce" aria-labelledby="fl-h">
        <Horizon />
        <div className="announce-words">
          <p className="announce-lead">A New Battlefield Arrives in 2027</p>
          <h1 id="fl-h">FRONTLINE</h1>
          <p className="announce-sub">An immersive tactical battlefield built for the browser.</p>
          <p className="announce-state"><strong>In Development</strong><span>Working title. Not yet released.</span></p>
          <div className="panel-actions">
            <Btn primary href="/games/technology">Explore 3D Technology</Btn>
            <Btn href="#development">Development status</Btn>
          </div>
        </div>
        <p className="announce-art">Concept artwork, not gameplay.</p>
      </section>

      <section className="release" aria-labelledby="countdown-h">
        <Countdown />
      </section>

      <Band id="world" title="A border war, seen from the ranks" intro="A fictional conflict between the Orlan Republic and the Dravnian Federation. You play Rook, a rookie soldier in a small squad, seen in first person." />

      <Band id="technology" wide title="Built for a living battlefield" intro="These are the kinds of systems real-time 3D makes possible in a browser. Try them in our own demonstration scene.">
        <ul className="outcomes">
          <li><h3>Living Environments</h3><p>Dynamic worlds that respond to movement, light and changing conditions.</p></li>
          <li><h3>Real-Time Simulation</h3><p>Interactive systems that react as the action unfolds.</p></li>
          <li><h3>Intelligent Environments</h3><p>Simulated characters, moving vehicles and responsive surroundings.</p></li>
          <li><h3>Physics and Destruction</h3><p>Objects and environments that respond to simulated forces.</p></li>
        </ul>
        <div className="demo-door">
          <div>
            <h3>The 3D technology demonstration</h3>
            <p>Move the sun, send out a drone and set off a charge. It is an AimPlify demonstration built for this site, not FRONTLINE gameplay.</p>
          </div>
          <Btn primary href="/games/technology">Explore 3D Technology</Btn>
        </div>
      </Band>

      <Band id="development" title="Currently in Development" intro="FRONTLINE is an ongoing game project. We're developing its gameplay, environments, systems and visual experience.">
        <ol className="roadmap">
          <li className="is-now">
            <h3>Now</h3>
            <ul>{['Gameplay development', '3D environments', 'AI systems', 'Performance optimization', 'Testing and refinement'].map((x) => <li key={x}>{x}</li>)}</ul>
          </li>
          <li><h3>2027</h3><p>Target single-player release March 25, subject to change.</p></li>
          <li><h3>Later in 2027</h3><p>Multiplayer planned. It is not playable today.</p></li>
        </ol>
        <p className="limits">FRONTLINE is a war game and will contain simulated combat and violence.</p>
      </Band>

      <Close title="See real-time 3D at work." text="A short, hands-on demonstration that runs on this page's own site." href="/games/technology" label="Explore 3D Technology" second={{ label: 'Back to the atrium', href: '/#games' }} />
    </Page>
  )
}
