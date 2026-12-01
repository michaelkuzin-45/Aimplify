import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Btn } from '@/components/Chrome'
import { WEBSITE_RANGE } from '@/content/packages'
import { COLOR } from '@/content/rooms'
import { DEMOS, type Demo } from '@/content/showcase'
import { Band, Close, Facts, Hero, Page, Steps } from './shared'

/** A demonstration, running at phone size inside this page. */
function PhonePreview({ demo, close }: { demo: Demo | null; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = dialog.current!
    if (demo && !d.open) d.showModal()
    if (!demo && d.open) d.close()
  }, [demo])
  return (
    <dialog ref={dialog} className="try-phone" aria-label={demo ? `${demo.name} at phone size` : 'Phone preview'} onClose={close} onClick={(e) => { if (e.target === e.currentTarget) close() }}>
      {demo && (
        <div>
          <header>
            <p>{demo.name} on a phone</p>
            <button type="button" onClick={close}>Close</button>
          </header>
          <div className="try-device"><iframe title={`${demo.name} at phone size`} src={`${demo.href}?embed=1`} /></div>
          <a href={demo.href}>Open it full size</a>
        </div>
      )}
    </dialog>
  )
}

export function WebsitesPage() {
  const [preview, setPreview] = useState<Demo | null>(null)
  return (
    <Page accent={COLOR.cyan}>
      <Hero room="websites" title="Websites you can step into." text="Three complete demonstration websites, built to be used: a luxury car rental, a home services company and a premium online store. Yours is designed from your own business.">
        <Btn primary href="#showcase">Open the showroom</Btn>
        <Btn href="/start.html?need=website">Start your project</Btn>
      </Hero>

      <Band id="showcase" wide title="The showroom" intro="Conceptual demonstrations, not client work. None is a real business, and nothing typed into their forms is sent. Each has its own pages and an automation example.">
        <ul className="shows">
          {DEMOS.map((d) => (
            <li key={d.id} className="show" style={{ '--demo': d.accent } as CSSProperties}>
              <a className="show-picture" href={d.href} tabIndex={-1} aria-hidden="true">
                <img className="show-wide" src={`/images/websites/${d.id}.webp`} alt="" width="1440" height="900" loading="lazy" />
                <img className="show-tall" src={`/images/websites/${d.id}-phone.webp`} alt="" width="390" height="800" loading="lazy" />
              </a>
              <div className="show-words">
                <p className="show-kind">{d.kind}</p>
                <h3>{d.short}</h3>
                <p>{d.line}</p>
                <ul>{d.shows.map((s) => <li key={s}>{s}</li>)}</ul>
                <div className="panel-actions">
                  <Btn primary href={d.href}>Open the demo</Btn>
                  <button type="button" className="btn" onClick={() => setPreview(d)}>View on a phone</button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </Band>

      <Band title="What we do">
        <Facts items={[
          ['Website development', 'A new site designed around your business, not poured into a template.'],
          ['Redesigns', 'Your current site rebuilt to look the part and be easier to use.'],
          ['Interactive 3D', 'Models people can turn and explore, where they help someone decide.'],
          ['Phone layouts', 'Most visitors arrive on a phone, so that layout gets its own design.'],
          ['Booking and enquiries', 'Customers ask for a time or send a request without calling.'],
          ['Care after launch', 'Monthly packages cover hosting, upkeep and changes.'],
        ]} />
      </Band>

      <Band title="How a project runs">
        <Steps items={[
          ['Talk it through', 'You tell us what the business does and what you want the site to achieve. We agree on scope and price.'],
          ['Design', 'We set the look and the pages, and you tell us what to change.'],
          ['Build', 'We build it for phones and computers, with your forms and booking connected.'],
          ['Launch and look after', 'We put it online. A monthly package keeps it maintained and up to date.'],
        ]} />
      </Band>

      <Band title={`Typically ${WEBSITE_RANGE}`} intro="The price depends on scope: how many pages, how custom the design is, and whether 3D, booking, an AI receptionist or automations are part of it.">
        <div className="panel-actions">
          <Btn primary href="/start.html?need=website">Get a price for your site</Btn>
          <Btn href="/pricing.html">See monthly packages</Btn>
        </div>
      </Band>

      <Close title="This could be your business." text="Tell us about it. A few details are enough to start." href="/start.html?need=website" label="Start your project" second={{ label: 'Already have a site? Ask about a redesign', href: '/start.html?need=redesign' }} />
      <PhonePreview demo={preview} close={() => setPreview(null)} />
    </Page>
  )
}
