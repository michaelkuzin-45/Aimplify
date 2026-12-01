"""Packs the approved Martian (concept B) for the website: the model's own parts, lighter, with no lights, camera or floor.
It is not rigged or animated; the website only lets it float.

  blender -b <martian_concept_B.blend> --python scripts/blender/atrium/martian.py -- <out.glb>
"""
import sys

import bpy

OUT = sys.argv[sys.argv.index("--") + 1]
scene = bpy.context.scene
for obj in list(scene.objects):
    if obj.type in ("LIGHT", "CAMERA", "EMPTY") or obj.name == "Circle":
        bpy.data.objects.remove(obj)
for obj in list(scene.objects):
    if obj.type == "CURVE":
        for o in bpy.context.view_layer.objects:
            o.select_set(False)
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        obj.data.resolution_u = 8
        obj.data.bevel_resolution = 3
        bpy.ops.object.convert(target="MESH")
for obj in scene.objects:
    if obj.type != "MESH":
        continue
    tris = sum(len(p.vertices) - 2 for p in obj.data.polygons)
    # the large smooth forms keep more of their corners than the small glints and cuffs
    want = 4200 if obj.name in ("Head", "Visor", "Body", "Lower") else 2200 if obj.name.startswith(("Ear", "Arm", "Iris")) else 900
    if tris > want:
        mod = obj.modifiers.new("lighter", "DECIMATE")
        mod.ratio = want / tris
    obj.data.shade_smooth()
bpy.context.view_layer.update()
total = 0
depsgraph = bpy.context.evaluated_depsgraph_get()
for obj in scene.objects:
    if obj.type == "MESH":
        total += sum(len(p.vertices) - 2 for p in obj.evaluated_get(depsgraph).data.polygons)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_apply=True, export_yup=True, export_cameras=False, export_lights=False, export_animations=False, export_texcoords=False)
print("EXPORTED martian", total, "triangles")
