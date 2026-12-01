import { Btn } from '@/components/Chrome'
import { COLOR } from '@/content/rooms'
import { NovaTeaser } from '@/nova/NovaTeaser'
import { AGENTS } from '@/voice/agents'
import { speakWith } from '@/voice/store'
import { Band, Close, Facts, Hero, Page, Steps } from './shared'

const ORDER = [
  { agent: AGENTS.martian, anchor: 'talk-to-martian', title: 'Experience Martian', picture: '/images/voice/martian.webp' },
  { agent: AGENTS.receptionist, anchor: 'aimplify-receptionist', title: 'Experience AimPlify Receptionist', picture: '' },
]

export function ReceptionistPage() {
  return (
    <Page accent={COLOR.violet}>
      <Hero room="martian" title="Meet Martian AI." text="An AI receptionist for your business. It answers customers, collects the details of a lead and helps book appointments, including when you are closed or busy. Speak with Martian here, now." note="The conversation on the glass is a sample. The buttons start a real one.">
        <Btn primary onClick={() => speakWith('martian')}>Speak with Martian</Btn>
        <Btn href="#choose">Choose an experience</Btn>
      </Hero>

      <section id="choose" className="choose" aria-labelledby="h-choose">
        <h2 id="h-choose">Two receptionists you can talk to</h2>
        <p>Each is its own assistant. Talk out loud or type; either way you stay right here.</p>
        <div className="choose-grid">
          {ORDER.map(({ agent, anchor, title, picture }) => (
            <article key={agent.key} id={anchor} className={`choose-card choose-card--${agent.key}`} style={{ '--accent': agent.accent, '--deep': agent.deep } as React.CSSProperties} aria-labelledby={`h-${anchor}`}>
              <div className="choose-art" aria-hidden="true">
                <span className="choose-rings"><i /><i /><i /></span>
                {picture ? <img src={picture} alt="" width={440} height={440} loading="lazy" /> : <span className="choose-core" />}
                <span className="choose-wave">{Array.from({ length: 31 }, (_, i) => <i key={i} style={{ '--i': i } as React.CSSProperties} />)}</span>
              </div>
              <h3 id={`h-${anchor}`}>{title}</h3>
              <p className="choose-role">{agent.role}</p>
              <p>{agent.intro}</p>
              <button type="button" className="btn btn--primary" onClick={() => speakWith(agent.key)}>{agent.cta}</button>
            </article>
          ))}
        </div>
        <p className="choose-fine">These are AI assistants. Nothing connects and your microphone stays off until you start a conversation. Voice technology and processing by ElevenLabs; conversations may be recorded. <a href="/privacy.html">Privacy notice</a></p>
      </section>

      <NovaTeaser />

      <Band title="What an AI receptionist can handle" intro="What yours does depends on how it is set up and what it is connected to.">
        <Facts items={[
          ['Answering', 'Picks up when you cannot, so a customer gets help instead of a voicemail box.'],
          ['Collecting leads', 'Asks what the customer needs and gathers the details you care about.'],
          ['Booking', 'Helps arrange a time, where it is connected to your calendar.'],
          ['Customer questions', 'Answers about your services, hours and common questions, using what you give it.'],
          ['Telling you', 'Passes on what happened, so you know who to call back and why.'],
          ['Follow-up', 'Works with reminders and follow-up messages as part of your system.'],
        ]} />
      </Band>

      <Band title="Getting set up">
        <Steps items={[
          ['Tell us how you work', 'Your services, hours, the questions people ask and what counts as a good lead.'],
          ['We configure it', 'It is set up with your information and connected to your booking and alerts where possible.'],
          ['You test it', 'Call it, ask it hard questions, and tell us what to change.'],
          ['Go live', 'It starts answering. Call usage and outside service costs are set out in your agreement.'],
        ]} />
      </Band>

      <Close title="Stop losing the calls you cannot take." text="Tell us what your phone has to handle." href="/start.html?need=martian" label="Set up an AI receptionist" second={{ label: 'See monthly packages', href: '/pricing.html' }} />
    </Page>
  )
}
