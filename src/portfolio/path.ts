/** Where the camera is along an authored run of keys: a smooth curve through the positions and the points looked at. */
import * as THREE from 'three'
import type { Key } from './route'

export interface Pose { position: THREE.Vector3; target: THREE.Vector3; fov: number }
export const newPose = (): Pose => ({ position: new THREE.Vector3(), target: new THREE.Vector3(), fov: 55 })

export function makePath(keys: readonly Key[]) {
  const positions = new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...k[0])), false, 'centripetal')
  const targets = new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...k[1])), false, 'centripetal')
  const last = keys.length - 1
  return {
    last,
    /** `u` is a key number, whole or between two. */
    at(u: number, out: Pose) {
      const x = Math.min(last, Math.max(0, u))
      const i = Math.min(last - 1, Math.floor(x))
      const f = x - i
      positions.getPoint(x / last, out.position)
      targets.getPoint(x / last, out.target)
      out.fov = keys[i]![2] + (keys[i + 1]![2] - keys[i]![2]) * f
      return out
    },
  }
}

export const ease = (t: number) => THREE.MathUtils.smootherstep(t, 0, 1)
export const between = (a: number, b: number, v: number) => THREE.MathUtils.smoothstep(v, a, b)
