// Unpacks the display face (Syne, OFL) so Blender can letter the building with it.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { decompress } from 'wawoff2'

mkdirSync('blender/fonts', { recursive: true })
for (const weight of ['600', '700', '800']) {
  writeFileSync(`blender/fonts/syne-${weight}.ttf`, Buffer.from(await decompress(readFileSync(`node_modules/@fontsource/syne/files/syne-latin-${weight}-normal.woff2`))))
}
console.log('fonts ready')
