import * as THREE from 'three'
import { BOOTHS, type Booth, type Pose } from './booths'

/**
 * Walks the camera along the authored route to a booth's seat and back. One number, `s` (0 = the room overview, 1 =
 * seated), says where on the booth's route the camera is; it chases whichever goal was asked for with a speed-limited
 * critically damped spring, so a second click, a reversal or a change of booth mid-journey simply bends the motion
 * instead of restarting it. Going from one booth to another first walks back along the first route to the overview.
 * Nothing here allocates per frame and nothing is left running: the director is just numbers.
 */
export class Director {
  /** The booth whose route the camera is on, or -1 at the overview. */
  booth = -1
  s = 0
  private v = 0
  private goalBooth = -1
  readonly position = new THREE.Vector3()
  readonly target = new THREE.Vector3()
  fov = 60
  private readonly curves: { position: THREE.CatmullRomCurve3; target: THREE.CatmullRomCurve3; fov: number[] }[]
  private readonly scratch = new THREE.Vector3()

  constructor(private readonly booths: readonly Booth[] = BOOTHS, phone = false) {
    const make = (route: readonly Pose[]) => ({
      position: new THREE.CatmullRomCurve3(route.map((p) => new THREE.Vector3(...(p[0] as [number, number, number]))), false, 'centripetal'),
      target: new THREE.CatmullRomCurve3(route.map((p) => new THREE.Vector3(...(p[1] as [number, number, number]))), false, 'centripetal'),
      fov: route.map((p) => p[2]),
    })
    this.curves = booths.map((b) => make(phone ? [b.route[0], b.route[1], b.route[2], b.phone] : b.route))
    this.pose(0, 0)
  }

  /** Where the visitor wants to be: a booth's seat, or -1 for the overview. */
  go(booth: number) { this.goalBooth = booth < 0 || booth >= this.booths.length ? -1 : booth }
  /** True while anything is still moving, so a phone knows to keep drawing. */
  get moving() { return Math.abs(this.v) > 1e-3 || this.s !== this.goalS() || (this.goalBooth !== this.booth && this.booth >= 0) }
  get seated() { return this.booth >= 0 && this.s > 0.995 }

  private goalS() { return this.goalBooth === this.booth ? (this.booth < 0 ? 0 : 1) : 0 }

  /** Advances by `dt` seconds. */
  update(dt: number) {
    dt = Math.min(dt, 0.1)
    // at the overview: switch to the wanted booth's route
    if (this.s <= 1e-3 && this.goalBooth !== this.booth) { this.booth = this.goalBooth; this.s = 0; this.v = 0 }
    const goal = this.booth < 0 ? 0 : this.goalS()
    // critically damped spring with a speed limit (smooth-damp): 2.3 s to settle, never faster than a third of the route a second
    const smooth = 0.95
    const omega = 2 / smooth
    const x = omega * dt
    const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x)
    const limit = 0.3 * smooth
    let change = this.s - goal
    change = Math.max(-limit, Math.min(limit, change))
    const wanted = this.s - change
    const temp = (this.v + omega * change) * dt
    this.v = (this.v - omega * temp) * decay
    const from = this.s
    this.s = wanted + (change + temp) * decay
    // never past the goal
    if ((goal - from > 0) === (this.s > goal)) { this.s = goal; this.v = 0 }
    if (Math.abs(this.s - goal) < 4e-4 && Math.abs(this.v) < 1e-3) { this.s = goal; this.v = 0 }
    this.s = Math.min(1, Math.max(0, this.s))
    this.pose(Math.max(0, this.booth), this.booth < 0 ? 0 : this.s)
  }

  /** Where `s` along booth `i`'s route puts the camera. */
  pose(i: number, s: number) {
    const c = this.curves[i]!
    c.position.getPoint(s, this.position)
    c.target.getPoint(s, this.target)
    const f = s * (c.fov.length - 1)
    const k = Math.min(c.fov.length - 2, Math.floor(f))
    const e = f - k
    this.fov = c.fov[k]! + (c.fov[k + 1]! - c.fov[k]!) * (e * e * (3 - 2 * e))
    return this
  }

  /** Samples a whole route, for the clearance checks. */
  sample(i: number, n = 80) {
    const out: THREE.Vector3[] = []
    for (let k = 0; k <= n; k++) out.push(this.curves[i]!.position.getPoint(k / n, this.scratch.clone()))
    return out
  }
}
