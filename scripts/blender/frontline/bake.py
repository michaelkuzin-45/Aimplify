"""Bakes the FRONTLINE showroom's lighting and exports it to blender/frontline/web/.

  blender -b --factory-startup --python scripts/blender/frontline/bake.py -- [samples] [scale] [kinds, e.g. shell,furnish]

Only light is baked (irradiance, denoised); the materials' own pictures stay sharp in the browser. Metals, glass,
light fittings and the live screens are exported unbaked and drawn live.
"""
import json
import math
import os
import sys
import time

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import room  # noqa: E402

lib = room.lib
WEB = room.WEB
KINDS = ("floor", "shell", "furnish")
SIZES = {"floor": 1024, "shell": 2048, "furnish": 3072}
PERCENTILE = 99.8


def activate(obj):
    bpy.context.view_layer.update()
    for o in [o for o in bpy.context.view_layer.objects if o]:
        o.select_set(False)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def prepare():
    """Joins each kind into one mesh (the live screens stay apart) and gives the lightmapped ones a second set of UVs."""
    kinds = {}
    for o in list(bpy.context.scene.objects):
        if o.type == "MESH" and o.get("group"):
            kinds.setdefault(o["group"].split(".", 1)[1], []).append(o)
    for kind, objs in kinds.items():
        if kind == "screen":
            continue
        obj = lib.join(f"L_{kind}" if kind in KINDS else f"G_{kind}", objs)
        obj["group"] = f"{room.AREA}.{kind}"
        if kind in KINDS:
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
                activate(obj)
                bpy.ops.object.mode_set(mode="EDIT")
                bpy.ops.mesh.select_all(action="SELECT")
                bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0016, area_weight=0.0, correct_aspect=True)
                bpy.ops.object.mode_set(mode="OBJECT")
            me.uv_layers.active_index = 0
            me.uv_layers[0].active_render = True
            print(f"GROUP {kind}: {sum(len(p.vertices) - 2 for p in me.polygons)} triangles", flush=True)
        else:
            print(f"GROUP {kind}: {sum(len(p.vertices) - 2 for p in obj.data.polygons)} triangles", flush=True)


def encode(pixels, scale):
    peak = pixels.max(axis=-1, keepdims=True)
    v = np.clip(pixels * np.minimum(1.0, scale / np.maximum(peak, 1e-6)) / scale, 0.0, 1.0)
    return np.where(v <= 0.0031308, v * 12.92, 1.055 * np.power(v, 1 / 2.4) - 0.055)


def denoise(image, path):
    scene = bpy.data.scenes.new("denoise")
    tree = bpy.data.node_groups.new("denoise_tree", "CompositorNodeTree")
    scene.compositing_node_group = tree
    tree.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    source = tree.nodes.new("CompositorNodeImage")
    source.image = image
    node = tree.nodes.new("CompositorNodeDenoise")
    out = tree.nodes.new("NodeGroupOutput")
    tree.links.new(source.outputs["Image"], node.inputs["Image"])
    tree.links.new(node.outputs["Image"], out.inputs["Image"])
    scene.render.resolution_x, scene.render.resolution_y = image.size
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "OPEN_EXR"
    scene.render.image_settings.color_depth = "16"
    scene.render.filepath = path
    camera = bpy.data.objects.new("denoise_cam", bpy.data.cameras.new("denoise_cam"))
    scene.collection.objects.link(camera)
    scene.camera = camera
    bpy.ops.render.render(write_still=True, scene=scene.name)
    bpy.data.scenes.remove(scene)
    return bpy.data.images.load(path if path.endswith(".exr") else path + ".exr")


def run(samples, scale, only=KINDS):
    room.make()
    scene = bpy.context.scene
    room.configure(scene, samples)
    scene.cycles.use_adaptive_sampling = False
    prepare()
    for o in scene.objects:
        if str(o.get("group", "")).endswith(".glass"):
            o.hide_render = True  # light passes the glazing
    originals = {}
    for m in bpy.data.materials:
        bsdf = m.node_tree and m.node_tree.nodes.get("Principled BSDF")
        if bsdf:
            originals[m] = bsdf.inputs["Metallic"].default_value
            bsdf.inputs["Metallic"].default_value = 0.0  # irradiance only
    os.makedirs(WEB, exist_ok=True)
    # a bake that was interrupted is resumed by naming the kinds still to do: the others keep their pictures, whose
    # layout is the same each time the unchanged geometry is prepared
    path = os.path.join(WEB, "light.json")
    meta = json.load(open(path)) if os.path.exists(path) else {}
    for kind in only:
        obj = bpy.data.objects.get(f"L_{kind}")
        size = max(64, int(SIZES[kind] * scale))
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
        activate(obj)
        started = time.time()
        bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=6, use_clear=True, uv_layer="Light")
        obj.data.uv_layers.active_index = 0
        for m, node, uv in added:
            m.node_tree.nodes.remove(node)
            m.node_tree.nodes.remove(uv)
        try:
            clean = denoise(image, os.path.join(WEB, f"lm_{kind}_denoised"))
        except Exception as error:  # noqa: BLE001
            print("DENOISE FAILED", error)
            clean = image
        px = np.empty(size * size * 4, dtype=np.float32)
        clean.pixels.foreach_get(px)
        px = px.reshape(size, size, 4)
        lit = px[..., :3][px[..., :3].sum(axis=2) > 1e-5]
        top = float(max(0.4, np.percentile(lit, PERCENTILE))) if lit.size else 1.0
        enc = bpy.data.images.new(f"enc_{kind}", size, size, alpha=False)
        enc.colorspace_settings.name = "sRGB"
        rgba = np.ones((size, size, 4), dtype=np.float32)
        rgba[..., :3] = encode(px[..., :3], top)
        enc.pixels.foreach_set(rgba.ravel())
        enc.filepath_raw = os.path.join(WEB, f"lm_{kind}.png")
        enc.file_format = "PNG"
        enc.save()
        meta[kind] = round(top, 4)
        json.dump(meta, open(os.path.join(WEB, "light.json"), "w"))
        print(f"BAKED {kind} {size}px in {time.time() - started:.0f}s scale {top:.2f}", flush=True)
    for m, v in originals.items():
        m.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = v
    # export what the website draws
    keep = [o for o in scene.objects if o.type == "MESH" and (o.name.startswith("L_") or o.name.startswith("G_") or o.get("screen_index") is not None)]
    for o in keep:
        o.hide_render = False
    bpy.context.view_layer.update()
    for o in [o for o in bpy.context.view_layer.objects if o]:
        o.select_set(o in keep)
    path = os.path.join(WEB, "room.glb")
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format="GLB", export_extras=True, export_apply=True, export_yup=True,
                              export_cameras=False, export_lights=False, export_animations=False, export_image_format="AUTO")
    print(f"EXPORTED room.glb {os.path.getsize(path) / 1e6:.2f} MB", flush=True)


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1 :]
    run(int(argv[0]) if argv else 48, float(argv[1]) if len(argv) > 1 else 1.0, [k for k in argv[2].split(",") if k in KINDS] if len(argv) > 2 else KINDS)
