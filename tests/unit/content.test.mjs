// Facts the site must keep straight, checked without a browser.   npm test
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { COUNTDOWN_BEGAN, RELEASE_DAY, TARGET, calendarProgress, timeLeft } from '../../src/content/frontline.ts'

const here = (path) => new URL(`../../${path}`, import.meta.url)

test('the countdown runs to midnight, US Eastern, on March 25, 2027', () => {
  assert.equal(new Date(TARGET).toISOString(), '2027-03-25T04:00:00.000Z')
  assert.equal(RELEASE_DAY, 'March 25, 2027')
})

test('time left is split into days, hours, minutes and seconds', () => {
  const target = Date.parse(TARGET)
  assert.deepEqual(timeLeft(target - (2 * 86400 + 3 * 3600 + 4 * 60 + 5) * 1000), { reached: false, days: 2, hours: 3, minutes: 4, seconds: 5 })
  assert.deepEqual(timeLeft(target - 999), { reached: false, days: 0, hours: 0, minutes: 0, seconds: 0 })
  assert.deepEqual(timeLeft(target), { reached: true, days: 0, hours: 0, minutes: 0, seconds: 0 })
  assert.equal(timeLeft(target + 86400000).days, 0)
})

test('the packages are $200, $350 and $500 a month, and websites $1,000 to $5,000', () => {
  const source = readFileSync(here('src/content/packages.ts'), 'utf8')
  const prices = [...source.matchAll(/price:\s*(\d+)/g)].map((m) => Number(m[1]))
  assert.deepEqual(prices, [200, 350, 500])
  assert.match(source, /\$1,000 to \$5,000/)
})

test('each assistant keeps its own agent', () => {
  const source = readFileSync(here('src/voice/agents.ts'), 'utf8')
  const ids = source.match(/agent_[a-z0-9]{28}/g)
  assert.deepEqual([...new Set(ids)], ['agent_1201kq8qbbh1ftbbrw31fxs4n0f2', 'agent_2801kp120w8rf7684y222sf86mx5'])
})

test('every page in the sitemap exists, with a title of its own', () => {
  const paths = [...readFileSync(here('public/sitemap.xml'), 'utf8').matchAll(/<loc>https:\/\/aimplify\.one(\/[^<]*)<\/loc>/g)].map((m) => m[1])
  const titles = paths.map((p) => {
    const file = p === '/' ? 'index.html' : `${p.slice(1).replace(/\.html$/, '')}.html`
    assert.ok(existsSync(here(file)), file)
    return /<title>([^<]+)<\/title>/.exec(readFileSync(here(file), 'utf8'))[1]
  })
  assert.equal(new Set(titles).size, titles.length)
})

test('the pictures the pages ask for are there', () => {
  const rooms = ['arrival', 'atrium', 'gallery', 'martian', 'nova', 'systems', 'games', 'websites', 'packages', 'start']
  for (const r of rooms) for (const shape of ['wide', 'tall']) assert.ok(existsSync(here(`public/images/rooms/${r}-${shape}.webp`)), `${r}-${shape}`)
  for (const d of ['automotive', 'home-services', 'real-estate']) for (const n of [d, `${d}-phone`]) assert.ok(existsSync(here(`public/images/websites/${n}.webp`)), n)
  for (const shape of ['wide', 'tall']) assert.ok(existsSync(here(`public/images/rooms/frontline-${shape}.webp`)), `frontline-${shape}`)
})

test('the timeline runs from December 1, 2026 to the target and is clamped', () => {
  const began = Date.parse(COUNTDOWN_BEGAN)
  const target = Date.parse(TARGET)
  assert.equal(calendarProgress(began - 1000), 0)
  assert.equal(calendarProgress(began), 0)
  assert.equal(calendarProgress(target), 1)
  assert.equal(calendarProgress(target + 86400000 * 400), 1)
  assert.ok(Math.abs(calendarProgress((began + target) / 2) - 0.5) < 1e-9)
  assert.equal(calendarProgress(5, 10, 10), 1)
})
