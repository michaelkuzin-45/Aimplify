// Packs the demonstration cars (blender/showcase/cars.glb) for the web.
//   blender -b --factory-startup --python scripts/blender/showcase/cars.py && npm run cars
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, meshopt, prune, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
import { mkdirSync, statSync } from 'node:fs'

await MeshoptEncoder.ready
await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const doc = await io.read('blender/showcase/cars.glb')
doc.setLogger({ debug() {}, info() {}, warn() {}, error: console.error })
await doc.transform(dedup(), weld(), prune(), meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeNormal: 10 }))
mkdirSync('public/models/showcase', { recursive: true })
await io.write('public/models/showcase/cars.glb', doc)
console.log(`cars.glb ${(statSync('public/models/showcase/cars.glb').size / 1024).toFixed(0)} KB;`, doc.getRoot().listNodes().map((n) => n.getName()).join(' '))
