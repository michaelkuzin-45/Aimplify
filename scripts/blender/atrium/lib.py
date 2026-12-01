"""Shared helpers for the rooms. Blender 5.1. Metres.

Everything is authored in the website's three.js frame (Y up, entrance toward +Z); a three.js point
(x, y, z) is the Blender point (x, -z, y). Textures are either generated here or CC0 (Poly Haven,
listed in assets-src/polyhaven/manifest.json). No third-party scene is read.
"""
import math
import os

import bmesh
import bpy
import numpy as np
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
POLYHAVEN = os.path.join(ROOT, "assets-src", "polyhaven")


def point(p):
    """three.js coordinates to Blender coordinates."""
    return Vector((p[0], -p[2], p[1]))


def hex_linear(value):
    value = value.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(value[i : i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


# --- generated textures ---------------------------------------------------------
def pack(name, rgb):
    """An (h, w, 3) array of sRGB values 0..1 as a packed Blender image."""
    h, w, _ = rgb.shape
    image = bpy.data.images.new(name, w, h)
    out = np.ones((h, w, 4), dtype=np.float32)
    out[..., :3] = np.clip(rgb, 0, 1)
    image.pixels.foreach_set(out.ravel())
    image.pack()
    return image


def periodic_noise(size, cells_x, cells_y, seed):
    """Smooth value noise in 0..1 that tiles."""
    g = np.random.default_rng(seed).random((cells_y, cells_x)).astype(np.float32)

    def axis(cells):
        t = np.arange(size, dtype=np.float32) / size * cells
        i0 = np.floor(t).astype(int) % cells
        f = t - np.floor(t)
        return i0, (i0 + 1) % cells, f * f * (3 - 2 * f)

    x0, x1, fx = axis(cells_x)
    y0, y1, fy = axis(cells_y)
    fx = fx[None, :]
    fy = fy[:, None]
    a, b = g[np.ix_(y0, x0)], g[np.ix_(y0, x1)]
    c, d = g[np.ix_(y1, x0)], g[np.ix_(y1, x1)]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def rgb(hexa):
    h = hexa.lstrip("#")
    return np.array([int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)], dtype=np.float32)


def walnut(size=1024):
    """Walnut with the grain running up the image (V): long streaks, a few darker figures."""
    broad = periodic_noise(size, 9, 2, 3)
    mid = periodic_noise(size, 48, 3, 4)
    fine = periodic_noise(size, 220, 8, 5)
    warp = periodic_noise(size, 5, 4, 6)
    x = np.arange(size, dtype=np.float32)[None, :] / size
    rings = np.sin(2 * np.pi * (14 * x + 2.2 * warp)) * 0.5 + 0.5
    k = 0.45 * broad + 0.3 * mid + 0.15 * fine + 0.1 * rings
    dark, light = rgb("#37231a"), rgb("#8a5f41")
    t = np.clip((k - 0.25) * 1.7, 0, 1)[..., None]
    return pack("walnut", dark + (light - dark) * t)


def travertine(size=1024):
    """Warm cream travertine, one 2.4 m tile: horizontal strata, soft clouds, small pits, slab joints every 1.2 m."""
    y = np.arange(size, dtype=np.float32)[:, None] / size
    warp = periodic_noise(size, 4, 6, 11)
    strata = np.sin(2 * np.pi * (11 * y + 0.9 * warp)) * 0.5 + 0.5
    streak = periodic_noise(size, 6, 90, 12)
    cloud = periodic_noise(size, 7, 7, 13)
    k = 0.93 + 0.032 * strata + 0.035 * streak + 0.05 * (cloud - 0.5)
    out = rgb("#d3c5ab")[None, None, :] * k[..., None]
    pits = periodic_noise(size, 340, 640, 14)
    out *= (1 - 0.2 * (pits > 0.86) * (streak > 0.45))[..., None]
    for i in range(2):
        a = i * size // 2
        out[a : a + 2, :] *= 0.68
        out[:, a : a + 2] *= 0.68
    return pack("travertine", out)


def basalt(size=1024):
    """Honed dark stone, one 3 m tile with joints every 1.5 m."""
    cloud = periodic_noise(size, 8, 8, 21)
    grain = periodic_noise(size, 260, 260, 22)
    vein = periodic_noise(size, 5, 16, 23)
    k = 0.86 + 0.2 * cloud + 0.18 * (grain - 0.5) + 0.12 * np.clip(vein - 0.6, 0, 1)
    out = rgb("#3a3733")[None, None, :] * k[..., None]
    for i in range(2):
        a = i * size // 2
        out[a : a + 3, :] *= 0.6
        out[:, a : a + 3] *= 0.6
    return pack("basalt", out)


def tinted(asset, tint, joint_every=None):
    """A CC0 Poly Haven colour map multiplied by a tint, optionally with saw-cut joints (fractions of the tile)."""
    source = bpy.data.images.load(os.path.join(POLYHAVEN, f"{asset}_diff.jpg"), check_existing=True)
    w, h = source.size
    px = np.empty(w * h * 4, dtype=np.float32)
    source.pixels.foreach_get(px)
    out = px.reshape(h, w, 4)[..., :3].copy()
    mean = out.reshape(-1, 3).mean(axis=0)
    # keep the surface's mottling but pull its colour to the tint
    out = rgb(tint) * (0.8 + 0.2 * out / np.maximum(mean, 1e-3))
    if joint_every:
        step = int(w * joint_every)
        for a in range(0, w, step):
            out[:, a : a + 2] *= 0.62
        for a in range(0, h, step):
            out[a : a + 2, :] *= 0.62
    bpy.data.images.remove(source)
    return pack(f"{asset}_{tint[1:]}", out)


# --- materials ------------------------------------------------------------------
_cache = {}


def material(name, color="#808080", metal=0.0, rough=0.5, emission=None, strength=0.0, image=None):
    if name in _cache:
        return _cache[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    bsdf = nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = hex_linear(color)
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = rough
    if emission:
        bsdf.inputs["Emission Color"].default_value = hex_linear(emission)
        bsdf.inputs["Emission Strength"].default_value = strength
    if image:
        node = nodes.new("ShaderNodeTexImage")
        node.image = image
        links.new(node.outputs["Color"], bsdf.inputs["Base Color"])
    _cache[name] = m
    return m


# --- objects ----------------------------------------------------------------------
def link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def from_bmesh(name, bm, mat, smooth=True, angle=35):
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    if smooth:
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(angle))
    if mat:
        me.materials.append(mat)
    return link(bpy.data.objects.new(name, me))


def tile_uv(obj, tile):
    """World-scale UVs: one texture tile per `tile` metres, projected along each face's main axis (V is up or along the room)."""
    bpy.context.view_layer.update()
    me = obj.data
    layer = me.uv_layers[0] if me.uv_layers else me.uv_layers.new(name="UVMap")
    mw = obj.matrix_world
    rot = mw.to_3x3()
    for poly in me.polygons:
        n = rot @ poly.normal
        axis = max(range(3), key=lambda i: abs(n[i]))
        keep = [i for i in range(3) if i != axis]
        for li in poly.loop_indices:
            co = mw @ me.vertices[me.loops[li].vertex_index].co
            layer.data[li].uv = (co[keep[0]] / tile, co[keep[1]] / tile)


def block(group, mat, x, y, z, bevel=0.0, tile=None, segments=2, name="block", turn=0.0):
    """A box given by its three.js extents x=(x0, x1), y=(y0, y1), z=(z0, z1). `turn` rotates it about the vertical (degrees)."""
    size = (x[1] - x[0], z[1] - z[0], y[1] - y[0])
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, min(size) * 0.45), segments=segments, affect="EDGES", profile=0.6)
    obj = from_bmesh(name, bm, mat)
    obj.location = point(((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2))
    obj.rotation_euler = (0, 0, math.radians(turn))
    if tile:
        tile_uv(obj, tile)
    obj["group"] = group
    return obj


def tube(group, mat, centre, radius, height, radius2=None, sides=32, bevel=0.01, name="tube"):
    """A vertical cylinder or cone standing on `centre`."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=radius, radius2=radius if radius2 is None else radius2, depth=height)
    if bevel > 0:
        rim = [e for e in bm.edges if len(e.link_faces) == 2 and abs(e.calc_face_angle(0)) > 1.0]
        bmesh.ops.bevel(bm, geom=rim, offset=min(bevel, height * 0.45, radius * 0.45), segments=2, affect="EDGES")
    obj = from_bmesh(name, bm, mat)
    obj.location = point((centre[0], centre[1] + height / 2, centre[2]))
    obj["group"] = group
    return obj


def join(name, objects):
    """Merges meshes into one object at the world origin, keeping materials and UVs."""
    bpy.context.view_layer.update()
    bm = bmesh.new()
    materials = []
    for obj in objects:
        me = obj.data.copy()
        me.transform(obj.matrix_world)
        slots = []
        for m in me.materials:
            if m not in materials:
                materials.append(m)
            slots.append(materials.index(m))
        for poly in me.polygons:
            poly.material_index = slots[poly.material_index] if slots else 0
        if me.uv_layers:
            me.uv_layers[0].name = "UVMap"
        else:
            me.uv_layers.new(name="UVMap")
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
    out = bpy.data.meshes.new(name)
    bm.to_mesh(out)
    bm.free()
    for m in materials:
        out.materials.append(m)
    for obj in objects:
        bpy.data.objects.remove(obj)
    return link(bpy.data.objects.new(name, out))


def area_light(name, pos, target, size, power, color="#ffffff", size_y=None, spread=None):
    light = bpy.data.lights.new(name, "AREA")
    light.energy = power
    light.color = hex_linear(color)[:3]
    light.size = size
    if size_y:
        light.shape = "RECTANGLE"
        light.size_y = size_y
    if spread:
        light.spread = math.radians(spread)
    obj = link(bpy.data.objects.new(name, light))
    obj.location = point(pos)
    obj.rotation_euler = (point(target) - point(pos)).to_track_quat("-Z", "Y").to_euler()
    return obj
