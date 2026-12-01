import { useEffect, useRef, useState } from 'react'
import { Btn } from '@/components/Chrome'
import { COLOR } from '@/content/rooms'
import { Band, Close, Facts, Hero, Page, Steps } from './shared'

interface Flow {
  id: string
  label: string
  steps: { title: string; text: string }[]
}

const FLOWS: Flow[] = [
  { id: 'full', label: 'Inquiry to follow-up', steps: [
    { title: 'Customer inquiry', text: 'Someone calls, fills in a form or sends a message.' },
    { title: 'Lead capture', text: 'Their name, contact and need are saved in one place.' },
    { title: 'AI processing', text: 'The request is read, sorted and answered or routed.' },
    { title: 'Booking', text: 'A time is reserved where your calendar is connected.' },
    { title: 'Notifications', text: 'You and the customer are told what happens next.' },
    { title: 'Follow-up', text: 'A reminder or check-in goes out later.' },
  ] },
  { id: 'form', label: 'A website inquiry', steps: [
    { title: 'Form sent', text: 'A visitor asks about a service on your website.' },
    { title: 'Saved and sorted', text: 'The request is recorded with the service they picked.' },
    { title: 'You are told', text: 'The right person gets the details straight away.' },
    { title: 'They hear back', text: 'The customer receives a confirmation that you have it.' },
    { title: 'Followed up', text: 'If it sits unanswered, a reminder brings it back.' },
  ] },
  { id: 'call', label: 'A missed call', steps: [
    { title: 'Phone rings', text: 'Everyone is with a customer, or you are closed.' },
    { title: 'Martian answers', text: 'It asks what the caller needs.' },
    { title: 'Time offered', text: 'Open slots come from your calendar.' },
    { title: 'Booked', text: 'The appointment is recorded.' },
    { title: 'Reminder set', text: 'The customer is reminded before the visit.' },
  ] },
  { id: 'booking', label: 'An online booking', steps: [
    { title: 'Time chosen', text: 'A customer picks a service and a time.' },
    { title: 'Calendar updated', text: 'The slot is taken, so it cannot be double-booked.' },
    { title: 'Confirmation', text: 'The customer gets the details.' },
    { title: 'Reminder', text: 'A message goes out before the appointment.' },
    { title: 'After the visit', text: 'A follow-up asks how it went or offers the next booking.' },
  ] },
]

function FlowDemo() {
  const [id, setId] = useState(FLOWS[0]!.id)
  const [step, setStep] = useState(-1)
  const flow = FLOWS.find((f) => f.id === id)!
  const box = useRef<HTMLDivElement>(null)
  const timer = useRef(0)
  const running = step >= 0 && step < flow.steps.length - 1

  // plays by itself the first time it is seen
  useEffect(() => {
    const watch = new IntersectionObserver(([e]) => { if (e!.isIntersecting) { setStep((s) => (s < 0 ? 0 : s)); watch.disconnect() } }, { threshold: 0.4 })
    if (box.current) watch.observe(box.current)
    return () => watch.disconnect()
  }, [])
  useEffect(() => {
    if (!running) return
    timer.current = window.setTimeout(() => setStep((s) => s + 1), 1300)
    return () => window.clearTimeout(timer.current)
  }, [running, step])

  return (
    <div className="flow" ref={box}>
      <div className="toggle" role="group" aria-label="What happens first">
        {FLOWS.map((f) => <button key={f.id} type="button" aria-pressed={f.id === id} onClick={() => { setId(f.id); setStep(0) }}>{f.label}</button>)}
      </div>
      <ol className="flow-line" key={id}>
        {flow.steps.map((s, i) => (
          <li key={s.title} className={i <= step ? 'is-done' : ''} aria-current={i === step ? 'step' : undefined}>
            <i aria-hidden="true" />
            <h3>{s.title}</h3>
            <p>{s.text}</p>
          </li>
        ))}
      </ol>
      <div className="flow-foot">
        <button type="button" className="btn" disabled={running} onClick={() => setStep(0)}>Play it again</button>
        <p>An example of how a system can be set up. Yours is built around the tools you use.</p>
      </div>
    </div>
  )
}

export function AutomationPage() {
  return (
    <Page accent={COLOR.teal}>
      <Hero room="systems" title="We connect the whole business." text="Booking, scheduling, forms, inquiries and follow-up, set up to hand work to each other so nobody retypes it or forgets it." note="The workflow and dashboard in the room use example data.">
        <Btn primary href="/start.html?need=automation">Build my system</Btn>
        <Btn href="#how">See how it works</Btn>
      </Hero>

      <Band id="how" wide title="See how it works" intro="Choose what happens first and follow it through.">
        <FlowDemo />
      </Band>

      <Band title="What we set up">
        <Facts items={[
          ['Booking systems', 'Customers choose a service and a time online.'],
          ['Scheduling', 'Your calendar stays accurate, with reminders before visits.'],
          ['AI receptionists', 'Calls and messages answered when you cannot.'],
          ['Form handling', 'Short forms that collect what you need and arrive where you will see them.'],
          ['Notifications', 'The right person hears about each request.'],
          ['Workflow automation', 'Repeated steps handed from one tool to the next.'],
          ['Business integrations', 'We link the tools you already use, where those tools allow it.'],
          ['Customer follow-ups', 'Confirmations and check-ins sent without anyone remembering to.'],
        ]} />
        <p className="limits">Not every platform can be connected. We check what yours supports before promising anything.</p>
      </Band>

      <Band title="From first call to running system">
        <Steps items={[
          ['Map the day', 'We list where requests come from and what happens to them now.'],
          ['Pick the first win', 'We start with the step that costs you the most time or business.'],
          ['Build and test', 'We connect it and run real examples through it with you.'],
          ['Keep it running', 'Monthly packages cover upkeep and changes as the business grows.'],
        ]} />
      </Band>

      <Close title="What do you keep doing by hand?" text="Tell us, and we will show you what can run itself." href="/start.html?need=automation" label="Build my system" second={{ label: 'Meet Martian AI', href: '/ai-receptionist.html' }} />
    </Page>
  )
}
