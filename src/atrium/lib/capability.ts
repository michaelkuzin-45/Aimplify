/**
 * Which experience this visitor gets.
 *
 *   full    live 3D with floor reflections (desktop)
 *   lite    live 3D, smaller light pictures, no reflections (tablets)
 *   static  rendered pictures of each room (phones, reduced motion, save-data, no WebGL2, `?flat`)
 *
 * `?tier=full|lite|static` forces a tier for testing.
 */
export type Tier = 'full' | 'lite' | 'static'
export type LiveTier = Exclude<Tier, 'static'>

let webgl2: boolean | undefined
function hasWebGL2(): boolean {
  if (webgl2 !== undefined) return webgl2
  try {
    webgl2 = Boolean(document.createElement('canvas').getContext('webgl2'))
  } catch {
    webgl2 = false
  }
  return webgl2
}

export function decideTier(): Tier {
  const params = new URLSearchParams(window.location.search)
  const forced = params.get('tier')
  if (forced === 'full' || forced === 'lite' || forced === 'static') return forced
  if (params.has('flat') || !hasWebGL2()) return 'static'
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'static'
  if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return 'static'
  // phones, either way up
  if (window.matchMedia('(max-width: 760px), (max-height: 520px) and (pointer: coarse)').matches) return 'static'
  const touch = window.matchMedia('(hover: none) and (pointer: coarse)').matches
  return touch || window.innerWidth < 1000 ? 'lite' : 'full'
}

/** Older built-in graphics, short of fill rate: they start a little below full resolution. */
export function modestGraphics(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const name = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER))
  return /Intel\b.*\b(U?HD) Graphics|Mali-[4GT]\d|Adreno \(TM\) [345]\d\d/i.test(name)
}
