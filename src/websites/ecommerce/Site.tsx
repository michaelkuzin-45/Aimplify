/** Premium E-Commerce Website Demo: a home-audio store. A conceptual example, not a real business. No payment is taken. */
import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { DemoBar, DemoForm, Safe3D, has3D, useView } from '../shared/demo'
import { AutomationFlow, Card, Message } from '../shared/Automation'
import type { Finish, Model } from './Speaker'
import './ecommerce.css'

const SpeakerView = lazy(() => import('./Speaker').then((m) => ({ default: m.SpeakerView })))

interface Product { id: Model; name: string; kind: string; price: number; line: string; blurb: string; specs: [string, string][]; finishes: Finish[]; best: string }
const PRODUCTS: Product[] = [
  { id: 'bookshelf', name: 'Bookshelf Speakers', kind: 'Speakers · pair', price: 1290, line: 'Two-way bookshelf speakers with a hand-finished cabinet.', blurb: 'A compact pair with a soft-dome tweeter and a 5-inch woofer, built to sound open from a shelf, a stand or a desk. The cabinet is veneered or satin-finished and the front is left open to show the drivers.', best: 'Small and medium rooms, desktops and bookshelves', finishes: ['walnut', 'black', 'white'], specs: [['Design', 'Two-way, ported'], ['Tweeter', '1 in soft dome'], ['Woofer', '5.25 in'], ['Response', '48 Hz to 25 kHz'], ['Sensitivity', '87 dB'], ['Impedance', '6 ohm nominal'], ['Size', '15 × 8.7 × 11 in'], ['Weight', '11 lb each']] },
  { id: 'tower', name: 'Floorstanding Speakers', kind: 'Speakers · pair', price: 2490, line: 'Tall three-driver towers for a full, room-filling sound.', blurb: 'A pair of slim towers with a dome tweeter and three woofers, tuned for scale and low-end weight without a separate subwoofer in many rooms.', best: 'Large rooms and listening spaces', finishes: ['walnut', 'black', 'white'], specs: [['Design', 'Three-way, ported'], ['Tweeter', '1 in soft dome'], ['Woofers', 'Three, 6 in'], ['Response', '32 Hz to 25 kHz'], ['Sensitivity', '90 dB'], ['Impedance', '6 ohm nominal'], ['Size', '39 × 9.5 × 12 in'], ['Weight', '38 lb each']] },
  { id: 'wireless', name: 'Wireless Speaker', kind: 'Wireless · single', price: 499, line: 'A compact, fabric-wrapped speaker you can place anywhere.', blurb: 'A single speaker with a wrapped fabric body and a touch ring on top. It connects over your home network and Bluetooth, and can be paired with a second one for stereo.', best: 'Kitchens, bedrooms and small spaces', finishes: ['black', 'white', 'walnut'], specs: [['Design', 'Wireless, 360° fabric'], ['Connection', 'Wi-Fi and Bluetooth'], ['Pairing', 'Stereo pair with a second'], ['Controls', 'Touch ring and app'], ['Power', 'Mains'], ['Size', '8.7 × 3.9 in'], ['Weight', '4.4 lb']] },
  { id: 'sub', name: 'Powered Subwoofer', kind: 'Subwoofer · single', price: 899, line: 'A sealed 10-inch subwoofer for depth without boom.', blurb: 'A compact sealed subwoofer with its own amplifier, made to add low-end foundation to bookshelf or tower speakers.', best: 'Adding bass to any speaker pair', finishes: ['black', 'white', 'walnut'], specs: [['Design', 'Sealed, powered'], ['Driver', '10 in'], ['Response', '24 Hz to 200 Hz'], ['Amplifier', '300 W'], ['Inputs', 'Line and speaker level'], ['Size', '14 × 14 × 14 in'], ['Weight', '30 lb']] },
]
const ACCESSORIES = [{ id: 'stands', name: 'Speaker stands, pair', price: 149 }, { id: 'cable', name: 'Speaker cable, 12 ft pair', price: 39 }]
const FINISH_NAME: Record<Finish, string> = { walnut: 'Walnut', black: 'Satin black', white: 'Satin white' }
const FINISH_COLOR: Record<Finish, string> = { walnut: '#6b4429', black: '#171718', white: '#ebe8e2' }
const VIEWS = ['home', 'shop', ...PRODUCTS.map((p) => `product-${p.id}`), 'compare', 'cart', 'checkout', 'automation'] as const
type View = (typeof VIEWS)[number]
const usd = (n: number) => `$${n.toLocaleString('en-US')}`
const IMG = (m: Model, f: Finish) => `/images/websites/shop-${m}-${f}.webp`

interface Line { key: string; id: string; name: string; finish?: Finish; price: number; qty: number; image?: string }
const STORE = 'aimplify-demo-cart'
const load = (): Line[] => { try { return JSON.parse(sessionStorage.getItem(STORE) ?? '[]') } catch { return [] } }

function Viewer({ product, finish, auto }: { product: Product; finish: Finish; auto?: boolean }) {
  return (
    <div className="ec-viewer">
      <img src={IMG(product.id, finish)} alt={`${product.name}, ${FINISH_NAME[finish]}`} width="900" height="900" />
      {has3D && (
        <Safe3D fallback={null}>
          <Suspense fallback={null}><SpeakerView model={product.id} finish={finish} className="ec-canvas" /></Suspense>
        </Safe3D>
      )}
      {auto && <p className="ec-hint">Drag to turn the speaker.</p>}
    </div>
  )
}

const ANSWERS: [string, string][] = [
  ['Which speaker suits a small room?', 'For a small room, the Bookshelf Speakers are the usual starting point: they are compact, and the Wireless Speaker works well where you do not want cables.'],
  ['What is the difference between the Bookshelf and the Floorstanding speakers?', 'The Floorstanding Speakers have three woofers and go lower, from 32 Hz, so they fill a large room more easily. The Bookshelf Speakers are smaller and go down to 48 Hz, and can be paired with the Powered Subwoofer.'],
  ['Do I need a subwoofer?', 'With the Floorstanding Speakers, many rooms do not. With Bookshelf Speakers, a subwoofer adds low-end depth. It depends on the room and on taste.'],
  ['Which one works without cables?', 'The Wireless Speaker connects over Wi-Fi and Bluetooth. The others use a separate amplifier or receiver.'],
]
function Assistant() {
  const [asked, setAsked] = useState<number | null>(null)
  return (
    <div className="ec-assist">
      <p className="flow-badge">Simulated assistant. Its answers are written in advance and it is not connected to an AI service.</p>
      <h3>Product assistant (simulation)</h3>
      <div className="ec-chat" aria-live="polite">
        <p className="ec-bot">Hello. Ask me to compare speakers. Choose a question:</p>
        {asked !== null && <><p className="ec-you">{ANSWERS[asked]![0]}</p><p className="ec-bot">{ANSWERS[asked]![1]}</p></>}
      </div>
      <div className="ec-asks">{ANSWERS.map(([q], i) => <button key={q} type="button" onClick={() => setAsked(i)}>{q}</button>)}</div>
    </div>
  )
}

const FLOW = [
  { title: 'Customer views a product', actor: 'Customer', detail: 'A shopper reads about a pair of speakers, turns the 3D model and picks a finish.', preview: <Card title="Product view" tag="Browsing" lines={[['Product', 'Bookshelf Speakers'], ['Finish', 'Walnut'], ['Price', '$1,290 (illustrative)']]} /> },
  { title: 'Adds the item to the cart', actor: 'Customer', detail: 'The cart updates instantly and suggests accessories that go with it.', preview: <Card title="Cart" tag="1 item" lines={[['Bookshelf Speakers', '$1,290'], ['Suggested', 'Speaker stands, $149'], ['Subtotal', '$1,290']]} /> },
  { title: 'Checkout is simulated', actor: 'Customer', detail: 'Shipping details are collected. In this demonstration no payment is taken and nothing is sent.', preview: <Card title="Checkout" tag="Demo" lines={[['Contact', 'Sample customer'], ['Shipping', 'Sample address'], ['Payment', 'Not processed in this demo']]} /> },
  { title: 'The order enters the fulfillment workflow', actor: 'System', detail: 'The order is created once, stock is reserved and the warehouse gets a pick list.', preview: <Card title="Order DEMO-1042" tag="Processing" lines={[['Stock', 'Reserved'], ['Pick list', 'Generated'], ['Shipping label', 'Queued'], ['Owner', 'Fulfillment team']]} /> },
  { title: 'A confirmation is generated', actor: 'System to customer', detail: 'The customer gets a clear order confirmation, and later a shipping update.', preview: <Message to="Sample customer" subject="Order DEMO-1042 confirmed" body="Thank you for your order. We will email you again when it ships. This preview shows what a real confirmation could look like." /> },
]

function FullSite() {
  const [view, go] = useView(VIEWS)
  const [menu, setMenu] = useState(false)
  const [cart, setCart] = useState<Line[]>(load)
  const [finish, setFinish] = useState<Finish>('walnut')
  const [filter, setFilter] = useState('All')
  const [sort, setSort] = useState('Featured')
  const [extras, setExtras] = useState<string[]>([])
  const [order, setOrder] = useState<{ no: string; lines: Line[]; total: number; name: string } | null>(null)
  const [added, setAdded] = useState('')
  useEffect(() => { try { sessionStorage.setItem(STORE, JSON.stringify(cart)) } catch { /* private window */ } }, [cart])
  useEffect(() => { window.scrollTo(0, 0); setMenu(false); setAdded(''); setExtras([]) }, [view])
  const product = PRODUCTS.find((p) => `product-${p.id}` === view)
  useEffect(() => { if (product) setFinish(product.finishes[0]!) }, [product])
  const open = (v: View) => go(v)
  const count = cart.reduce((n, l) => n + l.qty, 0)
  const subtotal = cart.reduce((n, l) => n + l.qty * l.price, 0)
  const add = (line: Omit<Line, 'qty'>) => setCart((c) => (c.some((l) => l.key === line.key) ? c.map((l) => (l.key === line.key ? { ...l, qty: l.qty + 1 } : l)) : [...c, { ...line, qty: 1 }]))
  const addProduct = (p: Product, f: Finish) => {
    add({ key: `${p.id}-${f}`, id: p.id, name: p.name, finish: f, price: p.price, image: IMG(p.id, f) })
    for (const id of extras) { const a = ACCESSORIES.find((x) => x.id === id)!; add({ key: a.id, id: a.id, name: a.name, price: a.price }) }
    setAdded(p.name)
  }
  const shown = useMemo(() => {
    const list = PRODUCTS.filter((p) => filter === 'All' || p.kind.startsWith(filter))
    return sort === 'Price: low to high' ? [...list].sort((a, b) => a.price - b.price) : sort === 'Price: high to low' ? [...list].sort((a, b) => b.price - a.price) : list
  }, [filter, sort])
  const nav: [View, string][] = [['home', 'Home'], ['shop', 'Shop'], ['compare', 'Compare'], ['automation', 'How it works']]
  const current = product ? 'shop' : view

  return (
    <div className="ec">
      <div className="ec-top"><p>Illustrative prices. This is a demonstration store: no payment is taken and nothing ships.</p></div>
      <header className="ec-head">
        <button type="button" className="ec-brand" onClick={() => open('home')}>Home Audio<small>Store demo</small></button>
        <button type="button" className="ec-menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? 'Close' : 'Menu'}</button>
        <nav aria-label="Premium E-Commerce Website Demo" className={menu ? 'is-open' : undefined}>
          {nav.map(([v, n]) => <button key={v} type="button" aria-current={v === current ? 'page' : undefined} onClick={() => open(v)}>{n}</button>)}
        </nav>
        <button type="button" className="ec-cart" onClick={() => open('cart')} aria-label={`Cart, ${count} items`}>Cart <b>{count}</b></button>
      </header>

      <main key={view}>
        {view === 'home' && (
          <>
            <section className="ec-hero" aria-labelledby="ec-h">
              <div className="ec-hero-words">
                <p className="ec-kicker">Premium home audio</p>
                <h1 id="ec-h">Listening, made beautiful.</h1>
                <p>Hand-finished speakers designed for the room you actually live in.</p>
                <div className="ec-row"><button type="button" className="ec-btn" onClick={() => open('shop')}>Shop speakers</button><button type="button" className="ec-btn ec-btn--ghost" onClick={() => open('compare')}>Compare models</button></div>
              </div>
              <div>
                <Viewer product={PRODUCTS[0]!} finish={finish} auto />
                <div className="ec-swatches" role="group" aria-label="Finish">{PRODUCTS[0]!.finishes.map((f) => <button key={f} type="button" aria-label={FINISH_NAME[f]} title={FINISH_NAME[f]} aria-pressed={f === finish} style={{ '--c': FINISH_COLOR[f] } as React.CSSProperties} onClick={() => setFinish(f)} />)}<span>{FINISH_NAME[finish]}</span></div>
              </div>
            </section>
            <section className="ec-section" aria-labelledby="ec-s">
              <h2 id="ec-s">Featured</h2>
              <ul className="ec-grid">{PRODUCTS.map((p) => <li key={p.id}><button type="button" onClick={() => open(`product-${p.id}` as View)}><img src={IMG(p.id, p.finishes[0]!)} alt={p.name} loading="lazy" width="600" height="600" /><strong>{p.name}</strong><small>{p.kind}</small><em>{usd(p.price)}</em></button></li>)}</ul>
            </section>
            <section className="ec-section ec-value">
              <ul>{[['Hand-finished', 'Real wood veneer and satin finishes, matched pair to pair.'], ['Made to be heard at home', 'Try them in your room with the example home-trial policy below.'], ['Clear support', 'Setup guidance and a plain-language FAQ on every product page.']].map(([a, b]) => <li key={a}><h3>{a}</h3><p>{b}</p></li>)}</ul>
              <p className="ec-fine">Example policies for this demonstration: free shipping, a 30-day home trial and free returns. A real store states its own.</p>
            </section>
          </>
        )}

        {view === 'shop' && (
          <section className="ec-section ec-page" aria-labelledby="ec-h">
            <h1 id="ec-h">Shop</h1>
            <div className="ec-bar">
              <div className="ec-chips" role="group" aria-label="Category">{['All', 'Speakers', 'Wireless', 'Subwoofer'].map((c) => <button key={c} type="button" aria-pressed={filter === c} onClick={() => setFilter(c)}>{c}</button>)}</div>
              <label>Sort <select value={sort} onChange={(e) => setSort(e.target.value)}>{['Featured', 'Price: low to high', 'Price: high to low'].map((s) => <option key={s}>{s}</option>)}</select></label>
            </div>
            <ul className="ec-grid">{shown.map((p) => <li key={p.id}><button type="button" onClick={() => open(`product-${p.id}` as View)}><img src={IMG(p.id, p.finishes[0]!)} alt={p.name} loading="lazy" width="600" height="600" /><strong>{p.name}</strong><small>{p.line}</small><em>{usd(p.price)}</em></button></li>)}</ul>
          </section>
        )}

        {product && (
          <section className="ec-product" aria-labelledby="ec-h">
            <div className="ec-gallery">
              {product.id === 'bookshelf' ? <Viewer product={product} finish={finish} auto /> : <div className="ec-viewer"><img src={IMG(product.id, finish)} alt={`${product.name}, ${FINISH_NAME[finish]}`} width="900" height="900" /></div>}
              <p className="ec-fine">{product.id === 'bookshelf' ? 'A 3D model: drag to turn it.' : 'Product picture.'}</p>
            </div>
            <div className="ec-info">
              <button type="button" className="ec-back" onClick={() => open('shop')}>‹ Shop</button>
              <p className="ec-kicker">{product.kind}</p>
              <h1 id="ec-h">{product.name}</h1>
              <p className="ec-price">{usd(product.price)}<small> illustrative price</small></p>
              <p>{product.blurb}</p>
              <fieldset className="ec-finish"><legend>Finish: <strong>{FINISH_NAME[finish]}</strong></legend>
                <div>{product.finishes.map((f) => <button key={f} type="button" aria-label={FINISH_NAME[f]} title={FINISH_NAME[f]} aria-pressed={f === finish} style={{ '--c': FINISH_COLOR[f] } as React.CSSProperties} onClick={() => setFinish(f)} />)}</div>
              </fieldset>
              <button type="button" className="ec-btn ec-buy" onClick={() => addProduct(product, finish)}>Add to cart</button>
              {added && <p className="ec-added" role="status">{added} added. <button type="button" onClick={() => open('cart')}>View cart</button></p>}
              <div className="ec-bundle"><h2>Frequently bought together</h2>{ACCESSORIES.map((a) => <label key={a.id}><input type="checkbox" checked={extras.includes(a.id)} onChange={(e) => setExtras(e.target.checked ? [...extras, a.id] : extras.filter((x) => x !== a.id))} /> <span>{a.name}</span><em>{usd(a.price)}</em></label>)}</div>
              <p className="ec-good">Best for: {product.best}.</p>
              <details open><summary>Specifications</summary><dl className="ec-specs">{product.specs.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl><p className="ec-fine">Representative specifications for this demonstration.</p></details>
              <details><summary>Shipping and returns</summary><p>Example policy: free shipping, a 30-day home trial and free returns. A real store states its own terms here.</p></details>
              <details><summary>Setup questions</summary><p>Do I need an amplifier? The speakers need one, or a receiver. The Wireless Speaker has its own. Where should I place them? Away from walls and at ear height, angled slightly toward you.</p></details>
            </div>
          </section>
        )}

        {view === 'compare' && (
          <section className="ec-section ec-page" aria-labelledby="ec-h">
            <h1 id="ec-h">Compare models</h1>
            <div className="ec-table"><table>
              <thead><tr><th scope="col"><span className="sr-only">Feature</span></th>{PRODUCTS.map((p) => <th key={p.id} scope="col"><button type="button" onClick={() => open(`product-${p.id}` as View)}><img src={IMG(p.id, p.finishes[0]!)} alt="" width="120" height="120" />{p.name}</button></th>)}</tr></thead>
              <tbody>
                <tr><th scope="row">Price</th>{PRODUCTS.map((p) => <td key={p.id}>{usd(p.price)}</td>)}</tr>
                <tr><th scope="row">Best for</th>{PRODUCTS.map((p) => <td key={p.id}>{p.best}</td>)}</tr>
                <tr><th scope="row">Design</th>{PRODUCTS.map((p) => <td key={p.id}>{p.specs[0]![1]}</td>)}</tr>
                <tr><th scope="row">Response</th>{PRODUCTS.map((p) => <td key={p.id}>{p.specs.find((s) => s[0] === 'Response')?.[1] ?? 'See product page'}</td>)}</tr>
                <tr><th scope="row">Finishes</th>{PRODUCTS.map((p) => <td key={p.id}>{p.finishes.map((f) => FINISH_NAME[f]).join(', ')}</td>)}</tr>
                <tr><th scope="row"><span className="sr-only">Add</span></th>{PRODUCTS.map((p) => <td key={p.id}><button type="button" className="ec-btn ec-btn--small" onClick={() => { addProduct(p, p.finishes[0]!); open('cart') }}>Add to cart</button></td>)}</tr>
              </tbody>
            </table></div>
            <p className="ec-fine">Representative specifications for this demonstration.</p>
          </section>
        )}

        {view === 'cart' && (
          <section className="ec-section ec-page ec-narrow" aria-labelledby="ec-h">
            <h1 id="ec-h">Your cart</h1>
            {cart.length === 0 ? <p className="ec-lead">Your cart is empty. <button type="button" className="ec-link" onClick={() => open('shop')}>Browse the shop</button></p> : (
              <>
                <ul className="ec-lines">{cart.map((l) => (
                  <li key={l.key}>
                    {l.image ? <img src={l.image} alt="" width="84" height="84" /> : <span className="ec-ph" />}
                    <div><strong>{l.name}</strong>{l.finish && <small>{FINISH_NAME[l.finish]}</small>}</div>
                    <div className="ec-qty"><button type="button" aria-label={`Fewer ${l.name}`} onClick={() => setCart((c) => c.flatMap((x) => (x.key === l.key ? (x.qty > 1 ? [{ ...x, qty: x.qty - 1 }] : []) : [x])))}>−</button><span aria-live="polite">{l.qty}</span><button type="button" aria-label={`More ${l.name}`} onClick={() => setCart((c) => c.map((x) => (x.key === l.key ? { ...x, qty: x.qty + 1 } : x)))}>+</button></div>
                    <em>{usd(l.price * l.qty)}</em>
                    <button type="button" className="ec-remove" aria-label={`Remove ${l.name}`} onClick={() => setCart((c) => c.filter((x) => x.key !== l.key))}>Remove</button>
                  </li>
                ))}</ul>
                <div className="ec-total"><span>Subtotal</span><strong>{usd(subtotal)}</strong></div>
                <p className="ec-fine">Illustrative prices. Shipping and tax are not calculated in this demonstration.</p>
                <div className="ec-row"><button type="button" className="ec-btn" onClick={() => open('checkout')}>Continue to checkout</button><button type="button" className="ec-btn ec-btn--ghost" onClick={() => open('shop')}>Keep shopping</button></div>
              </>
            )}
          </section>
        )}

        {view === 'checkout' && (
          <section className="ec-section ec-page" aria-labelledby="ec-h">
            {order ? (
              <div className="ec-confirm" role="status">
                <h1 id="ec-h">Demo order placed</h1>
                <p className="ec-lead">Thank you, {order.name}. Order <strong>{order.no}</strong> is a demonstration: no payment was taken, nothing was sent and nothing will ship.</p>
                <Message to={order.name} subject={`Order ${order.no} confirmed`} body={`Thank you for your order of ${order.lines.reduce((n, l) => n + l.qty, 0)} item(s), subtotal ${usd(order.total)}. This preview shows what a confirmation could look like.`} />
                <div className="ec-row"><button type="button" className="ec-btn" onClick={() => { setOrder(null); open('shop') }}>Back to the shop</button><button type="button" className="ec-btn ec-btn--ghost" onClick={() => open('automation')}>See what happens next</button></div>
              </div>
            ) : cart.length === 0 ? <p className="ec-lead">Your cart is empty. <button type="button" className="ec-link" onClick={() => open('shop')}>Browse the shop</button></p> : (
              <div className="ec-checkout">
                <div>
                  <h1 id="ec-h">Checkout (simulated)</h1>
                  <p className="ec-lead">Enter sample details. No payment is taken, and nothing you type is sent or stored.</p>
                  <DemoForm submit="Place demo order" done="Demo order placed." onValues={(v) => { setOrder({ no: `DEMO-${1000 + Math.floor(Math.random() * 9000)}`, lines: cart, total: subtotal, name: v.name || 'customer' }); setCart([]) }} fields={[{ name: 'name', label: 'Full name', required: true }, { name: 'email', label: 'Email', type: 'email', required: true }, { name: 'address', label: 'Street address', required: true }, { name: 'city', label: 'City', required: true }, { name: 'zip', label: 'ZIP code', required: true }, { name: 'note', label: 'Delivery notes', type: 'textarea' }]} />
                  <p className="ec-pay">Payment: not processed in this demonstration.</p>
                </div>
                <aside className="ec-summary"><h2>Order summary</h2><ul>{cart.map((l) => <li key={l.key}><span>{l.name} × {l.qty}</span><em>{usd(l.price * l.qty)}</em></li>)}</ul><div className="ec-total"><span>Subtotal</span><strong>{usd(subtotal)}</strong></div></aside>
              </div>
            )}
          </section>
        )}

        {view === 'automation' && (
          <AutomationFlow heading="From a product page to a confirmed order" intro="How an online store can connect browsing, checkout and fulfillment. Step through it, or run the simulation."
            steps={FLOW} aside={<Assistant />}
            benefits={['Orders created once, in one format', 'Stock reserved as soon as an order is placed', 'Customers hear back immediately', 'Less manual entry for the team', 'A product assistant that can answer comparison questions, when one is connected']} />
        )}
      </main>

      <footer className="ec-foot"><p><strong>Premium E-Commerce Website Demo.</strong> A conceptual example made by AimPlify. It is not a real store: products, prices and policies are illustrative, no payment is processed and no order is placed.</p></footer>
      <DemoBar name="Premium E-Commerce Website Demo" />
    </div>
  )
}

/** Used to photograph a speaker for the store's pictures: just the model on its backdrop. */
function Shot({ model, finish }: { model: Model; finish: Finish }) {
  return <div className="ec-shot"><Suspense fallback={null}><SpeakerView model={model} finish={finish} still className="ec-canvas" /></Suspense></div>
}

export function Site() {
  const q = new URLSearchParams(window.location.search)
  const still = q.get('still') as Model | null
  return still ? <Shot model={still} finish={(q.get('finish') as Finish) ?? 'walnut'} /> : <FullSite />
}
