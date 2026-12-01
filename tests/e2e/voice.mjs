// The conversation interface against a stand-in for the voice service, so every state can be exercised without making
// calls. (The real agents only accept connections from approved addresses; scripts/talk-check.mjs checks them there.)
//   node tests/e2e/voice.mjs [base]
import { chromium } from 'playwright-core'
import { AGENT_IDS, base, check, done, launch, shot } from './kit.mjs'

const tone = (() => {
  // a quarter of a second of a soft tone, as the service sends speech: 16 kHz, 16-bit
  const n = 4000
  const b = Buffer.alloc(n * 2)
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / 7) * 9000 * Math.sin((Math.PI * i) / n)), i * 2)
  return b.toString('base64')
})()

/** Answers like the voice service. `script` says how this call should go. */
async function standIn(page, script, seen) {
  await page.route(/api(\.us)?\.elevenlabs\.io\/v1\/convai\/conversation\/token/, (r) => { seen.tokens++; return r.fulfill({ status: 500, headers: { 'access-control-allow-origin': '*' }, body: 'no live audio here' }) })
  await page.route(/livekit/, (r) => r.abort())
  await page.routeWebSocket(/elevenlabs\.io\/v1\/convai\/conversation\?/, (ws) => {
    seen.urls.push(ws.url())
    if (script.refuse) return void setTimeout(() => ws.close({ code: 3000, reason: 'Access denied.' }), 150)
    let id = 0
    const say = (text) => ws.send(JSON.stringify({ type: 'agent_response', agent_response_event: { agent_response: text, event_id: ++id } }))
    ws.onMessage((raw) => {
      const m = JSON.parse(raw)
      if (m.type === 'conversation_initiation_client_data') {
        seen.init.push(m)
        if (script.hangUp) setTimeout(() => ws.close({ code: 1000, reason: 'done' }), 300)
        ws.send(JSON.stringify({ type: 'conversation_initiation_metadata', conversation_initiation_metadata_event: { conversation_id: 'test', agent_output_audio_format: 'pcm_16000', user_input_audio_format: 'pcm_16000' } }))
        if (!script.hangUp) setTimeout(() => {
          say('Hello from the stand-in.')
          if (!m.conversation_config_override?.conversation?.text_only) for (let i = 0; i < 14; i++) setTimeout(() => ws.send(JSON.stringify({ type: 'audio', audio_event: { audio_base_64: tone, event_id: id } })), i * 120)
        }, 250)
      }
      if (m.type === 'user_message') {
        seen.said.push(m.text)
        setTimeout(() => say(`You said: ${m.text}`), 500)
        if (script.dropAfter) setTimeout(() => ws.close({ code: 1011, reason: 'gone' }), 900)
        if (script.endAfter) setTimeout(() => ws.close({ code: 1000, reason: 'done' }), 900)
      }
    })
  })
}

const browser = await launch(chromium, ['--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'])
async function visit(agent, script = {}, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, permissions: options.deny ? [] : ['microphone'], reducedMotion: 'reduce', ...options.context })
  await context.addInitScript((deny) => {
    window.__mic = 0
    const real = navigator.mediaDevices?.getUserMedia?.bind(navigator.mediaDevices)
    if (!real) return
    navigator.mediaDevices.getUserMedia = (...a) => {
      window.__mic++
      return deny ? Promise.reject(new DOMException('no', deny)) : real(...a)
    }
  }, options.deny ?? null)
  const outside = []
  await context.route((u) => u.hostname !== new URL(base).hostname && !/elevenlabs|livekit/.test(u.hostname), (r) => { outside.push(r.request().url()); r.abort() })
  const page = await context.newPage()
  const seen = { urls: [], init: [], said: [], errors: [], tabs: 0, outside, tokens: 0 }
  page.on('pageerror', (e) => seen.errors.push(e.message))
  context.on('page', () => seen.tabs++)
  await standIn(page, script, seen)
  await page.goto(`${base}/ai-receptionist.html#speak-${agent}`)
  await page.waitForSelector('.talk-dialog', { timeout: 30000 })
  return { context, page, seen }
}
const mic = (page) => page.evaluate(() => window.__mic)
const status = (page) => page.textContent('.talk-status')

for (const [agent, id] of Object.entries(AGENT_IDS)) {
  // typed conversation
  {
    const t = await visit(agent)
    check(`${agent}: opens in the site with the right name`, (await t.page.textContent('#talk-title')).toLowerCase().includes(agent === 'martian' ? 'martian' : 'receptionist'))
    check(`${agent}: nothing connects and the microphone is untouched until asked`, (await mic(t.page)) === 0 && t.seen.urls.length === 0)
    check(`${agent}: consent is shown first`, (await t.page.textContent('.talk-terms')).includes('consent to the recording'))
    await t.page.click('.talk-controls button:has-text("type instead")')
    await t.page.waitForSelector('.talk.is-live', { timeout: 15000 })
    check(`${agent} typed: connects to its own agent`, t.seen.urls[0]?.includes(id) && t.seen.urls.length === 1, t.seen.urls[0])
    check(`${agent} typed: asks for a text conversation without the microphone`, t.seen.init[0]?.conversation_config_override?.conversation?.text_only === true && (await mic(t.page)) === 0)
    await t.page.waitForSelector('.talk-line--agent')
    await t.page.fill('#talk-message', 'Test message')
    await t.page.press('#talk-message', 'Enter')
    await t.page.waitForSelector('.talk-line--agent:has-text("You said: Test message")', { timeout: 8000 }).catch(() => {})
    const lines = await t.page.$$eval('.talk-line:not(.talk-typing)', (n) => n.map((x) => x.textContent))
    check(`${agent} typed: both sides appear once each`, lines.length === 3 && t.seen.said.join() === 'Test message', JSON.stringify(lines))
    await t.page.click('.talk-end')
    await t.page.waitForSelector('.talk.is-ended', { timeout: 5000 }).catch(() => {})
    check(`${agent} typed: ends on request, keeping the words`, (await t.page.$('.talk.is-ended')) !== null && (await t.page.$$('.talk-line')).length === 3)
    await t.page.click('.talk-controls button:has-text("Start a new conversation")')
    await t.page.waitForSelector('.talk.is-live', { timeout: 20000 }).catch(() => {})
    check(`${agent}: can start again`, (await t.page.$('.talk.is-live')) !== null)
    await t.page.keyboard.press('Escape')
    await t.page.waitForTimeout(400)
    check(`${agent}: Escape closes and the address is tidied`, (await t.page.$('.talk-dialog')) === null && !t.page.url().includes('#speak'))
    check(`${agent}: no new tab, no errors, nothing else contacted`, t.seen.tabs === 0 && t.seen.errors.length === 0 && t.seen.outside.length === 0, [...t.seen.errors, ...t.seen.outside].join(' '))
    await t.context.close()
  }
  // spoken conversation (no WebRTC here: Martian falls back to a web socket, the receptionist starts on one)
  {
    const t = await visit(agent)
    await t.page.click('.talk-start')
    await t.page.waitForSelector('.talk.is-live', { timeout: 30000 }).catch(() => {})
    check(`${agent} voice: asks for the microphone only now, then connects`, (await mic(t.page)) >= 1 && (await t.page.$('.talk.is-live')) !== null, await status(t.page))
    check(`${agent} voice: to its own agent`, t.seen.urls.at(-1)?.includes(id), t.seen.urls.at(-1))
    let spoke = false
    for (let i = 0; i < 20 && !spoke; i++) { await t.page.waitForTimeout(150); spoke = /is speaking/.test(await status(t.page)) }
    check(`${agent} voice: shows when it is speaking`, spoke)
    await shot(t.page, `voice-${agent}-live`)
    await t.page.waitForFunction(() => /Listening/.test(document.querySelector('.talk-status')?.textContent ?? ''), null, { timeout: 12000 }).catch(() => {})
    check(`${agent} voice: then listens`, /Listening to you/.test(await status(t.page)), await status(t.page))
    await t.page.click('.talk-controls button:has-text("Mute")')
    check(`${agent} voice: mute`, /muted/.test(await status(t.page)) && (await t.page.getAttribute('.talk-controls button:has-text("Unmute")', 'aria-pressed')) === 'true', await status(t.page))
    await t.page.click('.talk-controls button:has-text("Unmute")')
    check(`${agent} voice: unmute`, !/muted/.test(await status(t.page)))
    await t.page.click('.talk-end')
    await t.page.waitForSelector('.talk.is-ended', { timeout: 5000 }).catch(() => {})
    check(`${agent} voice: ends`, (await t.page.$('.talk.is-ended')) !== null)
    await t.context.close()
  }
}
// things going wrong
for (const [name, deny, title] of [['blocked microphone', 'NotAllowedError', 'microphone is blocked'], ['no microphone', 'NotFoundError', 'No microphone']]) {
  const t = await visit('martian', {}, { deny })
  await t.page.click('.talk-start')
  await t.page.waitForSelector('.talk-problem', { timeout: 10000 }).catch(() => {})
  check(`${name}: explained, nothing connected`, (await t.page.textContent('.talk-problem').catch(() => '')).includes(title) && t.seen.urls.length === 0)
  await t.page.click('.talk-controls button:has-text("type instead")')
  await t.page.waitForSelector('.talk.is-live', { timeout: 10000 }).catch(() => {})
  check(`${name}: typing still works`, (await t.page.$('.talk.is-live')) !== null)
  await t.context.close()
}
{
  // a call that is over before the assistant says anything is tried the other way, then reported honestly
  const t = await visit('receptionist', { hangUp: true })
  await t.page.click('.talk-start')
  await t.page.waitForSelector('.talk-problem', { timeout: 30000 }).catch(() => {})
  check('silent hang-up: the other way is tried once', t.seen.urls.length === 1 && t.seen.tokens === 1, `${t.seen.urls.length} socket, ${t.seen.tokens} token`)
  check('silent hang-up: and then said to be unavailable', (await t.page.textContent('.talk-problem').catch(() => '')).includes('unavailable'))
  await t.context.close()
}
{
  const t = await visit('receptionist', { refuse: true })
  await t.page.click('.talk-controls button:has-text("type instead")')
  await t.page.waitForSelector('.talk-problem', { timeout: 20000 }).catch(() => {})
  check('service refuses: says it is unavailable, no pretend conversation', (await t.page.textContent('.talk-problem').catch(() => '')).includes('unavailable') && (await t.page.$('.talk-line')) === null)
  await t.context.close()
}
{
  const t = await visit('martian', { dropAfter: true })
  await t.page.click('.talk-controls button:has-text("type instead")')
  await t.page.waitForSelector('.talk.is-live')
  await t.page.fill('#talk-message', 'x'); await t.page.press('#talk-message', 'Enter')
  await t.page.waitForSelector('.talk-problem', { timeout: 10000 }).catch(() => {})
  check('dropped connection: reported, with Reconnect', (await t.page.textContent('.talk-problem').catch(() => '')).includes('cut off') && (await t.page.isVisible('.talk-controls button:has-text("Reconnect")')))
  await t.page.click('.talk-controls button:has-text("Reconnect")')
  await t.page.waitForSelector('.talk.is-live', { timeout: 15000 }).catch(() => {})
  check('and reconnecting works', (await t.page.$('.talk.is-live')) !== null)
  await t.context.close()
}
{
  const t = await visit('martian', { endAfter: true })
  await t.page.click('.talk-controls button:has-text("type instead")')
  await t.page.waitForSelector('.talk.is-live')
  await t.page.fill('#talk-message', 'bye'); await t.page.press('#talk-message', 'Enter')
  await t.page.waitForSelector('.talk.is-ended', { timeout: 10000 }).catch(() => {})
  check('the assistant ending is said plainly', /ended the conversation/.test(await status(t.page)), await status(t.page))
  await t.context.close()
}
{
  const t = await visit('martian', {}, { context: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } })
  const box = await t.page.locator('.talk-dialog').boundingBox()
  check('phone: the conversation fills the screen', box.width >= 389 && box.height >= 830, JSON.stringify(box))
  await t.page.click('.talk-controls button:has-text("type instead")')
  await t.page.waitForSelector('.talk.is-live')
  const fits = await t.page.evaluate(() => [...document.querySelectorAll('.talk-end, #talk-message, .talk-close')].every((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth }))
  check('phone: message box, end and close are all on screen', fits)
  await shot(t.page, 'voice-phone-live')
  await t.context.close()
}
await browser.close()
done()
