// The authored routes to the pricing booths keep the camera in the room and clear of the furniture and glass.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { BOOTHS, EYE } from '../../src/atrium/lib/booths.ts'

const ROOM = { x: [-10.4, 10.4], z: [19.0, 31.0] }
// [centre x, centre z, radius, top] of things a camera must not enter (metres); the booth's own seat is exempt at the very end
const LOW = [[6.6, 28.4, 0.5, 0.45], [0, 28.0, 0.9, 0.55], [-6.6, 27.9, 0.6, 0.45], [5.25, 27.9, 0.5, 1.0], [7.95, 27.9, 0.5, 1.0], [1.55, 28.0, 0.5, 1.0], [-1.55, 28.0, 0.5, 1.0]]
const GLASS = [-3.3, 3.3]

for (const booth of BOOTHS) {
  for (const [label, route] of [['computer', booth.route], ['phone', [booth.route[0], booth.route[1], booth.route[2], booth.phone]]]) {
    test(`${booth.id} (${label}): the route stays inside the room, above the floor and clear of furniture and glass`, () => {
      const curve = new THREE.CatmullRomCurve3(route.map((p) => new THREE.Vector3(...p[0])), false, 'centripetal')
      for (let i = 0; i <= 200; i++) {
        const p = curve.getPoint(i / 200)
        assert.ok(p.x > ROOM.x[0] && p.x < ROOM.x[1] && p.z > ROOM.z[0] && p.z < ROOM.z[1], `inside the room at ${i / 200}`)
        assert.ok(p.y >= EYE - 0.06 && p.y < 2.6, `eye height at ${i / 200}: ${p.y}`)
        for (const [cx, cz, r, top] of LOW) if (p.y < top + 0.3) assert.ok(Math.hypot(p.x - cx, p.z - cz) > r + 0.25, `clear of the furniture at ${cx},${cz} (${i / 200})`)
        if (p.z > 26.7) for (const gx of GLASS) assert.ok(Math.abs(p.x - gx) > 0.45, `clear of the glass at ${gx} (${i / 200})`)
      }
    })
    test(`${booth.id} (${label}): it ends seated, looking at its screen`, () => {
      const [pos, target] = route[3]
      assert.equal(pos[1], EYE)
      assert.ok(Math.abs(target[0] - booth.x) <= 0.3 && target[2] > 31)
      assert.ok(pos[2] > 25 && pos[2] < 28, 'a believable distance from the screen')
    })
  }
}
