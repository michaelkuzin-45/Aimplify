// Packs the atrium's bake (blender/atrium/web) and the Martian model into what the website downloads.
//   npm run atrium             (the building and Martian)
//   npm run atrium partial     look at a bake in progress
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, meshopt, prune, textureCompress, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'

const plan = JSON.parse(readFileSync('src/atrium/plan.json', 'utf8'))
const from = 'blender/atrium/web'
const to = 'public/models/atrium'
mkdirSync(to, { recursive: true })
for (const f of readdirSync(to)) rmSync(`${to}/${f}`)
await MeshoptEncoder.ready
await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const quiet = { debug() {}, info() {}, warn() {}, error: console.error }

// the walk and the consultation suite are packed apart, so each page downloads only what it shows
for (const [file, keep] of [['building.glb', (area) => area !== 'suite'], ['suite.glb', (area) => area === 'suite']]) {
const doc = await io.read(`${from}/building.glb`)
doc.setLogger(quiet)
for (const node of doc.getRoot().listNodes()) {
  if (keep(String(node.getExtras().group ?? '').split('.')[0])) continue
  node.getMesh()?.listPrimitives().forEach((p) => p.dispose())
  node.getMesh()?.dispose()
  node.dispose()
}
// metals, glass, leaves and lettering carry no pictures, so their picture coordinates are dropped
for (const node of doc.getRoot().listNodes()) {
  const kind = String(node.getExtras().group ?? '').split('.')[1] ?? ''
  if (!/^(metal|glass|foliage|letter\d|face\d)$/.test(kind)) continue
  for (const primitive of node.getMesh().listPrimitives()) {
    for (const semantic of primitive.listSemantics()) if (semantic.startsWith('TEXCOORD')) primitive.setAttribute(semantic, null)
  }
}
for (const mesh of doc.getRoot().listMeshes()) {
  for (const primitive of mesh.listPrimitives()) {
    const material = primitive.getMaterial()
    if (material && !material.getBaseColorTexture() && !material.getEmissiveTexture() && primitive.getAttribute('TEXCOORD_1')) primitive.setAttribute('TEXCOORD_0', null)
  }
}
await doc.transform(
  dedup(),
  weld(),
  prune({ keepAttributes: true }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1536, 1536], quality: 80 }),
  meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 13, quantizeColor: 8 }),
)
await io.write(`${to}/${file}`, doc)
}

const files = ['building.glb', 'suite.glb']
const small = []
const areas = {}
for (const area of plan.order) {
  if (process.argv[2] === 'partial' && !existsSync(`${from}/light_${area}.json`)) { console.warn(`NOT YET LIT: ${area}`); continue }
  areas[area] = JSON.parse(readFileSync(`${from}/light_${area}.json`, 'utf8'))
  for (const kind of Object.keys(areas[area])) {
    const png = `${from}/lm_${area}_${kind}.png`
    const { width } = await sharp(png).metadata()
    const options = { quality: kind === 'floor' ? 88 : 82, effort: 5 }
    await sharp(png).webp(options).toFile(`${to}/lm_${area}_${kind}.webp`)
    await sharp(png).resize(Math.max(64, Math.round(width / 2))).webp(options).toFile(`${to}/lm_${area}_${kind}_s.webp`)
    files.push(`lm_${area}_${kind}.webp`)
    small.push(`lm_${area}_${kind}_s.webp`)
  }
}

// Martian: the approved model, packed
const martian = await io.read('blender/atrium/martian-raw.glb')
martian.setLogger(quiet)
await martian.transform(dedup(), weld(), prune(), meshopt({ encoder: MeshoptEncoder, level: 'high' }))
await io.write(`${to}/martian.glb`, martian)

const halos = JSON.parse(readFileSync(`${from}/halos.json`, 'utf8'))
const hash = createHash('sha256')
const size = (f) => statSync(`${to}/${f}`).size
for (const f of [...files, 'martian.glb']) hash.update(readFileSync(`${to}/${f}`))
writeFileSync('src/atrium/atrium.generated.json', JSON.stringify({ version: hash.digest('hex').slice(0, 10), areas, halos }) + '\n')
const total = (list) => (list.reduce((a, f) => a + size(f), 0) / 1048576).toFixed(2)
const walk = files.filter((f) => !f.includes('suite'))
console.log(`building ${(size('building.glb') / 1024).toFixed(0)} KB, suite ${(size('suite.glb') / 1024).toFixed(0)} KB, martian ${(size('martian.glb') / 1024).toFixed(0)} KB; walk ${total(walk)} MB; walk lite ${total(['building.glb', ...small.filter((f) => !f.includes('suite'))])} MB; suite ${total(files.filter((f) => f.includes('suite')))} MB`)
