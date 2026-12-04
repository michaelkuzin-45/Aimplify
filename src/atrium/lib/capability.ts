/**
 * Which experience this visitor gets.
 *
 *   full    live 3D with floor reflections (desktop)
 *   lite    live 3D, smaller light pictures, no reflections (tablets, narrow windows)
 *   mobile  live 3D made for phones: its own camera, lighter drawing, touch
 *   static  rendered pictures of each room (reduced motion, save-data, very slow connections, weak or unsupported
 *           graphics, `?flat`, or a 3D failure)
 *
 * `?tier=full|lite|mobile|static` forces a tier. A visitor on a phone can also choose pictures, which is remembered for
 * the visit.
 */
export type Tier = 'full' | 'lite' | 'mobile' | 'static'
export type LiveTier = Exclude<Tier, 'static'>

const CHOICE = 'aimplify-pictures'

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

const rendererName = (gl: WebGLRenderingContext | WebGL2RenderingContext) => {
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  return String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER))
}

let weak: boolean | undefined
/** Graphics too old to draw the building comfortably, or drawn by the processor. */
function weakGraphics() {
  if (weak !== undefined) return weak
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    weak = !gl || /Mali-[4G]?(4\d\d|T[67]\d\d)|Adreno \(TM\) [34]\d\d|PowerVR (SGX|Rogue G[E6])|SwiftShader|llvmpipe/i.test(rendererName(gl)) || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch {
    weak = true
  }
  return weak
}

type Hints = Navigator & { connection?: { saveData?: boolean; effectiveType?: string }; deviceMemory?: number }

export const prefersPictures = () => { try { return sessionStorage.getItem(CHOICE) === '1' } catch { return false } }
export const choosePictures = (pictures: boolean) => {
  try {
    if (pictures) sessionStorage.setItem(CHOICE, '1')
    else sessionStorage.removeItem(CHOICE)
  } catch { /* private window: the address carries the choice */ }
}

export const isPhone = () => window.matchMedia('(max-width: 760px), (max-height: 520px) and (pointer: coarse)').matches

export function decideTier(): Tier {
  const params = new URLSearchParams(window.location.search)
  const forced = params.get('tier')
  if (forced === 'full' || forced === 'lite' || forced === 'mobile' || forced === 'static') return forced
  if (params.has('flat') || !hasWebGL2()) return 'static'
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'static'
  const { connection, deviceMemory } = navigator as Hints
  if (connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType ?? '')) return 'static'
  if (isPhone()) return prefersPictures() || (deviceMemory !== undefined && deviceMemory <= 2) || weakGraphics() ? 'static' : 'mobile'
  if (weakGraphics()) return 'static'
  const touch = window.matchMedia('(hover: none) and (pointer: coarse)').matches
  return touch || window.innerWidth < 1000 ? 'lite' : 'full'
}

/** Whether this device could show the 3D visit if the visitor asked for it. */
export const canDrawPhone3D = () => hasWebGL2() && !weakGraphics() && !window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Older built-in graphics, short of fill rate: they start a little below full resolution. */
export function modestGraphics(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  return /Intel\b.*\b(U?HD) Graphics|Mali-[4GT]\d|Adreno \(TM\) [345]\d\d/i.test(rendererName(gl))
}
