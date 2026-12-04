/** Where the portfolio's baked scenes live. `generated.json` is written by scripts/portfolio-assets.mjs. */
import generated from './generated.json'
import type { LiveTier } from '@/atrium/lib/capability'
import type { ProjectId } from '@/content/projects'

export type SceneId = 'rooftop' | ProjectId
const base = import.meta.env.BASE_URL
const url = (file: string) => `${base}models/portfolio/${file}?v=${generated.version}`

export const KINDS = ['floor', 'shell', 'furnish'] as const
export function sceneAssets(id: SceneId, tier: LiveTier) {
  const light = (generated.light as Record<string, Record<string, number>>)[id]!
  const half = tier === 'full' ? '' : '_s'
  return { model: url(`${id}.glb`), maps: KINDS.map((k) => url(`${id}-${k}${half}.webp`)), scales: KINDS.map((k) => light[k] ?? 1) }
}
export const skyUrl = (tier: LiveTier) => url(tier === 'full' ? 'sky.jpg' : 'sky_s.jpg')
