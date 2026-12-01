/** Martian Nova in the rotunda: it comes down out of the dome and unfolds as the visitor's eye lifts to it. */
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type * as THREE from 'three'
import { NovaCore } from '@/nova/NovaCore'
import { at, ramp } from '../story'
import type { Shared } from '../shared'

const STOP = at('nova')

export function NovaRoom({ shared, phone }: { shared: Shared; phone: boolean }) {
  const group = useRef<THREE.Group>(null)
  useFrame(() => {
    const g = group.current
    if (!g) return
    const u = shared.shown
    g.visible = u > STOP - 0.82 && u < STOP + 0.42
    // it arrives from above, so it never crowds Martian's own moment
    g.position.set(0, 5.5 + (1 - ramp(u, STOP - 0.8, STOP - 0.1)) * 5, -30)
  })
  return (
    <group ref={group} userData={{ unreflected: true }} scale={1.4}>
      <NovaCore reveal={() => ramp(shared.shown, STOP - 0.62, STOP + 0.02)} motes={phone ? 260 : 560} />
    </group>
  )
}
