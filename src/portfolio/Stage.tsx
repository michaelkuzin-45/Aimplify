/** The one canvas the whole portfolio is drawn in: the rooftop, or the room the visitor has walked into. */
import { Component, Suspense, type ReactNode, type RefObject } from 'react'
import { Canvas } from '@react-three/fiber'
import { useGLTF, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import type { LiveTier } from '@/atrium/lib/capability'
import { projectById, type ProjectId } from '@/content/projects'
import { sceneAssets } from './assets'
import { CAR_URL } from './car'
import { Rooftop } from './Rooftop'
import { Room } from './Room'
import { Rig } from './Rig'
import type { Control } from './control'
import type { View } from './route'

/** Starts fetching a room before it is entered. */
export function preload(id: ProjectId, tier: LiveTier) {
  const a = sceneAssets(id, tier)
  useGLTF.preload(a.model, false)
  useTexture.preload(a.maps)
  useTexture.preload(`/images/projects/${id}/screen.webp`)
  if (id === 'exotics') useGLTF.preload(CAR_URL, false)
}

class Guard extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFail() }
  render() { return this.state.failed ? null : this.props.children }
}

export interface StageProps {
  tier: LiveTier
  place: 'roof' | ProjectId
  control: RefObject<Control>
  fade: RefObject<HTMLDivElement | null>
  active: boolean
  onReady: (place: string) => void
  onFail: () => void
  onArrived: () => void
  onThrough: (door: number) => void
  onDoor: (door: number, how: 'over' | 'out' | 'pick') => void
  onView: (v: View) => void
}

export default function Stage({ tier, place, control, fade, active, onReady, onFail, onArrived, onThrough, onDoor, onView }: StageProps) {
  const project = place === 'roof' ? undefined : projectById(place)
  return (
    <Guard onFail={onFail}>
      <Canvas
        className="pf-canvas"
        aria-hidden="true"
        dpr={[1, tier === 'full' ? 1.5 : 1.3]}
        frameloop={active ? 'always' : 'never'}
        camera={{ fov: 56, near: 0.09, far: 400, position: [0, 1.65, 15.5] }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        onCreated={({ gl, scene }) => {
          scene.background = new THREE.Color('#05060b')
          gl.toneMapping = THREE.NeutralToneMapping
          gl.toneMappingExposure = 1.02
          gl.localClippingEnabled = true
          // a canvas being taken away also loses its context: only one still on the page has failed
          gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (gl.domElement.isConnected) onFail() })
        }}
      >
        <Rig tier={tier} control={control} fade={fade} onArrived={onArrived} onThrough={onThrough} />
        {project ? (
          <Suspense fallback={null} key={project.id}>
            <Room project={project} tier={tier} control={control} onReady={() => onReady(project.id)} onView={onView} />
          </Suspense>
        ) : (
          <Suspense fallback={null}>
            <Rooftop tier={tier} control={control} visible onReady={() => onReady('roof')} onDoor={onDoor} />
          </Suspense>
        )}
      </Canvas>
    </Guard>
  )
}
