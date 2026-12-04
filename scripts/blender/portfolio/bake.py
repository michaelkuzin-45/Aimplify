"""Bakes a portfolio scene's lighting and exports it to blender/portfolio/<scene>/.

  blender -b --factory-startup --python scripts/blender/portfolio/bake.py -- <scene> [samples] [scale] [kinds]

scene: rooftop | arkommunities | markov-automotive | logistics.  kinds (e.g. shell,furnish) resumes a bake that
was interrupted; "none" exports only. Only light is baked; the materials' own pictures stay sharp in the browser.
"""
import importlib.util
import json
import math
import os
import sys
import time

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import common as C  # noqa: E402
import rooms  # noqa: E402
import terrace  # noqa: E402

# the denoiser and the light-picture encoding are the showroom's
sys.path.append(os.path.join(HERE, "..", "frontline"))
spec = importlib.util.spec_from_file_location("frontline_bake", os.path.join(HERE, "..", "frontline", "bake.py"))
FB = importlib.util.module_from_spec(spec)
spec.loader.exec_module(FB)

lib = C.lib
KINDS = ("floor", "shell", "furnish")
SIZES = {"rooftop": {"floor": 2048, "shell": 2048, "furnish": 3072}, "room": {"floor": 1024, "shell": 2048, "furnish": 2048}}
MOVING = ("slider", "door")


def prepare(area):
    """Joins each kind into one mesh (moving pieces stay apart) and gives the lightmapped ones a second set of UVs."""
    kinds = {}
    for o in list(bpy.context.scene.objects):
        if o.type == "MESH" and o.get("group"):
            kinds.setdefault(o["group"].split(".", 1)[1], []).append(o)
    for kind, objs in kinds.items():
        if kind in MOVING:
            continue
        obj = lib.join(f"L_{kind}" if kind in KINDS else f"G_{kind}", objs)
        obj["group"] = f"{area}.{kind}"
        print(f"GROUP {kind}: {sum(len(p.vertices) - 2 for p in obj.data.polygons)} triangles", flush=True)
        if kind not in KINDS:
            continue
        me = obj.data
        light = me.uv_layers.new(name="Light")
        me.uv_layers.active = light
        if kind == "floor":
            xs = [v.co.x for v in me.vertices]
            ys = [v.co.y for v in me.vertices]
            for loop in me.loops:
                co = me.vertices[loop.vertex_index].co
                light.data[loop.index].uv = (0.002 + 0.996 * (co.x - min(xs)) / (max(xs) - min(xs)), 0.002 + 0.996 * (co.y - min(ys)) / (max(ys) - min(ys)))
        else:
            FB.activate(obj)
            bpy.ops.object.mode_set(mode="EDIT")
            bpy.ops.mesh.select_all(action="SELECT")
            bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0009, area_weight=0.0, correct_aspect=True)
            bpy.ops.object.mode_set(mode="OBJECT")
        me.uv_layers.active_index = 0
        me.uv_layers[0].active_render = True


def run(name, samples, scale, only):
    started_all = time.time()
    if name == "rooftop":
        terrace.make()
        area, sizes = "roof", SIZES["rooftop"]
    else:
        rooms.make(name)
        area, sizes = "room", SIZES["room"]
    web = os.path.join(C.OUT, name)
    os.makedirs(web, exist_ok=True)
    C.configure(samples)
    scene = bpy.context.scene
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.use_light_tree = True
    prepare(area)
    for o in scene.objects:
        if str(o.get("group", "")).endswith((".glass", ".water")):
            o.hide_render = True  # light passes the glazing
    originals = {}
    for m in bpy.data.materials:
        bsdf = m.node_tree and m.node_tree.nodes.get("Principled BSDF")
        if bsdf:
            originals[m] = bsdf.inputs["Metallic"].default_value
            bsdf.inputs["Metallic"].default_value = 0.0  # irradiance only
    path = os.path.join(web, "light.json")
    meta = json.load(open(path)) if os.path.exists(path) else {}
    for kind in only:
        obj = bpy.data.objects.get(f"L_{kind}")
        size = max(64, int(sizes[kind] * scale))
        image = bpy.data.images.new(f"lm_{kind}", size, size, alpha=False, float_buffer=True)
        added = []
        for m in obj.data.materials:
            node = m.node_tree.nodes.new("ShaderNodeTexImage")
            node.image = image
            uv = m.node_tree.nodes.new("ShaderNodeUVMap")
            uv.uv_map = "Light"
            m.node_tree.links.new(uv.outputs["UV"], node.inputs["Vector"])
            m.node_tree.nodes.active = node
            added.append((m, node, uv))
        obj.data.uv_layers.active = obj.data.uv_layers["Light"]
        FB.activate(obj)
        started = time.time()
        bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=5, use_clear=True, uv_layer="Light")
        obj.data.uv_layers.active_index = 0
        for m, node, uv in added:
            m.node_tree.nodes.remove(node)
            m.node_tree.nodes.remove(uv)
        try:
            clean = FB.denoise(image, os.path.join(web, f"lm_{kind}_denoised"))
        except Exception as error:  # noqa: BLE001
            print("DENOISE FAILED", error)
            clean = image
        px = np.empty(size * size * 4, dtype=np.float32)
        clean.pixels.foreach_get(px)
        px = px.reshape(size, size, 4)
        lit = px[..., :3][px[..., :3].sum(axis=2) > 1e-5]
        # light fittings sit in these pictures too: a ceiling just above the bulk of the surfaces avoids banding
        top = float(max(0.3, np.percentile(lit, 98.2))) if lit.size else 1.0
        enc = bpy.data.images.new(f"enc_{kind}", size, size, alpha=False)
        enc.colorspace_settings.name = "sRGB"
        rgba = np.ones((size, size, 4), dtype=np.float32)
        rgba[..., :3] = FB.encode(px[..., :3], top)
        enc.pixels.foreach_set(rgba.ravel())
        enc.filepath_raw = os.path.join(web, f"lm_{kind}.png")
        enc.file_format = "PNG"
        enc.save()
        meta[kind] = round(top, 4)
        json.dump(meta, open(path, "w"))
        print(f"BAKED {kind} {size}px in {time.time() - started:.0f}s scale {top:.2f}", flush=True)
    for m, v in originals.items():
        m.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = v
    keep = [o for o in scene.objects if o.type == "MESH" and o.get("group")]
    for o in keep:
        o.hide_render = False
    bpy.context.view_layer.update()
    for o in [o for o in bpy.context.view_layer.objects if o]:
        o.select_set(o in keep)
    out = os.path.join(web, "scene.glb")
    bpy.ops.export_scene.gltf(filepath=out, use_selection=True, export_format="GLB", export_extras=True, export_apply=True, export_yup=True,
                              export_cameras=False, export_lights=False, export_animations=False, export_image_format="AUTO")
    print(f"EXPORTED {name} {os.path.getsize(out) / 1e6:.2f} MB in {time.time() - started_all:.0f}s", flush=True)


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1 :]
    run(argv[0], int(argv[1]) if len(argv) > 1 else 48, float(argv[2]) if len(argv) > 2 else 1.0, [k for k in argv[3].split(",") if k in KINDS] if len(argv) > 3 else list(KINDS))
