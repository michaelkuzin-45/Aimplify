// Turns captures of the client websites (scripts/capture-projects.mjs) and of our own logistics demonstration into the
// pictures the portfolio shows: the previews of each exhibition, the long walk through the work, and the tall page that
// scrolls on each room's display.
//   node scripts/project-shots.mjs [folder of captures]
import { mkdirSync, readdirSync, statSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'
import sharp from 'sharp'

const from = process.argv[2] ?? 'assets-src/project-captures2'

// our demonstrations are our own pages: the logistics one is photographed from the file, the rental concept from the
// preview server, which gives it its pictures
const DEMOS = { logistics: pathToFileURL('public/demos/logistics.html').href, exotics: `${process.env.BASE ?? 'http://localhost:4190'}/demos/exotics.html` }
for (const [demo, url] of Object.entries(DEMOS)) {
  const b = await chromium.launch({ channel: 'chrome' })
  for (const [shape, opts] of [['desk', { viewport: { width: 1440, height: 900 } }], ['phone', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true }]]) {
    const p = await (await b.newContext(opts)).newPage()
    await p.goto(url)
    await p.addStyleTag({ content: 'html{scroll-behavior:auto}' })
    const total = await p.evaluate(() => document.documentElement.scrollHeight)
    const step = opts.viewport.height
    await p.evaluate(async () => { for (const i of document.images) i.loading = 'eager'; await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))) })
    const at = (s, lift = 0) => p.evaluate(([s, lift]) => document.querySelector(s).getBoundingClientRect().top + scrollY - lift, [s, lift])
    const views = demo === 'logistics' ? [['home', 0], ['request', await at('#request')], ['status', await at('#status', 90)]] : [['home', 0], ['fleet', await at('#fleet')], ['book', await at('#book')]]
    for (const [name, y] of views) {
      await p.evaluate((y) => window.scrollTo(0, y), y)
      await p.waitForTimeout(200)
      await p.screenshot({ path: `${from}/${demo}-${name}-${shape}-0.png` })
    }
    for (let k = 0; k * step < total; k++) {
      await p.evaluate((y) => window.scrollTo(0, y), Math.min(k * step, total - step))
      await p.waitForTimeout(150)
      await p.screenshot({ path: `${from}/${demo}-all-${shape}-${k}.png` })
    }
  }
  await b.close()
}

const range = (prefix, shape, list) => list.map((k) => `${prefix}-${shape}-${k}`)
const all = (prefix, shape) => readdirSync(from).filter((f) => f.startsWith(`${prefix}-${shape}-`)).map((f) => f.replace('.png', '')).sort((a, b) => Number(a.split('-').pop()) - Number(b.split('-').pop()))

const PICK = {
  exotics: {
    desk: ['exotics-home-desk-0', 'exotics-fleet-desk-0', 'exotics-book-desk-0'],
    phone: ['exotics-home-phone-0', 'exotics-fleet-phone-0', 'exotics-book-phone-0'],
    walkDesk: all('exotics-all', 'desk'),
    walkPhone: all('exotics-all', 'phone'),
  },
  arkommunities: {
    desk: ['arkommunities-home-desk-0', 'arkommunities-home-desk-5', 'arkommunities-faq3-desk-0'],
    phone: ['arkommunities-home-phone-0', 'arkommunities-home-phone-1', 'arkommunities-faq3-phone-1'],
    walkDesk: [...range('arkommunities-home', 'desk', [0, 1, 2, 5, 6]), ...range('arkommunities-about3', 'desk', [0, 2]), ...range('arkommunities-faq3', 'desk', [0, 1])],
    walkPhone: [...range('arkommunities-home', 'phone', [0, 1, 2, 3]), ...range('arkommunities-about3', 'phone', [0, 2]), ...range('arkommunities-faq3', 'phone', [0, 1, 2])],
  },
  // Markov: only screens that hold no photograph (the digital car, the exhibition and the request form). The captures
  // never request the shop's photographs, and the screens where they would sit are left out. Do not add one without the
  // owner's permission to publish it.
  'markov-automotive': {
    desk: ['markov-home-desk-0', 'markov-work-desk-0', 'markov-requestservice-desk-0'],
    phone: ['markov-home-phone-0', 'markov-work-phone-0', 'markov-requestservice-phone-0'],
    walkDesk: [...range('markov-home', 'desk', [0, 1, 2, 3]), ...range('markov-work', 'desk', [0, 2, 3]), ...range('markov-requestservice', 'desk', [0, 1])],
    walkPhone: [...range('markov-home', 'phone', [0, 1, 2, 3]), ...range('markov-work', 'phone', [0, 2, 3]), ...range('markov-requestservice', 'phone', [0])],
  },
  logistics: {
    desk: ['logistics-home-desk-0', 'logistics-request-desk-0', 'logistics-status-desk-0'],
    phone: ['logistics-home-phone-0', 'logistics-request-phone-0', 'logistics-status-phone-0'],
    walkDesk: all('logistics-all', 'desk'),
    walkPhone: all('logistics-all', 'phone'),
  },
}
for (const [id, p] of Object.entries(PICK)) {
  const to = `public/images/projects/${id}`
  mkdirSync(to, { recursive: true })
  const file = (n) => `${from}/${n}.png`
  const save = async (img, name, quality = 76) => {
    await img.webp({ quality, effort: 5 }).toFile(`${to}/${name}.webp`)
    console.log(id, name, (statSync(`${to}/${name}.webp`).size / 1024).toFixed(0), 'KB')
  }
  const tall = async (names, w, h) => {
    const parts = await Promise.all(names.map(async (n, i) => ({ input: await sharp(file(n)).resize(w, h).png().toBuffer(), top: i * h, left: 0 })))
    console.log(id, 'tall', w, h * names.length)
    return sharp(await sharp({ create: { width: w, height: h * names.length, channels: 3, background: '#000' } }).composite(parts).png().toBuffer())
  }
  for (const [i, n] of p.desk.entries()) await save(sharp(file(n)).resize(1200, 750), `desk-${i + 1}`, 78)
  for (const [i, n] of p.phone.entries()) await save(sharp(file(n)).resize(390, 844), `phone-${i + 1}`, 78)
  await save(await tall(p.walkDesk, 1200, 750), 'walk-desk', 66)
  await save(await tall(p.walkPhone, 390, 844), 'walk-phone', 66)
  const four = [0, 1, 2, 3].map((i) => p.walkDesk[Math.min(Math.round((i * (p.walkDesk.length - 1)) / 3), p.walkDesk.length - 1)])
  await save(await tall(four, 1280, 800), 'screen', 74)
  await save(sharp(file(p.desk[0])).resize(1600, 1000), 'cover')
}
