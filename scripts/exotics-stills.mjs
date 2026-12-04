// Renders the exotic rental concept's views of its car from the live page: the five viewpoints and a cut-out for the
// opening.   npm run build && npm run preview, then   node scripts/exotics-stills.mjs
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import sharp from 'sharp'

const BASE = process.env.BASE ?? 'http://localhost:4190'
const OUT = 'public/images/projects/exotics'
mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await (await browser.newContext({ viewport: { width: 1600, height: 976 } })).newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
await page.goto(`${BASE}/projects/exotics?tier=full`)
await page.waitForSelector('.ex-view')
const go = async (k) => { await page.locator('.ex-view').evaluate((e, k) => window.scrollTo({ top: e.getBoundingClientRect().top + scrollY - 76 + (e.offsetHeight - innerHeight) * k, behavior: 'instant' }), k) }
await go(0)
await page.waitForSelector('.ex-view-held.is-ready', { timeout: 120000 })
// only the car and its room's light: no words, no page
await page.addStyleTag({ content: '.head,.ex-view-words,.ex-view-held>.ex-note{opacity:0!important;transition:none!important}' })
for (let i = 0; i < 5; i++) {
  await go(i / 4)
  await page.waitForTimeout(3200)
  await sharp(await page.locator('.ex-view-held').screenshot()).resize(1600, 900, { fit: 'cover' }).webp({ quality: 82 }).toFile(`${OUT}/car-${i + 1}.webp`)
  console.log('car', i + 1)
}
const cutter = await (await browser.newContext({ viewport: { width: 1600, height: 976 } })).newPage()
await cutter.addInitScript(() => { window.carBare = true })
await cutter.goto(`${BASE}/projects/exotics?tier=full`)
await cutter.waitForSelector('.ex-view')
await cutter.locator('.ex-view').evaluate((e) => window.scrollTo({ top: e.getBoundingClientRect().top + scrollY - 76, behavior: 'instant' }))
await cutter.waitForSelector('.ex-view-held.is-ready', { timeout: 120000 })
await cutter.addStyleTag({ content: '.head,.ex-view-words,.ex-view-held>.ex-note{opacity:0!important}html,body,.pf,.ex,.ex--exotics,.ex-view-held,.ex-wide,main{background:transparent!important;background-image:none!important}.ex-car img{display:none!important}.pf-view,.pf-room,.ex-open,.ex-wide>h2{visibility:hidden!important}' })
await cutter.waitForTimeout(3200)
const cut = await cutter.locator('.ex-car-canvas canvas').screenshot({ omitBackground: true })
const trimmed = await sharp(cut).trim({ threshold: 8 }).toBuffer()
await sharp(trimmed).resize(1600, 820, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 86, alphaQuality: 90 }).toFile(`${OUT}/car-hero.webp`)
console.log('car hero')
await browser.close()
if (errors.length) console.log('ERRORS', errors)
