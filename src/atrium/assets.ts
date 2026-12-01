import plan from './plan.json'
import generated from './atrium.generated.json'
import type { LiveTier } from './lib/capability'

export { plan }

export type Area = keyof typeof plan.areas
export const AREAS = plan.order as Area[]
export const areas = plan.areas as unknown as Record<Area, { x: [number, number]; z: [number, number]; floor: number; height: number }>

export interface Halo {
  area: string
  x: number[]
  y: number[]
  z: number[]
  face: string
  colour: string
  opacity: number
  reach: number
}
export const halos = generated.halos as Halo[]

const url = (file: string) => `${import.meta.env.BASE_URL}models/atrium/${file}?v=${generated.version}`

/** The walk through the building, or the private consultation suite, which is downloaded only where it is shown. */
export type Part = 'walk' | 'suite'

export function atriumAssets(tier: LiveTier, part: Part = 'walk') {
  // tablets and phones take the half-size light pictures: a quarter of the memory and well under half the download
  const small = tier === 'full' ? '' : '_s'
  const maps = Object.entries(generated.areas as unknown as Record<string, Record<string, number>>)
    .filter(([area]) => (area === 'suite') === (part === 'suite'))
    .flatMap(([area, kinds]) => Object.entries(kinds).map(([kind, scale]) => ({ group: `${area}.${kind}`, scale, url: url(`lm_${area}_${kind}${small}.webp`) })))
  return { model: url(part === 'suite' ? 'suite.glb' : 'building.glb'), martian: url('martian.glb'), maps }
}

export const screenUrl = (id: string) => `${import.meta.env.BASE_URL}images/screens/${id}.webp`

/**
 * Which parts of the building can be seen from where the camera is. Inside a side room only that room and what shows
 * through its door is drawn.
 */
export function areaVisible(area: string, x: number, y: number, z: number): boolean {
  // the suite is a closed room behind the entrance wall
  if (z > 18.2) return area === 'suite'
  if (area === 'suite') return false
  if (x < -15.6) return area === 'gallery' || area === 'atrium' || area === 'upper'
  if (x > 15.6) return area === 'systems' || area === 'atrium' || area === 'upper'
  if (z < -19.2 && y < 11) return area === 'rotunda' || area === 'passage' || (z > -26 && (area === 'atrium' || area === 'upper'))
  if (z < -18.6) return area === 'games' || area === 'upper' || area === 'atrium'
  return true
}
