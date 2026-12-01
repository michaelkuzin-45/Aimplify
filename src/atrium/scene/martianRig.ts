/**
 * Small, shape-preserving movement for the approved Martian model: its named parts are grouped on pivots (eyes, head,
 * ears, the raised arm, the smile) and only those pivots turn or squeeze.
 */
import * as THREE from 'three'

export interface Joints {
  eyes: THREE.Group[]
  head: THREE.Group | null
  ears: { pivot: THREE.Group; side: number }[]
  arm: { pivot: THREE.Group; side: number } | null
  smile: THREE.Group | null
  blink: { at: number; next: number }
}

/** Gathers the meshes whose names match onto one pivot placed by `where` within their shared box. */
function pivot(parent: THREE.Object3D, meshes: THREE.Object3D[], where: (box: THREE.Box3) => THREE.Vector3) {
  if (!meshes.length) return null
  const box = new THREE.Box3()
  for (const m of meshes) box.expandByObject(m)
  const group = new THREE.Group()
  parent.add(group)
  group.position.copy(parent.worldToLocal(where(box)))
  group.updateMatrixWorld(true)
  for (const m of meshes) group.attach(m)
  return group
}
const centre = (b: THREE.Box3) => b.getCenter(new THREE.Vector3())

export function rig(root: THREE.Object3D): Joints {
  root.updateMatrixWorld(true)
  const named: THREE.Object3D[] = []
  root.traverse((o) => { if (o !== root && o.name) named.push(o) })
  const take = (pattern: RegExp) => named.filter((o) => pattern.test(o.name))

  // each eye closes about its own middle
  const eyes = ['L', 'R'].map((s) => pivot(root, take(new RegExp(`^(EyeLens|Iris|Pupil|EyeHi2?)${s}$`)), centre)).filter((g): g is THREE.Group => !!g)
  const smile = pivot(root, take(/^Smile$/), centre)
  // the ears hinge where they meet the head
  const ears = [-1, 1].flatMap((side) => {
    const parts = take(new RegExp(`^Ear(Fin|Glow)${side}$`))
    if (!parts.length) return []
    const box = new THREE.Box3()
    for (const m of parts) box.expandByObject(m)
    const out = Math.sign(centre(box).x) || side
    const g = pivot(root, parts, (b) => new THREE.Vector3(out > 0 ? b.min.x : b.max.x, centre(b).y, centre(b).z))
    return g ? [{ pivot: g, side: out }] : []
  })
  // whichever hand is higher is the one that waves
  const hands = take(/^Arm[LR]Hand$/).map((o) => ({ o, at: centre(new THREE.Box3().setFromObject(o)) }))
  hands.sort((a, b) => b.at.y - a.at.y)
  let arm: Joints['arm'] = null
  if (hands.length) {
    const letter = hands[0]!.o.name[3]!
    const out = Math.sign(hands[0]!.at.x) || 1
    const g = pivot(root, take(new RegExp(`^Arm${letter}(Hand|Cuff)?$`)), (b) => new THREE.Vector3(out > 0 ? b.min.x : b.max.x, b.min.y + (b.max.y - b.min.y) * 0.25, centre(b).z))
    if (g) arm = { pivot: g, side: out }
  }
  // the head and everything on it turns about the neck
  const onHead = [...take(/^(Head|Visor|Crest\d)$/), ...eyes, ...ears.map((e) => e.pivot), ...(smile ? [smile] : [])]
  const head = pivot(root, onHead, (b) => new THREE.Vector3(centre(b).x, b.min.y + (b.max.y - b.min.y) * 0.12, centre(b).z))
  return { eyes, head, ears, arm, smile, blink: { at: -1, next: 2 } }
}

export function animate(j: Joints, t: number, delta: number, talk: number, px: number, py: number) {
  const ease = 1 - Math.exp(-Math.min(delta, 0.1) * 5)
  // the scene's clock starts over when drawing pauses
  if (j.blink.next - t > 12 || t < j.blink.at) j.blink = { at: -1, next: t + 1.5 }
  if (t > j.blink.next) j.blink = { at: t, next: t + 2.4 + ((Math.sin(t * 91.7) + 1) / 2) * 3.4 }
  const b = j.blink.at < 0 ? 1 : (t - j.blink.at) / 0.18
  const lid = b < 1 ? 1 - Math.sin(Math.PI * b) * 0.92 : 1
  for (const eye of j.eyes) eye.scale.y = lid * (1 - Math.min(0.14, talk * 0.3))
  if (j.head) {
    j.head.rotation.y += (px * 0.2 + Math.sin(t * 0.47) * 0.07 - j.head.rotation.y) * ease
    j.head.rotation.x += (py * 0.08 + Math.sin(t * 0.9) * 0.015 + talk * Math.sin(t * 7) * 0.07 - j.head.rotation.x) * ease
    j.head.rotation.z += (Math.sin(t * 0.31) * 0.05 - j.head.rotation.z) * ease
  }
  for (const ear of j.ears) ear.pivot.rotation.z = ear.side * (Math.sin(t * 1.7 + ear.side) * 0.055 + talk * (0.16 + Math.sin(t * 10) * 0.09))
  if (j.arm) {
    // a wave now and then, and a gesture while talking
    const c = t % 7.5
    const wave = c < 1.7 ? Math.sin((c / 1.7) * Math.PI) : 0
    j.arm.pivot.rotation.z = j.arm.side * (wave * (0.22 + Math.sin(t * 11) * 0.2) + talk * 0.22 + Math.sin(t * 1.3) * 0.035)
  }
  if (j.smile) j.smile.scale.set(1 - talk * 0.12, 1 + talk * (0.7 + Math.abs(Math.sin(t * 13)) * 1.3), 1)
}
