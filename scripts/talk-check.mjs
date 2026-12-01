// A real, brief conversation with each assistant on an approved address: one typed exchange and one voice
// connection each, then hung up. This makes actual calls on the ElevenLabs account, so run it sparingly.
//   node scripts/talk-check.mjs https://aimplify.one [text|voice|both] [martian,receptionist]
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
const base = process.argv[2] ?? 'https://aimplify.one'
const modes = (process.argv[3] ?? 'both') === 'both' ? ['text', 'voice'] : [process.argv[3]]
const agents = (process.argv[4] ?? 'martian,receptionist').split(',')
const IDS = { martian: 'agent_1201kq8qbbh1ftbbrw31fxs4n0f2', receptionist: 'agent_2801kp120w8rf7684y222sf86mx5' }
mkdirSync('test-results', { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] })
let failures = 0
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? `  ${extra}` : ''}`) }
for (const agent of agents) {
  for (const mode of modes) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, permissions: ['microphone'] })
    await context.addInitScript(() => {
      window.__mic = 0
      const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
      navigator.mediaDevices.getUserMedia = (...a) => { window.__mic++; return real(...a) }
    })
    const page = await context.newPage()
    const sockets = []
    const log = []
    page.on('websocket', (ws) => sockets.push(ws.url()))
    page.on('console', (m) => { if (m.type() === 'error') log.push(m.text().slice(0, 200)) })
    page.on('pageerror', (e) => log.push(e.message))
    let navigated = 0
    page.on('framenavigated', (f) => { if (f === page.mainFrame()) navigated++ })
    context.on('page', () => log.push('a new tab opened'))
    await page.goto(`${base}/ai-receptionist.html#speak-${agent}`)
    await page.waitForSelector('.talk-dialog', { timeout: 30000 })
    await page.waitForTimeout(800)
    check(`${agent} ${mode}: opens inside the site without touching the microphone`, (await page.evaluate(() => window.__mic)) === 0)
    const before = navigated
    await page.click(mode === 'voice' ? '.talk-start' : '.talk-controls button:has-text("type instead")')
    await page.waitForSelector('.talk.is-live, .talk.is-problem', { timeout: 40000 }).catch(() => {})
    const live = (await page.$('.talk.is-live')) !== null
    check(`${agent} ${mode}: connects`, live, live ? '' : await page.textContent('.talk-side').catch(() => ''))
    if (live) {
      const connected = sockets.join(' ')
      check(`${agent} ${mode}: to its own agent`, mode === 'voice' || connected.includes(IDS[agent]), connected.replace(/token=[^&]+/g, 'token=…').slice(0, 160))
      await page.waitForSelector('.talk-line--agent', { timeout: 20000 }).catch(() => {})
      const first = await page.textContent('.talk-line--agent').catch(() => null)
      check(`${agent} ${mode}: the agent greets`, Boolean(first), JSON.stringify(first))
      if (mode === 'text') {
        check(`${agent} text: no microphone`, (await page.evaluate(() => window.__mic)) === 0)
        const had = await page.$$eval('.talk-line--agent:not(.talk-typing)', (n) => n.length)
        await page.fill('#talk-message', 'Hello, this is a quick website test. In one sentence, what can you help with?')
        await page.press('#talk-message', 'Enter')
        await page.waitForFunction((n) => document.querySelectorAll('.talk-line--agent:not(.talk-typing)').length > n, had, { timeout: 30000 }).catch(() => {})
        const lines = await page.$$eval('.talk-line:not(.talk-typing)', (n) => n.map((x) => x.textContent))
        check(`${agent} text: and answers a question`, lines.length > had + 1, JSON.stringify(lines.slice(-1)))
      } else {
        // is its voice actually arriving?
        let heard = 0
        let statuses = new Set()
        for (let i = 0; i < 40; i++) {
          await page.waitForTimeout(250)
          const s = await page.evaluate(() => ({ text: document.querySelector('.talk-status')?.textContent, level: Number(getComputedStyle(document.querySelector('.vis')).getPropertyValue('--level') || 0) }))
          statuses.add(s.text)
          heard = Math.max(heard, s.level)
        }
        check(`${agent} voice: its speech is heard in the page`, heard > 0.05 && [...statuses].some((s) => /speaking/.test(s)), `peak ${heard.toFixed(2)}; ${[...statuses].join(' / ')}`)
        await page.click('.talk-controls button:has-text("Mute")')
        await page.waitForTimeout(1500)
        check(`${agent} voice: mute is reflected`, (await page.getAttribute('.talk-controls button:has-text("Unmute")', 'aria-pressed')) === 'true')
        await page.click('.talk-controls button:has-text("Unmute")')
      }
      await page.screenshot({ path: `test-results/talk-${agent}-${mode}.png` })
      await page.click('.talk-end')
      await page.waitForSelector('.talk.is-ended', { timeout: 8000 }).catch(() => {})
      check(`${agent} ${mode}: End conversation ends it`, (await page.$('.talk.is-ended')) !== null)
    }
    check(`${agent} ${mode}: the visitor never leaves the page`, navigated === before && page.url().includes('/ai-receptionist.html'), page.url())
    await page.keyboard.press('Escape')
    await page.waitForTimeout(500)
    check(`${agent} ${mode}: Escape closes it`, (await page.$('.talk-dialog')) === null)
    if (log.length) console.log('   console:', [...new Set(log)].slice(0, 4).join(' | '))
    await context.close()
  }
}
await browser.close()
console.log(failures ? `${failures} FAILED` : 'all passed')
process.exit(failures ? 1 : 0)
