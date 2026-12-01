// Photographs the three demonstration websites: the pictures in the showroom, and the screens that hang in the atrium.
//   npm run dev   (in another window)
//   npm run screens
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import sharp from 'sharp'

const BASE = process.env.BASE ?? 'http://localhost:5190'
mkdirSync('public/images/screens', { recursive: true })
mkdirSync('public/images/showcase', { recursive: true })

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })

/** One state of one demonstration, as a picture. `steps` bring it to that state. */
async function take(demo, phone, steps = async () => {}) {
  const context = await browser.newContext(phone
    ? { viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
    : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.25 })
  const page = await context.newPage()
  // ?embed leaves AimPlify's own bar off, so the picture is of the demonstration alone
  await page.goto(`${BASE}/showcase/${demo}?embed=1`, { waitUntil: 'networkidle' })
  await page.waitForSelector('canvas', { timeout: 60000 })
  await page.waitForTimeout(3500)
  await steps(page)
  const picture = await page.screenshot({ type: 'png' })
  await context.close()
  return picture
}
const press = (name) => async (page) => { await page.getByRole('button', { name }).first().click(); await page.waitForTimeout(2600) }
const walkTo = (selector, offset = 0) => async (page) => {
  await page.evaluate(([s, o]) => { document.documentElement.style.scrollBehavior = 'auto'; window.scrollTo(0, document.querySelector(s).getBoundingClientRect().top + window.scrollY + o) }, [selector, offset])
  await page.waitForTimeout(2800)
}
const then = (...steps) => async (page) => { for (const step of steps) await step(page) }

async function save(buffer, file, width, quality = 82) {
  const info = await sharp(buffer).resize(width).webp({ quality, effort: 6 }).toFile(file)
  console.log(file, `${info.width}x${info.height}`, `${(info.size / 1024).toFixed(0)} KB`)
}

// the showroom's pictures
const cover = {
  maraval: await take('maraval', false),
  kestrel: await take('kestrel', false),
  halden: await take('halden', false, walkTo('.h-schemes', -68)),
}
const small = {
  maraval: await take('maraval', true),
  kestrel: await take('kestrel', true),
  halden: await take('halden', true, walkTo('.h-schemes', -68)),
}
for (const id of Object.keys(cover)) {
  await save(cover[id], `public/images/showcase/${id}.webp`, 1440)
  await save(small[id], `public/images/showcase/${id}-phone.webp`, 390)
}

// the atrium's screens: one large, four wide, two upright (which site each shows matches Screens.tsx)
const screens = {
  main: [cover.maraval, 1280],
  n1: [cover.kestrel, 1040],
  n2: [cover.halden, 1040],
  s1: [await take('halden', false, then(walkTo('.h-schemes', -68), press(/Ridge House/))), 1040],
  s2: [await take('maraval', false, then(press('Atelier'), press('Midnight'))), 1040],
  m1: [small.maraval, 620],
  m2: [small.kestrel, 620],
}
for (const [name, [buffer, width]] of Object.entries(screens)) await save(buffer, `public/images/screens/${name}.webp`, width, 80)
await browser.close()
