import { Btn, Footer, Header } from '@/components/Chrome'
import { Still } from '@/components/Still'

export function NotFoundPage() {
  return (
    <div className="page page--lost">
      <Header />
      <main>
        <section className="hero">
          <div className="room-view" aria-hidden="true"><Still id="atrium" eager /></div>
          <div className="hero-words">
            <h1>That page is not here.</h1>
            <p className="panel-text">The address may have changed. The atrium is a good place to find your way.</p>
            <div className="panel-actions">
              <Btn primary href="/">Go to the atrium</Btn>
              <Btn href="/start.html">Start a project</Btn>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
