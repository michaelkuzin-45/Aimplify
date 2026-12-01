// The request form and the whole package-to-inquiry route. Every request to the form service is intercepted here:
// nothing is ever sent to the real inbox.
//   node tests/e2e/forms.mjs [base]
import { chromium, webkit } from 'playwright-core'
import { base, check, done, launch, quiet } from './kit.mjs'

const browser = await launch(process.env.ENGINE === 'webkit' ? webkit : chromium)
const host = new URL(base).hostname

async function open(path, answers = [{ status: 200, body: { ok: true } }], options = { viewport: { width: 1280, height: 900 } }) {
  const context = await browser.newContext(options)
  const sent = []
  await quiet(context)
  await context.route((url) => url.hostname !== host, async (route) => {
    const r = route.request()
    if (r.url().startsWith('https://formspree.io/')) {
      const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' }
      if (r.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
      sent.push(JSON.parse(r.postData()))
      const answer = answers[Math.min(sent.length - 1, answers.length - 1)]
      if (answer === 'abort') return route.abort()
      await new Promise((done) => setTimeout(done, 400))
      return route.fulfill({ status: answer.status, contentType: 'application/json', headers, body: JSON.stringify(answer.body) })
    }
    return route.abort()
  })
  const page = await context.newPage()
  await page.goto(base + path)
  return { page, context, sent }
}
const fill = async (page, values) => { for (const [name, v] of Object.entries(values)) await page.fill(`[name="${name}"]`, v) }
const press = (page) => page.click('form.request button[type="submit"]')
const texts = (page, selector) => page.$$eval(selector, (e) => e.map((x) => x.textContent.trim()))
const interest = (page) => page.textContent('.interest-now p')
const PACKAGES = [['care', 'Care', 200], ['care-plus', 'Care Plus', 350], ['concierge', 'Concierge', 500]]

// ---------------------------------------------------------------- home → package → choose → form → sent
for (const [shape, options] of [['desktop', { viewport: { width: 1440, height: 860 }, reducedMotion: 'reduce' }], ['phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
  for (const [id, name, price] of PACKAGES) {
    const t = await open('/?flat', undefined, options)
    const { page } = t
    await page.waitForSelector('.plans')
    // "Ask about Care" must not also match "Ask about Care Plus"
    const link = page.locator('.plan', { has: page.locator(`h3:text-is("${name}")`) }).locator('a')
    await link.scrollIntoViewIfNeeded()
    await link.click()
    await page.waitForURL((u) => u.pathname.replace(/\.html$/, '') === `/packages/${id}`, { timeout: 15000 }).catch(() => {})
    await page.waitForSelector('#h-plan')
    check(`${shape}: "Ask about ${name}" opens ${name}'s own page`, (await page.textContent('#h-plan')) === name && (await page.textContent('.suite-price')).includes(`$${price}`), page.url())
    check(`${shape}: the form is not shown before choosing`, (await page.$('form.request')) === null)
    if (shape === 'phone') {
      const box = await page.locator('.suite-price strong').boundingBox()
      check(`phone: ${name}'s price is on the first screen`, box && box.y + box.height < 844, JSON.stringify(box))
    }
    const choose = shape === 'phone' ? page.locator('.dock--plan a') : page.locator('.suite-card a', { hasText: `Choose ${name}` })
    await choose.click()
    await page.waitForSelector('form.request', { timeout: 15000 })
    check(`${shape}: choosing ${name} carries it into the form`, (await interest(page)).includes(`Interested in: ${name} — $${price}/month`), await interest(page))
    check(`${shape}: the service is filled in too`, (await page.inputValue('[name="service"]')) === 'care')
    await page.reload()
    await page.waitForSelector('form.request')
    check(`${shape}: reloading the form keeps ${name}`, (await interest(page)).includes(`${name} — $${price}`))
    await page.goBack()
    await page.waitForSelector('#h-plan', { timeout: 15000 })
    check(`${shape}: Back returns to ${name}`, (await page.textContent('#h-plan')) === name)
    await page.goForward()
    await page.waitForSelector('form.request', { timeout: 15000 })
    check(`${shape}: Forward returns to the form with ${name}`, (await interest(page)).includes(`${name} — $${price}`))
    await fill(page, { name: 'Test Person', business: 'Sample Co', email: 'test@example.com', message: 'Automated test.' })
    await press(page)
    await page.waitForSelector('.request--sent', { timeout: 6000 }).catch(() => {})
    const p = t.sent[0] ?? {}
    check(`${shape}: ${name} request is accepted and shown as sent`, (await page.$('.request--sent')) !== null && t.sent.length === 1)
    check(`${shape}: ${name} is in what was sent`, p.Package === `${name} — $${price}/month` && p['Service needed'] === 'Hosting and monthly care' && p.Name === 'Test Person' && p.email === 'test@example.com', JSON.stringify(p))
    await t.context.close()
  }
}
// ---------------------------------------------------------------- package pages: direct, refresh, tabs, history, keyboard
{
  const t = await open('/packages/care')
  const { page } = t
  for (const [id, name, price] of PACKAGES) {
    const res = await page.goto(`${base}/packages/${id}`)
    await page.waitForSelector('#h-plan')
    const first = await page.textContent('#h-plan')
    await page.reload()
    await page.waitForSelector('#h-plan')
    check(`/packages/${id} opens directly and after a reload`, res.status() === 200 && first === name && (await page.textContent('#h-plan')) === name && (await page.title()).includes(`$${price}`))
  }
  await page.goto(`${base}/packages/care`)
  await page.click('.tiers a:has-text("Care Plus")')
  await page.waitForTimeout(300)
  check('a tab shows the next package without a new page', page.url().endsWith('/packages/care-plus') && (await page.textContent('#h-plan')) === 'Care Plus')
  await page.click('.cmp thead a:has-text("Concierge")')
  await page.waitForTimeout(600)
  check('the comparison table switches too', page.url().endsWith('/packages/concierge') && (await page.textContent('#h-plan')) === 'Concierge')
  await page.goBack(); await page.waitForTimeout(400)
  check('Back goes to the package before', (await page.textContent('#h-plan')) === 'Care Plus', page.url())
  await page.goBack(); await page.waitForTimeout(400)
  check('Back again goes to the first', (await page.textContent('#h-plan')) === 'Care', page.url())
  await page.goForward(); await page.waitForTimeout(400)
  check('Forward moves on again', (await page.textContent('#h-plan')) === 'Care Plus', page.url())
  await page.goto(`${base}/packages/concierge`)
  await page.waitForSelector('#h-plan')
  let reached = false
  if (process.env.ENGINE === 'webkit') {
    // Safari leaves links out of Tab unless the visitor turns that on, so the link is focused directly here
    await page.locator('.suite-card a', { hasText: 'Choose Concierge' }).focus()
    reached = await page.evaluate(() => document.activeElement?.textContent === 'Choose Concierge')
  } else {
    for (let i = 0; i < 20 && !reached; i++) { await page.keyboard.press('Tab'); reached = await page.evaluate(() => document.activeElement?.textContent === 'Choose Concierge') }
  }
  check('the keyboard reaches Choose', reached)
  await page.keyboard.press('Enter')
  await page.waitForSelector('form.request', { timeout: 15000 })
  check('and Enter opens the form with it chosen', (await interest(page)).includes('Concierge — $500/month'))
  await t.context.close()
}
// ---------------------------------------------------------------- changing the package
{
  const t = await open('/start.html?plan=care')
  const { page } = t
  await page.waitForSelector('form.request')
  await page.click('.interest-change')
  await page.click('.interest label:has-text("Concierge")')
  check('the package can be changed', (await interest(page)).includes('Concierge — $500/month') && page.url().includes('plan=concierge'))
  await page.reload(); await page.waitForSelector('form.request')
  check('the change survives a reload', (await interest(page)).includes('Concierge'))
  await page.click('.interest-change')
  await page.click('.interest label:has-text("No monthly package")')
  check('it can be removed', /No monthly package selected/.test(await interest(page)) && !page.url().includes('plan='))
  await fill(page, { name: 'Test Person', phone: '301 555 0114' })
  await page.selectOption('[name="service"]', 'website')
  await press(page)
  await page.waitForSelector('.request--sent', { timeout: 6000 }).catch(() => {})
  check('a request without a package says so', t.sent[0]?.Package === 'None selected', JSON.stringify(t.sent[0]))
  await t.context.close()
}
// ---------------------------------------------------------------- validation
{
  const t = await open('/start.html')
  const { page } = t
  await press(page)
  const errors = await texts(page, '.field-error')
  check('an empty form lists what is missing', errors.some((e) => /your name/i.test(e)) && errors.some((e) => /email or a phone/i.test(e)) && errors.some((e) => /need help with/i.test(e)), JSON.stringify(errors))
  check('and sends nothing', t.sent.length === 0)
  check('focus goes to the first problem', (await page.evaluate(() => document.activeElement?.getAttribute('name'))) === 'name')
  await fill(page, { name: 'Test Person', email: 'not-an-email' })
  await page.selectOption('[name="service"]', 'unsure')
  await press(page)
  check('a bad email is refused', (await texts(page, '.field-error')).some((e) => /incomplete/.test(e)) && t.sent.length === 0)
  await fill(page, { email: '', phone: '12' })
  await press(page)
  check('a short phone number is refused', (await texts(page, '.field-error')).some((e) => /too short/.test(e)) && t.sent.length === 0)
  await t.context.close()
}
// ---------------------------------------------------------------- double click, waiting, refusal and retry
{
  const t = await open('/start.html?need=martian', [{ status: 422, body: { errors: [{ message: 'Form is not accepting submissions.' }] } }, { status: 200, body: { ok: true } }])
  const { page } = t
  check('a link can preselect the service', (await page.inputValue('[name="service"]')) === 'martian')
  await fill(page, { name: 'Test Person', phone: '301 555 0114' })
  await page.evaluate(() => { const b = document.querySelector('form.request button[type="submit"]'); b.click(); b.click() })
  check('the button says it is sending', (await page.textContent('form.request button[type="submit"]')).includes('Sending'))
  check('success is not claimed before an answer', (await page.$('.request--sent')) === null)
  await page.waitForSelector('.request-failed', { timeout: 6000 }).catch(() => {})
  check('a double click sends once', t.sent.length === 1, `sent ${t.sent.length}`)
  const text = await page.textContent('.request-failed').catch(() => '')
  check('a refusal is reported as not sent', /not sent/.test(text) && /not accepting/.test(text) && (await page.$('.request--sent')) === null, text.slice(0, 100))
  const mail = await page.getAttribute('.request-failed a', 'href').catch(() => '')
  check('an email way out carries the details', mail?.startsWith('mailto:') && decodeURIComponent(mail).includes('301 555 0114'))
  check('what was typed is kept', (await page.inputValue('[name="name"]')) === 'Test Person')
  await page.click('button:has-text("Try again")')
  await page.waitForSelector('.request--sent', { timeout: 6000 }).catch(() => {})
  check('trying again can succeed', (await page.$('.request--sent')) !== null && t.sent.length === 2)
  await t.context.close()
}
// ---------------------------------------------------------------- no connection, and automated posts
{
  const t = await open('/start.html', ['abort'])
  await fill(t.page, { name: 'Test Person', email: 'test@example.com' })
  await t.page.selectOption('[name="service"]', 'unsure')
  await press(t.page)
  await t.page.waitForSelector('.request-failed', { timeout: 6000 }).catch(() => {})
  check('a lost connection is reported plainly', /could not reach/.test(await t.page.textContent('.request-failed').catch(() => '')))
  await t.context.close()
}
{
  const t = await open('/start.html')
  await fill(t.page, { name: 'Robot', email: 'robot@example.com' })
  await t.page.selectOption('[name="service"]', 'unsure')
  await t.page.evaluate(() => { document.querySelector('[name="_gotcha"]').value = 'spam' })
  await press(t.page)
  await t.page.waitForTimeout(500)
  check('the trap field stops automated posts', t.sent.length === 0)
  await t.context.close()
}
await browser.close()
done()
