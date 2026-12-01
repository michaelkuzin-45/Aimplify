import { Suspense, lazy, useCallback, useState } from 'react'
import { decideTier, type Tier } from '@/atrium/lib/capability'
import { Still } from '@/components/Still'
import StaticHome from './StaticHome'

const LiveHome = lazy(() => import('./LiveHome'))

export function HomePage() {
  const [tier, setTier] = useState<Tier>(decideTier)
  const fail = useCallback(() => setTier('static'), [])
  if (tier === 'static') return <StaticHome />
  return (
    <Suspense fallback={<div className="home home--live"><div className="stage"><Still id="arrival" eager /></div></div>}>
      <LiveHome tier={tier} onFail={fail} />
    </Suspense>
  )
}
