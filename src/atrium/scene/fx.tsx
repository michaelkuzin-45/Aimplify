/** Small shared pieces for the effects. */
import type { ReactNode } from 'react'
import * as THREE from 'three'
import type { LiveTier } from '../lib/capability'

/** A colour passed straight to the screen by our own shaders, exactly as written. */
export const raw = (hex: string) => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace)

export const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide } as const

/** Draws its children a second time under a polished floor, so they are seen in it. */
export function Mirrored({ tier, floor, children }: { tier: LiveTier; floor: number; children: (mirrored: boolean) => ReactNode }) {
  return (
    <>
      {children(false)}
      {tier === 'full' && <group scale={[1, -1, 1]} position={[0, 2 * floor, 0]}>{children(true)}</group>}
    </>
  )
}

/** A picture drawn with the 2D canvas, for lettering and little screens inside the scene. */
export function canvasTexture(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const g = canvas.getContext('2d')!
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return { canvas, g, texture, width, height }
}

export const DISPLAY = '"Syne", sans-serif'
export const BODY = '"DM Sans", sans-serif'

export function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath()
  g.roundRect(x, y, w, h, r)
}
