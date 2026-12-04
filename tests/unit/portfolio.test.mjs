// The portfolio: the walk keeps clear of the building and its furniture, and the case studies stay honest and complete.
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import * as THREE from 'three'
import { PROJECTS } from '../../src/content/projects.ts'
import { DOORS_STOP, ROOM_VIEWS, STOPS, roomEntry, through } from '../../src/portfolio/route.ts'

const here = (path) => new URL(`../../${path}`, import.meta.url)
const plan = JSON.parse(readFileSync(here('src/portfolio/plan.json'), 'utf8'))
const FRONT = plan.portals.z + 0.35

// [x, z, radius, top] of things that stand on the terrace and in the lounge (scripts/blender/portfolio/terrace.py)
const THINGS = [
  [-5.3, 4.5, 0.9, 3.0], [5.3, 4.5, 0.9, 3.0], [-6.1, 7.2, 0.8, 3.0], [6.1, 7.2, 0.8, 3.0],
  [-5.45, 10.9, 1.6, 1.0], [5.45, 10.9, 1.6, 1.0], [-3.7, 10.9, 0.65, 0.5], [3.7, 10.9, 0.65, 0.5], [-3.2, 9.0, 0.5, 0.95], [-3.2, 12.9, 0.5, 0.95], [3.2, 8.95, 0.6, 1.2], [3.25, 12.85, 0.6, 1.2],
  [8.9, -1.1, 1.75, 1.0], [6.4, -4.2, 1.5, 1.0], [4.95, 0.5, 0.5, 0.95], [6.5, 1.75, 0.5, 0.95], [6.7, -1.2, 0.7, 0.9], [9.9, 1.9, 1.0, 3.8], [9.9, -4.4, 1.0, 3.6], [4.4, -5.6, 0.85, 3.2],
  [-8.45, -1.0, 0.55, 1.4], [-8.45, -3.0, 0.55, 1.4], [-8.45, -5.0, 0.55, 1.4], [-7.6, -1.9, 0.35, 0.8], [-7.6, -4.1, 0.35, 0.8], [-6.55, 0.75, 0.15, 3.5], [-6.55, -6.75, 0.15, 3.5],
  [5.02, -9.02, 0.15, 3.4], [5.02, -12.98, 0.15, 3.4], [-8.9, -12.1, 1.6, 1.0], [-6.85, -12.1, 0.7, 0.6], [-4.9, -11.25, 0.5, 0.95], [-4.9, -13.0, 0.5, 0.95], [-4.0, -8.6, 0.8, 2.9], [-4.5, -15.4, 0.9, 3.3],
  [-4.5, -17.15, 0.55, 2.7], [4.5, -17.15, 0.55, 2.7], [-9.45, -16.85, 0.75, 3.1], [9.45, -16.85, 0.75, 3.1],
]
const curveOf = (keys) => new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...k[0])), false, 'centripetal')

function clear(p, what) {
  assert.ok(p.x > -10.6 && p.x < 10.6 && p.z < 16.7 && p.z > plan.portals.z - 1.4, `${what}: inside the building at ${p.toArray()}`)
  assert.ok(p.y > 1.4 && p.y < 3.8, `${what}: at a standing height, ${p.y}`)
  if (p.z > 6) assert.ok(Math.abs(p.x) < 6.6 && p.y < 3.4, `${what}: inside the lounge`)
  if (Math.abs(p.z - plan.slider.z) < 0.3) assert.ok(Math.abs(p.x) < plan.slider.half - 0.25, `${what}: through the open glass doors, not the wall (${p.x})`)
  for (const [x, z, r, top] of THINGS) if (p.y < top + 0.15) assert.ok(Math.hypot(p.x - x, p.z - z) > r, `${what}: clear of what stands at ${x},${z} (${p.toArray().map((v) => v.toFixed(2))})`)
}

for (const shape of ['wide', 'tall']) {
  test(`the walk (${shape}) and the opening journey keep clear of walls, furniture and planting`, () => {
    for (const [name, indices] of [['walk', STOPS.map((_, i) => i)], ['opening', [0, 1, 2, 3, DOORS_STOP]]]) {
      const curve = curveOf(indices.map((i) => STOPS[i][shape]))
      for (let i = 0; i <= 600; i++) clear(curve.getPoint(i / 600), `${name} ${shape}`)
    }
  })
  test(`each door (${shape}) is gone through by its opening`, () => {
    for (let d = 0; d < plan.portals.ids.length; d++) {
      const curve = curveOf(through(d, shape === 'tall').keys)
      for (let i = 0; i <= 400; i++) {
        const p = curve.getPoint(i / 400)
        clear(p, `door ${d}`)
        if (p.z < FRONT + 0.25) assert.ok(Math.abs(p.x - plan.portals.x[d]) < plan.portals.width / 2 - 0.3, `door ${d}: between the jambs (${p.x} at ${p.z})`)
      }
      assert.ok(curve.getPoint(1).z < plan.portals.z, 'it ends beyond the door')
    }
  })
  test(`the rooms (${shape}): coming in and every view stay inside, before the walls`, () => {
    const room = plan.room
    const entry = curveOf(roomEntry(shape === 'tall'))
    for (let i = 0; i <= 200; i++) {
      const p = entry.getPoint(i / 200)
      assert.ok(p.z < room.z[1] ? Math.abs(p.x) < 4 : Math.abs(p.x) < 1, 'by the doorway')
    }
    for (const view of Object.values(ROOM_VIEWS)) {
      const [x, y, z] = view[shape][0]
      assert.ok(Math.abs(x) < 3.2 && z > room.z[0] + 1 && z <= room.z[1] && y > 1.4 && y < 2.4, `${[x, y, z]}`)
    }
  })
}

test('four exhibitions in the order of their doors, Arkommunities last, each with somewhere real to go, its own page and every part of a case study', () => {
  assert.deepEqual(PROJECTS.map((p) => p.live), ['/demos/exotics.html', 'https://markovautomotive.com/', '/demos/logistics.html', 'https://arkommunities.com/'])
  assert.deepEqual(PROJECTS.map((p) => p.kind), ['concept', 'client', 'concept', 'client'])
  assert.equal(PROJECTS.at(-1).id, 'arkommunities')
  assert.deepEqual(PROJECTS.map((p) => p.id), plan.portals.ids)
  const sitemap = readFileSync(here('public/sitemap.xml'), 'utf8')
  for (const p of PROJECTS) {
    assert.ok(sitemap.includes(`https://aimplify.one/projects/${p.id}<`))
    const html = readFileSync(here(`projects/${p.id}.html`), 'utf8').replace(/&amp;/g, '&')
    for (const heading of ['Project overview', 'The challenge', p.kind === 'concept' ? 'What the demonstration shows' : 'What AimPlify built', 'Behind the build', 'Interactive preview', 'Results and outcomes']) assert.ok(html.includes(`<h2>${heading}</h2>`), `${p.id}: ${heading} is written into the page (npm run pages)`)
    assert.ok(html.includes(`href="${p.live}" target="_blank" rel="noopener noreferrer"`))
    for (const [, text] of [...p.built, ...p.behind]) assert.ok(html.includes(text.replace(/"/g, '&quot;')), `${p.id}: the page is up to date with src/content/projects.ts`)
    for (const [, file] of [...p.desk, ...p.phone]) assert.ok(existsSync(here(`public${file}`)), file)
    for (const n of ['screen', 'cover', 'walk-desk', 'walk-phone']) assert.ok(existsSync(here(`public/images/projects/${p.id}/${n}.webp`)))
  }
})

test('the case studies claim no figures and show no private details', () => {
  const text = JSON.stringify(PROJECTS)
  assert.doesNotMatch(text, /\d+\s?%|\$\s?\d|\d{3}[-.]\d{3}[-.]\d{4}|[\w.]+@[\w.]+\.\w+|formspree\.io\/f\//i)
  assert.doesNotMatch(text, /(increased|grew|boosted|doubled|ranking)/i)
})

test('the exotic rental exhibition is plainly a proposal with a made-up company', () => {
  const p = PROJECTS.find((x) => x.id === 'exotics')
  assert.match(p.intro, /Not a completed or commissioned project/)
  assert.match(readFileSync(here('public/demos/exotics.html'), 'utf8'), /not a real company[^]*nothing is sent/i)
})

test('the logistics exhibition is plainly our own demonstration', () => {
  const p = PROJECTS.find((x) => x.id === 'logistics')
  assert.match(p.overview, /does not exist/)
  assert.match(readFileSync(here('public/demos/logistics.html'), 'utf8'), /not a real company[^]*nothing typed here is sent/i)
})

// A client whose agreement needs approved wording before the work is shown must appear nowhere in what is published
// until that approval is recorded. Their material is kept in private/, which is never committed.
test('nothing awaiting a client’s approval is in the published source', (t) => {
  // the names to look for are themselves private, so they are kept beside the material, outside the repository
  assert.match(readFileSync(here('.gitignore'), 'utf8'), /^\/private\/$/m)
  if (!existsSync(here('private/unapproved.txt'))) return t.skip('no private list on this computer')
  const banned = new RegExp(readFileSync(here('private/unapproved.txt'), 'utf8').trim(), 'i')
  const walk = (dir, out = []) => { for (const e of readdirSync(here(dir), { withFileTypes: true })) { const f = `${dir}/${e.name}`; if (e.isDirectory()) walk(f, out); else if (/\.(ts|tsx|js|mjs|json|html|css|md|toml|xml|py|sh|txt)$/.test(e.name)) out.push(f) } return out }
  const files = ['src', 'public', 'scripts', 'projects', 'websites', 'packages'].flatMap((d) => walk(d)).concat(walk('docs').filter((f) => !/docs\/(design|legacy)|TECH_PLAN/.test(f)), walk('tests'), ['netlify.toml', 'README.md', 'projects.html', 'index.html'].filter((f) => existsSync(here(f))))
  for (const f of files) assert.doesNotMatch(readFileSync(here(f), 'utf8'), banned, f)
})
