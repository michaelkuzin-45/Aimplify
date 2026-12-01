/**
 * A plain statement of what this website does with what visitors give it. It describes how the site is built; it
 * should be updated whenever a form, a provider or anything stored in the browser changes.
 */
import { Footer, Header } from '@/components/Chrome'
import { Band } from './shared'

export function PrivacyPage() {
  return (
    <div className="page notice">
      <Header />
      <main>
        <section className="notice-head">
          <h1>Privacy notice</h1>
          <p>What this website collects, and who processes it. Last updated December 1, 2026.</p>
        </section>

        <Band title="When you send a request">
          <p>The request form collects what you type into it: your name and contact details, your business, what you need help with, any package and budget you choose, and your message.</p>
          <p>It is sent through Formspree, a form service, and delivered to AimPlify by email. AimPlify uses it to reply to you and to prepare what you asked about. Please don’t put passwords, payment details or other sensitive information in it.</p>
        </Band>

        <Band title="When you speak with an AI assistant">
          <p>Martian and the AimPlify AI Receptionist are AI assistants, not people. Their voice technology and processing are provided by ElevenLabs.</p>
          <p>Nothing is connected until you start a conversation. Your microphone is requested only after you press the button to start a voice conversation, and you can type instead. What you say or type is sent to ElevenLabs to produce replies, and conversations may be recorded and stored. Before your first conversation you are asked to agree to this. Please don’t share sensitive information.</p>
          <p>ElevenLabs handles that information under its own privacy policy.</p>
        </Band>

        <Band title="What stays in your browser">
          <p>This site keeps a few choices for the length of your browser tab: whether you chose pictures instead of 3D, where you were in the home page tour, and that you agreed to the conversation terms. Closing the tab clears them.</p>
          <p>The site does not add advertising or analytics trackers.</p>
        </Band>

        <Band title="Hosting">
          <p>The site is hosted by Netlify, which receives the ordinary technical details of a web request, such as your IP address and browser type, in order to deliver pages.</p>
        </Band>

        <Band title="Demonstration websites">
          <p>The sample sites in the showroom are demonstrations of invented businesses. Their forms send and store nothing.</p>
        </Band>

        <Band title="Questions or requests">
          <p>To ask what AimPlify holds about you, or to have it corrected or deleted, send a message through the <a href="/start.html">contact form</a>.</p>
        </Band>
      </main>
      <Footer />
    </div>
  )
}
