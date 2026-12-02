// Photographs the three demonstration websites: the pictures in the showroom, and the screens that hang in the atrium.
//   npm run dev   (in another window), then  npm run screens
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import sharp from 'sharp'

const BASE = process.env.BASE ?? 'http://localhost:5190'
mkdirSync('public/images/screens', { recursive: true })
mkdirSync('public/images/websites', { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })

/** One state of one demonstration, as a picture. `hash` picks the page. */
async function take(demo, phone, hash = '') {
  const context = await browser.newContext(phone
    ? { viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
    : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.25 })
  const page = await context.newPage()
  // ?embed leaves AimPlify's own bar off, so the picture is of the demonstration alone
  await page.goto(`${BASE}/websites/${demo}?embed=1${hash}`, { waitUntil: 'networkidle' })
  await page.waitForSelector('main img', { timeout: 6000 }).catch(() => {})
  await page.evaluate(() => Promise.all([...document.images].filter((i) => i.loading !== 'lazy').map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r })))))
  await page.waitForTimeout(3800)
  const picture = await page.screenshot({ type: 'png' })
  await context.close()
  return picture
}
async function save(buffer, file, width, quality = 82) {
  const info = await sharp(buffer).resize(width).webp({ quality, effort: 6 }).toFile(file)
  console.log(file, `${info.width}x${info.height}`, `${(info.size / 1024).toFixed(0)} KB`)
}

const IDS = ['automotive', 'home-services', 'real-estate']
const wide = {}
const tall = {}
for (const id of IDS) {
  wide[id] = await take(id, false)
  tall[id] = await take(id, true)
  await save(wide[id], `public/images/websites/${id}.webp`, 1440)
  await save(tall[id], `public/images/websites/${id}-phone.webp`, 390)
}

// the atrium's screens: one large, four wide, two upright (which site each shows matches Screens.tsx)
const screens = {
  main: [wide.automotive, 1280],
  n1: [wide['home-services'], 1040],
  n2: [wide['real-estate'], 1040],
  s1: [await take('home-services', false, '#automation'), 1040],
  s2: [await take('real-estate', false, '#property-modern-terrace'), 1040],
  m1: [tall.automotive, 620],
  m2: [tall['real-estate'], 620],
}
for (const [name, [buffer, width]] of Object.entries(screens)) await save(buffer, `public/images/screens/${name}.webp`, width, 80)
await browser.close()
