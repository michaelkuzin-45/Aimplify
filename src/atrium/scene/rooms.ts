/**
 * Reflections. After the building has loaded, each room is photographed from inside, once, into a small cube map. Polished
 * stone samples it through a box the size of the room (so reflections sit where they should as the camera moves), and the
 * brass takes it as its surroundings. Nothing here costs more than a texture read once the visit is under way.
 */
import * as THREE from 'three'
import { areas, type Area } from '../assets'

export interface Room {
  probe: { probeMap: { value: THREE.Texture | null }; probeAt: { value: THREE.Vector3 }; probeMin: { value: THREE.Vector3 }; probeMax: { value: THREE.Vector3 } }
  /** Metals that take this room as their environment. */
  metals: Set<THREE.MeshStandardMaterial>
}

/** Where each area is photographed from for its reflections. */
const AT: Record<string, [number, number, number]> = {
  atrium: [3.4, 3.8, 6.5],
  upper: [4.5, 11.5, 5],
  gallery: [-23, 2.9, -2],
  passage: [0, 2.4, -19.4],
  rotunda: [3.4, 3.4, -26.4],
  systems: [20.5, 9.7, -2],
  games: [3.5, 15.4, -25],
  suite: [2.2, 3.1, 23.4],
}

export interface Rooms {
  get: (area: string) => Room
  /** Stand-in surroundings used until the rooms have been photographed. */
  blank: THREE.Texture
  capture: (scene: THREE.Scene) => void
  dispose: () => void
}

export function makeRooms(gl: THREE.WebGLRenderer, size: number): Rooms {
  const pmrem = new THREE.PMREMGenerator(gl)
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 32
  const g = canvas.getContext('2d')!
  const fill = g.createLinearGradient(0, 0, 0, 32)
  fill.addColorStop(0, '#6e5d45')
  fill.addColorStop(0.5, '#2a211a')
  fill.addColorStop(1, '#0b0908')
  g.fillStyle = fill
  g.fillRect(0, 0, 64, 32)
  const gradient = new THREE.CanvasTexture(canvas)
  gradient.mapping = THREE.EquirectangularReflectionMapping
  gradient.colorSpace = THREE.SRGBColorSpace
  const blank = pmrem.fromEquirectangular(gradient)
  gradient.dispose()

  const rooms = new Map<string, Room & { cubes: THREE.WebGLCubeRenderTarget[]; env: THREE.WebGLRenderTarget | null }>()
  const get = (area: string) => {
    let room = rooms.get(area)
    if (!room) {
      const a = areas[area as Area]
      room = {
        probe: {
          probeMap: { value: null },
          probeAt: { value: new THREE.Vector3(...AT[area]!) },
          probeMin: { value: new THREE.Vector3(a.x[0], a.floor, a.z[0]) },
          probeMax: { value: new THREE.Vector3(a.x[1], a.height, a.z[1]) },
        },
        metals: new Set(),
        cubes: [],
        env: null,
      }
      rooms.set(area, room)
    }
    return room
  }

  return {
    get,
    blank: blank.texture,
    capture(scene) {
      const parts: [THREE.Object3D, string, boolean][] = []
      scene.traverse((o) => {
        const group = o.userData.group
        if (typeof group === 'string') parts.push([o, group.split('.')[0]!, o.visible])
      })
      const halls = ['atrium', 'upper', 'passage']
      // two passes: the second sees the first one's reflections
      for (let pass = 0; pass < 2; pass++) {
        const made: [string, THREE.WebGLCubeRenderTarget][] = []
        for (const area of rooms.keys()) {
          const target = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
          const camera = new THREE.CubeCamera(0.1, 70, target)
          camera.position.set(...AT[area]!)
          for (const [node, at] of parts) node.visible = at === area || (halls.includes(area) && halls.includes(at))
          camera.update(gl, scene)
          made.push([area, target])
        }
        for (const [area, target] of made) {
          const room = rooms.get(area)!
          room.cubes.push(target)
          room.probe.probeMap.value = target.texture
          room.env?.dispose()
          room.env = pmrem.fromCubemap(target.texture)
          room.metals.forEach((m) => { m.envMap = room.env!.texture })
        }
      }
      for (const [node, , was] of parts) node.visible = was
    },
    dispose() {
      rooms.forEach((r) => { r.cubes.forEach((c) => c.dispose()); r.env?.dispose() })
      blank.dispose()
      pmrem.dispose()
    },
  }
}

/** Adds the room's reflection to an unlit, lightmapped surface. `f0` is how much it reflects face-on; `blur` is the mip level read. */
export function polish(material: THREE.MeshBasicMaterial, room: Room, f0: number, strength: number, blur: number) {
  const gloss = { value: new THREE.Vector3(f0, strength, blur) }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, room.probe, { gloss })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRoomPos;\nvarying vec3 vRoomNormal;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvRoomPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvRoomNormal = mat3(modelMatrix) * normal;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRoomPos;\nvarying vec3 vRoomNormal;\nuniform samplerCube probeMap;\nuniform vec3 probeAt;\nuniform vec3 probeMin;\nuniform vec3 probeMax;\nuniform vec3 gloss;')
      .replace('#include <opaque_fragment>', `{
        vec3 toEye = normalize(cameraPosition - vRoomPos);
        vec3 n = normalize(vRoomNormal);
        if (dot(n, toEye) < 0.0) n = -n;
        vec3 r = reflect(-toEye, n);
        vec3 wall = vec3(r.x > 0.0 ? probeMax.x : probeMin.x, r.y > 0.0 ? probeMax.y : probeMin.y, r.z > 0.0 ? probeMax.z : probeMin.z);
        vec3 t = (wall - vRoomPos) / r;
        float reach = max(min(min(t.x, t.y), t.z), 0.0);
        vec3 seen = textureLod(probeMap, vRoomPos + r * reach - probeAt, gloss.z).rgb;
        float fresnel = gloss.x + (1.0 - gloss.x) * pow(1.0 - clamp(dot(n, toEye), 0.0, 1.0), 5.0);
        outgoingLight += seen * fresnel * gloss.y;
      }
      #include <opaque_fragment>`)
  }
  material.customProgramCacheKey = () => 'room-reflection'
}
