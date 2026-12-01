import { Suspense, lazy, useCallback, useState } from 'react'
import { choosePictures, decideTier, type Tier } from '@/atrium/lib/capability'
import { Still } from '@/components/Still'
import StaticHome from './StaticHome'

const LiveHome = lazy(() => import('./LiveHome'))

export function HomePage() {
  const [tier, setTier] = useState<Tier>(decideTier)
  const fail = useCallback(() => setTier('static'), [])
  const show3D = useCallback(() => {
    choosePictures(false)
    window.scrollTo(0, 0)
    setTier('mobile')
  }, [])
  const showPictures = useCallback(() => {
    window.scrollTo(0, 0)
    setTier('static')
  }, [])
  if (tier === 'static') return <StaticHome onShow3D={show3D} />
  return (
    <Suspense fallback={<div className="home home--live"><div className="stage"><Still id="arrival" eager /></div></div>}>
      <LiveHome tier={tier} onFail={fail} onPictures={showPictures} />
    </Suspense>
  )
}
