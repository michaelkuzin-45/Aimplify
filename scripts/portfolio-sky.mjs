// The distant view: the CC0 dusk panorama (Poly Haven, sunset_jhbcentral) turned to face the terrace, softened like a
// far view and sunk into evening haze below the horizon, so only the skyline and sky are seen over the balustrade.
//   node scripts/portfolio-sky.mjs
import sharp from 'sharp'

const W = 4096
const H = 2048
const SHIFT = Math.round(W * 0.4) // matches the world's turn in scripts/blender/portfolio/terrace.py
const source = await sharp('assets-src/portfolio/sky/sunset.jpg', { limitInputPixels: false }).resize(W, H).raw().toBuffer()
const out = Buffer.alloc(W * H * 3)
const haze = [30, 33, 43]
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
for (let y = 0; y < H; y++) {
  const elevation = 90 - (y / H) * 180
  const sink = smooth(0.5, -9, elevation)
  const dim = 0.9 - 0.16 * smooth(8, 70, elevation)
  for (let x = 0; x < W; x++) {
    const i = (y * W + ((x + SHIFT) % W)) * 3
    const o = (y * W + x) * 3
    const tint = [1.0, 0.94, 0.95]
    for (let c = 0; c < 3; c++) out[o + c] = Math.round(source[i + c] * dim * tint[c] * (1 - sink) + haze[c] * sink)
  }
}
await sharp(out, { raw: { width: W, height: H, channels: 3 } }).blur(0.7).jpeg({ quality: 82 }).toFile('public/models/portfolio/sky.jpg')
await sharp('public/models/portfolio/sky.jpg').resize(2048).jpeg({ quality: 80 }).toFile('public/models/portfolio/sky_s.jpg')
console.log('sky written')
