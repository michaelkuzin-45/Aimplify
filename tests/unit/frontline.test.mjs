// The showroom's camera routes stay inside the room and clear of the desks, computers, chairs and walls.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { DESK_Z, REVEAL, REVEAL_PHONE, ROOM, STATIONS, rest } from '../../src/frontline/roomPlan.ts'

// [x0, x1, y0, y1, z0, z1] of what a camera must keep out of (metres)
const solids = []
for (const sx of STATIONS) {
  solids.push([sx - 0.95, sx + 1.05, 0, 1.4, DESK_Z - 0.45, DESK_Z + 0.45]) // desk, monitor, computer
  solids.push([sx - 0.62, sx + 0.52, 0, 1.55, DESK_Z + 0.5, DESK_Z + 1.55]) // chair
}
const EYE_MIN = 1.2
const clear = (p, margin = 0.2) => solids.every(([x0, x1, y0, y1, z0, z1]) => !(p.x > x0 - margin && p.x < x1 + margin && p.y > y0 - margin && p.y < y1 + margin && p.z > z0 - margin && p.z < z1 + margin))

for (const [label, keys] of [['computer', REVEAL], ['phone', REVEAL_PHONE]]) {
  test(`the ${label} reveal stays in the room and clear of the furniture`, () => {
    const curve = new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...k[0])), false, 'centripetal')
    for (let i = 0; i <= 300; i++) {
      const p = curve.getPoint(i / 300)
      assert.ok(p.x > ROOM.x[0] + 0.5 && p.x < ROOM.x[1] - 0.5 && p.z > ROOM.z[0] + 0.8 && p.z < ROOM.z[1] - 0.2, `inside the room at ${i / 300}: ${p.toArray()}`)
      assert.ok(p.y > EYE_MIN && p.y < ROOM.height - 0.6, `eye height at ${i / 300}`)
      assert.ok(clear(p), `clear of the furniture at ${i / 300}: ${p.toArray().map((v) => v.toFixed(2))}`)
    }
  })
}
for (const phone of [false, true]) {
  for (let i = 0; i < STATIONS.length; i++) {
    test(`resting at station ${i + 1}${phone ? ' on a phone' : ''} is clear of the furniture`, () => {
      const [x, y, z] = rest(i, phone).position
      assert.ok(clear(new THREE.Vector3(x, y, z), 0.3), `at ${x},${y},${z}`)
      assert.ok(x > ROOM.x[0] + 0.5 && x < ROOM.x[1] - 0.5 && z < ROOM.z[1] - 0.2)
    })
  }
}
