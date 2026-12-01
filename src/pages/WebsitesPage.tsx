import { useState } from 'react'
import { Btn } from '@/components/Chrome'
import { SampleSite } from '@/components/SampleSite'
import { INDUSTRIES } from '@/data/industries'
import type { Industry } from '@/lib/journey'
import { PHONE_SCREENS, SCREENS } from '@/content/screens'
import { WEBSITE_RANGE } from '@/content/packages'
import { COLOR } from '@/content/rooms'
import { Band, Close, Facts, Hero, Page, Steps } from './shared'

function Toggle<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="toggle" role="group" aria-label={label}>
      {options.map(([v, name]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{name}</button>)}
    </div>
  )
}

function TryASite() {
  const [industry, setIndustry] = useState<Industry>('car-rental')
  const [version, setVersion] = useState<'before' | 'after'>('after')
  const [device, setDevice] = useState<'desktop' | 'phone'>(() => (window.innerWidth < 760 ? 'phone' : 'desktop'))
  return (
    <div className="try">
      <div className="try-controls">
        <Toggle label="Kind of business" value={industry} onChange={setIndustry} options={INDUSTRIES.map((i) => [i.id, i.label])} />
        <Toggle label="Before or after" value={version} onChange={setVersion} options={[['before', 'Before'], ['after', 'After']]} />
        <Toggle label="Screen size" value={device} onChange={setDevice} options={[['desktop', 'Computer'], ['phone', 'Phone']]} />
      </div>
      <div className={`frame frame--${device}`}>
        <div className="frame-bar" aria-hidden="true"><i /><i /><i /></div>
        <div className="frame-screen">
          <SampleSite industry={industry} version={version} device={device} />
        </div>
      </div>
    </div>
  )
}

export function WebsitesPage() {
  return (
    <Page accent={COLOR.cyan}>
      <Hero room="websites" title="Websites that make people want to call." text="New websites and redesigns that look premium, load fast on every phone and turn visitors into inquiries.">
        <Btn primary href="/start.html?need=website">Start your project</Btn>
        <Btn href="#samples">Try a sample site</Btn>
      </Hero>

      <Band title="What we do">
        <Facts items={[
          ['Website development', 'A new site designed around your business, not poured into a template.'],
          ['Redesigns', 'Your current site rebuilt to look the part and be easier to use.'],
          ['Mobile optimization', 'Most visitors arrive on a phone, so that layout is designed first-class.'],
          ['Booking forms', 'Customers ask for a time or send a request without calling.'],
          ['Lead capture', 'Clear calls to action, so interest becomes a name and a number.'],
          ['Maintenance', 'Monthly packages cover hosting, upkeep and changes after launch.'],
          ['Business automation', 'Add an AI receptionist, scheduling or follow-up when you are ready.'],
        ]} />
      </Band>

      <Band id="samples" wide title="Before and after, live" intro="Pick a kind of business and compare. The new versions work: open a service, send a request, ask the chat. Every business here is invented, and nothing you type is sent.">
        <TryASite />
      </Band>

      <Band wide title="Different businesses, different looks" intro="Concept designs for invented businesses. Yours is designed from your own work.">
        <div className="gallery">
          {SCREENS.map((s) => (
            <figure key={s.id}>
              <div><img src={s.src} alt={`${s.name} website concept`} loading="lazy" /></div>
              <figcaption>{s.name}, concept design</figcaption>
            </figure>
          ))}
        </div>
      </Band>

      <Band wide title="At phone size" intro="The same care on the screen most customers will use.">
        <div className="phones">
          {PHONE_SCREENS.map((s) => (
            <figure key={s.id}>
              <div><img src={s.src} alt={`${s.name} website concept on a phone`} loading="lazy" /></div>
              <figcaption>{s.name}, concept design</figcaption>
            </figure>
          ))}
        </div>
      </Band>

      <Band title="How a project runs">
        <Steps items={[
          ['Talk it through', 'You tell us what the business does and what you want the site to achieve. We agree on scope and price.'],
          ['Design', 'We set the look and the pages, and you tell us what to change.'],
          ['Build', 'We build it for phones and computers, with your forms and booking connected.'],
          ['Launch and look after', 'We put it online. A monthly package keeps it maintained and up to date.'],
        ]} />
      </Band>

      <Band title={`Typically ${WEBSITE_RANGE}`} intro="The price depends on scope: how many pages, how custom the design is, and whether booking, an AI receptionist or automations are part of it.">
        <div className="panel-actions">
          <Btn primary href="/start.html?need=website">Get a price for your site</Btn>
          <Btn href="/pricing.html">See monthly packages</Btn>
          <Btn href="/packages/care">Look at Care</Btn>
        </div>
      </Band>

      <Close title="This could be your business." text="Tell us about it. A few details are enough to start." href="/start.html?need=website" label="Start your project" second={{ label: 'Already have a site? Ask about a redesign', href: '/start.html?need=redesign' }} />
    </Page>
  )
}
