/**
 * FRONTLINE, announced inside a 3D gaming showroom. Only what is settled is said: the setting, that it is in
 * development, the target single-player date and that multiplayer is planned for later. No gameplay is claimed.
 */
import { useEffect, useState, type CSSProperties } from 'react'
import { COLOR } from '@/content/rooms'
import { RELEASE_DAY, calendarProgress, timeLeft } from '@/content/frontline'
import { FrontlineHero } from '@/frontline/Hero'
import { Band, Close, Page } from './shared'

/** The roadmap. The marker moves with the calendar, from the day the countdown began toward the target date. */
function Timeline() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 60000)
    return () => window.clearInterval(t)
  }, [])
  const k = calendarProgress(now)
  const left = timeLeft(now)
  // the three milestones sit at fixed places on the track; the marker travels between the first two
  const START = 7
  const TARGET = 55
  const LATER = 93
  const at = START + (TARGET - START) * k
  // the same journey, laid out downward on a phone
  const down = (x: number) => (x < 20 ? 8 : x < 70 ? 50 : 90)
  const at2 = 8 + 42 * k
  const pos = (x: number, y: number) => ({ '--x': `${x}%`, '--y': `${y}%` }) as CSSProperties
  const date = new Date(now).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
  return (
    <div className="tl">
      <div className="tl-track" aria-hidden="true">
        <i className="tl-line" />
        <i className="tl-fill" style={pos(at, at2)} />
        <i className="tl-dot" style={pos(START, down(START))} />
        <i className="tl-dot tl-dot--target" style={pos(TARGET, down(TARGET))} />
        <i className="tl-dot tl-dot--later" style={pos(LATER, down(LATER))} />
        <i className="tl-now" style={pos(at, at2)}><b>Today</b></i>
      </div>
      <ol className="tl-cards">
        <li className="is-now">
          <p className="tl-when">Now — in development</p>
          <h3>Currently in Development</h3>
          <p>Building and refining the single-player experience, gameplay systems, environments and performance.</p>
        </li>
        <li>
          <p className="tl-when">{RELEASE_DAY} — target single-player release</p>
          <h3>Single-Player Release</h3>
          <p className="tl-strong">Target: {RELEASE_DAY}</p>
          <p>The planned first public single-player release. The date is a target and is subject to change.</p>
        </li>
        <li>
          <p className="tl-when">Later 2027 — multiplayer</p>
          <h3>Multiplayer Expansion</h3>
          <p className="tl-strong">Planned for Later in 2027</p>
          <p>Multiplayer is planned as a later phase of the project.</p>
        </li>
      </ol>
      <p className="tl-note">
        {left.reached ? 'The target date has arrived.' : <><strong>{left.days} days</strong> remain to the target date.</>} The marker follows the calendar from December 1, 2026, when the countdown began, to the target date. It shows time as of {date}, not how much of the game is finished.
      </p>
    </div>
  )
}

export function GamesPage() {
  return (
    <Page accent={COLOR.steel}>
      <FrontlineHero />

      <Band id="release" title="Release information">
        <div className="fl-release">
          <div><p className="fl-k">Single-Player Target Release</p><p className="fl-v">{RELEASE_DAY}</p><p className="fl-s">Target date, subject to change.</p></div>
          <div><p className="fl-k">Multiplayer</p><p className="fl-v">Planned for Later in 2027</p><p className="fl-s">Not part of the first release.</p></div>
        </div>
      </Band>

      <Band id="roadmap" wide title="The road to release" intro="From development today to the planned 2027 releases.">
        <Timeline />
      </Band>

      <Close title="See what else AimPlify builds." text="Websites, AI receptionists and business automation, made by the same studio." href="/websites.html" label="Explore websites" second={{ label: 'Back to the atrium', href: '/#games' }} />
    </Page>
  )
}
