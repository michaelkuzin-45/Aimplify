// The pricing booths: choosing, travelling, sitting, returning, repeating, and carrying the choice to the request form.
// node tests/e2e/booths.mjs <address>
import { chromium } from 'playwright-core'
import { base, check, done, launch, shot } from './kit.mjs'

const browser = await launch(chromium)
const NAMES = ['Care', 'Care Plus', 'Concierge']
const PRICES = ['$200', '$350', '$500']

for (const [shape, opts] of [['computer', { viewport: { width: 1440, height: 860 } }], ['phone', { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]]) {
  const ctx = await browser.newContext(opts)
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !/context lost/i.test(m.text())) errors.push(m.text().slice(0, 140)) })
  await page.goto(`${base}/pricing.html`, { waitUntil: 'load' })
  const live = await page.waitForSelector('.room-view.is-live', { timeout: 60000 }).then(() => true).catch(() => false)
  check(`${shape}: the room draws live`, live)
  const tabs = page.locator('.booth-tabs button')
  check(`${shape}: three booths to choose`, (await tabs.count()) === 3 && (await tabs.allTextContents()).every((t, i) => t.includes(NAMES[i]) && t.includes(PRICES[i].replace('$', '$'))))
  check(`${shape}: nothing chosen at first`, (await page.locator('.booth-panel').count()) === 0 && (await tabs.evaluateAll((b) => b.every((x) => x.getAttribute('aria-pressed') === 'false'))))

  for (let i = 0; i < 3; i++) {
    await tabs.nth(i).click()
    await page.waitForSelector('.booth-panel h2')
    const panel = await page.locator('.booth-panel').innerText()
    check(`${shape}: ${NAMES[i]} panel shows name, price, inclusions, limits`, panel.includes(NAMES[i]) && panel.includes(PRICES[i]) && /What it includes/i.test(panel) && /Good to know/i.test(panel))
    check(`${shape}: ${NAMES[i]} is marked active`, (await tabs.nth(i).getAttribute('aria-pressed')) === 'true' && (await page.locator('.booth-tabs [aria-pressed="true"]').count()) === 1)
    const ask = page.locator('.booth-panel a', { hasText: `Ask About ${NAMES[i]}` })
    check(`${shape}: "Ask About ${NAMES[i]}" is the way on`, (await ask.count()) === 1 && (await ask.getAttribute('href')) === `/start.html?plan=${['care', 'care-plus', 'concierge'][i]}`)
    check(`${shape}: the address keeps the choice`, page.url().endsWith(`#${['care', 'care-plus', 'concierge'][i]}`))
    await page.waitForTimeout(shape === 'phone' ? 7000 : 4500)
    await shot(page, `booth-${shape}-${i}`)
    check(`${shape}: ${NAMES[i]} panel is within the window`, await ask.evaluate((a) => { const r = a.getBoundingClientRect(); return r.right <= innerWidth + 1 && r.left >= 0 }))
  }

  // repeated and crossed clicks must neither stick nor overlap
  for (const i of [0, 2, 1, 0, 2, 1, 1, 0]) { await tabs.nth(i).click({ delay: 10 }); await page.waitForTimeout(120) }
  await page.waitForTimeout(shape === 'phone' ? 7000 : 5000)
  check(`${shape}: after rapid clicks the last booth is the one shown`, (await page.locator('.booth-panel h2').innerText()).trim() === 'Care')
  await shot(page, `booth-${shape}-rapid`)

  // back to the room
  await page.locator('.booth-back').click()
  check(`${shape}: Return to Showroom clears the choice`, (await page.locator('.booth-panel').count()) === 0 && !page.url().includes('#care'))
  await page.waitForTimeout(shape === 'phone' ? 7000 : 5000)
  await shot(page, `booth-${shape}-returned`)
  await tabs.nth(1).click(); await page.waitForSelector('.booth-panel h2')
  check(`${shape}: another booth can be chosen after returning, without reloading`, (await page.locator('.booth-panel h2').innerText()).trim() === 'Care Plus')
  await page.keyboard.press('Escape')
  check(`${shape}: Escape returns`, (await page.locator('.booth-panel').count()) === 0)

  // compare, and the choice carried to the form
  await tabs.nth(2).click(); await page.waitForSelector('.booth-panel h2')
  await page.locator('.booth-compare').click()
  check(`${shape}: the comparison opens in the booth`, (await page.locator('.booth-cmp table').count()) === 1)
  await page.reload({ waitUntil: 'load' })
  await page.waitForSelector('.booth-panel h2')
  check(`${shape}: the choice survives a reload`, (await page.locator('.booth-panel h2').innerText()).trim() === 'Concierge')
  await page.locator('.booth-panel a', { hasText: 'Ask About Concierge' }).click()
  await page.waitForURL(/start\.html\?plan=concierge/)
  await page.waitForSelector('form')
  const form = await page.locator('form').first().innerText()
  check(`${shape}: the request form opens with Concierge chosen`, /Concierge/.test(form + (await page.locator('main').innerText())))
  await shot(page, `booth-${shape}-form`)
  check(`${shape}: no page errors`, errors.length === 0, errors.slice(0, 3).join(' | '))
  await ctx.close()
}

// 3D clicks on the screens in the room (computer)
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 860 } })
  const page = await ctx.newPage()
  await page.goto(`${base}/pricing.html`, { waitUntil: 'load' })
  await page.waitForSelector('.room-view.is-live', { timeout: 60000 })
  await page.waitForTimeout(1500)
  for (const [x, y, want] of [[1000, 290, 'Concierge'], [380, 290, 'Care'], [720, 290, 'Care Plus']]) {
    await page.mouse.click(x, y)
    await page.waitForSelector('.booth-panel h2')
    check(`computer: clicking the ${want} screen in the room opens ${want}`, (await page.locator('.booth-panel h2').innerText()).trim() === want)
    await page.locator('.booth-back').click()
    await page.waitForTimeout(5500)
  }
  await page.mouse.click(800, 475)
  await page.waitForSelector('.booth-panel h2')
  check('computer: clicking the seating opens its booth', (await page.locator('.booth-panel h2').innerText()).trim() === 'Care Plus')
  await ctx.close()
}

// no 3D: reduced motion
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 860 }, reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  await page.goto(`${base}/pricing.html`, { waitUntil: 'load' })
  await page.waitForTimeout(800)
  check('reduced motion: no live 3D, booths still work', (await page.locator('.room-view.is-live').count()) === 0)
  await page.locator('.booth-tabs button').nth(0).click()
  check('reduced motion: the package opens', (await page.locator('.booth-panel h2').innerText()).trim() === 'Care')
  check('reduced motion: a picture of the suite is shown', (await page.locator('.suite-view img').count()) >= 1)
  await ctx.close()
}
await browser.close()
done()
