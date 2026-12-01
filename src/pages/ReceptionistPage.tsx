import { AiDemos } from '@/components/AiDemos'
import { Btn } from '@/components/Chrome'
import { Simulator } from '@/components/Simulator'
import { COLOR } from '@/content/rooms'
import { Band, Close, Facts, Hero, Page, Steps } from './shared'

export function ReceptionistPage() {
  return (
    <Page accent={COLOR.violet}>
      <Hero room="martian" title="Introducing Martian AI." text="An AI receptionist for your business. It can answer customers, collect the details of a lead and help book appointments, including when you are closed or busy." note="The conversation on screen is a sample.">
        <Btn primary href="#talk-to-martian">Talk to Martian</Btn>
        <Btn href="#aimplify-receptionist">AimPlify receptionist demo</Btn>
      </Hero>

      <Band id="try" wide title="Talk to a live assistant" intro="Two demonstrations you can try now, by voice or by typing.">
        <AiDemos />
      </Band>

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

      <Band wide title="Three everyday calls" intro="A scripted sample, so you can see the shape of a conversation.">
        <Simulator />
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
