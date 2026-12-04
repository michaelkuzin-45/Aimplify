"""Re-saves the public-domain car model (Blend Swap #81248 "Gallardo 2006 Yellow", CC0 1.0, as prepared for our automotive
work) without Draco, so the portfolio can pack it the same way as everything else.

  blender -b --factory-startup --python scripts/blender/portfolio/car.py -- <gallardo-lod0.glb> <out.glb>
"""
import sys

import bpy

source, out = sys.argv[sys.argv.index("--") + 1 :][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=source)
for m in bpy.data.materials:
    b = m.node_tree and m.node_tree.nodes.get("Principled BSDF")
    print("MAT", m.name, [round(v, 2) for v in b.inputs["Base Color"].default_value][:3] if b else None)
print("OBJ", len([o for o in bpy.data.objects if o.type == "MESH"]), "tris", sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == "MESH"))
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_apply=True, export_cameras=False)
