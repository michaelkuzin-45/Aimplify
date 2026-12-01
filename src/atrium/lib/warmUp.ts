import * as THREE from 'three'

/**
 * Compiles every shader and uploads every texture and mesh before the first picture is shown.
 * Without this the graphics driver does that work the moment something first comes into view, which
 * shows as a stall in the middle of a camera move.
 */
export async function warmUp(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  const hidden: THREE.Object3D[] = []
  const culled: THREE.Object3D[] = []
  scene.traverse((o) => {
    if (!o.visible) {
      hidden.push(o)
      o.visible = true
    }
    if (o.frustumCulled) {
      culled.push(o)
      o.frustumCulled = false
    }
  })
  try {
    await gl.compileAsync(scene, camera)
    scene.traverse((o) => {
      const material = (o as THREE.Mesh).material
      for (const m of Array.isArray(material) ? material : material ? [material] : []) {
        for (const value of Object.values(m)) if (value instanceof THREE.Texture && value.image) gl.initTexture(value)
      }
    })
    // one full draw sends every mesh to the graphics card
    gl.render(scene, camera)
  } finally {
    hidden.forEach((o) => (o.visible = false))
    culled.forEach((o) => (o.frustumCulled = true))
  }
}
