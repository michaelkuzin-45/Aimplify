import { useState } from 'react'
import { Btn, Footer, Header } from '@/components/Chrome'
import { Compare } from '@/components/Compare'
import { Packages } from '@/components/Packages'
import { SuiteView } from '@/components/SuiteView'
import { AFTER_CHOOSING, CUSTOM_QUOTE, WEBSITE_RANGE } from '@/content/packages'
import { COLOR } from '@/content/rooms'
import { Band, Close, Facts, Steps } from './shared'

export function PricingPage() {
  const [look, setLook] = useState(-1)
  return (
    <div className="page page--pricing" style={{ '--accent': COLOR.champagne } as React.CSSProperties}>
      <Header />
      <main>
        <section className="hero hero--packages">
          <SuiteView view={look} rise={0.11} />
          <div className="hero-words">
            <h1>Clear starting points.</h1>
            <p className="panel-text">A website project is typically {WEBSITE_RANGE}. A monthly package looks after it from there.</p>
            <div className="panel-actions">
              <Btn primary href="#monthly">See monthly packages</Btn>
              <Btn href="#website">Website builds</Btn>
            </div>
          </div>
        </section>

        <Band id="monthly" wide title="Monthly packages" intro="Open a package to see exactly what it covers. We confirm the details with you before you agree to anything.">
          <Packages onLook={setLook} />
        </Band>

        <Band wide title="Side by side">
          <Compare />
        </Band>

        <Band id="website" title={`Website projects: typically ${WEBSITE_RANGE}`} intro="A one-time project, priced by scope. It is separate from the monthly packages unless your quote includes one.">
          <Facts items={[
            ['Size', 'A focused few pages costs less than a large site.'],
            ['Design', 'How much custom design, motion and visual work you want.'],
            ['Redesign or new', 'Reusing good content from a current site can shorten the work.'],
            ['Systems', 'Booking, an AI receptionist, dashboards and automations add to the scope.'],
          ]} />
          <div className="panel-actions">
            <Btn primary href="/start.html?need=website">Get a price for your site</Btn>
            <Btn href="/start.html?need=website&plan=care">New website plus monthly care</Btn>
          </div>
        </Band>

        <Band title="Quoted separately">
          <Facts items={CUSTOM_QUOTE} />
        </Band>

        <Band title="What happens after you choose">
          <Steps items={AFTER_CHOOSING} />
        </Band>

        <Close title="Not sure which fits?" text="Tell us what you need and we will suggest a starting point." href="/start.html" label="Start a project" />
      </main>
      <Footer />
    </div>
  )
}
