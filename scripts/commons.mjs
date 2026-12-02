// Finds and fetches licensed photographs for the demonstration websites, from Openverse (its public API, no key: CC0 and
// public-domain stock libraries, Wikimedia Commons and others) and from Wikimedia Commons directly.
//   node scripts/commons.mjs sheet <name> "<query>" ["<query>" ...]   a numbered contact sheet in .commons/<name>.png (+ .json)
//   node scripts/commons.mjs get <name> <number> <outfile> [width]   downloads that one, resized, and records who made it
// Only images under CC0, public domain, CC BY or CC BY-SA are offered; nothing marked as restricted or non-free.
// Every image that is fetched is recorded in src/content/credits.json, which the sites' credit pages are built from.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import sharp from 'sharp'

const API = 'https://commons.wikimedia.org/w/api.php'
const UA = 'AimPlifyDemoSites/1.0 (licensed photo search for demonstration websites)'
const OK = /^(CC0|Public domain|PD|CC BY(-SA)? [234]\.0|CC BY(-SA)? 4\.0)/i
const strip = (s = '') => s.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/\s+/g, ' ').trim()

async function api(params) {
  const url = `${API}?${new URLSearchParams({ format: 'json', origin: '*', ...params })}`
  for (let i = 0; i < 3; i++) {
    const r = await fetch(url, { headers: { 'User-Agent': UA } })
    if (r.ok) return r.json()
    await new Promise((x) => setTimeout(x, 1500))
  }
  throw new Error('Commons did not answer')
}

async function search(query, { min = 2400, limit = 40 } = {}) {
  const out = []
  const j = await api({ action: 'query', generator: 'search', gsrnamespace: '6', gsrsearch: `${query} filetype:bitmap`, gsrlimit: String(limit), prop: 'imageinfo', iiprop: 'url|size|extmetadata|mime', iiurlwidth: '420' })
  for (const p of Object.values(j.query?.pages ?? {})) {
    const i = p.imageinfo?.[0]
    if (!i || !/jpeg/.test(i.mime) || i.width < min) continue
    const m = i.extmetadata ?? {}
    const license = strip(m.LicenseShortName?.value)
    if (!OK.test(license)) continue
    if (m.Restrictions?.value || /non-?free|fair use/i.test(strip(m.UsageTerms?.value))) continue
    out.push({ title: p.title, w: i.width, h: i.height, thumb: i.thumburl, page: i.descriptionurl, license, author: strip(m.Artist?.value).slice(0, 120), desc: strip(m.ImageDescription?.value).slice(0, 140), licenseUrl: m.LicenseUrl?.value ?? '' })
  }
  return out
}

/** Openverse: only CC0, public domain, CC BY and CC BY-SA, photographs, large. */
async function openverse(query, { limit = 20 } = {}) {
  const url = `https://api.openverse.org/v1/images/?${new URLSearchParams({ q: query, license_type: 'commercial', category: 'photograph', size: 'large', page_size: String(limit), mature: 'false' })}`
  const r = await fetch(url, { headers: { 'User-Agent': UA } })
  if (!r.ok) throw new Error('Openverse ' + r.status)
  const j = await r.json()
  return (j.results ?? []).filter((x) => !/shixart|vcmxnajg|midjourney|ai/i.test(`${x.creator} ${x.title}`) && ['cc0', 'pdm', 'by', 'by-sa'].includes(x.license) && x.width >= 2400 && x.thumbnail && /\.jpe?g(\?|$)/i.test(x.url)).map((x) => ({
    title: x.title || x.id, w: x.width, h: x.height, thumb: x.thumbnail, full: x.url, page: x.foreign_landing_url,
    license: `${x.license === 'cc0' ? 'CC0' : x.license === 'pdm' ? 'Public domain' : 'CC ' + x.license.toUpperCase()}${x.license_version && x.license !== 'cc0' && x.license !== 'pdm' ? ' ' + x.license_version : ''}`,
    author: x.creator ?? x.source ?? '', desc: x.source, licenseUrl: x.license_url ?? '',
  }))
}

const [cmd, name, ...rest] = process.argv.slice(2)
mkdirSync('.commons', { recursive: true })
if (cmd === 'sheet') {
  const seen = new Set()
  const all = []
  // a few from each query, so that no one of them fills the sheet
  const each = Math.max(5, Math.floor(36 / rest.length))
  for (const q of rest) {
    const found = [...(await openverse(q).catch(() => [])), ...(await search(q).catch(() => []))].filter((c) => !seen.has(c.title))
    for (const c of found.slice(0, each)) { seen.add(c.title); all.push(c) }
  }
  const picked = all.slice(0, 36)
  const cols = 6, cw = 340, ch = 250
  const tiles = []
  for (const [k, c] of picked.entries()) {
    const buf = Buffer.from(await (await fetch(c.thumb, { headers: { 'User-Agent': UA } })).arrayBuffer())
    const img = await sharp(buf).resize(cw, ch, { fit: 'cover' }).toBuffer()
    const label = Buffer.from(`<svg width="${cw}" height="${ch}"><rect x="0" y="0" width="54" height="34" fill="#000" fill-opacity=".72"/><text x="8" y="25" font-size="24" font-family="Arial" fill="#fff" font-weight="700">${k}</text></svg>`)
    tiles.push({ input: await sharp(img).composite([{ input: label }]).toBuffer(), left: (k % cols) * (cw + 4), top: Math.floor(k / cols) * (ch + 4) })
  }
  const rows = Math.ceil(picked.length / cols)
  await sharp({ create: { width: cols * (cw + 4), height: rows * (ch + 4), channels: 3, background: '#111' } }).composite(tiles).png().toFile(`.commons/${name}.png`)
  writeFileSync(`.commons/${name}.json`, JSON.stringify(picked, null, 1))
  picked.forEach((c, k) => console.log(k, `${c.w}x${c.h}`, c.license, '|', c.title.replace('File:', '').slice(0, 70), '|', c.author.slice(0, 30)))
} else if (cmd === 'get') {
  const [number, outfile, width = '2000'] = rest
  const c = JSON.parse(readFileSync(`.commons/${name}.json`, 'utf8'))[Number(number)]
  if (!c) throw new Error('no such picture')
  const url = c.full ?? Object.values((await api({ action: 'query', titles: c.title, prop: 'imageinfo', iiprop: 'url', iiurlwidth: width })).query.pages)[0].imageinfo[0].thumburl
  const buf = Buffer.from(await (await fetch(url, { headers: { 'User-Agent': UA } })).arrayBuffer())
  mkdirSync(dirname(outfile), { recursive: true })
  const info = await sharp(buf).rotate().resize({ width: Number(width), withoutEnlargement: true }).webp({ quality: 80 }).toFile(outfile)
  const file = 'src/content/credits.json'
  const credits = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : []
  const key = outfile.replace(/^public/, '')
  const next = credits.filter((x) => x.file !== key)
  next.push({ file: key, title: c.title.replace('File:', ''), author: c.author, license: c.license, licenseUrl: c.licenseUrl, source: c.page })
  writeFileSync(file, JSON.stringify(next, null, 1) + '\n')
  console.log('saved', outfile, `${info.width}x${info.height}`, c.license, c.author)
}
