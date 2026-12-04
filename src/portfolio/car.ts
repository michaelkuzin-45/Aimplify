/**
 * The showroom's car: a public-domain model (Blend Swap #81248, CC0), repainted. It stands for no company's fleet.
 * Shared by the exotics room and its scroll-driven viewing.
 */
import * as THREE from 'three'

export const CAR_URL = `${import.meta.env.BASE_URL}models/portfolio/car.glb`

/** A dark studio with long soft boxes, for the paint to run along. */
export function carStudio(gl: THREE.WebGLRenderer) {
  const room = new THREE.Scene()
  room.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: '#0c0a09', side: THREE.BackSide })))
  const box = (w: number, h: number, colour: string, power: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(power), side: THREE.DoubleSide }))
    m.position.set(x, y, z)
    m.lookAt(0, 0.5, 0)
    room.add(m)
  }
  box(11, 3, '#fff6ea', 3.2, 0, 8, 0)
  box(12, 0.7, '#ffffff', 5, 0, 3.2, 8)
  box(12, 0.5, '#ffdcae', 4, 0, 1.6, -8.5)
  box(1, 6, '#ffd29a', 3.4, -9, 3, 1.5)
  box(1.6, 6, '#e6eeff', 2.2, 9, 3, -1)
  box(7, 7, '#6b5038', 0.5, 0, -6, 0)
  const pmrem = new THREE.PMREMGenerator(gl)
  const map = pmrem.fromScene(room, 0.03).texture
  pmrem.dispose()
  return map
}

export interface Car { group: THREE.Group; dispose: () => void }

/** A copy of the model in the showroom's own finish, with a soft shadow, and a reflection beneath where asked. */
export function dressCar(scene: THREE.Object3D, env: THREE.Texture, mirror: boolean): Car {
  const made: (THREE.Material | THREE.Texture | THREE.BufferGeometry)[] = []
  const cache = new Map<string, THREE.Material>()
  const metal = (color: string, roughness: number) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness, envMap: env, envMapIntensity: 1.2 })
  const make = (source: THREE.MeshStandardMaterial): THREE.Material => {
    switch (source.name) {
      case 'Paint': return new THREE.MeshPhysicalMaterial({ color: '#d8cbb1', metalness: 0.72, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05, envMap: env, envMapIntensity: 1.25 })
      case 'Glass': return new THREE.MeshPhysicalMaterial({ color: '#0b0d0e', metalness: 0.2, roughness: 0.03, transparent: true, opacity: 0.72, envMap: env, envMapIntensity: 1.8 })
      case 'Chrome': case 'MirrorChrome': case 'LampChrome': return metal('#d6d8dc', 0.12)
      case 'Rim': return metal('#8d8a85', 0.28)
      case 'MetalSatin': case 'Grille': case 'BrakeDisc': return metal('#77777b', 0.42)
      case 'Caliper': return new THREE.MeshStandardMaterial({ color: '#b98a3e', metalness: 0.8, roughness: 0.3, envMap: env })
      case 'LeatherRed': return new THREE.MeshStandardMaterial({ color: '#4a2a17', roughness: 0.55, envMap: env, envMapIntensity: 0.6 })
      case 'LampLED': return new THREE.MeshBasicMaterial({ color: '#f4f8ff' })
      case 'LampTail': return new THREE.MeshStandardMaterial({ color: '#4a0000', emissive: '#c8140a', emissiveIntensity: 1.2, roughness: 0.2, envMap: env })
      default: {
        const m = source.clone()
        m.envMap = env
        m.envMapIntensity = 0.7
        return m
      }
    }
  }
  const body = scene.clone(true)
  body.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    const source = mesh.material as THREE.MeshStandardMaterial
    let m = cache.get(source.name)
    if (!m) { m = make(source); cache.set(source.name, m); made.push(m) }
    mesh.material = m
  })
  const group = new THREE.Group()
  group.add(body)
  const box = new THREE.Box3().setFromObject(body)
  const middle = box.getCenter(new THREE.Vector3())
  body.position.set(-middle.x, -box.min.y, -middle.z)
  if (mirror) {
    const under = body.clone(true)
    under.scale.y = -1
    under.position.y = -body.position.y
    under.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const m = (mesh.material as THREE.Material).clone()
      m.transparent = true
      m.opacity = 0.13
      made.push(m)
      mesh.material = m
      mesh.renderOrder = 6
    })
    group.add(under)
  }
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  const soft = g.createRadialGradient(128, 128, 10, 128, 128, 128)
  soft.addColorStop(0, 'rgba(0,0,0,0.9)')
  soft.addColorStop(0.55, 'rgba(0,0,0,0.62)')
  soft.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = soft
  g.fillRect(0, 0, 256, 256)
  const picture = new THREE.CanvasTexture(c)
  const flat = new THREE.PlaneGeometry(5.4, 2.8)
  const shade = new THREE.MeshBasicMaterial({ map: picture, transparent: true, depthWrite: false })
  made.push(picture, flat, shade)
  const shadow = new THREE.Mesh(flat, shade)
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.006
  shadow.renderOrder = 7
  group.add(shadow)
  return { group, dispose: () => made.forEach((m) => m.dispose()) }
}
