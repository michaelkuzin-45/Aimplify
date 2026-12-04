// Packs the portfolio's bakes (blender/portfolio/<scene>) into what the website downloads, one scene at a time.
//   scripts/blender/portfolio/run.sh   then   node scripts/portfolio-assets.mjs
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, meshopt, prune, simplify, textureCompress, weld } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'

const SCENES = ['rooftop', 'exotics', 'arkommunities', 'markov-automotive', 'logistics']
const to = 'public/models/portfolio'
mkdirSync(to, { recursive: true })
await MeshoptEncoder.ready
await MeshoptDecoder.ready
await MeshoptSimplifier.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const light = {}
const files = []
for (const scene of SCENES) {
  const from = `blender/portfolio/${scene}`
  if (!existsSync(`${from}/scene.glb`)) throw new Error(`bake ${scene} first`)
  const doc = await io.read(`${from}/scene.glb`)
  doc.setLogger({ debug() {}, info() {}, warn() {}, error: console.error })
  // the pieces lit by a baked picture are drawn without shading of their own, so their normals need not travel
  for (const node of doc.getRoot().listNodes()) {
    if (!/^L_(floor|shell|furnish)/.test(node.getName())) continue
    for (const primitive of node.getMesh()?.listPrimitives() ?? []) primitive.setAttribute('NORMAL', null)
  }
  // surfaces without a picture of their own carry no picture coordinates
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const primitive of mesh.listPrimitives()) {
      const m = primitive.getMaterial()
      // the water keeps its coordinates too: the website lays moving ripples across them
      if (m?.getBaseColorTexture() || m?.getEmissiveTexture() || m?.getName() === 'water') continue
      const lit = primitive.getAttribute('TEXCOORD_1')
      if (!lit) for (const semantic of primitive.listSemantics()) if (semantic.startsWith('TEXCOORD')) primitive.setAttribute(semantic, null)
    }
  }
  await doc.transform(
    dedup(), weld(), prune({ keepAttributes: true }),
    // thin the dense modelled pieces where the eye cannot tell: within a few millimetres, borders held
    simplify({ simplifier: MeshoptSimplifier, ratio: 0.35, error: 0.0006, lockBorder: true }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 82 }),
    meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 13, quantizeColor: 8 }),
  )
  await io.write(`${to}/${scene}.glb`, doc)
  files.push(`${scene}.glb`)
  light[scene] = JSON.parse(readFileSync(`${from}/light.json`, 'utf8'))
  for (const kind of Object.keys(light[scene])) {
    const png = `${from}/lm_${kind}.png`
    const { width } = await sharp(png).metadata()
    const options = { quality: kind === 'floor' ? 88 : 83, effort: 5 }
    await sharp(png).webp(options).toFile(`${to}/${scene}-${kind}.webp`)
    await sharp(png).resize(Math.max(64, Math.round(width / 2))).webp(options).toFile(`${to}/${scene}-${kind}_s.webp`)
    files.push(`${scene}-${kind}.webp`, `${scene}-${kind}_s.webp`)
  }
  const size = (f) => (statSync(`${to}/${f}`).size / 1024).toFixed(0)
  console.log(scene, `model ${size(`${scene}.glb`)} KB;`, Object.keys(light[scene]).map((k) => `${k} ${size(`${scene}-${k}.webp`)}/${size(`${scene}-${k}_s.webp`)} KB`).join(' '))
}
// the showroom's car (scripts/blender/portfolio/car.py re-saves it first)
{
  const doc = await io.read('assets-src/portfolio/car-raw.glb')
  doc.setLogger({ debug() {}, info() {}, warn() {}, error: console.error })
  for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) if (!p.getMaterial()?.getBaseColorTexture()) for (const s of p.listSemantics()) if (s.startsWith('TEXCOORD')) p.setAttribute(s, null)
  await doc.transform(dedup(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.7, error: 0.0003 }), prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 80 }), meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeNormal: 8 }))
  await io.write(`${to}/car.glb`, doc)
  files.push('car.glb')
  console.log('car', (statSync(`${to}/car.glb`).size / 1024).toFixed(0), 'KB')
}
const hash = createHash('sha256')
for (const f of [...files, 'sky.jpg']) hash.update(readFileSync(`${to}/${f}`))
writeFileSync('src/portfolio/generated.json', JSON.stringify({ version: hash.digest('hex').slice(0, 10), light }) + '\n')
