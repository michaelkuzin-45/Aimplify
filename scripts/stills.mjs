// Photographs each room from the live scene, wide and tall, for phones, reduced motion and first paint.
//   npm run dev   (in another window)
//   npm run stills [rooms...]
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import sharp from 'sharp'

const BASE = process.env.BASE ?? 'http://localhost:5190'
const OUT = 'public/images/rooms'
/** In the order of the walk (src/atrium/chapters.ts). */
const ROOMS = ['arrival', 'atrium', 'gallery', 'martian', 'nova', 'systems', 'games', 'websites', 'packages', 'start']
/** The consultation suite: the whole room, then each package's bay. */
const SUITE = ['suite', 'suite-care', 'suite-care-plus', 'suite-concierge']
const wanted = process.argv.slice(2).length ? process.argv.slice(2) : [...ROOMS, ...SUITE]
/** Seconds to stay before the picture is taken, so the room's moving parts are in a telling state. */
const STAY = { martian: 5.5, nova: 4.5, systems: 4.4, websites: 2, games: 2.6, gallery: 2.4 }
// name, the page's size, device scale, the saved picture's size
// upright pictures are taken with the phone's own camera positions
const SHAPES = [['wide', { width: 1280, height: 720 }, 1.5, [1600, 900]], ['tall', { width: 450, height: 900 }, 2, [900, 1800]]]

mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
for (const [shape, viewport, deviceScaleFactor, [width, height]] of SHAPES) {
  const save = async (page, room) => {
    const picture = await page.screenshot({ type: 'png' })
    const info = await sharp(picture).resize(width, height).webp({ quality: shape === 'wide' ? 80 : 76, effort: 6 }).toFile(`${OUT}/${room}-${shape}.webp`)
    console.log(`${room}-${shape}`, `${(info.size / 1024).toFixed(0)} KB`)
  }
  // the suite is only ever shown whole, so it has no tall picture
  for (const room of wanted.filter((r) => SUITE.includes(r) && shape === 'wide')) {
    const page = await browser.newPage({ viewport, deviceScaleFactor })
    await page.goto(`${BASE}/${room === 'suite' ? 'pricing.html' : `packages/${room.slice(6)}`}?tier=full&capture`)
    await page.waitForSelector('.suite-view.is-live', { timeout: 90000 })
    // only the room, filling the window, with nothing slid aside for words
    await page.addStyleTag({ content: '.head,.hero-words,.suite-words,.dock,.skip,.suite-view::after{opacity:0!important;transition:none!important}.suite-view{position:fixed!important;inset:0!important;height:100vh!important;z-index:30}.suite-view .still{display:none}' })
    await page.evaluate(() => { window.__nudge = 0; window.dispatchEvent(new Event('resize')) })
    await page.waitForTimeout(3800)
    await save(page, room)
    await page.close()
  }
  if (!wanted.some((r) => ROOMS.includes(r))) continue
  const page = await browser.newPage({ viewport, deviceScaleFactor })
  await page.goto(`${BASE}/?tier=${shape === 'tall' ? 'mobile' : 'full'}&capture`)
  await page.waitForSelector('.home.is-ready', { timeout: 90000 })
  // only the building: none of the page's words or controls
  await page.addStyleTag({ content: '.head,.panels,.directory,.cue,.progress,.shade,.desk,.foot,.loading,.skip,.stepper{opacity:0!important;transition:none!important}.stage .still{display:none}' })
  for (const room of wanted.filter((r) => ROOMS.includes(r))) {
    await page.evaluate((u) => window.__atrium.go(u), ROOMS.indexOf(room))
    await page.waitForTimeout((STAY[room] ?? 2) * 1000)
    await save(page, room)
  }
  await page.close()
}
await browser.close()
