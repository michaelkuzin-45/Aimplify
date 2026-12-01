// Photographs the pictures the demonstration websites use: the three rental cars and the twelve speaker finishes, each
// drawn by the site's own 3D scene. Run with `npm run dev` going:   npm run website-images
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import sharp from 'sharp'

const BASE = process.env.BASE ?? 'http://localhost:5190'
const OUT = 'public/images/websites'
mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })

const save = async (buffer, name, width) => {
  const info = await sharp(buffer).resize(width).webp({ quality: 84, effort: 6 }).toFile(`${OUT}/${name}.webp`)
  console.log(name, `${info.width}x${info.height}`, `${(info.size / 1024).toFixed(0)} KB`)
}

{
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage()
  for (const [car, paint] of [['corsa', '%238c0d08'], ['aperta', '%230b1c45'], ['meridian', '%23d5d9de']]) {
    await page.goto(`${BASE}/websites/automotive?still=${car}&paint=${paint}`)
    await page.waitForSelector('.stage.is-ready', { timeout: 60000 })
    await page.waitForTimeout(2500)
    await save(await page.screenshot({ type: 'png' }), `auto-${car}`, 960)
  }
  await page.close()
}
{
  const page = await (await browser.newContext({ viewport: { width: 900, height: 900 } })).newPage()
  for (const model of ['bookshelf', 'tower', 'wireless', 'sub']) {
    for (const finish of ['walnut', 'black', 'white']) {
      await page.goto(`${BASE}/websites/ecommerce?still=${model}&finish=${finish}`)
      await page.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 60000 })
      await page.waitForTimeout(1400)
      await save(await page.screenshot({ type: 'png' }), `shop-${model}-${finish}`, 720)
    }
  }
}
await browser.close()
