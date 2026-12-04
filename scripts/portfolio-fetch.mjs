// Downloads the CC0 assets the portfolio's rooms are built with (Poly Haven, https://polyhaven.com/license) into
// assets-src/portfolio. Run once before building the scenes.   node scripts/portfolio-fetch.mjs
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const OUT = 'assets-src/portfolio'
const MODELS = ['coffee_table_round_01', 'bar_chair_round_01', 'wine_bottles_01', 'mid_century_lounge_chair', 'ceramic_vase_01', 'brass_vase_01', 'potted_plant_02', 'wooden_crate_02', 'tool_cart', 'decorative_book_set_01', 'wooden_lantern_01']
const agent = { headers: { 'User-Agent': 'portfolio-build-script' } }
const json = async (url) => (await fetch(url, agent)).json()
async function get(url, to) {
  if (existsSync(to)) return
  const r = await fetch(url, agent)
  if (!r.ok) throw new Error(`${r.status} ${url}`)
  mkdirSync(dirname(to), { recursive: true })
  writeFileSync(to, Buffer.from(await r.arrayBuffer()))
  console.log('got', to)
}
const manifest = []
for (const id of MODELS) {
  const files = await json(`https://api.polyhaven.com/files/${id}`)
  const g = files.gltf?.['1k']?.gltf
  if (!g) { console.log('no glTF for', id); continue }
  await get(g.url, `${OUT}/${id}/${id}.gltf`)
  for (const [name, f] of Object.entries(g.include)) await get(f.url, `${OUT}/${id}/${name}`)
  manifest.push({ id, kind: 'model', licence: 'CC0', source: `https://polyhaven.com/a/${id}` })
}
const sky = await json('https://api.polyhaven.com/files/sunset_jhbcentral')
await get(sky.hdri['2k'].hdr.url, `${OUT}/sky/sunset.hdr`)
await get(sky.tonemapped.url, `${OUT}/sky/sunset.jpg`)
manifest.push({ id: 'sunset_jhbcentral', kind: 'hdri', licence: 'CC0', source: 'https://polyhaven.com/a/sunset_jhbcentral' })
writeFileSync(`${OUT}/manifest.json`, JSON.stringify(manifest, null, 2) + '\n')
