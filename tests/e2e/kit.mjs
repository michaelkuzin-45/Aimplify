// Shared by the browser tests. They drive an installed Chrome against a running copy of the site.
import { mkdirSync } from 'node:fs'

export const base = (process.argv[2] ?? process.env.BASE ?? 'http://localhost:4190').replace(/\/$/, '')
export const SHOTS = process.env.SHOTS ?? 'test-results'
export const AGENT_IDS = { martian: 'agent_1201kq8qbbh1ftbbrw31fxs4n0f2', receptionist: 'agent_2801kp120w8rf7684y222sf86mx5' }

let failures = 0
let passes = 0
export const check = (name, ok, extra = '') => {
  if (ok) passes++
  else failures++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? `  ${extra}` : ''}`)
}
export const done = () => {
  console.log(`${passes} passed, ${failures} failed`)
  process.exit(failures ? 1 : 0)
}
/** The installed Chrome for Chromium; ENGINE=webkit uses Playwright's own WebKit, the engine behind Safari. */
export const launch = (type, args = []) => (type.name() === 'chromium' ? type.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', ...args] }) : type.launch())
export const shot = async (page, name) => {
  mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: `${SHOTS}/${name}.png` })
}
/** Netlify lays its own toolbar over preview deploys (never the live site); tests take it away so it cannot cover buttons. */
export const quiet = (context) => context.addInitScript(() => new MutationObserver(() => document.querySelectorAll('[data-netlify-deploy-id]').forEach((n) => n.remove())).observe(document, { childList: true, subtree: true }))
