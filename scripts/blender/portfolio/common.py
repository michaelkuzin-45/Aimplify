"""Shared by the portfolio's scenes: the atrium's own materials, planting and soft furnishing (so the rooftop belongs to
the same hotel), CC0 Poly Haven props, lighting and previews.  Website frame throughout: x right, y up, +z toward the
hotel; metres."""
import json
import math
import os
import random
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "atrium"))
import build as B  # noqa: E402
import decor  # noqa: E402
import lib  # noqa: E402

ROOT = lib.ROOT
ASSETS = os.path.join(ROOT, "assets-src", "portfolio")
OUT = os.path.join(ROOT, "blender", "portfolio")
PLAN = json.load(open(os.path.join(ROOT, "src", "portfolio", "plan.json"), encoding="utf-8"))
M = lib.material
T = B.T


def start():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    lib._cache.clear()
    B.T.clear()
    B.themes()
    T["ceramic_dark"] = M("planter_stone", "#4a423a", rough=0.7)
    T["linen"] = M("linen_oat", "#cdbfa8", rough=0.96)
    T["linen_deep"] = M("linen_clay", "#8e6f58", rough=0.96)
    T["teak"] = M("teak", "#ffffff", rough=0.5, image=lib.walnut(512))
    T["water"] = M("water", "#0a1a1e", rough=0.03)
    T["soil"] = M("soil", "#1c140d", rough=1.0)
    stone = lib.travertine(1024)
    px = __import__("numpy").empty(1024 * 1024 * 4, dtype="float32")
    stone.pixels.foreach_get(px)
    rgb = px.reshape(1024, 1024, 4)[..., :3] * (0.74, 0.7, 0.66)
    T["paver"] = M("travertine_paver", "#ffffff", rough=0.22, image=lib.pack("travertine_paver", rgb))
    random.seed(11)


def blk(area, mat, x, y, z, kind=None, bevel=0.0, **kw):
    return B.block(area, mat, x, y, z, kind=kind, bevel=bevel, **kw)


def cyl(area, mat, centre, r, h, r2=None, kind=None, sides=32, bevel=0.0):
    return B.tube(area, mat, centre, r, h, r2, kind=kind, sides=sides, bevel=bevel)


def glow(area, colour, strength, x, y, z):
    B.tag(lib.block("glow", B.glow_mat(colour, strength), x, y, z), area, "glow")


def light(pos, target, w, power, colour="#ffd0a0", h=None, spread=None):
    lib.area_light("a", pos, target, w, power, colour, size_y=h, spread=spread)


def point(pos, power, colour="#ffd0a0", size=0.12):
    B.lamp_point(pos, power, colour, size)


def spot(pos, target, power, colour="#ffd0a0", angle=50, blend=0.7, size=0.08):
    B.spot(pos, target, power, colour, angle, blend, size)


_props = {}


def prop(name, pos, area, yaw=0.0, scale=1.0, keep=1.0, kind="furnish"):
    """A CC0 Poly Haven model, joined into one piece, thinned to `keep` of its triangles, only its colour picture kept."""
    if name not in _props:
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(ASSETS, name, f"{name}.gltf"))
        new = [o for o in bpy.data.objects if o not in before]
        bpy.context.view_layer.update()
        meshes = [o for o in new if o.type == "MESH"]
        for o in meshes:
            world = o.matrix_world.copy()
            o.parent = None
            o.data = o.data.copy()
            o.data.transform(world)
            o.matrix_world.identity()
        joined = lib.join(f"prop_{name}", meshes)
        for o in [o for o in bpy.data.objects if o not in before and o != joined]:
            bpy.data.objects.remove(o)
        if keep < 1.0:
            mod = joined.modifiers.new("thin", "DECIMATE")
            mod.ratio = keep
            depsgraph = bpy.context.evaluated_depsgraph_get()
            me = bpy.data.meshes.new_from_object(joined.evaluated_get(depsgraph))
            joined.modifiers.clear()
            joined.data = me
        # the browser draws colour under baked light, so the other pictures are not carried
        for m in joined.data.materials:
            bsdf = m.node_tree.nodes.get("Principled BSDF")
            if not bsdf:
                continue
            for socket in ("Normal", "Roughness", "Metallic"):
                for link in list(bsdf.inputs[socket].links):
                    m.node_tree.links.remove(link)
        _props[name] = joined.data
        bpy.data.objects.remove(joined)
    o = lib.link(bpy.data.objects.new(name, _props[name].copy()))
    o.location = lib.point(pos)
    o.rotation_euler = (0, 0, math.radians(yaw))
    o.scale = (scale, scale, scale)
    return B.tag(o, area, kind)


def olive(area, x, z, tall=2.4, y=0.0, vessel="ceramic_dark"):
    decor.tree(B, area, x, y, z, tall, True, "olive", T[vessel])


def grasses(area, x, z, tall=0.75, spread=0.2, y=0.0):
    decor.snake_plant(B, area, x, y, z, tall, spread)


def planter(area, x, z, y=0.0, along="x", length=2.0, wide=0.55, tall=0.5, plants=True):
    """A long stone trough with a champagne foot line, soil and a run of upright grasses."""
    hx, hz = (length / 2, wide / 2) if along == "x" else (wide / 2, length / 2)
    blk(area, T["ceramic_dark"], (x - hx, x + hx), (y + 0.05, y + tall), (z - hz, z + hz), bevel=0.02)
    blk(area, T["champagne"], (x - hx + 0.01, x + hx - 0.01), (y, y + 0.05), (z - hz + 0.01, z + hz - 0.01))
    blk(area, T["soil"], (x - hx + 0.05, x + hx - 0.05), (y + tall, y + tall + 0.012), (z - hz + 0.05, z + hz - 0.05))
    if plants:
        n = max(2, int(length / 0.42))
        for i in range(n):
            t = -length / 2 + length * (i + 0.5) / n
            grasses(area, x + (t if along == "x" else 0), z + (0 if along == "x" else t), 0.45 + 0.28 * random.random(), 0.15, y + tall)


def sofa(area, x, z, facing, width, mat="linen", accent="linen_deep", y=0.0):
    decor.sofa(B, area, x, z, facing, width, T[mat], T[accent], y)


def armchair(area, x, z, facing, mat="linen", y=0.0):
    decor.lounge_chair(B, area, x, z, facing, T[mat], y)


def table(area, x, z, y=0.0, scale=0.85, styled=True):
    """The Poly Haven marble-topped round table (1.3 m across, 0.49 m high at full size)."""
    prop("coffee_table_round_01", (x, y, z), area, scale=scale)
    if styled:
        prop("brass_vase_01", (x + 0.18 * scale, y + 0.49 * scale, z - 0.12 * scale), area, scale=0.42, keep=0.3)


# ----------------------------------------------------------------------------------------------- light and views
def sky(strength=1.0, turn=0.0):
    w = bpy.data.worlds.new("sky")
    bpy.context.scene.world = w
    w.use_nodes = True
    nodes, links = w.node_tree.nodes, w.node_tree.links
    bg = nodes["Background"]
    tex = nodes.new("ShaderNodeTexEnvironment")
    tex.image = bpy.data.images.load(os.path.join(ASSETS, "sky", "sunset.hdr"))
    coords = nodes.new("ShaderNodeTexCoord")
    mapping = nodes.new("ShaderNodeMapping")
    mapping.inputs["Rotation"].default_value = (0, 0, math.radians(turn))
    links.new(coords.outputs["Generated"], mapping.inputs["Vector"])
    links.new(mapping.outputs["Vector"], tex.inputs["Vector"])
    links.new(tex.outputs["Color"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = strength


def dark(colour="#04050a", strength=1.0):
    w = bpy.data.worlds.new("dark")
    bpy.context.scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = lib.hex_linear(colour)
    bg.inputs["Strength"].default_value = strength


def configure(samples, exposure=0.0):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 3
    scene.cycles.sample_clamp_indirect = 6.0
    scene.cycles.caustics_reflective = False
    scene.cycles.caustics_refractive = False
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = exposure


def preview(pos, target, fov, path, w=800, h=450, samples=24, exposure=0.0):
    scene = bpy.context.scene
    configure(samples, exposure)
    scene.render.resolution_x, scene.render.resolution_y = w, h
    cam = bpy.data.cameras.new("view")
    cam.sensor_fit = "VERTICAL"
    cam.angle = math.radians(fov)
    obj = lib.link(bpy.data.objects.new("view", cam))
    obj.location = lib.point(pos)
    obj.rotation_euler = (lib.point(target) - lib.point(pos)).to_track_quat("-Z", "Y").to_euler()
    scene.camera = obj
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("PREVIEW", path, flush=True)


def triangles():
    total = {}
    for o in bpy.context.scene.objects:
        if o.type == "MESH" and o.get("group"):
            k = o["group"].split(".", 1)[1]
            total[k] = total.get(k, 0) + sum(len(p.vertices) - 2 for p in o.data.polygons)
    print("TOTAL", total, "sum", sum(total.values()), flush=True)
    return total


def v(p):
    return Vector(p)
