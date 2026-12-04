// Captures the public pages of the client sites as a visitor sees them, one screen at a time. Reads only: nothing is
// filled in or sent.   node scripts/capture-projects.mjs [folder]
// The automotive site's photographs await its owner's approval, so they are never even requested here.
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

const S = process.argv[2] ?? 'assets-src/project-captures'
const sites = {
  arkommunities: { root: 'https://arkommunities.com/', pages: ['', 'about3/', 'resources3/', 'faq3/'] },
  markov: { root: 'https://markovautomotive.com/', pages: ['', 'services', 'work', 'request-service'], block: /markovautomotive\.com\/images\// },
}
mkdirSync(S, { recursive: true })
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
for (const [name, site] of Object.entries(sites)) {
  for (const [shape, opts] of [['desk', { viewport: { width: 1440, height: 900 } }], ['phone', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]]) {
    const ctx = await b.newContext(opts)
    let withheld = 0
    if (site.block) await ctx.route(site.block, (r) => { withheld++; r.abort() })
    await ctx.route('**/*', (r) => (r.request().method() === 'GET' ? r.fallback() : r.abort()))
    for (const sub of site.pages) {
      const p = await ctx.newPage()
      await p.goto(site.root + sub, { waitUntil: 'load', timeout: 60000 })
      await p.waitForTimeout(6000)
      const tag = sub.replace(/\W/g, '') || 'home'
      const h = await p.evaluate(() => document.documentElement.scrollHeight)
      const step = opts.viewport.height
      const count = Math.min(sub ? 4 : 8, Math.ceil(h / step))
      for (let k = 0; k < count; k++) {
        await p.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), Math.min(k * step, h - step))
        await p.waitForTimeout(1500)
        await p.screenshot({ path: `${S}/${name}-${tag}-${shape}-${k}.png` })
      }
      console.log(name, shape, tag, 'height', h, 'screens', count, 'withheld', withheld)
      await p.close()
    }
    await ctx.close()
  }
}
await b.close()
