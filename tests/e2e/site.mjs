// Every page, on a computer and on a phone: it loads cleanly, stays on this site, fits the screen and says what it
// should. Then the things a visitor can do: the 3D tour, the demonstration sites, the countdown and the 3D scene.
//   node tests/e2e/site.mjs [base]            in Chrome
//   ENGINE=webkit node tests/e2e/site.mjs     in WebKit (npx playwright-core install webkit)
import { chromium, webkit } from 'playwright-core'
import { base, check, done, launch, quiet, shot } from './kit.mjs'

const PAGES = [
  ['/', 'AimPlify'], ['/websites.html', 'demos'], ['/ai-receptionist.html', 'Martian'], ['/automation.html', 'automation'],
  ['/pricing.html', 'Pricing'], ['/packages/care', 'Care'], ['/packages/care-plus', 'Care Plus'], ['/packages/concierge', 'Concierge'],
  ['/games.html', 'FRONTLINE'], ['/games/technology', '3D'], ['/showcase/maraval', 'Maraval'], ['/showcase/kestrel', 'Kestrel'],
  ['/showcase/halden', 'Halden'], ['/start.html', 'Start'], ['/privacy.html', 'Privacy'],
]
const host = new URL(base).hostname
const SIZES = {
  computer: { viewport: { width: 1366, height: 768 } },
  phone: { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
}
const browser = await launch(process.env.ENGINE === 'webkit' ? webkit : chromium)

async function open(path, shape = 'computer', extra = {}) {
  const context = await browser.newContext({ ...SIZES[shape], ...extra })
  await quiet(context)
  const seen = { errors: [], outside: [], posts: [], tabs: 0 }
  await context.route((u) => u.hostname !== host && !/^(data|blob):/.test(u.protocol), (r) => { seen.outside.push(r.request().url()); r.abort() })
  context.on('request', (r) => { if (r.method() !== 'GET' && r.method() !== 'HEAD') seen.posts.push(`${r.method()} ${r.url()}`) })
  const page = await context.newPage()
  context.on('page', () => seen.tabs++)
  page.on('pageerror', (e) => seen.errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') seen.errors.push(m.text()) })
  page.on('response', (r) => { if (r.status() >= 400) seen.errors.push(`${r.status()} ${r.url()}`) })
  const response = await page.goto(base + path, { waitUntil: 'load' })
  return { context, page, seen, response }
}

// ---------------------------------------------------------------- every page
const links = new Set()
for (const shape of Object.keys(SIZES)) {
  for (const [path, word] of PAGES) {
    const t = await open(path, shape)
    await t.page.waitForSelector('h1', { timeout: 60000, state: 'attached' })
    await t.page.waitForTimeout(1800)
    const name = `${shape} ${path}`
    check(`${name}: loads, with its own title`, t.response.status() === 200 && (await t.page.title()).includes(word), await t.page.title())
    const found = await t.page.evaluate(() => ({
      wide: document.documentElement.scrollWidth - window.innerWidth,
      h1: document.querySelectorAll('h1').length,
      hrefs: [...document.querySelectorAll('a[href]')].map((a) => ({ href: a.href, raw: a.getAttribute('href'), target: a.target })),
      broken: [...document.images].filter((i) => i.complete && !i.naturalWidth && i.getAttribute('loading') !== 'lazy').map((i) => i.src),
      text: document.body.innerText,
    }))
    check(`${name}: fits the width of the screen`, found.wide <= 1, `${found.wide}px over`)
    check(`${name}: has one main heading`, found.h1 === 1, `${found.h1}`)
    const away = found.hrefs.filter((a) => !a.raw.startsWith('mailto:') && (new URL(a.href).hostname !== host || a.target === '_blank'))
    check(`${name}: no link leaves the site or opens a new tab`, away.length === 0, JSON.stringify(away.slice(0, 3)))
    check(`${name}: no broken pictures`, found.broken.length === 0, found.broken.join(' '))
    check(`${name}: no errors`, t.seen.errors.length === 0, t.seen.errors.slice(0, 3).join(' | '))
    check(`${name}: asks nothing of other sites`, t.seen.outside.length === 0, t.seen.outside.slice(0, 3).join(' '))
    check(`${name}: no internal report wording`, !/TypeScript|Three\.js|WebGL\b(?! 2)|Rapier|WebAssembly|\bVite\b|November 19|\bv28\b|headless|coding.agent|source snapshot|ElevenLabs\.io|Open on ElevenLabs/i.test(found.text))
    check(`${name}: founders section stays gone`, !/\bfounders?\b|meet the team/i.test(found.text))
    for (const a of found.hrefs) if (!a.raw.startsWith('mailto:')) links.add(a.href)
    await t.context.close()
  }
}
{
  const t = await open('/')
  const wanted = [...new Set([...links].map((l) => new URL(l).pathname))]
  const bad = []
  for (const path of wanted) {
    const r = await t.context.request.get(base + path)
    if (r.status() >= 400) bad.push(`${r.status()} ${path}`)
  }
  check(`every internal link answers (${wanted.length} addresses)`, bad.length === 0, bad.join(' '))
  await t.context.close()
}

// ---------------------------------------------------------------- the tour, on both
for (const shape of Object.keys(SIZES)) {
  const t = await open('/', shape)
  const { page } = t
  const live = await page.waitForSelector('.home.is-ready', { timeout: 90000 }).then(() => true).catch(() => false)
  check(`${shape} tour: the 3D visit starts`, live)
  if (live) {
    check(`${shape} tour: the phone gets its own version`, (await page.$('.home--phone')) !== null === (shape === 'phone'))
    const rooms = await page.$$eval('.directory-name', (e) => e.map((x) => x.textContent))
    check(`${shape} tour: ten rooms, showroom just before packages`, rooms.length === 10 && rooms.indexOf('Websites') === rooms.indexOf('Packages') - 1, rooms.join(', '))
    for (let i = 1; i < 10; i++) {
      if (shape === 'computer') await page.locator('.directory button').nth(i).click()
      else await page.locator('.stepper button').nth(1).click()
      const at = await page.waitForFunction((n) => document.querySelectorAll('.directory button')[n]?.getAttribute('aria-current') === 'step', i, { timeout: 15000 }).then(() => true).catch(() => false)
      check(`${shape} tour: reaches ${rooms[i]}`, at)
      await page.waitForTimeout(700)
    }
    check(`${shape} tour: ends at the request form`, await page.locator('form.request').isVisible())
  }
  check(`${shape} tour: no errors`, t.seen.errors.length === 0, t.seen.errors.slice(0, 3).join(' | '))
  await t.context.close()
}
{
  const t = await open('/', 'phone')
  await t.page.waitForSelector('.home.is-ready', { timeout: 90000 })
  await t.page.click('.stepper-plain')
  await t.page.waitForSelector('.home--static', { timeout: 10000 })
  check('phone: pictures can be chosen instead of 3D', true)
  await t.page.click('button:has-text("Show the 3D tour")')
  check('phone: and 3D brought back', await t.page.waitForSelector('.home.is-ready', { timeout: 90000 }).then(() => true).catch(() => false))
  await t.context.close()
}
{
  const t = await open('/', 'phone', { reducedMotion: 'reduce' })
  await t.page.waitForSelector('.home--static', { timeout: 20000 })
  check('reduced motion: the visit is shown as pictures', (await t.page.$('.home--live')) === null && (await t.page.locator('a[href="/pricing.html"]').count()) > 0)
  await t.context.close()
}

// ---------------------------------------------------------------- the demonstration sites
for (const shape of Object.keys(SIZES)) {
  {
    const t = await open('/showcase/maraval', shape)
    const { page } = t
    await page.waitForSelector('.mv-stage.is-ready', { timeout: 60000 })
    check(`${shape} Maraval: says it is invented and leads back`, /invented/.test(await page.textContent('.demobar')) || shape === 'phone')
    check(`${shape} Maraval: back to the gallery`, (await page.getAttribute('.demobar a', 'href')) === '/websites.html#showcase')
    await page.click('.mv-cars button:has-text("Meridian")')
    check(`${shape} Maraval: another car can be chosen`, (await page.getAttribute('.mv-cars button:has-text("Meridian")', 'aria-pressed')) === 'true')
    await page.click('.mv-angles button:has-text("Wheel")')
    await page.waitForTimeout(1500)
    await shot(page, `maraval-${shape}`)
    await page.click('.mv-head nav button:has-text("Atelier")')
    await page.click('.mv-swatch[aria-label="Midnight"]')
    check(`${shape} Maraval: the paint changes`, (await page.textContent('.mv-options legend strong')) === 'Midnight' && page.url().endsWith('#atelier'))
    await page.goBack()
    check(`${shape} Maraval: Back returns to the showroom`, await page.locator('.mv-cars').isVisible())
    await page.click('.mv-head nav button:has-text("Reserve")')
    await page.click('.dform button[type="submit"]')
    check(`${shape} Maraval: the form checks what is typed`, (await page.locator('.dform [role="alert"]').count()) >= 2)
    await page.fill('.dform [name="name"]', 'Test Person')
    await page.fill('.dform [name="email"]', 'test@example.com')
    await page.click('.dform button[type="submit"]')
    check(`${shape} Maraval: finishes, and says nothing was sent`, /nothing was sent/i.test(await page.textContent('.dform-done')))
    check(`${shape} Maraval: and nothing was`, t.seen.posts.length === 0 && t.seen.errors.length === 0, [...t.seen.posts, ...t.seen.errors].join(' '))
    await t.context.close()
  }
  {
    const t = await open('/showcase/kestrel', shape)
    const { page } = t
    await page.waitForSelector('.k-canvas canvas', { timeout: 60000 })
    await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; const b = document.getElementById('brakes'); window.scrollTo(0, b.offsetTop + b.offsetHeight * 0.5) })
    await page.waitForTimeout(900)
    check(`${shape} Kestrel: scrolling takes the assembly apart`, Number(await page.inputValue('#brakes input[type="range"]')) > 60, await page.inputValue('#brakes input[type="range"]'))
    await page.click('#brakes .k-parts button:has-text("Brake disc")')
    check(`${shape} Kestrel: a part can be picked`, /thickness/.test(await page.textContent('#brakes .k-parts p')))
    await page.evaluate(() => document.getElementById('engine').scrollIntoView())
    await page.locator('#engine input[type="range"]').fill('4200')
    check(`${shape} Kestrel: the revs follow the control`, (await page.textContent('.k-rpm strong')) === '4,200')
    await shot(page, `kestrel-${shape}`)
    await page.click('button[aria-label="Book Brake service"]')
    await page.click('.k-next .k-solid')
    check(`${shape} Kestrel: a step cannot be skipped`, await page.isDisabled('.k-next .k-solid'))
    await page.fill('.k-car input', '2019 coupe')
    await page.click('.k-next .k-solid')
    await page.click('.k-slots button >> nth=1')
    await page.click('.k-next .k-solid')
    await page.fill('.dform [name="name"]', 'Test Person')
    await page.fill('.dform [name="email"]', 'test@example.com')
    await page.click('.dform button[type="submit"]')
    check(`${shape} Kestrel: the booking finishes without sending`, /nothing was sent/i.test(await page.textContent('.dform-done')) && t.seen.posts.length === 0)
    check(`${shape} Kestrel: no errors`, t.seen.errors.length === 0, t.seen.errors.join(' '))
    await t.context.close()
  }
  {
    const t = await open('/showcase/halden', shape)
    const { page } = t
    await page.waitForSelector('.h-canvas canvas', { timeout: 60000 })
    await page.click('.h-schemes button:has-text("Ridge House")')
    check(`${shape} Halden: another house can be chosen`, (await page.textContent('.h-about h2')) === 'Ridge House')
    await page.click('.h-open')
    check(`${shape} Halden: it opens floor by floor`, (await page.getAttribute('.h-open', 'aria-pressed')) === 'true')
    await page.locator('.h-sun input').fill('19')
    check(`${shape} Halden: the sun moves`, (await page.textContent('.h-sun strong')) === '7:00 pm')
    await page.waitForTimeout(1500)
    await shot(page, `halden-${shape}`)
    await page.fill('.dform [name="name"]', 'Test Person')
    await page.fill('.dform [name="email"]', 'test@example.com')
    await page.selectOption('.dform [name="kind"]', 'A new house')
    await page.click('.dform button[type="submit"]')
    check(`${shape} Halden: the enquiry finishes without sending`, /nothing was sent/i.test(await page.textContent('.dform-done')) && t.seen.posts.length === 0)
    check(`${shape} Halden: no errors`, t.seen.errors.length === 0, t.seen.errors.join(' '))
    await t.context.close()
  }
}
{
  const t = await open('/websites.html')
  const { page } = t
  check('showroom: three demonstrations, labelled as concepts', (await page.locator('.show').count()) === 3 && /not client work/.test(await page.textContent('#showcase')))
  await page.locator('.show button').first().click()
  const frame = page.frameLocator('.try-device iframe')
  check('showroom: the phone preview runs the demonstration inside the page', await frame.locator('.mv-brand').waitFor({ timeout: 30000 }).then(() => true).catch(() => false))
  check('showroom: without a second AimPlify bar inside it', (await frame.locator('.demobar').count()) === 0 && t.seen.tabs === 0)
  await page.click('.try-phone header button')
  await page.locator('.show a.btn').nth(1).click()
  await page.waitForURL(/showcase\/kestrel/)
  await page.click('.demobar a >> nth=0')
  await page.waitForURL(/websites\.html#showcase/)
  check('showroom: into a demonstration and back', true)
  await t.context.close()
}

// ---------------------------------------------------------------- Martian Nova and FRONTLINE
{
  const t = await open('/ai-receptionist.html')
  const nova = await t.page.textContent('#nova')
  check('Nova: announced for 2027', /Martian Nova/.test(nova) && /The Next Generation of Martian AI/.test(nova) && /Coming 2027/.test(nova))
  check('Nova: offers no demonstration of itself', (await t.page.locator('#nova button').count()) === 0 && /nothing to try yet/.test(nova))
  check('Martian: two separate experiences', (await t.page.locator('.choose-card').count()) === 2)
  await t.context.close()
}
for (const shape of Object.keys(SIZES)) {
  const t = await open('/games.html', shape)
  const { page } = t
  const read = async () => (await page.$$eval('.countdown strong', (e) => e.map((x) => Number(x.textContent))))
  const [d, h, m, s] = await read()
  const expected = Math.floor((Date.parse('2027-03-25T04:00:00Z') - (await page.evaluate(() => Date.now()))) / 1000)
  check(`${shape} FRONTLINE: the countdown is right`, Math.abs(d * 86400 + h * 3600 + m * 60 + s - expected) <= 2, `${d} ${h} ${m} ${s}`)
  await page.waitForTimeout(2100)
  const later = await read()
  check(`${shape} FRONTLINE: and it runs`, later.join() !== [d, h, m, s].join())
  const text = await page.textContent('main')
  for (const line of ['A New Battlefield Arrives in 2027', 'An immersive tactical battlefield built for the browser.', 'In Development', 'Countdown to Target Release', 'Target date subject to change.', 'Currently in Development', 'Multiplayer planned', 'Working title']) check(`${shape} FRONTLINE says "${line}"`, text.includes(line))
  check(`${shape} FRONTLINE: no talk of seasons or weather`, !/season|weather/i.test(text))
  await t.context.close()
}
{
  const t = await open('/games.html', 'computer', {})
  await t.context.addInitScript(() => { const later = Date.parse('2027-03-25T04:00:05Z') - Date.now(); const now = Date.now.bind(Date); Date.now = () => now() + later })
  await t.page.reload()
  check('FRONTLINE: after the date it stops at zero and says so', /has arrived/.test(await t.page.textContent('.countdown')))
  await t.context.close()
}

// ---------------------------------------------------------------- the 3D technology demonstration
for (const shape of Object.keys(SIZES)) {
  const t = await open('/games/technology', shape)
  const { page } = t
  check(`${shape} 3D demo: says it is not the game`, /Not FRONTLINE gameplay/.test(await page.textContent('.tech-head')))
  const ready = await page.waitForSelector('.tech-main:not([disabled])', { timeout: 90000 }).then(() => true).catch(() => false)
  check(`${shape} 3D demo: starts`, ready)
  if (!(await page.locator('#tech-controls').isVisible())) await page.click('.tech-more')
  const report = () => page.textContent('.tech-foot p')
  const moving = async () => Number(/(\d+) of (\d+) blocks/.exec(await report())?.[1] ?? -1)
  await page.waitForFunction(() => /frames/.test(document.querySelector('.tech-foot p')?.textContent ?? ''), null, { timeout: 20000 })
  await page.waitForTimeout(1500)
  check(`${shape} 3D demo: everything stands still to begin`, (await moving()) === 0, await report())
  await page.click('.tech-main')
  await page.waitForTimeout(1200)
  check(`${shape} 3D demo: a charge brings the brickwork down`, (await moving()) > 20, await report())
  await shot(page, `technology-${shape}`)
  await page.click('.tech-quick button:has-text("Rebuild")')
  await page.waitForTimeout(1200)
  check(`${shape} 3D demo: rebuild stands it up again`, (await moving()) < 5, await report())
  await page.click('.tech-quick button:has-text("Drop crates")')
  await page.waitForTimeout(900)
  check(`${shape} 3D demo: crates fall`, (await moving()) >= 6, await report())
  for (const view of ['Drone', 'Follow a truck', 'Overview']) {
    await page.click(`.tech-views button:has-text("${view}")`)
    await page.waitForTimeout(500)
    check(`${shape} 3D demo: ${view} view`, (await page.getAttribute(`.tech-views button:has-text("${view}")`, 'aria-pressed')) === 'true')
  }
  await page.locator('.tech-controls input').first().fill('21')
  await page.click('.tech-foot button')
  check(`${shape} 3D demo: can be paused`, await page.locator('.tech-start').isVisible())
  await page.click('.tech-start')
  console.log(`      ${shape} 3D demo reports: ${await report()}`)
  check(`${shape} 3D demo: no errors`, t.seen.errors.length === 0, t.seen.errors.join(' | '))
  await t.context.close()
}
await browser.close()
done()
