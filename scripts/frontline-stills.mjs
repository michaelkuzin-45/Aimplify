// Photographs the FRONTLINE showroom as it rests after its reveal: the picture shown while 3D loads and wherever 3D is
// not drawn (reduced motion, weak graphics).   npm run dev, then  npm run frontline-stills
import { chromium } from 'playwright-core'
import sharp from 'sharp'

const BASE = process.env.BASE ?? 'http://localhost:5190'
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
for (const [shape, tier, viewport, scale, size] of [['wide', 'full', { width: 1280, height: 720 }, 1.5, [1600, 900]], ['tall', 'mobile', { width: 450, height: 900 }, 2, [900, 1800]]]) {
  const page = await (await browser.newContext({ viewport, deviceScaleFactor: scale })).newPage()
  await page.goto(`${BASE}/games.html?tier=${tier}&capture`)
  await page.waitForSelector('.fl-hero.is-live', { timeout: 90000 })
  await page.click('.fl-skip')
  await page.addStyleTag({ content: '.head,.fl-panel,.fl-skip,.fl-hero::after{opacity:0!important;transition:none!important}' })
  await page.waitForTimeout(4000)
  const picture = await page.screenshot({ type: 'png' })
  const info = await sharp(picture).resize(...size).webp({ quality: 80, effort: 6 }).toFile(`public/images/rooms/frontline-${shape}.webp`)
  console.log(`frontline-${shape}`, `${(info.size / 1024).toFixed(0)} KB`)
  await page.close()
}
await browser.close()
