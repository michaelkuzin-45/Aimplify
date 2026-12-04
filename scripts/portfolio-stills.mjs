// Photographs the portfolio's rooftop and rooms from the live scene: the pictures shown while 3D loads, wherever 3D is
// not drawn, and when a case study is shared.   npm run build && npm run preview, then  npm run portfolio-stills
// (photograph the production build: the development server's double mounting empties the reflections)
//   node scripts/portfolio-stills.mjs [folder for review]
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import sharp from 'sharp'

const BASE = process.env.BASE ?? 'http://localhost:4190'
const OUT = 'public/images/rooms/projects'
const review = process.argv[2]
const HIDE = '.head,.pf-title,.pf-menu,.pf-bar,.pf-card,.pf-heading,.pf-view::after{opacity:0!important;transition:none!important}'
mkdirSync(OUT, { recursive: true })
if (review) mkdirSync(review, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const errors = []
for (const [shape, tier, viewport, scale, size] of [['wide', 'full', { width: 1280, height: 720 }, 1.5, [1600, 900]], ['tall', 'mobile', { width: 450, height: 900 }, 2, [900, 1800]]]) {
  const page = await (await browser.newContext({ viewport, deviceScaleFactor: scale })).newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)))
  const save = async (name) => {
    const picture = await page.screenshot({ type: 'png' })
    await sharp(picture).resize(...size).webp({ quality: 80, effort: 6 }).toFile(`${OUT}/${name}-${shape}.webp`)
    console.log(`${name}-${shape}`)
  }
  const open = async (path) => {
    await page.goto(`${BASE}${path}?tier=${tier}`)
    await page.waitForSelector('.pf.is-ready', { timeout: 120000 })
    await page.waitForTimeout(600)
    await page.getByRole('button', { name: 'Skip animation' }).click().catch(() => {})
  }
  await open('/projects')
  const style = await page.addStyleTag({ content: HIDE })
  for (const [i, stop] of ['Lounge', 'Glass doors', 'Balcony', 'Terrace', 'Seating', 'Bar', 'Dance floor', 'Project doors'].entries()) {
    await page.evaluate((i) => { const w = document.querySelector('.pf-walk'); window.scrollTo({ top: ((w.offsetHeight - innerHeight) * i) / 7, behavior: 'instant' }) }, i)
    await page.waitForTimeout(2600)
    if (stop === 'Terrace') await save('terrace')
    if (review) await page.screenshot({ path: `${review}/pf-${shape}-roof-${i}.png` })
  }
  await style.evaluate((s) => s.remove())
  if (review) await page.screenshot({ path: `${review}/pf-${shape}-ui-doors.png` })
  for (const id of ['exotics', 'markov-automotive', 'logistics', 'arkommunities']) {
    await open(`/projects/${id}`)
    await page.waitForTimeout(3000)
    if (review) await page.screenshot({ path: `${review}/pf-${shape}-${id}-ui.png` })
    const hide = await page.addStyleTag({ content: HIDE })
    await page.waitForTimeout(300)
    await save(id)
    if (review) await page.screenshot({ path: `${review}/pf-${shape}-${id}.png` })
    await hide.evaluate((s) => s.remove())
    if (review) {
      for (const view of ['Website display', 'Left wall', 'Phone view']) {
        await page.getByRole('button', { name: view, exact: true }).click()
        await page.waitForTimeout(2600)
        await page.screenshot({ path: `${review}/pf-${shape}-${id}-${view.split(' ')[0].toLowerCase()}.png` })
      }
    }
  }
  await page.close()
}
await browser.close()
if (errors.length) console.log('ERRORS:\n' + [...new Set(errors)].join('\n'))
