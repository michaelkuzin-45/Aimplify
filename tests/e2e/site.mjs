// Every page, on a computer and on a phone: it loads cleanly, stays on this site, fits the screen and says what it
// should. Then the things a visitor can do: the 3D tour, the demonstration sites, the countdown and the 3D scene.
//   node tests/e2e/site.mjs [base]            in Chrome
//   ENGINE=webkit node tests/e2e/site.mjs     in WebKit (npx playwright-core install webkit)
import { chromium, webkit } from 'playwright-core'
import { base, check, done, launch, quiet, shot } from './kit.mjs'

const PAGES = [
  ['/', 'AimPlify'], ['/websites.html', 'demos'], ['/ai-receptionist.html', 'Martian'], ['/automation.html', 'automation'],
  ['/pricing.html', 'Pricing'], ['/packages/care', 'Care'], ['/packages/care-plus', 'Care Plus'], ['/packages/concierge', 'Concierge'],
  ['/games.html', 'FRONTLINE'], ['/websites/automotive', 'Luxury Automotive'], ['/websites/home-services', 'Home Services'],
  ['/websites/real-estate', 'Real Estate'], ['/start.html', 'Start'], ['/privacy.html', 'Privacy'],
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
  // WebKit's software graphics here sometimes drops a context under load; the pictures behind the 3D take over
  page.on('console', (m) => { if (m.type() === 'error' && !(process.env.ENGINE === 'webkit' && /context lost/.test(m.text()))) seen.errors.push(m.text()) })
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
    check(`${name}: no internal report wording`, !/TypeScript|Three\.js|WebGL\b(?! 2)|Rapier|WebAssembly|\bVite\b|November 19|\bv28\b|headless|coding.agent|source snapshot|ElevenLabs\.io|Open on ElevenLabs|Halden|Kestrel|Maraval|Castro|Explore 3D Technology/i.test(found.text))
    check(`${name}: founders section stays gone`, !/\bfounders?\b|meet the team/i.test(found.text))
    for (const a of found.hrefs) if (/^https?:/.test(a.href)) links.add(a.href)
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
const fill = async (page, values) => { for (const [name, v] of Object.entries(values)) await page.fill(`.dform [name="${name}"]`, v) }
const noSend = (t, name) => check(`${name}: nothing was sent and nothing broke`, t.seen.posts.length === 0 && t.seen.errors.length === 0, [...t.seen.posts, ...t.seen.errors].join(' '))
for (const shape of Object.keys(SIZES)) {
  const menu = async (page, name) => {
    if (shape === 'phone') await page.click('[class$="-menu"]')
    await page.click(`header nav button:has-text("${name}")`)
  }
  {
    const t = await open('/websites/automotive', shape)
    const { page } = t
    await page.waitForSelector('.au-hero-img', { timeout: 30000 })
    check(`${shape} automotive: labelled a demo and leads back`, (await page.getAttribute('.demobar a', 'href')) === '/websites.html#showcase' && /Luxury Automotive Website Demo/.test(await page.textContent('.au-foot')))
    check(`${shape} automotive: no 3D on the page, only photographs`, (await page.locator('canvas').count()) === 0 && (await page.locator('.au-hero-img').evaluate((i) => i.complete && i.naturalWidth > 1000)))
    await menu(page, 'Fleet')
    check(`${shape} automotive: fleet lists four cars`, (await page.locator('.au-grid li').count()) === 4)
    await page.click('.au-chips button:has-text("SUV")')
    check(`${shape} automotive: fleet can be filtered`, (await page.locator('.au-grid li').count()) === 1)
    await page.click('.au-chips button:has-text("All")')
    await page.selectOption('.au-sort select', 'low')
    check(`${shape} automotive: fleet can be sorted`, /Rolls-Royce/.test(await page.textContent('.au-grid li')))
    await page.click('.au-grid li:has-text("McLaren") button')
    await page.waitForSelector('.au-vehicle .au-gallery-stage img')
    check(`${shape} automotive: vehicle page with specs, terms and a gallery`, (await page.locator('.au-specs div').count()) >= 5 && (await page.locator('.terms dt').count()) === 4 && page.url().endsWith('#car-mclaren') && (await page.locator('.au-thumbs button').count()) === 3)
    const before = await page.getAttribute('.au-gallery-stage img', 'src')
    await page.click('.au-thumbs button >> nth=2')
    check(`${shape} automotive: the gallery changes photograph`, (await page.getAttribute('.au-gallery-stage img', 'src')) !== before && /Photo:/.test(await page.textContent('.au-gallery-stage figcaption')))
    await shot(page, `automotive-vehicle-${shape}`)
    await page.click('.au-vehicle-info .au-solid')
    check(`${shape} automotive: reserve opens with that car`, (await page.inputValue('.dform [name="car"]')) === 'McLaren 720S')
    await page.click('.dform button[type="submit"]')
    check(`${shape} automotive: the form checks what is typed`, (await page.locator('.dform [role="alert"]').count()) >= 3)
    await fill(page, { from: '2027-06-01', to: '2027-06-04', name: 'Test Person', email: 'test@example.com' })
    check(`${shape} automotive: estimate follows the dates`, /\$4,500/.test(await page.textContent('.summary-total')), await page.textContent('.summary-total'))
    await page.click('.dform button[type="submit"]')
    check(`${shape} automotive: reservation finishes without sending`, /nothing was sent/i.test(await page.textContent('.dform-done')))
    await menu(page, 'How it works')
    await page.click('.flow-go')
    await page.waitForFunction(() => document.querySelector('.flow-steps .is-now b')?.textContent === '5', null, { timeout: 25000, polling: 250 })
    check(`${shape} automotive: automation simulation runs to the last step`, /simulation/i.test(await page.textContent('.flow-badge')))
    await page.goBack()
    await page.evaluate(() => { window.location.hash = 'credits' })
    await page.waitForSelector('.credit-list li')
    check(`${shape} automotive: photo credits list every photograph with its licence`, (await page.locator('.credit-list li').count()) === 12 && /CC BY/.test(await page.textContent('.credit-list')))
    noSend(t, `${shape} automotive`)
    await t.context.close()
  }
  {
    const t = await open('/websites/home-services', shape)
    const { page } = t
    check(`${shape} home services: labelled a demo, placeholder phone`, /demonstration/i.test(await page.textContent('.hs-top')) && /Home Services Website Demo/.test(await page.textContent('.hs-foot')))
    await menu(page, 'Services')
    check(`${shape} home services: five services`, (await page.locator('.hs-cards li').count()) === 5)
    await page.click('.hs-cards button >> nth=1')
    check(`${shape} home services: service detail`, (await page.locator('.hs-list li').count()) >= 8 && (await page.locator('.hs-faq details').count()) >= 1)
    await page.click('.hs-service .hs-btn >> nth=0')
    await page.click('.hs-pick button >> nth=0')
    await page.click('.hs-next .hs-btn:not(.hs-btn--ghost)')
    await page.click('.hs-days button >> nth=0')
    check(`${shape} home services: continue waits for a time window`, await page.isDisabled('.hs-next .hs-btn:not(.hs-btn--ghost)'))
    await page.locator('.hs-days').nth(0).locator('button').nth(1).click()
    await page.locator('.hs-days').nth(1).locator('button').nth(0).click()
    await page.click('.hs-next .hs-btn:not(.hs-btn--ghost)')
    await page.click('.dform button[type="submit"]')
    check(`${shape} home services: schedule form checks details`, (await page.locator('.dform [role="alert"]').count()) >= 2)
    await fill(page, { name: 'Test Person', phone: '555 0100', zip: '00000' })
    await page.click('.dform button[type="submit"]')
    check(`${shape} home services: appointment request ends clearly as a demo`, /no appointment was booked/i.test(await page.textContent('.hs-done')))
    await menu(page, 'Request an Estimate')
    await fill(page, { name: 'Test Person', email: 'test@example.com', zip: '00000' })
    await page.selectOption('.dform [name="service"]', 'Heating repair')
    await page.click('.dform button[type="submit"]')
    check(`${shape} home services: estimate request finishes`, /nothing was sent/i.test(await page.textContent('.dform-done')))
    await menu(page, 'How it works')
    await page.click('.flow-go')
    await page.waitForFunction(() => document.querySelector('.flow-steps .is-now b')?.textContent === '5', null, { timeout: 25000, polling: 250 })
    check(`${shape} home services: scheduling board shows the request moving`, (await page.locator('.hs-board > div').count()) === 4 && (await page.textContent('.hs-board .is-on h4')) === 'Follow-up')
    await shot(page, `home-services-board-${shape}`)
    noSend(t, `${shape} home services`)
    await t.context.close()
  }
  {
    const t = await open('/websites/real-estate', shape)
    const { page } = t
    await page.waitForSelector('.re-hero-img img', { timeout: 30000 })
    check(`${shape} real estate: labelled a demo, listings called demonstrations`, /Premium Real Estate Website Demo/.test(await page.textContent('.re-foot')) && /not a real agency/i.test(await page.textContent('.re-foot')) && (await page.locator('.re-hero-img em').count()) === 1)
    check(`${shape} real estate: no 3D on the page, only photographs`, (await page.locator('canvas').count()) === 0)
    await menu(page, 'Properties')
    check(`${shape} real estate: four properties`, (await page.locator('.re-grid .re-card').count()) === 4)
    await page.selectOption('.re-filters label:has-text("Bedrooms") select', '5')
    check(`${shape} real estate: filtering by bedrooms`, (await page.locator('.re-grid .re-card').count()) === 1)
    await page.selectOption('.re-filters label:has-text("Bedrooms") select', '0')
    await page.selectOption('.re-filters label:has-text("Price") select', { label: 'Up to $1,500,000' })
    check(`${shape} real estate: filtering by price`, (await page.locator('.re-grid .re-card').count()) === 2)
    await page.selectOption('.re-filters label:has-text("Area") select', { label: 'Garden quarter' })
    await page.selectOption('.re-filters label:has-text("Type") select', 'Estate')
    check(`${shape} real estate: a search with no match says so`, (await page.locator('.re-empty').count()) === 1)
    await page.click('.re-empty button')
    await page.selectOption('.re-filters label:has-text("Sort") select', 'low')
    check(`${shape} real estate: sorted by price`, /Family home/.test(await page.textContent('.re-grid .re-card')))
    await page.click('.re-save >> nth=0')
    check(`${shape} real estate: a home can be saved`, (await page.locator('.re-save[aria-pressed="true"]').count()) === 1)
    await page.click('.re-card:has-text("pool terrace") .re-card-main')
    await page.waitForSelector('.re-gallery .re-stage img')
    check(`${shape} real estate: property page with facts, features and a payment estimate`, (await page.locator('.re-facts div').count()) === 5 && (await page.locator('.re-features li').count()) >= 5 && /a month/.test(await page.textContent('.re-pay-out')) && page.url().endsWith('#property-modern-terrace'))
    const first = await page.getAttribute('.re-stage img', 'src')
    await page.click('.re-arrow--next >> nth=0')
    check(`${shape} real estate: the gallery moves on`, (await page.getAttribute('.re-stage img', 'src')) !== first && (await page.locator('.re-thumbs button').count()) === 5)
    await page.click('.re-stage-open')
    check(`${shape} real estate: a photograph enlarges`, await page.locator('.re-lightbox[open] img').isVisible())
    await page.keyboard.press('Escape')
    await shot(page, `real-estate-property-${shape}`)
    await page.click('.re-prop-side .re-btn >> nth=0')
    check(`${shape} real estate: the viewing opens with that property`, /pool terrace/.test(await page.textContent('.re-pick [aria-checked="true"]')))
    await page.click('.re-next .re-btn:not(.re-btn--line)')
    check(`${shape} real estate: continue waits for a day and time`, await page.isDisabled('.re-next .re-btn:not(.re-btn--line)'))
    await page.click('.re-days button >> nth=2')
    check(`${shape} real estate: taken times cannot be chosen`, (await page.locator('.re-slots button:disabled').count()) >= 1)
    await page.locator('.re-slots button:not(:disabled)').first().click()
    await page.click('.re-next .re-btn:not(.re-btn--line)')
    await page.click('.dform button[type="submit"]')
    check(`${shape} real estate: the form checks what is typed`, (await page.locator('.dform [role="alert"]').count()) >= 2)
    await fill(page, { name: 'Test Person', email: 'test@example.com' })
    await page.click('.dform button[type="submit"]')
    check(`${shape} real estate: the viewing request ends as a request, not a booking`, /No viewing has been booked/.test(await page.textContent('.re-done')) && /request, not a booking/.test(await page.textContent('.re-done')))
    await shot(page, `real-estate-viewing-${shape}`)
    await menu(page, 'Contact an Agent')
    await fill(page, { name: 'Test Person', email: 'test@example.com', note: 'A question' })
    await page.click('.dform button[type="submit"]')
    check(`${shape} real estate: the agent contact form finishes`, /nothing was sent/i.test(await page.textContent('.dform-done')))
    await menu(page, 'How it works')
    await page.click('.flow-go')
    await page.waitForFunction(() => document.querySelector('.flow-steps .is-now b')?.textContent === '5', null, { timeout: 25000, polling: 250 })
    check(`${shape} real estate: the appointment workflow runs`, /simulation/i.test(await page.textContent('.flow-badge')))
    await page.evaluate(() => { window.location.hash = 'credits' })
    await page.waitForSelector('.credit-list li')
    check(`${shape} real estate: photo credits listed`, (await page.locator('.credit-list li').count()) === 13)
    noSend(t, `${shape} real estate`)
    await t.context.close()
  }
}
{
  const t = await open('/websites.html')
  const { page } = t
  check('showroom: three demonstrations, labelled as concepts', (await page.locator('.show').count()) === 3 && /not client work/.test(await page.textContent('#showcase')))
  const hrefs = await page.$$eval('.show h3 ~ .panel-actions a', (a) => a.map((x) => x.getAttribute('href')))
  check('showroom: direct links to the three demos', hrefs.join() === '/websites/automotive,/websites/home-services,/websites/real-estate', hrefs.join())
  await page.hover('header nav .nav-group > a')
  check('Websites menu lists the three demos', (await page.locator('.nav-sub a:visible').count()) === 3)
  await page.locator('.show button').first().click()
  const frame = page.frameLocator('.try-device iframe')
  check('showroom: the phone preview runs the demonstration inside the page', await frame.locator('.au-brand').waitFor({ timeout: 30000 }).then(() => true).catch(() => false))
  check('showroom: without a second AimPlify bar inside it', (await frame.locator('.demobar').count()) === 0 && t.seen.tabs === 0)
  await page.click('.try-phone header button')
  await page.locator('.show a.btn').nth(1).click()
  await page.waitForURL(/websites\/home-services/)
  await page.click('.demobar a >> nth=0')
  await page.waitForURL(/websites\.html#showcase/)
  check('showroom: into a demonstration and back', true)
  await t.context.close()
}
for (const path of ['/websites/automotive', '/websites/home-services', '/websites/real-estate']) {
  const t = await open(path + '#automation')
  await t.page.waitForSelector('.flow')
  check(`direct link and refresh: ${path}#automation`, t.response.status() === 200 && (await t.page.locator('.flow').count()) === 1)
  await t.page.reload()
  check(`${path}: still there after a refresh`, (await t.page.locator('.flow').count()) === 1)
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
  const live = await page.waitForSelector('.fl-hero.is-live', { timeout: 90000 }).then(() => true).catch(() => false)
  check(`${shape} FRONTLINE: the 3D showroom opens`, live)
  check(`${shape} FRONTLINE: intro can be skipped`, live && (await page.locator('.fl-skip').isVisible()))
  await page.click('.fl-skip')
  await page.waitForSelector('.fl-hero.is-settled')
  check(`${shape} FRONTLINE: after the reveal the information appears`, await page.locator('.fl-panel h1').isVisible())
  check(`${shape} FRONTLINE: the whole room and each of four stations can be chosen`, (await page.locator('.fl-tools button').count()) === 6)
  await page.click('.fl-tools button:has-text("Station 3")')
  check(`${shape} FRONTLINE: the chosen station is marked`, (await page.getAttribute('.fl-tools button:has-text("Station 3")', 'aria-pressed')) === 'true')
  await page.waitForTimeout(2500)
  await shot(page, `frontline-station-${shape}`)
  await page.click('.fl-tools button:has-text("Whole room")')
  await page.waitForTimeout(1500)
  await shot(page, `frontline-${shape}`)
  const read = async () => (await page.$$eval('.countdown strong', (e) => e.map((x) => Number(x.textContent))))
  const [d, h, m, sec] = await read()
  const expected = Math.floor((Date.parse('2027-03-25T04:00:00Z') - (await page.evaluate(() => Date.now()))) / 1000)
  check(`${shape} FRONTLINE: the countdown is right`, Math.abs(d * 86400 + h * 3600 + m * 60 + sec - expected) <= 2, `${d} ${h} ${m} ${sec}`)
  await page.waitForTimeout(2100)
  check(`${shape} FRONTLINE: and it runs`, (await read()).join() !== [d, h, m, sec].join())
  const text = await page.textContent('main')
  for (const line of ['A New Era of Tactical Combat', 'FRONTLINE is an upcoming browser-based tactical combat game set in a fictional modern-era conflict.', 'Countdown to Target Release', 'Target date subject to change.', 'Single-Player Target Release', 'Planned for Later in 2027', 'Currently in Development', 'Single-Player Release', 'Multiplayer Expansion', 'Building and refining the single-player experience, gameplay systems, environments and performance.', 'The planned first public single-player release.', 'Multiplayer is planned as a later phase of the project.', 'concept visualization']) check(`${shape} FRONTLINE says "${line.slice(0, 50)}"`, text.includes(line))
  check(`${shape} FRONTLINE: no violence wording, no technology list`, !/violence|TypeScript|Three\.js|Rapier|WebAssembly|Explore 3D Technology|\bv28\b/i.test(text))
  check(`${shape} FRONTLINE: timeline has three milestones, marker on the track`, (await page.locator('.tl-cards li').count()) === 3 && (await page.locator('.tl-now').count()) === 1 && /not how much of the game is finished/.test(await page.textContent('.tl-note')))
  const x = await page.$eval('.tl-now', (e) => e.style.getPropertyValue('--x'))
  const y = await page.$eval('.tl-now', (e) => e.style.getPropertyValue('--y'))
  const expectK = (Date.now() - Date.parse('2026-12-01T00:00:00-05:00')) / (Date.parse('2027-03-25T00:00:00-04:00') - Date.parse('2026-12-01T00:00:00-05:00'))
  check(`${shape} FRONTLINE: the marker follows the calendar`, Math.abs(parseFloat(x) - (7 + 48 * expectK)) < 0.5 && Math.abs(parseFloat(y) - (8 + 42 * expectK)) < 0.5, `${x} ${y}`)
  await page.locator('#roadmap').scrollIntoViewIfNeeded()
  await page.waitForTimeout(800)
  await shot(page, `frontline-timeline-${shape}`)
  check(`${shape} FRONTLINE: no errors`, t.seen.errors.length === 0, t.seen.errors.join(' | '))
  await t.context.close()
}
{
  const t = await open('/games.html', 'computer')
  await t.context.addInitScript(() => { const later = Date.parse('2027-03-25T04:00:05Z') - Date.now(); const now = Date.now.bind(Date); Date.now = () => now() + later })
  await t.page.reload()
  await t.page.waitForSelector('.countdown')
  check('FRONTLINE: after the date it stops at zero and says so', /has arrived/.test(await t.page.textContent('.countdown')))
  check('FRONTLINE: and the marker rests on the target', parseFloat(await t.page.$eval('.tl-now', (e) => e.style.getPropertyValue('--x'))) === 55)
  await t.context.close()
}
{
  const t = await open('/games.html', 'computer', { reducedMotion: 'reduce' })
  await t.page.waitForSelector('.fl-hero.is-settled')
  check('FRONTLINE: reduced motion shows the picture and all information at once', (await t.page.locator('.showroom-canvas').count()) === 0 && (await t.page.locator('.fl-panel h1').isVisible()) && (await t.page.locator('.fl-skip').count()) === 0)
  await t.context.close()
}
// the redirects live in netlify.toml, so they can only be seen on a Netlify address
if (!/^(localhost|127.0.0.1)$/.test(host)) {
  const r = await (await browser.newContext()).request.get(base + '/games/technology')
  check('the old technology demo address leads to FRONTLINE', r.url().endsWith('/games.html'), r.url())
  const m = await (await browser.newContext()).request.get(base + '/showcase/maraval')
  check('the first demo addresses lead to the new ones', m.url().endsWith('/websites/automotive'), m.url())
}
await browser.close()
done()
