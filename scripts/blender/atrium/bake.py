"""Bakes the building's lighting and exports it to blender/atrium/web/.

  blender -b blender/atrium/building.blend --python scripts/blender/atrium/bake.py -- prepare
  blender -b blender/atrium/bake.blend --python scripts/blender/atrium/bake.py -- bake --areas atrium
  blender -b blender/atrium/bake.blend --python scripts/blender/atrium/bake.py -- export

Each area is lit by the whole building, so light passes through doorways as it would. Only light is baked
(irradiance, denoised); the stone's own pictures stay sharp in the browser.
"""
import argparse
import json
import math
import os
import sys
import time

import bmesh
import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build  # noqa: E402
import lib  # noqa: E402

OUT = os.path.join(lib.ROOT, "blender", "atrium")
WEB = os.path.join(OUT, "web")
PLAN = json.load(open(os.path.join(lib.ROOT, "src", "atrium", "plan.json"), encoding="utf-8"))
AREAS = PLAN["order"]
KINDS = ("floor", "shell", "furnish")
PERCENTILE = 99.8  # small hot patches by the lamps must not clip

SIZES = {
    "atrium": (2048, 2048, 2048),
    "upper": (1024, 2048, 2048),
    "gallery": (1024, 1024, 1024),
    "passage": (256, 256, 256),
    "rotunda": (1024, 2048, 1024),
    "systems": (1024, 1024, 1024),
    "games": (1024, 1024, 1024),
    "suite": (1024, 1024, 1536),
}


def members(group):
    return [o for o in bpy.context.scene.objects if o.type == "MESH" and o.get("group") == group]


def activate(obj):
    bpy.context.view_layer.update()
    for o in [o for o in bpy.context.view_layer.objects if o]:
        o.select_set(False)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def trim(obj, floor_height):
    """Drops undersides resting on the area's floor: they are never seen."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.normal_update()
    gone = [f for f in bm.faces if f.normal.z < -0.9 and abs(f.calc_center_median().z - floor_height) < 0.04]
    bmesh.ops.delete(bm, geom=gone, context="FACES")
    bm.to_mesh(obj.data)
    bm.free()


def flat_layout(obj):
    me = obj.data
    layer = me.uv_layers["Light"]
    xs = [v.co.x for v in me.vertices]
    ys = [v.co.y for v in me.vertices]
    for loop in me.loops:
        co = me.vertices[loop.vertex_index].co
        layer.data[loop.index].uv = (0.002 + 0.996 * (co.x - min(xs)) / max(1e-6, max(xs) - min(xs)), 0.002 + 0.996 * (co.y - min(ys)) / max(1e-6, max(ys) - min(ys)))


def prepare(_):
    groups = sorted({o.get("group") for o in bpy.context.scene.objects if o.type == "MESH" and o.get("group")})
    for group in groups:
        area, kind = group.split(".", 1)
        if kind in KINDS:
            obj = lib.join(f"L_{area}_{kind}", members(group))
            obj["group"] = group
            if kind == "furnish":
                trim(obj, PLAN["areas"][area]["floor"])
            me = obj.data
            light = me.uv_layers.new(name="Light")
            me.uv_layers.active = light
            # a single flat floor takes the whole picture; anything with several storeys is unwrapped
            flat = kind == "floor" and len({round((obj.matrix_world @ v.co).z, 2) for v in me.vertices}) == 1
            if flat:
                flat_layout(obj)
            else:
                activate(obj)
                bpy.ops.object.mode_set(mode="EDIT")
                bpy.ops.mesh.select_all(action="SELECT")
                bpy.ops.uv.smart_project(angle_limit=math.radians(64), island_margin=0.0018, area_weight=0.0, correct_aspect=True)
                bpy.ops.object.mode_set(mode="OBJECT")
            me.uv_layers.active_index = 0
            me.uv_layers[0].active_render = True
            print(f"GROUP {group}: {sum(len(p.vertices) - 2 for p in me.polygons)} triangles", flush=True)
        else:
            # unlit parts are merged by kind; the title's letters stay apart because each one moves
            obj = lib.join(f"G_{area}_{kind}", members(group))
            obj["group"] = group
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "bake.blend"), compress=True)


def encode(pixels, scale):
    # where a hot patch is brighter than white, all three channels dim together, so warm light stays warm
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


def bake(args):
    scene = bpy.context.scene
    build.configure(scene)
    scene.cycles.samples = args.samples
    scene.cycles.use_adaptive_sampling = False
    for o in scene.objects:
        if str(o.get("group", "")).endswith(".glass"):
            o.hide_render = True  # light passes the glazing
    for m in bpy.data.materials:
        bsdf = m.node_tree and m.node_tree.nodes.get("Principled BSDF")
        if bsdf:
            bsdf.inputs["Metallic"].default_value = 0.0  # irradiance only: metals have no diffuse response
    os.makedirs(WEB, exist_ok=True)
    for area in args.areas.split(","):
        meta_path = os.path.join(WEB, f"light_{area}.json")
        meta = {}
        for index, kind in enumerate(KINDS):
            obj = bpy.data.objects.get(f"L_{area}_{kind}")
            if not obj:
                continue
            size = max(64, int(SIZES[area][index] * args.scale))
            image = bpy.data.images.new(f"lm_{area}_{kind}", size, size, alpha=False, float_buffer=True)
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
                clean = denoise(image, os.path.join(WEB, f"lm_{area}_{kind}_denoised"))
            except Exception as error:  # noqa: BLE001
                print("DENOISE FAILED", error)
                clean = image
            px = np.empty(size * size * 4, dtype=np.float32)
            clean.pixels.foreach_get(px)
            px = px.reshape(size, size, 4)
            lit = px[..., :3][px[..., :3].sum(axis=2) > 1e-5]
            scale = float(max(0.4, np.percentile(lit, PERCENTILE))) if lit.size else 1.0
            enc = bpy.data.images.new(f"enc_{area}_{kind}", size, size, alpha=False)
            enc.colorspace_settings.name = "sRGB"
            rgba = np.ones((size, size, 4), dtype=np.float32)
            rgba[..., :3] = encode(px[..., :3], scale)
            enc.pixels.foreach_set(rgba.ravel())
            enc.filepath_raw = os.path.join(WEB, f"lm_{area}_{kind}.png")
            enc.file_format = "PNG"
            enc.save()
            meta[kind] = round(scale, 4)
            with open(meta_path, "w") as f:
                json.dump(meta, f)
            print(f"BAKED {area}.{kind} {size}px in {time.time() - started:.0f}s scale {scale:.2f}", flush=True)


def export(_):
    os.makedirs(WEB, exist_ok=True)
    objects = [o for o in bpy.context.scene.objects if o.type == "MESH" and (o.name.startswith("L_") or o.name.startswith("G_"))]
    bpy.context.view_layer.update()
    for o in [o for o in bpy.context.view_layer.objects if o]:
        o.select_set(o in objects)
    path = os.path.join(WEB, "building.glb")
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format="GLB", export_extras=True, export_apply=True, export_yup=True,
                              export_cameras=False, export_lights=False, export_animations=False, export_image_format="AUTO")
    print(f"EXPORTED building.glb {os.path.getsize(path) / 1e6:.2f} MB", flush=True)


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1 :]
    parser = argparse.ArgumentParser()
    parser.add_argument("stage", choices=["prepare", "bake", "export"])
    parser.add_argument("--areas", default=",".join(AREAS))
    parser.add_argument("--samples", type=int, default=40)
    parser.add_argument("--scale", type=float, default=1.0, help="smaller pictures for a quick preview bake")
    options = parser.parse_args(argv)
    {"prepare": prepare, "bake": bake, "export": export}[options.stage](options)
