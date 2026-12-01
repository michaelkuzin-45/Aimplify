/**
 * Monotone cubic interpolation (Fritsch-Carlson): smooth in value and speed, and it never
 * overshoots between knots. `ease` scales the slope at a knot: 1 passes through at speed, a small
 * value slows right down there without ever quite stopping.
 */
export function monotone(xs: readonly number[], ys: readonly number[], ease?: readonly number[]) {
  const n = xs.length
  const h = xs.slice(1).map((x, i) => x - xs[i]!)
  const d = h.map((width, i) => (ys[i + 1]! - ys[i]!) / width)
  const m = new Array<number>(n).fill(0)
  for (let i = 1; i < n - 1; i++) {
    const before = d[i - 1]!
    const after = d[i]!
    if (before * after <= 0) continue
    const w1 = 2 * h[i]! + h[i - 1]!
    const w2 = h[i]! + 2 * h[i - 1]!
    m[i] = ((w1 + w2) / (w1 / before + w2 / after)) * (ease?.[i] ?? 1)
  }
  return (x: number) => {
    if (x <= xs[0]!) return ys[0]!
    if (x >= xs[n - 1]!) return ys[n - 1]!
    let i = 0
    while (x > xs[i + 1]!) i++
    const w = h[i]!
    const t = (x - xs[i]!) / w
    const t2 = t * t
    const t3 = t2 * t
    return (2 * t3 - 3 * t2 + 1) * ys[i]! + (t3 - 2 * t2 + t) * w * m[i]! + (-2 * t3 + 3 * t2) * ys[i + 1]! + (t3 - t2) * w * m[i + 1]!
  }
}

/** 0 to 1 with zero speed and zero acceleration at both ends (gentler than smoothstep). */
export const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
