/**
 * One monthly package, presented in its own bay of the consultation suite. Each package has its own address; moving
 * between them keeps the room and walks the camera across, and the browser's Back and Forward follow.
 */
import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { Btn, Footer, Header } from '@/components/Chrome'
import { Compare } from '@/components/Compare'
import { SuiteView } from '@/components/SuiteView'
import { AFTER_CHOOSING, CUSTOM_QUOTE, PLANS, WEBSITE_RANGE, type PlanId } from '@/content/packages'
import { Band, Facts, Steps } from './shared'

const fromAddress = (): number => {
  const id = /\/packages\/([a-z-]+)/.exec(window.location.pathname)?.[1]
  return Math.max(0, PLANS.findIndex((p) => p.id === id))
}

export function PackagePage() {
  const [index, setIndex] = useState(fromAddress)
  const plan = PLANS[index]!
  const choose = `/start.html?plan=${plan.id}`

  const pick = useCallback((id: PlanId) => {
    const next = PLANS.findIndex((p) => p.id === id)
    if (next < 0) return
    if (next !== fromAddress()) window.history.pushState(null, '', `/packages/${id}`)
    setIndex(next)
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [])

  useEffect(() => {
    const moved = () => setIndex(fromAddress())
    window.addEventListener('popstate', moved)
    return () => window.removeEventListener('popstate', moved)
  }, [])
  useEffect(() => {
    document.title = `${plan.name}, $${plan.price} a month | AimPlify`
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', `https://aimplify.one/packages/${plan.id}`)
  }, [plan])

  const link = (e: React.MouseEvent, id: PlanId) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    pick(id)
  }

  return (
    <div className="page page--package" style={{ '--accent': plan.accent } as CSSProperties}>
      <Header startHref={choose} />
      <main>
        <section className="suite-hero" aria-labelledby="h-plan">
          <SuiteView view={index} nudge={0.2} />
          <div className="suite-words">
            <nav className="tiers" aria-label="Monthly packages">
              {PLANS.map((p) => (
                <a key={p.id} href={`/packages/${p.id}`} aria-current={p.id === plan.id ? 'page' : undefined} style={{ '--accent': p.accent } as CSSProperties} onClick={(e) => link(e, p.id)}>
                  <span>{p.name}</span>
                  <small>${p.price}</small>
                </a>
              ))}
            </nav>
            <div className="suite-card" key={plan.id}>
              <h1 id="h-plan">{plan.name}</h1>
              <p className="suite-price"><strong>${plan.price}</strong> a month</p>
              <p className="suite-for">{plan.forWho}</p>
              <ul className="suite-items">{plan.items.map((t) => <li key={t}>{t}</li>)}</ul>
              <div className="panel-actions">
                <Btn primary href={choose}>Choose {plan.name}</Btn>
                <Btn href="#compare">Compare packages</Btn>
              </div>
              <p className="panel-note">Choosing sends an inquiry. Nothing is billed and no subscription starts.</p>
            </div>
          </div>
        </section>

        <Band id="included" title={`What ${plan.name} includes`}>
          <Facts items={plan.details} />
          <p className="limits">{plan.limits}</p>
          <div className="panel-actions"><Btn primary href={choose}>Request this package</Btn></div>
        </Band>

        <Band id="compare" wide title="Compare the three" intro="Pick a name to see that package.">
          <Compare selected={plan.id} onPick={pick} />
        </Band>

        <Band title="Quoted separately" intro="These depend on the work involved, so they are scoped and priced on their own.">
          <Facts items={CUSTOM_QUOTE} />
        </Band>

        <Band title="Need the website built too?" intro={`A website project is typically ${WEBSITE_RANGE}, depending on scope. Monthly packages are separate from the build unless your quote says it is included.`}>
          <div className="panel-actions">
            <Btn primary href={`/start.html?need=website&plan=${plan.id}`}>New website plus {plan.name}</Btn>
            <Btn href="/websites.html">See website work</Btn>
          </div>
        </Band>

        <Band title="What happens after you choose">
          <Steps items={AFTER_CHOOSING} />
        </Band>

        <section className="close">
          <h2>{plan.name}, ${plan.price} a month.</h2>
          <p>Send the request and we will talk it through before anything starts.</p>
          <div className="panel-actions">
            <Btn primary href={choose}>Choose {plan.name}</Btn>
            <Btn href="/pricing.html">All pricing</Btn>
          </div>
        </section>
      </main>
      <Footer />
      <div className="dock dock--plan">
        <p><strong>{plan.name}</strong> ${plan.price} a month</p>
        <a className="btn btn--primary" href={choose}>Choose {plan.name}</a>
      </div>
    </div>
  )
}
