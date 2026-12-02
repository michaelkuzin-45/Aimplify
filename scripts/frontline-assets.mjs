// Packs the FRONTLINE showroom's bake (blender/frontline/web) into what the website downloads.
//   node scripts/frontline-assets.mjs        (after: blender -b --factory-startup --python scripts/blender/frontline/bake.py -- 96 1)
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, meshopt, prune, textureCompress, weld } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'

const from = 'blender/frontline/web'
const to = 'public/models/frontline'
mkdirSync(to, { recursive: true })
for (const f of readdirSync(to)) rmSync(`${to}/${f}`)
await MeshoptEncoder.ready
await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const doc = await io.read(`${from}/room.glb`)
doc.setLogger({ debug() {}, info() {}, warn() {}, error: console.error })
// metals, glass, light fittings and screens carry no pictures, so their picture coordinates are dropped
for (const node of doc.getRoot().listNodes()) {
  const kind = String(node.getExtras().group ?? '').split('.')[1] ?? (node.getExtras().screen_index !== undefined ? 'screen' : '')
  if (!/^(metal|glass|glow|letter|screen)$/.test(kind)) continue
  for (const primitive of node.getMesh()?.listPrimitives() ?? []) {
    for (const semantic of primitive.listSemantics()) if (semantic.startsWith('TEXCOORD')) primitive.setAttribute(semantic, null)
  }
}
await doc.transform(
  dedup(), weld(), prune({ keepAttributes: true }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1536, 1536], quality: 82 }),
  meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 13, quantizeColor: 8 }),
)
await io.write(`${to}/room.glb`, doc)
const light = JSON.parse(readFileSync(`${from}/light.json`, 'utf8'))
const files = ['room.glb']
for (const kind of Object.keys(light)) {
  const png = `${from}/lm_${kind}.png`
  const { width } = await sharp(png).metadata()
  const options = { quality: kind === 'floor' ? 88 : 84, effort: 5 }
  await sharp(png).webp(options).toFile(`${to}/lm_${kind}.webp`)
  await sharp(png).resize(Math.max(64, Math.round(width / 2))).webp(options).toFile(`${to}/lm_${kind}_s.webp`)
  files.push(`lm_${kind}.webp`, `lm_${kind}_s.webp`)
}
const hash = createHash('sha256')
for (const f of files) hash.update(readFileSync(`${to}/${f}`))
writeFileSync('src/frontline/room.generated.json', JSON.stringify({ version: hash.digest('hex').slice(0, 10), light }) + '\n')
const size = (f) => (statSync(`${to}/${f}`).size / 1024).toFixed(0)
console.log(`room.glb ${size('room.glb')} KB; ` + Object.keys(light).map((k) => `${k} ${size(`lm_${k}.webp`)} KB (half ${size(`lm_${k}_s.webp`)} KB)`).join('; '))
