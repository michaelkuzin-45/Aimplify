"""Builds the AimPlify atrium: one interior, entirely indoors. A tall travertine-and-ink atrium with three upper floors,
and off it a web gallery (west), the Martian rotunda (north), a systems hall (east, second floor) and the games chamber
(north, third floor). A concept building made for the website, not a real place.

  blender -b --factory-startup --python scripts/blender/atrium/build.py

Layout: src/atrium/plan.json, in the website's coordinates (x right, y up, +z toward the entrance side).
Each object is tagged "<area>.<kind>". Lightmapped kinds: floor, shell, furnish. Unlit in the browser: metal, glow,
glass, foliage. The sculpture, screens, Martian, workflow, signal lines and package lights are built by the website.
"""
import json
import math
import os
import random
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import decor  # noqa: E402
import lib  # noqa: E402
import luxe  # noqa: E402
import stone  # noqa: E402

OUT = os.path.join(lib.ROOT, "blender", "atrium")
P = json.load(open(os.path.join(lib.ROOT, "src", "atrium", "plan.json"), encoding="utf-8"))
A = P["areas"]
M = lib.material
HALOS = []
T = {}

WARM, CREAM, AMBER = "#ffd0a0", "#ffeccf", "#ffb866"
MINT, VIOLET = "#35e6a8", "#9d7bff"
CYAN, TEAL, STEEL = "#63d4ff", "#3fd6cf", "#7fa9d6"
EMERALD, SAPPHIRE, CHAMPAGNE = "#36d29a", "#5f8dff", "#ffd28a"


# ----------------------------------------------------------------------------------------------------- helpers
def is_metal(mat):
    return mat.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value > 0.5


def tag(obj, area, kind):
    obj["group"] = f"{area}.{kind}"
    return obj


def textured(mat):
    return any(node.type == "TEX_IMAGE" for node in mat.node_tree.nodes)


def block(area, mat, x, y, z, kind=None, **kw):
    kind = kind or ("metal" if is_metal(mat) else "furnish")
    if textured(mat):
        kw.setdefault("tile", 3.0)
    if kind == "metal" and 0 < kw.get("bevel", 0) <= 0.012:
        kw.setdefault("segments", 1)
    return tag(lib.block(kind, mat, x, y, z, **kw), area, kind)


def tube(area, mat, centre, radius, height, radius2=None, kind=None, **kw):
    kind = kind or ("metal" if is_metal(mat) else "furnish")
    if area == "upper" and radius < 0.9:
        kw["sides"] = min(kw.get("sides", 32), 14 if radius > 0.3 else 8)
        if radius < 0.3:
            kw["bevel"] = 0.0
    if radius < 0.06:
        kw["sides"] = min(kw.get("sides", 32), 8)
        kw["bevel"] = 0.0
    elif radius < 0.25:
        kw["sides"] = min(kw.get("sides", 32), 20)
    obj = tag(lib.tube(kind, mat, centre, radius, height, radius2, **kw), area, kind)
    if textured(mat):
        lib.tile_uv(obj, 2.4)
    return obj


def mesh(area, kind, mat, verts, faces, uvs=None, smooth=False, name=None):
    me = bpy.data.meshes.new(name or kind)
    me.from_pydata([lib.point(v) for v in verts], [], faces)
    me.update()
    if uvs:
        layer = me.uv_layers.new(name="UVMap")
        for poly in me.polygons:
            for li, vi in zip(poly.loop_indices, poly.vertices):
                layer.data[li].uv = uvs[vi]
    if smooth:
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(40))
    me.materials.append(mat)
    obj = lib.link(bpy.data.objects.new(name or kind, me))
    return tag(obj, area, kind)


def quad(area, kind, mat, corners, tile=3.0):
    """One flat face through four website points, its picture coordinates in metres."""
    a, b, c = (Vector(p) for p in corners[:3])
    n = (b - a).cross(c - a)
    axis = max(range(3), key=lambda i: abs(n[i]))
    keep = {0: (2, 1), 1: (0, 2), 2: (0, 1)}[axis]
    uvs = [(p[keep[0]] / tile, p[keep[1]] / tile) for p in corners]
    return mesh(area, kind, mat, corners, [(0, 1, 2, 3)], uvs)


def floor(area, mat, x, z, y=0.0, tile=4.0):
    quad(area, "floor", mat, [(x[0], y, z[1]), (x[1], y, z[1]), (x[1], y, z[0]), (x[0], y, z[0])], tile)


def ceiling(area, mat, x, z, y, tile=4.0):
    quad(area, "shell", mat, [(x[0], y, z[0]), (x[1], y, z[0]), (x[1], y, z[1]), (x[0], y, z[1])], tile)


def wall(area, mat, axis, at, span, y, face, holes=(), tile=3.0):
    """A wall in the plane x=at or z=at between heights y=(lo, hi), facing `face` (+1/-1). Holes are (a, b, lo, hi)."""
    lo, hi = y

    def sheet(a, b, y0, y1):
        if b - a < 0.01 or y1 - y0 < 0.01:
            return
        if axis == "z":
            c = [(a, y0, at), (b, y0, at), (b, y1, at), (a, y1, at)]
        else:
            c = [(at, y0, b), (at, y0, a), (at, y1, a), (at, y1, b)]
        if face < 0:
            c = [c[1], c[0], c[3], c[2]]
        quad(area, "shell", mat, c, tile)

    cuts = sorted({span[0], span[1], *[v for h in holes for v in h[:2] if span[0] < v < span[1]]})
    for a, b in zip(cuts, cuts[1:]):
        mid = (a + b) / 2
        gaps = sorted((max(lo, h[2]), min(hi, h[3])) for h in holes if h[0] < mid < h[1] and h[3] > lo and h[2] < hi)
        at_y = lo
        for g0, g1 in gaps:
            sheet(a, b, at_y, g0)
            at_y = g1
        sheet(a, b, at_y, hi)


def beam(area, mat, a, b, wide, tall, kind=None):
    """A straight bar from a to b, `wide` across and `tall` upward."""
    kind = kind or ("metal" if is_metal(mat) else "furnish")
    a, b = Vector(a), Vector(b)
    along = (b - a).normalized()
    side = Vector((1, 0, 0)) if abs(along.x) < 0.9 else Vector((0, 0, 1))
    side = (side - along * side.dot(along)).normalized()
    up = along.cross(side).normalized()
    if up.y < 0:
        up.negate()
    corners = [tuple(p + side * s * wide / 2 + up * u * tall / 2) for p in (a, b) for s, u in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    faces = [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    obj = mesh(area, kind, mat, corners, faces)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.uv_layers.new(name="UVMap")
    return obj


def lathe(area, mat, centre, profile, sides=32, kind=None, smooth=True, tile=2.4):
    """A shape turned about the vertical through `centre`; `profile` lists (radius, height) from the bottom up."""
    kind = kind or ("metal" if is_metal(mat) else "furnish")
    cx, cy, cz = centre
    if area == "upper" and max(r for r, _ in profile) < 0.9:
        sides = min(sides, 14)
    verts, faces = [], []
    for r, h in profile:
        verts += [(cx + r * math.cos(2 * math.pi * i / sides), cy + h, cz + r * math.sin(2 * math.pi * i / sides)) for i in range(sides)]
    for k in range(len(profile) - 1):
        a, b = k * sides, (k + 1) * sides
        for i in range(sides):
            j = (i + 1) % sides
            faces.append((a + i, b + i, b + j, a + j))
    obj = mesh(area, kind, mat, verts, faces, smooth=smooth)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.uv_layers.new(name="UVMap")
    if textured(mat):
        lib.tile_uv(obj, tile)
    return obj


def ring(area, mat, centre, r0, r1, y0, y1, sides=64, kind=None):
    """A flat ring or short drum between two radii."""
    return lathe(area, mat, centre, [(r0, y0), (r1, y0), (r1, y1), (r0, y1), (r0, y0)], sides, kind, smooth=False)


def pot(area, mat, x, y, z, r, h):
    lathe(area, mat, (x, y, z), [(0.0, 0.0), (r * 0.72, 0.0), (r, h * 0.55), (r * 0.94, h), (r * 0.82, h), (r * 0.8, h * 0.84), (0.0, h * 0.84)], 24)


def glow_mat(colour, strength):
    return M(f"glow_{colour[1:]}_{strength}", "#000000", emission=colour, strength=strength)


def strip(area, colour, strength, x, y, z, halo=0.0, face=None, reach=0.45):
    """A visible light fitting; with `halo` the browser draws a soft bloom on the side it faces."""
    tag(lib.block("glow", glow_mat(colour, strength), x, y, z), area, "glow")
    if halo and face:
        HALOS.append({"area": area, "x": [round(v, 3) for v in x], "y": [round(v, 3) for v in y], "z": [round(v, 3) for v in z], "face": face, "colour": colour, "opacity": halo, "reach": reach})


def glow_ring(area, colour, strength, centre, r0, r1, y0, y1, sides=72):
    ring(area, glow_mat(colour, strength), centre, r0, r1, y0, y1, sides, "glow")


def spot(pos, target, power, colour, angle, blend=0.7, size=0.12):
    light = bpy.data.lights.new("spot", "SPOT")
    light.energy = power
    light.color = lib.hex_linear(colour)[:3]
    light.spot_size = math.radians(angle)
    light.spot_blend = blend
    light.shadow_soft_size = size
    obj = lib.link(bpy.data.objects.new("spot", light))
    obj.location = lib.point(pos)
    obj.rotation_euler = (lib.point(target) - lib.point(pos)).to_track_quat("-Z", "Y").to_euler()


def area_light(pos, target, size, power, colour=WARM, size_y=None, spread=None):
    lib.area_light("a", pos, target, size, power, colour, size_y=size_y, spread=spread)


def lamp_point(pos, power, colour=WARM, size=0.1):
    light = bpy.data.lights.new("point", "POINT")
    light.energy = power
    light.color = lib.hex_linear(colour)[:3]
    light.shadow_soft_size = size
    obj = lib.link(bpy.data.objects.new("point", light))
    obj.location = lib.point(pos)


def rail(area, a, b, y):
    """A smoked glass balustrade with champagne posts and a broad champagne handrail, from (x, z) a to b, at height y."""
    h = P["balcony"]["rail"]
    ax, az = a
    bx, bz = b
    length = math.hypot(bx - ax, bz - az)
    if length < 0.2:
        return
    quad(area, "glass", T["glass"], [(ax, y + 0.13, az), (bx, y + 0.13, bz), (bx, y + h - 0.07, bz), (ax, y + h - 0.07, az)])
    beam(area, T["champagne"], (ax, y + h, az), (bx, y + h, bz), 0.1, 0.055)
    beam(area, T["walnut"], (ax, y + h + 0.04, az), (bx, y + h + 0.04, bz), 0.07, 0.025, "furnish")
    beam(area, T["black_metal"], (ax, y + 0.07, az), (bx, y + 0.07, bz), 0.07, 0.1)
    posts = max(2, int(length / 1.3) + 1)
    for i in range(posts):
        t = i / (posts - 1)
        px, pz = ax + (bx - ax) * t, az + (bz - az) * t
        tube(area, T["champagne"], (px, y, pz), 0.022, h, sides=6, bevel=0.0)


# --- lettering ------------------------------------------------------------------------------------
FONTS = {}


def font(weight):
    if weight not in FONTS:
        FONTS[weight] = bpy.data.fonts.load(os.path.join(lib.ROOT, "blender", "fonts", f"syne-{weight}.ttf"))
    return FONTS[weight]


def text_mesh(area, kind, mat, body, weight, size, pos, extrude=0.0, bevel=0.0, spacing=1.0, name="text"):
    """Upright lettering facing +z, centred on x at pos, its baseline at pos y."""
    curve = bpy.data.curves.new(name, "FONT")
    curve.body = body
    curve.font = font(weight)
    curve.size = size
    curve.extrude = extrude
    curve.bevel_depth = bevel
    curve.bevel_resolution = 2
    curve.resolution_u = 6
    curve.align_x = "CENTER"
    curve.space_character = spacing
    holder = lib.link(bpy.data.objects.new(name, curve))
    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(holder.evaluated_get(depsgraph))
    bpy.data.objects.remove(holder)
    me.materials.clear()
    me.materials.append(mat)
    if not me.uv_layers:
        me.uv_layers.new(name="UVMap")
    obj = lib.link(bpy.data.objects.new(name, me))
    obj.location = lib.point(pos)
    obj.rotation_euler = (math.radians(90), 0, 0)
    return tag(obj, area, kind)


# ------------------------------------------------------------------------------------------------- materials
def themes():
    def pic(name, pixels):
        return lib.pack(name, pixels)

    def sawn(pixels, joints, line, size):
        px = max(2, size // 900)
        for i in range(joints):
            a = i * size // joints
            pixels[a : a + px, :] = stone.colour(line)
            pixels[:, a : a + px] = stone.colour(line)
        return pixels

    portoro = stone.portoro(2048, 5)
    floor_black = sawn(portoro.copy(), 3, "#3a2c16", 2048)
    cream = stone.calacatta(1024, 41)
    trav = lib.travertine(1024)
    sod = stone.sodalite(2048, 61)
    T.update(
        trav=M("travertine", "#ffffff", rough=0.45, image=trav),
        trav_floor=M("travertine_floor", "#ffffff", rough=0.12, image=trav),
        night=M("marble_floor_night", "#ffffff", rough=0.07, image=pic("night", floor_black)),
        marble_black=M("marble_black", "#ffffff", rough=0.12, image=pic("portoro", portoro)),
        marble_cream=M("marble_cream", "#ffffff", rough=0.16, image=pic("calacatta", cream)),
        cream_floor=M("marble_floor_cream", "#ffffff", rough=0.1, image=pic("calacatta_floor", sawn(cream.copy(), 3, "#a8946c", 1024))),
        lapis=M("marble_lapis", "#ffffff", rough=0.14, image=pic("lapis", sod)),
        onyx=M("onyx_glow", "#000000", emission="#ffffff", strength=2.6),
        walnut=M("walnut", "#ffffff", rough=0.38, image=lib.walnut(1024)),
        ink=M("ink_lacquer", "#262120", rough=0.3),
        ink_deep=M("ink_deep", "#0b1022", rough=0.4),
        graphite=M("graphite_wall", "#171c22", rough=0.5),
        charcoal=M("graphite_warm", "#3a312a", rough=0.5),
        stage=M("stage_black", "#0b0d10", rough=0.35),
        plaster=M("ceiling_plaster", "#8d8172", rough=0.9),
        pale=M("ceiling_pale", "#d8cfbd", rough=0.9),
        champagne=M("champagne", "#d9bd8c", metal=1.0, rough=0.27),
        bronze=M("bronze", "#9a7550", metal=1.0, rough=0.36),
        black_metal=M("black_metal", "#1b1a1c", metal=1.0, rough=0.34),
        glass=M("glass_smoked", "#b9ab95", rough=0.02),
        boucle=M("boucle_ivory", "#dcd3c2", rough=0.95),
        leather_cream=M("leather_cream", "#bfa886", rough=0.55),
        leather_black=M("leather_black", "#17151a", rough=0.45),
        velvet=M("velvet_ink", "#23386b", rough=0.92),
        velvet_emerald=M("velvet_emerald", "#17493a", rough=0.92),
        velvet_violet=M("velvet_violet", "#3b2a70", rough=0.92),
        velvet_steel=M("velvet_steel", "#223240", rough=0.92),
        ceramic=M("ceramic", "#e0d9cb", rough=0.35),
        rug=M("rug_ink", "#ffffff", rough=0.95, image=pic("rug", stone.rug(1024, "#17151a", "#b8955a"))),
        rug_ivory=M("rug_ivory", "#ffffff", rough=0.95, image=pic("rug_ivory", stone.rug(1024, "#cfc4ae", "#a8844a", 21))),
        gilt_a=M("art_gilt_a", "#ffffff", rough=0.6, image=pic("gilt_a", stone.gilt_canvas(512, 131))),
        gilt_b=M("art_gilt_b", "#ffffff", rough=0.6, image=pic("gilt_b", stone.gilt_canvas(512, 207))),
        gilt_c=M("art_gilt_c", "#ffffff", rough=0.6, image=pic("gilt_c", stone.gilt_canvas(512, 355))),
        onyx_pic=pic("onyx", stone.onyx(1024)),
        niche=M("niche_glow", "#000000", emission="#ffffff", strength=1.5),
        niche_pic=pic("niche", stone.niche(512)),
    )
    # the names older pieces ask for
    T["nickel"] = T["champagne"]
    T["brass"] = T["champagne"]
    for name in ("onyx", "niche"):
        nodes, links = T[name].node_tree.nodes, T[name].node_tree.links
        node = nodes.new("ShaderNodeTexImage")
        node.image = T[f"{name}_pic"]
        links.new(node.outputs["Color"], nodes["Principled BSDF"].inputs["Emission Color"])


def world():
    w = bpy.data.worlds.new("dusk")
    bpy.context.scene.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.004, 0.006, 0.014, 1)


# ------------------------------------------------------------------------------------------------- atrium
def portal(area, axis, at, span, y, colour, depth=0.35):
    """A doorway: cream marble jambs, a champagne architrave inside them, and a thin line of that room's colour."""
    a, b = span
    y0, y1 = y

    def piece(mat, along, up, off, kind=None, bevel=0.012):
        if axis == "x":
            block(area, mat, (at + off[0], at + off[1]), up, along, kind=kind, bevel=bevel)
        else:
            block(area, mat, along, up, (at + off[0], at + off[1]), kind=kind, bevel=bevel)

    for lo, hi in ((a - 0.62, a - 0.2), (b + 0.2, b + 0.62)):
        piece(T["marble_cream"], (lo, hi), (y0, y1 + 0.34), (-depth - 0.08, depth + 0.08), "furnish", 0.02)
        piece(T["champagne"], (lo - 0.03, hi + 0.03), (y0, y0 + 0.2), (-depth - 0.12, depth + 0.12))
    piece(T["marble_cream"], (a - 0.74, b + 0.74), (y1 + 0.34, y1 + 0.62), (-depth - 0.14, depth + 0.14), "furnish", 0.02)
    piece(T["champagne"], (a - 0.8, b + 0.8), (y1 + 0.62, y1 + 0.68), (-depth - 0.18, depth + 0.18))
    for lo, hi in ((a - 0.2, a), (b, b + 0.2)):
        piece(T["champagne"], (lo, hi), (y0, y1 + 0.2), (-depth, depth))
    piece(T["champagne"], (a, b), (y1, y1 + 0.2), (-depth, depth))
    piece(T["black_metal"], (a - 0.2, b + 0.2), (y1 + 0.2, y1 + 0.34), (-depth, depth))
    glow = glow_mat(colour, 5.0)
    for lo, hi in ((a, a + 0.05), (b - 0.05, b)):
        piece(glow, (lo, hi), (y0, y1), (-0.06, 0.06), "glow")
    piece(glow, (a, b), (y1 - 0.05, y1), (-0.06, 0.06), "glow")


def column(x, z):
    """A fluted cream marble column on a black marble foot, with a champagne capital under every floor."""
    ceil, thick = P["ceiling"], P["balcony"]["thick"]
    luxe.fluted_shaft(this, "atrium", T["marble_cream"], x, z, 0.4, 6.0)
    luxe.base_mould(this, "atrium", x, 0.0, z, 0.46)
    glow_ring("atrium", WARM, 6.0, (x, 0, z), 0.72, 0.76, 0.002, 0.02, 48)
    marks = [6.0, 12.0, 18.0, ceil]
    for lo, hi in zip(marks, marks[1:]):
        luxe.fluted_shaft(this, "upper", T["marble_cream"], x, z, lo, hi, 0.41)
    for level in P["levels"]:
        luxe.collar(this, "atrium" if level == 6 else "upper", x, level - thick - 0.4, z, 0.41)
        tube("upper", T["champagne"], (x, level, z), 0.49, 0.14, sides=40)
    luxe.collar(this, "upper", x, ceil - 0.62, z, 0.39, 0.42)
    for a in range(3):
        ang = a * 2.094 + 0.4
        spot((x + math.cos(ang) * 0.82, 0.3, z + math.sin(ang) * 0.82), (x + math.cos(ang) * 0.46, 5.2, z + math.sin(ang) * 0.46), 40, WARM, 55)


def balcony(level):
    """The floor of an upper level: its layered marble edge, balustrade, coffered soffit, downlights and cove light."""
    d, thick = P["balcony"]["depth"], P["balcony"]["thick"]
    area = "upper"
    X, Z = 15.0, 18.0
    gaps = {6: {"east": (-7.4, 3.4)}, 12: {"north": (-4.4, 4.4)}, 18: {}}[level]
    sides = ["west", "east", "north", "south"] if level > 6 else ["west", "east"]
    under = level - thick
    for side in sides:
        along_z = side in ("west", "east")
        s = -1 if side in ("west", "north") else 1
        edge = s * ((X if along_z else Z) - d)
        wall_at = s * (X if along_z else Z)
        lo, hi = (-Z, Z) if along_z else (-(X - d), X - d)

        def span(depth0, depth1):
            """From `depth0` to `depth1` measured from the edge toward the wall (negative is out over the atrium)."""
            return tuple(sorted((edge + s * depth0, edge + s * depth1)))

        def slab(mat, depth0, depth1, y0, y1, a0=lo, a1=hi, kind=None, bevel=0.0):
            if along_z:
                block(area, mat, span(depth0, depth1), (y0, y1), (a0, a1), kind=kind, bevel=bevel)
            else:
                block(area, mat, (a0, a1), (y0, y1), span(depth0, depth1), kind=kind, bevel=bevel)

        slab(T["pale"], 0.0, d, under, level - 0.03, kind="furnish")
        if along_z:
            floor(area, T["walnut"], tuple(sorted((wall_at, edge))), (lo, hi), level, 3.0)
        else:
            floor(area, T["walnut"], (lo, hi), tuple(sorted((wall_at, edge))), level, 3.0)
        # the edge: a cream marble fascia between two champagne mouldings, with a row of small blocks
        slab(T["marble_cream"], -0.07, 0.02, under - 0.04, level + 0.02, kind="furnish")
        slab(T["champagne"], -0.12, -0.06, level - 0.045, level + 0.025)
        slab(T["champagne"], -0.11, -0.06, under - 0.06, under)
        slab(T["black_metal"], -0.078, -0.068, under + 0.1, under + 0.2)
        count = int((hi - lo) / 0.62)
        for i in range(count):
            a = lo + 0.2 + i * 0.62
            slab(T["champagne"], -0.095, -0.075, under + 0.12, under + 0.18, a, a + 0.24)
        # the soffit: slim champagne ribs and recessed downlights between them
        ribs = int((hi - lo) / 2.4)
        step = (hi - lo) / ribs
        for i in range(ribs + 1):
            a = min(hi - 0.05, max(lo, lo + i * step - 0.025))
            slab(T["champagne"], 0.55, d - 0.12, under - 0.028, under, a, a + 0.05)
            if i < ribs:
                m = lo + (i + 0.5) * step
                px, pz = (edge + s * 1.55, m) if along_z else (m, edge + s * 1.55)
                ring(area, T["champagne"], (px, under, pz), 0.1, 0.14, -0.018, 0.0, 10)
                glow_ring(area, "#ffe0b4", 6.0, (px, under, pz), 0.0, 0.1, -0.012, -0.006, 10)
        slab(T["champagne"], 0.55, 0.6, under - 0.028, under)
        strip(area, WARM, 5.0, *((span(0.34, 0.5), (under - 0.025, under - 0.005), (lo + 0.4, hi - 0.4)) if along_z else ((lo + 0.3, hi - 0.3), (under - 0.025, under - 0.005), span(0.34, 0.5))), 0.16, "-y", 0.55)
        if along_z:
            for zz in range(-15, 16, 6):
                area_light((edge + s * 1.4, under - 0.06, zz), (edge + s * 1.6, level - 4, zz), 1.2, 38, WARM, size_y=3.4)
                area_light((edge + s * 1.0, level + 0.15, zz), (wall_at, level + 3.0, zz), 0.3, 20, WARM, size_y=3.0)
        else:
            for xx in range(-8, 9, 8):
                area_light((xx, under - 0.06, edge + s * 1.4), (xx, level - 4, edge + s * 1.6), 3.4, 38, WARM, size_y=1.2)
        hole = gaps.get(side)
        spans = [(lo + 0.1, hi - 0.1)] if not hole else [(lo + 0.1, hole[0]), (hole[1], hi - 0.1)]
        for a, b in spans:
            rail(area, (edge, a) if along_z else (a, edge), (edge, b) if along_z else (b, edge), level)


def back_walls():
    """Behind the upper floors: reeded walnut, built-in shelving, framed canvases and lit niches, bay after bay."""
    pictures = ["gilt_a", "gilt_b", "gilt_c"]
    n = 0
    for level in P["levels"]:
        top = level + 5.58 if level < 18 else P["ceiling"] - 0.6
        for side in (-1, 1):
            x = side * 14.97
            facing = -side * 90
            z = -16.1
            k = (level // 6) + (side > 0) * 2
            while z < 16.2:
                mid = z + 1.05
                if not (level == 6 and side == 1 and -9.2 < mid < 5.2):
                    what = k % 5
                    if what == 1:
                        luxe.shelving(this, "upper", x, level, mid, facing, 1.86, 3.9, seed=level * 10 + k + (side > 0) * 97)
                    elif what == 3:
                        luxe.art(this, "upper", x, level + 2.45, mid, facing, 1.3, 1.75, T[pictures[n % 3]])
                        for s in (-1, 1):
                            luxe.sconce(this, "upper", x, level + 2.45, mid + s * 0.93, facing, 0.62, lit=s > 0)
                        n += 1
                    elif what == 4:
                        face = x - side * 0.02
                        a, b = (z + 0.25, z + 1.85) if side < 0 else (z + 1.85, z + 0.25)
                        mesh("upper", "glow", T["niche"], [(face, level + 0.7, b), (face, level + 0.7, a), (face, level + 3.7, a), (face, level + 3.7, b)], [(0, 1, 2, 3)], [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)])
                        for edge in (z + 0.19, z + 1.85):
                            block("upper", T["champagne"], tuple(sorted((x - side * 0.3, x))), (level + 0.64, level + 3.76), (edge, edge + 0.06))
                        for y in (level + 0.64, level + 3.7):
                            block("upper", T["champagne"], tuple(sorted((x - side * 0.3, x))), (y, y + 0.06), (z + 0.19, z + 1.91))
                        luxe.sculpture(this, "upper", x - side * 0.2, mid, level, ["vase", "ribbon", "stones"][n % 3], 0.72, 0.62, T["marble_cream"])
                        n += 1
                    else:
                        for i in range(7):
                            zz = z + 0.08 + i * 0.29
                            block("upper", T["walnut"], tuple(sorted((x - side * 0.1, x))), (level + 0.02, min(top - 0.35, level + 4.9)), (zz, zz + 0.17), kind="furnish", bevel=0.03)
                    # a champagne fin parts one bay from the next
                    block("upper", T["champagne"], tuple(sorted((x - side * 0.17, x))), (level + 0.02, min(top - 0.3, level + 5.1)), (z - 0.03, z + 0.01))
                z += 2.15
                k += 1
            block("upper", T["champagne"], tuple(sorted((x - side * 0.1, x))), (min(top - 0.3, level + 5.1), min(top - 0.24, level + 5.16)), (-16.2, 16.2) if not (level == 6 and side == 1) else (5.4, 16.2))
        if level > 6:
            for zz, f in ((-17.97, 0), (17.97, 180)):
                x = -10.9
                k = 0
                while x < 10.6:
                    hole = level == 12 and f == 0 and -5.9 < x < 4.5
                    if not hole:
                        if k % 4 == 2:
                            luxe.art(this, "upper", x + 0.72, level + 2.4, zz, f, 1.25, 1.65, T[pictures[(k + level) % 3]])
                        else:
                            for i in range(5):
                                xx = x + i * 0.3
                                block("upper", T["walnut"], (xx, xx + 0.17), (level + 0.02, level + 4.9), tuple(sorted((zz, zz + (0.13 if f == 0 else -0.13)))), kind="furnish", bevel=0.03)
                    x += 1.9
                    k += 1


def atrium():
    area = "atrium"
    X, Z, ceil = 15.0, 18.0, P["ceiling"]
    O = P["openings"]
    floor(area, T["night"], (-X, X), (-Z, Z), 0.0, 9.0)
    gal, mar, sys_, gam = O["gallery"], O["martian"], O["systems"], O["games"]
    wall(area, T["trav"], "x", -X, (-Z, Z), (0, 6), 1, [(gal["z"][0], gal["z"][1], 0, gal["y"][1])])
    wall(area, T["trav"], "x", X, (-Z, Z), (0, 6), -1)
    wall(area, T["marble_black"], "z", -Z, (-X, X), (0, 6), 1, [(mar["x"][0], mar["x"][1], 0, mar["y"][1])], tile=6.0)
    wall(area, T["trav"], "z", Z, (-X, X), (0, 6), -1)
    wall("upper", T["charcoal"], "x", -X, (-Z, Z), (6, ceil), 1)
    wall("upper", T["charcoal"], "x", X, (-Z, Z), (6, ceil), -1, [(sys_["z"][0], sys_["z"][1], 6, sys_["y"][1])])
    wall("upper", T["charcoal"], "z", -Z, (-X, X), (6, ceil), 1, [(gam["x"][0], gam["x"][1], 12, gam["y"][1])])
    wall("upper", T["charcoal"], "z", Z, (-X, X), (6, ceil), -1)

    # fluted pilasters round the ground floor, each on a black marble foot under a champagne capital
    pilasters = (-15.4, -12.2, -9.2, 5.4, 8.8, 12.2, 15.6)
    for side in (-1, 1):
        x = side * X
        for zc in pilasters:
            for i in range(5):
                zz = zc - 0.62 + i * 0.27
                tube(area, T["marble_cream"], (x - side * 0.06, 0.34, zz), 0.13, 4.92, kind="furnish", sides=12, bevel=0.0)
            block(area, T["marble_black"], tuple(sorted((x - side * 0.27, x))), (0.0, 0.34), (zc - 0.84, zc + 0.72), kind="furnish", bevel=0.015)
            block(area, T["champagne"], tuple(sorted((x - side * 0.24, x))), (5.26, 5.32), (zc - 0.8, zc + 0.68))
            block(area, T["champagne"], tuple(sorted((x - side * 0.29, x))), (5.4, 5.5), (zc - 0.85, zc + 0.73))
            spot((x - side * 0.9, 5.2, zc), (x - side * 0.1, 0.6, zc), 55, WARM, 70)
        # canvases between them, a lamp to each side
        panels = [(-13.85, "gilt_a"), (-10.75, "gilt_b"), (7.04, "gilt_c")] + ([(10.44, "gilt_a"), (13.84, "gilt_b")] if side < 0 else [])
        for zc, name in panels:
            luxe.art(this, area, x - side * 0.02, 2.65, zc, -side * 90, 1.2, 2.2, T[name])
            area_light((x - side * 0.8, 4.6, zc), (x, 2.4, zc), 0.4, 16, CREAM)
        for a, b in ((-Z, gal["z"][0] - 0.85), (gal["z"][1] + 0.85, Z)) if side < 0 else ((-Z, Z),):
            block(area, T["champagne"], tuple(sorted((x - side * 0.05, x))), (5.62, 5.68), (a, b))
    # the north wall: sconces on the black marble either side of the Martian arch
    for x in (-12.9, -9.6, -6.2, 6.2, 9.6, 12.9):
        luxe.sconce(this, area, x, 3.1, -Z + 0.02, 0, 2.2)
    block(area, T["champagne"], (-X, -4.6), (5.62, 5.68), (-Z, -Z + 0.05))
    block(area, T["champagne"], (4.6, X), (5.62, 5.68), (-Z, -Z + 0.05))
    # south wall: a lit reeded walnut screen behind the visitor
    x = -13.0
    while x <= 13.0:
        block(area, T["walnut"], (x - 0.09, x + 0.09), (0.0, 5.4), (Z - 0.24, Z - 0.04), kind="furnish", bevel=0.04)
        x += 0.55
    block(area, T["champagne"], (-13.4, 13.4), (5.36, 5.42), (Z - 0.3, Z - 0.04))
    strip(area, WARM, 3.0, (-13.4, 13.4), (5.42, 5.5), (Z - 0.2, Z - 0.12), 0.2, "-z", 0.6)

    # the feature wall over the Martian arch carries the name, in a champagne frame
    f = P["feature"]
    lo, hi = f["y"]
    quad("upper", "shell", T["marble_black"], [(-11.4, lo, -17.5), (11.4, lo, -17.5), (11.4, hi, -17.5), (-11.4, hi, -17.5)], 6.4)
    block("upper", T["marble_cream"], (-11.7, 11.7), (lo - 0.2, lo), (-17.62, -17.28), kind="furnish", bevel=0.015)
    block("upper", T["champagne"], (-11.75, 11.75), (lo - 0.03, lo + 0.03), (-17.62, -17.25))
    block("upper", T["marble_cream"], (-11.7, 11.7), (hi, hi + 0.14), (-17.62, -17.28), kind="furnish", bevel=0.015)
    for s in (-1, 1):
        block("upper", T["champagne"], tuple(sorted((s * 11.4, s * 11.52))), (lo, hi), (-17.6, -17.32))
        for k in range(3):
            xx = s * (7.9 + k * 1.15)
            block("upper", T["champagne"], (xx - 0.012, xx + 0.012), (lo + 0.4, hi - 0.4), (-17.5, -17.46))
    strip("upper", CHAMPAGNE, 3.0, (-11.2, 11.2), (lo - 0.215, lo - 0.2), (-17.34, -17.3), 0.18, "-y", 0.7)
    name = f["name"]
    text_mesh("upper", "metal", T["champagne"], "AimPlify", "700", name["size"], (0, name["y"], -17.46), extrude=0.09, bevel=0.012, name="brand")
    text_mesh("upper", "glow", glow_mat(CREAM, 2.1), "AimPlify", "700", name["size"], (0, name["y"], -17.355), name="brandface")
    area_light((0, 11.3, -15.6), (0, 7.4, -17.6), 9.0, 140, CREAM, size_y=0.5)

    for x, z in P["columns"]:
        column(x, z)
    for level in P["levels"]:
        balcony(level)
    back_walls()

    portal("atrium", "x", -X + 0.02, tuple(gal["z"]), tuple(gal["y"]), CYAN)
    portal("atrium", "z", -Z + 0.02, tuple(mar["x"]), tuple(mar["y"]), VIOLET)
    portal("upper", "x", X - 0.02, tuple(sys_["z"]), tuple(sys_["y"]), TEAL)
    portal("upper", "z", -Z + 0.02, tuple(gam["x"]), tuple(gam["y"]), STEEL)

    inlay()
    skylight()
    furnish_atrium()
    upper_lounges()


def furnish_atrium():
    area = "atrium"
    # by the way in: a curved sofa and two chairs round a marble table
    block(area, T["rug_ivory"], (5.8, 11.6), (0.0, 0.016), (11.6, 16.2), kind="furnish", tile=5.8)
    luxe.curved_sofa(this, area, 8.7, 13.1, 2.15, 0, 118, T["boucle"], T["velvet_emerald"])
    decor.lounge_chair(this, area, 6.5, 12.2, 62, T["velvet_emerald"])
    decor.lounge_chair(this, area, 10.95, 12.2, -62, T["velvet_emerald"])
    luxe.marble_table(this, area, 8.7, 13.3, 0.78)
    luxe.lamp(this, area, 12.4, 15.4)
    # two lounges deep in the atrium, under the back columns, looking in toward the chandelier
    for s, bearing, fabric, accent in ((-1, 228, "boucle", "velvet"), (1, 132, "leather_cream", "velvet_emerald")):
        cx, cz = s * 8.4, -9.8
        block(area, T["rug"], (cx - 2.9, cx + 2.9), (0.0, 0.016), (cz - 2.9, cz + 2.3), kind="furnish", tile=5.8)
        luxe.curved_sofa(this, area, cx, cz, 2.05, bearing, 128, T[fabric], T[accent])
        luxe.marble_table(this, area, cx, cz, 0.72)
        decor.lounge_chair(this, area, cx - s * 1.5, cz + 1.35, math.degrees(math.atan2(s * 1.5, -1.35)), T[accent])
        luxe.lamp(this, area, s * 12.9, -10.6)
        spot((cx, 5.4, cz + 0.4), (cx, 0.4, cz), 90, CREAM, 48)
    # works on plinths either side of the Martian arch
    for s in (-1, 1):
        luxe.sculpture(this, area, s * 5.6, -16.5, 0.0, "ribbon" if s < 0 else "rings", 1.0, 1.15)
        spot((s * 5.6, 5.4, -15.4), (s * 5.6, 1.4, -16.6), 70, CREAM, 30)

    # the concierge desk: a curved travertine counter with a lit onyx wall behind it
    concierge(area)

    # the package lounge: three low plinths, a sofa and lamps behind
    for i, (x, y, z) in enumerate(P["lounge"]["plinths"]):
        r = 0.72 + 0.08 * i
        lathe(area, T["marble_black"], (x, 0, z), [(0.0, 0.0), (r, 0.0), (r * 0.94, 0.5 + 0.14 * i), (0.0, 0.5 + 0.14 * i)], 56, "furnish", smooth=False, tile=3.0)
        ring(area, T["champagne"], (x, 0, z), r * 0.93, r * 0.98, 0.47 + 0.14 * i, 0.52 + 0.14 * i, 56)
        ring(area, T["champagne"], (x, 0, z), r * 1.14, r * 1.17, 0.002, 0.014, 64)
        glow_ring(area, [EMERALD, SAPPHIRE, CHAMPAGNE][i], 4.5, (x, 0, z), r * 1.04, r * 1.1, 0.004, 0.016, 56)
        spot((x - 0.6, 5.4, z), (x, 0.4, z), 120, CREAM, 36)
    decor.sofa(this, area, 12.4, 6.2, -90, 3.6, T["leather_cream"], T["velvet"])
    luxe.marble_table(this, area, 11.05, 6.2, 0.5, 0.4)
    luxe.lamp(this, area, 12.9, 9.0)
    luxe.lamp(this, area, 12.9, 3.2)
    decor.lounge_chair(this, area, 10.9, 0.5, -48, T["velvet"])

    # long marble troughs along the walls
    for x, z, f, wide in ((-3.4, 17.2, 0, 2.2), (3.4, 17.2, 0, 2.2), (-14.45, -13.8, 90, 1.3), (14.45, -13.8, 90, 1.3)):
        luxe.planter(this, area, x, z, 0.0, wide, 0.42, f)

    # planting in tall vessels
    for x, z, kind, tall in ((-13.2, 15.8, "palm", 3.9), (13.4, 12.2, "palm", 4.2), (-13.3, -12.0, "palm", 4.4), (13.3, -12.0, "palm", 4.4), (-8.3, -16.4, "fig", 2.7), (8.3, -16.4, "fig", 2.7), (-13.4, 4.9, "olive", 2.4), (13.4, -9.4, "fig", 2.8)):
        decor.tree(this, area, x, 0.0, z, tall, True, kind, T["black_metal"])
        area_light((x * 0.86, 3.6, z * 0.9), (x, 1.2, z), 0.5, 14, WARM)

    # a stair up the east side, marble treads on a lacquer carriage
    steps = 30
    for i in range(steps):
        z0 = 17.6 - (i + 1) * 0.3
        y = (i + 1) * (6.0 / steps)
        block(area, T["marble_cream"], (12.0, 14.8), (y - 0.09, y), (z0, z0 + 0.36), kind="furnish", bevel=0.01)
        strip(area, WARM, 1.8, (12.04, 14.76), (y - 0.105, y - 0.095), (z0 + 0.3, z0 + 0.33))
        tube(area, T["champagne"], (12.06, y, z0 + 0.2), 0.012, 1.02, sides=6, bevel=0.0)
    beam(area, T["ink"], (12.02, 0.0, 17.5), (12.02, 5.7, 8.6), 0.12, 0.5)
    beam(area, T["champagne"], (12.02, 1.22, 17.3), (12.02, 7.02, 8.6), 0.09, 0.06)


def concierge(area):
    cx, _, cz = P["concierge"]["desk"]
    face = math.radians(P["concierge"]["facing"])
    # the direction the desk faces, and along it
    fx, fz = math.sin(face), math.cos(face)
    sx, sz = fz, -fx

    def at(along, forward, y):
        bow = -0.11 * along * along
        return (cx + sx * along + fx * (forward + bow), y, cz + sz * along + fz * (forward + bow))

    parts = 18
    width = 4.8
    for i in range(parts):
        a = -width / 2 + width * i / parts
        b = a + width / parts
        for (f0, f1, y0, y1, mat) in ((0.24, 0.48, 0.0, 0.1, T["black_metal"]), (0.2, 0.5, 0.1, 1.0, T["marble_cream"]), (0.12, 0.56, 1.0, 1.03, T["champagne"]), (0.04, 0.64, 1.03, 1.09, T["marble_black"])):
            c = [at(a, f0, y0), at(b, f0, y0), at(b, f1, y0), at(a, f1, y0), at(a, f0, y1), at(b, f0, y1), at(b, f1, y1), at(a, f1, y1)]
            obj = mesh(area, "metal" if is_metal(mat) else "furnish", mat, c, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)])
            bm = bmesh.new()
            bm.from_mesh(obj.data)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            bm.to_mesh(obj.data)
            bm.free()
            if textured(mat):
                obj.data.uv_layers.new(name="UVMap")
                lib.tile_uv(obj, 2.4)
        beam(area, glow_mat(CHAMPAGNE, 3.4), at(a, 0.52, 0.12), at(b, 0.52, 0.12), 0.02, 0.03, "glow")
        if i % 2 == 0:
            tube(area, T["champagne"], at(a, 0.515, 0.16), 0.012, 0.8, sides=6, bevel=0.0)
    # the wall of lit onyx behind, in a walnut surround
    for i in range(5):
        a = -2.7 + i * 1.08
        quad(area, "glow", T["onyx"], [at(a, -1.5, 0.35), at(a + 1.02, -1.5, 0.35), at(a + 1.02, -1.5, 3.5), at(a, -1.5, 3.5)], 3.2)
        beam(area, T["champagne"], at(a - 0.03, -1.46, 0.3), at(a - 0.03, -1.46, 3.55), 0.05, 0.05)
    beam(area, T["champagne"], at(-2.75, -1.46, 3.58), at(2.7, -1.46, 3.58), 0.1, 0.1)
    beam(area, T["champagne"], at(2.7, -1.46, 0.3), at(2.7, -1.46, 3.55), 0.05, 0.05)
    beam(area, T["walnut"], at(-3.0, -1.58, 1.9), at(2.95, -1.58, 1.9), 0.06, 3.9, "furnish")
    area_light(at(0, -1.3, 2.0), at(0, 1.0, 1.0), 3.6, 70, AMBER, size_y=2.4)
    # on the desk: a lamp, a slim screen, books
    lamp = at(-1.55, 0.3, 1.09)
    tube(area, T["champagne"], lamp, 0.12, 0.025)
    tube(area, T["champagne"], (lamp[0], 1.11, lamp[2]), 0.012, 0.34, sides=8, bevel=0.0)
    tube(area, glow_mat(AMBER, 4.5), (lamp[0], 1.44, lamp[2]), 0.19, 0.15, 0.12, kind="glow", sides=24, bevel=0.0)
    lamp_point((lamp[0], 1.4, lamp[2]), 18, AMBER)
    screen = at(0.7, 0.2, 1.09)
    block(area, T["black_metal"], (screen[0] - 0.3, screen[0] + 0.3), (1.14, 1.52), (screen[2] - 0.012, screen[2] + 0.012), turn=P["concierge"]["facing"])
    tube(area, T["champagne"], screen, 0.08, 0.06)
    decor.styling(this, area, *at(1.65, 0.28, 1.09))
    for along in (-0.9, 1.0):
        chair = at(along, 2.0, 0.0)
        decor.lounge_chair(this, area, chair[0], chair[2], P["concierge"]["facing"] + 180, T["boucle"])
    spot((cx + fx * 2.5, 5.4, cz + fz * 2.5), (cx, 0.8, cz), 130, CREAM, 44)
    for along in (-3.35, 3.35):
        p = at(along, -0.7, 0.0)
        decor.tree(this, area, p[0], 0.0, p[2], 2.2, True, "olive", T["black_metal"])


def coffee_table(area, x, z, r):
    tube(area, T["black_metal"], (x, 0.0, z), r * 0.42, 0.34, sides=32)
    lathe(area, T["lapis"], (x, 0.34, z), [(0.0, 0.0), (r, 0.0), (r, 0.07), (0.0, 0.07)], 48, "furnish", smooth=False, tile=2.0)
    ring(area, T["nickel"], (x, 0.34, z), r - 0.005, r + 0.015, 0.01, 0.06, 48)
    decor.styling(this, area, x - 0.15, 0.41, z)


def floor_lamp(area, x, z):
    tube(area, T["brass"], (x, 0.0, z), 0.2, 0.025)
    tube(area, T["brass"], (x, 0.02, z), 0.014, 1.55, sides=8, bevel=0.0)
    tube(area, glow_mat(AMBER, 3.6), (x, 1.56, z), 0.26, 0.3, 0.19, kind="glow", sides=28, bevel=0.0)
    lamp_point((x, 1.55, z), 26, AMBER, 0.16)


# ------------------------------------------------------------------------------------------------- gallery
def screen_frame(area, s, colour):
    """A black and champagne frame and a line of light for a screen the website draws."""
    cx, cy, cz = s["centre"]
    w, h = s["size"]
    facing = s["facing"]
    off = {"+x": (1, 0), "-x": (-1, 0), "+z": (0, 1), "-z": (0, -1)}[facing]

    def piece(mat, u0, u1, v0, v1, d0, d1, kind=None):
        if facing[1] == "x":
            block(area, mat, tuple(sorted((cx + off[0] * d0, cx + off[0] * d1))), (cy + v0, cy + v1), (cz + u0, cz + u1), kind=kind)
        else:
            block(area, mat, (cx + u0, cx + u1), (cy + v0, cy + v1), tuple(sorted((cz + off[1] * d0, cz + off[1] * d1))), kind=kind)

    hw, hh = w / 2, h / 2
    for u0, u1, v0, v1 in ((-hw - 0.09, -hw, -hh - 0.09, hh + 0.09), (hw, hw + 0.09, -hh - 0.09, hh + 0.09), (-hw, hw, hh, hh + 0.09), (-hw, hw, -hh - 0.09, -hh)):
        piece(T["black_metal"], u0, u1, v0, v1, -0.12, 0.08)
    for u0, u1, v0, v1 in ((-hw - 0.14, -hw - 0.09, -hh - 0.14, hh + 0.14), (hw + 0.09, hw + 0.14, -hh - 0.14, hh + 0.14), (-hw - 0.09, hw + 0.09, hh + 0.09, hh + 0.14), (-hw - 0.09, hw + 0.09, -hh - 0.14, -hh - 0.09)):
        piece(T["champagne"], u0, u1, v0, v1, -0.12, 0.095)
    piece(glow_mat(colour, 2.2), -hw - 0.17, hw + 0.17, -hh - 0.2, -hh - 0.17, -0.1, -0.04, "glow")
    piece(T["ink_deep"], -hw, hw, -hh, hh, -0.13, -0.06)


def gallery():
    area = "gallery"
    a = A[area]
    x0, x1 = a["x"][0], -15.0
    z0, z1 = a["z"]
    h = a["height"]
    gal = P["openings"]["gallery"]
    floor(area, T["cream_floor"], (x0, x1), (z0, z1), 0.0, 5.4)
    wall(area, T["trav"], "x", x0, (z0, z1), (0, h), 1)
    wall(area, T["trav"], "z", z0, (x0, x1), (0, h), 1)
    wall(area, T["trav"], "z", z1, (x0, x1), (0, h), -1)
    wall(area, T["trav"], "x", x1 - 0.42, (z0, z1), (0, h), -1, [(gal["z"][0], gal["z"][1], 0, gal["y"][1])])
    for z in gal["z"]:
        block(area, T["marble_cream"], (x1 - 0.42, x1), (0.0, gal["y"][1]), tuple(sorted((z, z + (0.3 if z > 0 else -0.3)))), kind="furnish")
    ceiling(area, T["pale"], (x0, x1), (z0, z1), h)
    # stepped coffers: champagne trim, a hidden warm line
    for cx in (-28.2, -21.2):
        for cz in (-6.4, 2.4):
            for half, drop in ((2.75, 0.14), (2.35, 0.09)):
                for lo, hi, zl, zh in ((cx - half, cx + half, cz - half, cz - half + 0.14), (cx - half, cx + half, cz + half - 0.14, cz + half), (cx - half, cx - half + 0.14, cz - half + 0.14, cz + half - 0.14), (cx + half - 0.14, cx + half, cz - half + 0.14, cz + half - 0.14)):
                    block(area, T["champagne"] if half > 2.5 else T["pale"], (lo, hi), (h - drop, h), (zl, zh), kind=None if half > 2.5 else "furnish")
            strip(area, CREAM, 2.6, (cx - 2.1, cx + 2.1), (h - 0.03, h - 0.01), (cz - 2.14, cz - 2.0), 0.16, "-y", 0.5)
            strip(area, CREAM, 2.6, (cx - 2.1, cx + 2.1), (h - 0.03, h - 0.01), (cz + 2.0, cz + 2.14), 0.16, "-y", 0.5)
            ring(area, T["champagne"], (cx, h, cz), 0.5, 0.62, -0.05, 0.0, 40)
            glow_ring(area, "#ffe6c2", 4.0, (cx, h, cz), 0.0, 0.5, -0.03, -0.02, 40)
            area_light((cx, h - 0.1, cz), (cx, 0, cz), 3.6, 80, CREAM)
    for s in P["gallery"]["screens"]:
        screen_frame(area, s, CYAN)
        cx, cy, cz = s["centre"]
        dx, dz = {"+x": (1.8, 0), "-x": (-1.8, 0), "+z": (0, 1.8), "-z": (0, -1.8)}[s["facing"]]
        spot((cx + dx, h - 0.15, cz + dz), (cx, cy - 1.0, cz), 50, "#dff2ff", 80)
    # reeded walnut between the screens, a champagne dado and cyan lines at the foot of the walls
    for z, dz in ((z0, 1), (z1, -1)):
        for xc in (-31.4, -24.5, -17.4):
            block(area, T["walnut"], (xc - 0.72, xc + 0.72), (0.0, h - 0.2), tuple(sorted((z, z + dz * 0.06))), kind="furnish")
            for i in range(6):
                x = xc - 0.55 + i * 0.22
                tube(area, T["walnut"], (x, 0.0, z + dz * 0.1), 0.08, h - 0.2, kind="furnish", sides=10, bevel=0.0)
            for s in (-1, 1):
                block(area, T["champagne"], (xc + s * 0.74 - 0.015, xc + s * 0.74 + 0.015), (0.0, h - 0.2), tuple(sorted((z, z + dz * 0.12))))
        block(area, T["champagne"], (x0, x1 - 0.42), (h - 0.24, h - 0.18), tuple(sorted((z, z + dz * 0.2))))
    block(area, T["champagne"], (x0, x0 + 0.2), (h - 0.24, h - 0.18), (z0, z1))
    strip(area, CYAN, 2.2, (x0 + 0.02, x0 + 0.05), (0.04, 0.09), (z0 + 0.2, z1 - 0.2), 0.14, "+x", 0.4)
    for z, face in ((z0 + 0.02, "+z"), (z1 - 0.05, "-z")):
        strip(area, CYAN, 2.2, (x0 + 0.2, x1 - 0.6), (0.04, 0.09), (z, z + 0.03), 0.14, face, 0.4)
    block(area, T["rug_ivory"], (-28.0, -20.4), (0.0, 0.016), (-4.6, 0.6), kind="furnish", tile=7.6)
    for zc in (-4.0, 0.0):
        decor.cushion(this, area, T["leather_cream"], (-24.2, 0.42, zc), (1.0, 0.2, 2.2), (0.3, 0.25))
        block(area, T["champagne"], (-24.55, -23.85), (0.0, 0.32), (zc - 0.9, zc + 0.9), bevel=0.01)
    luxe.marble_table(this, area, -24.2, -2.0, 0.46, 0.4)
    for x, z in ((-31.8, 6.3), (-31.8, -10.3), (-16.4, 5.4), (-16.4, -9.4)):
        decor.tree(this, area, x, 0.0, z, 2.3, True, "fig", T["black_metal"])
    for z, f in ((z0 + 0.5, 0), (z1 - 0.5, 180)):
        luxe.sculpture(this, area, -17.4, z, 0.0, "rings" if f == 0 else "ribbon", 0.9, 0.8, T["marble_black"])


# ------------------------------------------------------------------------------------------------- martian
def passage():
    """The way to Martian: black marble, champagne ribs, violet light between them."""
    area = "passage"
    z0, z1 = A[area]["z"]
    h = A[area]["height"]
    floor(area, T["night"], (-3.6, 3.6), (z0, z1), 0.0, 9.0)
    for x, f in ((-3.6, 1), (3.6, -1)):
        wall(area, T["marble_black"], "x", x, (z0, z1), (0, h), f)
        for z in (-18.65, -19.4, -20.15):
            strip(area, VIOLET, 3.2, tuple(sorted((x + f * 0.0, x + f * 0.05))), (0.2, h - 0.5), (z - 0.03, z + 0.03), 0.2, "+x" if f > 0 else "-x", 0.45)
        for z in (-19.02, -19.78, -20.5):
            block(area, T["champagne"], tuple(sorted((x, x + f * 0.2))), (0.0, h - 0.18), (z - 0.05, z + 0.05), bevel=0.008)
        beam(area, T["champagne"], (x + f * 0.9, 0.008, z0), (x + f * 0.9, 0.008, z1), 0.04, 0.008)
    ceiling(area, T["ink_deep"], (-3.6, 3.6), (z0, z1), h)
    for z in (-19.02, -19.78, -20.5):
        block(area, T["champagne"], (-3.6, 3.6), (h - 0.18, h - 0.06), (z - 0.05, z + 0.05), bevel=0.008)


def arc(centre, r, a):
    return (centre[0] + r * math.sin(a), centre[1] + r * math.cos(a))


def rotunda():
    area = "rotunda"
    R = P["rotunda"]
    cx, cz = R["centre"]
    r = R["radius"]
    h = A[area]["height"]
    lathe(area, T["night"], (cx, 0, cz), [(r + 0.02, 0.0), (0.0, 0.0)], 96, "floor", smooth=False, tile=9.0)
    n = 56
    door = math.asin(3.6 / r)
    for i in range(n):
        a0 = 2 * math.pi * i / n
        a1 = 2 * math.pi * (i + 1) / n
        mid = (a0 + a1) / 2
        open_here = abs(math.atan2(math.sin(mid), math.cos(mid))) < door + 0.04
        p0, p1 = arc((cx, cz), r, a0), arc((cx, cz), r, a1)
        lo = 5.1 if open_here else 0.0
        quad(area, "shell", T["ink_deep"], [(p0[0], lo, p0[1]), (p1[0], lo, p1[1]), (p1[0], 8.4, p1[1]), (p0[0], 8.4, p0[1])], 3.0)
        if not open_here:
            q = arc((cx, cz), r - 0.28, a0)
            beam(area, T["ink"], (q[0], 0.0, q[1]), (q[0], 8.3, q[1]), 0.2, 0.2)
            if i % 2 == 0:
                s = arc((cx, cz), r - 0.12, mid)
                tube(area, glow_mat(VIOLET, 3.2), (s[0], 0.35, s[1]), 0.028, 7.4, kind="glow", sides=6, bevel=0.0)
    for y, rr, colour, strength in ((0.06, r - 0.55, VIOLET, 3.0), (8.36, r - 0.5, "#c9b8ff", 2.6)):
        glow_ring(area, colour, strength, (cx, 0, cz), rr - 0.05, rr, y, y + 0.03)
    # a dome of stepped rings with light under each step
    for k, (outer, inner, y) in enumerate(((r, 7.7, 8.4), (7.7, 5.8, 9.2), (5.8, 3.9, 9.9), (3.9, 2.2, 10.5))):
        ring(area, T["ink"], (cx, 0, cz), inner, outer + 0.02, y, y + 0.18, 72, "shell")
        glow_ring(area, VIOLET if k % 2 == 0 else "#7f9dff", 2.6, (cx, 0, cz), inner - 0.02, inner + 0.08, y - 0.02, y)
        lathe(area, T["ink_deep"], (cx, 0, cz), [(inner, y), (inner, y + 0.85)], 72, "shell", smooth=False)
    glow_ring(area, "#d8ccff", 2.0, (cx, 0, cz), 0.0, 2.2, 11.0, 11.03)
    area_light((cx, 10.4, cz), (cx, 0, cz), 4.0, 190, "#b8a4ff")
    for a in range(6):
        p = arc((cx, cz), r - 2.2, a * 1.047 + 0.52)
        w = arc((cx, cz), r, a * 1.047 + 0.52)
        area_light((p[0], 0.2, p[1]), (w[0], 4.0, w[1]), 1.6, 18, "#8c6bff", size_y=0.3)
    # floor inlays and the stage Martian floats over
    for rr in (3.5, 5.2, 7.0):
        ring(area, T["nickel"], (cx, 0, cz), rr, rr + 0.04, 0.002, 0.012, 96)
    glow_ring(area, VIOLET, 1.8, (cx, 0, cz), 4.3, 4.34, 0.003, 0.012, 96)
    s = R["stage"]
    for k, (rr, y0, y1) in enumerate(((s, 0.0, 0.22), (s * 0.76, 0.22, 0.46), (s * 0.5, 0.46, 0.7))):
        lathe(area, T["lapis"], (cx, 0, cz), [(0.0, y0), (rr, y0), (rr, y1), (0.0, y1)], 72, "furnish", smooth=False, tile=3.0)
        ring(area, T["nickel"], (cx, 0, cz), rr - 0.02, rr + 0.02, y1 - 0.02, y1 + 0.015, 72)
        glow_ring(area, VIOLET if k != 1 else "#6fd8ff", 4.0, (cx, 0, cz), rr + 0.015, rr + 0.045, y0 + 0.02, y0 + 0.05)
    glow_ring(area, "#bda8ff", 3.0, (cx, 0, cz), 0.0, 0.7, 0.7, 0.712)
    for a in (0.0, 2.1, 4.2):
        p = arc((cx, cz), 3.2, a + 0.5)
        spot((p[0], 8.0, p[1]), (cx, 1.6, cz), 150, "#d9d0ff", 36)
    spot((cx, 5.5, cz + 5.5), (cx, 2.4, cz), 130, "#9fe6ff", 34)
    for a in (-2.45, -1.55, 1.55, 2.45):
        p = arc((cx, cz), r - 1.9, a)
        decor.lounge_chair(this, area, p[0], p[1], math.degrees(a) + 180, T["velvet_violet"])


# ------------------------------------------------------------------------------------------------- systems
def systems():
    area = "systems"
    a = A[area]
    x0, x1 = 15.0, a["x"][1]
    z0, z1 = a["z"]
    y0, y1 = a["floor"], a["height"]
    op = P["openings"]["systems"]
    floor(area, T["night"], (x0, x1), (z0, z1), y0, 9.0)
    wall(area, T["graphite"], "x", x1, (z0, z1), (y0, y1), -1)
    wall(area, T["graphite"], "z", z0, (x0, x1), (y0, y1), 1)
    wall(area, T["graphite"], "z", z1, (x0, x1), (y0, y1), -1)
    wall(area, T["graphite"], "x", x0 + 0.42, (z0, z1), (y0, y1), 1, [(op["z"][0], op["z"][1], y0, op["y"][1])])
    for z in op["z"]:
        block(area, T["marble_cream"], (x0, x0 + 0.42), (y0, op["y"][1]), tuple(sorted((z, z + (0.3 if z > 0 else -0.3)))), kind="furnish")
    ceiling(area, T["ink_deep"], (x0, x1), (z0, z1), y1)
    # slats with small lights along both long walls, like racks behind a screen
    random.seed(9)
    for z, dz in ((z0, 1), (z1, -1)):
        x = x0 + 1.4
        while x < x1 - 1.0:
            block(area, T["black_metal"], (x, x + 0.16), (y0, y1 - 0.5), tuple(sorted((z, z + dz * 0.42))))
            for k in range(7):
                y = y0 + 0.5 + k * 0.62 + random.random() * 0.2
                strip(area, TEAL if random.random() > 0.35 else CYAN, 3.0, (x + 0.05, x + 0.11), (y, y + 0.04), tuple(sorted((z + dz * 0.42, z + dz * 0.428))))
            x += 0.7
        for y in (y0 + 0.05, y1 - 0.45):
            strip(area, TEAL, 2.6, (x0 + 0.8, x1 - 0.4), (y, y + 0.04), tuple(sorted((z + dz * 0.45, z + dz * 0.48))), 0.18, "+z" if dz > 0 else "-z", 0.5)
        block(area, T["champagne"], (x0 + 0.8, x1 - 0.4), (y0 + 3.3, y0 + 3.34), tuple(sorted((z + dz * 0.42, z + dz * 0.47))))
    # ceiling grid
    for k in range(7):
        x = x0 + 1.8 + k * 2.35
        block(area, T["black_metal"], (x - 0.06, x + 0.06), (y1 - 0.22, y1), (z0, z1))
        if k % 2 == 0:
            strip(area, "#cdefff", 2.4, (x + 0.5, x + 0.62), (y1 - 0.03, y1 - 0.01), (z0 + 1.2, z1 - 1.2), 0.14, "-y", 0.45)
            area_light((x + 0.56, y1 - 0.2, -2), (x + 0.56, y0, -2), 0.5, 130, "#cdefff", size_y=9.0)
    table = P["systems"]["table"]
    tx0, tx1 = table["x"]
    tz0, tz1 = table["z"]
    top = table["top"]
    block(area, T["black_metal"], (tx0 + 0.8, tx1 - 0.8), (y0, top - 0.14), (tz0 + 0.9, tz1 - 0.9), bevel=0.02)
    block(area, T["marble_black"], (tx0, tx1), (top - 0.14, top - 0.02), (tz0, tz1), kind="furnish", bevel=0.03)
    for lo, hi, zl, zh in ((tx0, tx1, tz0 - 0.03, tz0), (tx0, tx1, tz1, tz1 + 0.03), (tx0 - 0.03, tx0, tz0, tz1), (tx1, tx1 + 0.03, tz0, tz1)):
        strip(area, TEAL, 3.4, (lo, hi), (top - 0.1, top - 0.07), (zl, zh))
        block(area, T["champagne"], (lo, hi), (top - 0.05, top - 0.02), (zl, zh))
    strip(area, TEAL, 2.0, (tx0 + 0.82, tx1 - 0.82), (y0 + 0.01, y0 + 0.04), (tz0 + 0.87, tz0 + 0.9), 0.2, "-z", 0.5)
    for x in (tx0 + 1.4, (tx0 + tx1) / 2, tx1 - 1.4):
        decor.lounge_chair(this, area, x, tz0 - 1.0, 0, T["leather_black"], y0)
        decor.lounge_chair(this, area, x, tz1 + 1.0, 180, T["leather_black"], y0)
        spot((x, y1 - 0.2, -2), (x, top, -2), 150, "#d8f6ff", 50)
    # a cool wash up the far wall, and along the feet of the racks
    area_light((x1 - 2.4, y0 + 0.2, -2), (x1, y0 + 3.5, -2), 0.4, 70, "#80e8e0", size_y=10.0)
    for z in (z0 + 1.6, z1 - 1.6):
        area_light((24.0, y0 + 0.15, z), (24.0, y0 + 3.0, z - 1.6 if z < -2 else z + 1.6), 12.0, 44, "#4fc9d8", size_y=0.3)
    s = P["systems"]["screen"]
    screen_frame(area, {"centre": s["centre"], "size": s["size"], "facing": "-x"}, TEAL)
    for x, z in ((31.8, 5.6), (31.8, -9.6), (17.2, 5.4), (17.2, -9.4)):
        decor.tree(this, area, x, y0, z, 2.2, True, "olive", T["black_metal"])
        area_light((x - 0.8, y0 + 3.4, z * 0.88), (x, y0 + 1.0, z), 0.4, 16, WARM)


# ------------------------------------------------------------------------------------------------- games
def games():
    area = "games"
    a = A[area]
    x0, x1 = a["x"]
    z0, z1 = a["z"][0], -18.0
    y0, y1 = a["floor"], a["height"]
    op = P["openings"]["games"]
    floor(area, T["stage"], (x0, x1), (z0, z1), y0, 6.0)
    wall(area, T["ink_deep"], "z", z0, (x0, x1), (y0, y1), 1)
    wall(area, T["graphite"], "x", x0, (z0, z1), (y0, y1), 1)
    wall(area, T["graphite"], "x", x1, (z0, z1), (y0, y1), -1)
    wall(area, T["graphite"], "z", z1 - 0.42, (x0, x1), (y0, y1), -1, [(op["x"][0], op["x"][1], y0, op["y"][1])])
    ceiling(area, T["stage"], (x0, x1), (z0, z1), y1)
    for x in op["x"]:
        block(area, T["black_metal"], tuple(sorted((x, x + (0.3 if x > 0 else -0.3)))), (y0, op["y"][1]), (z1 - 0.42, z1))
    # angled ribs stepping toward the stage, edged by turns in steel blue and amber light
    for k, z in enumerate((-22.4, -25.8, -29.2, -32.6)):
        inset = 0.5 + 0.28 * k
        colour = STEEL if k % 2 == 0 else "#ffab55"
        for s in (-1, 1):
            foot = (s * (12 - inset), y0, z)
            head = (s * (12 - inset - 1.8), y1 - 0.5 - 0.2 * k, z)
            beam(area, T["stage"], foot, head, 0.5, 0.5, "furnish")
            beam(area, glow_mat(colour, 4.4), (foot[0] - s * 0.3, y0 + 0.05, z + 0.2), (head[0] - s * 0.3, head[1] - 0.05, z + 0.2), 0.05, 0.05, "glow")
        beam(area, T["stage"], (-12 + inset + 1.8, y1 - 0.5 - 0.2 * k, z), (12 - inset - 1.8, y1 - 0.5 - 0.2 * k, z), 0.4, 0.4, "furnish")
        beam(area, glow_mat(colour, 3.4), (-12 + inset + 2.0, y1 - 0.74 - 0.2 * k, z + 0.1), (12 - inset - 2.0, y1 - 0.74 - 0.2 * k, z + 0.1), 0.05, 0.04, "glow")
    st = P["games"]["stage"]
    sz0, sz1 = st["z"]
    top = st["top"]
    block(area, T["stage"], (x0 + 0.6, x1 - 0.6), (y0, top), (sz0, sz1), kind="furnish", bevel=0.04)
    strip(area, "#ffab55", 5.0, (x0 + 0.62, x1 - 0.62), (top - 0.14, top - 0.09), (sz1, sz1 + 0.03), 0.3, "+z", 0.7)
    strip(area, STEEL, 3.0, (x0 + 0.62, x1 - 0.62), (y0 + 0.03, y0 + 0.07), (sz1 + 0.5, sz1 + 0.54))
    # lines in the floor running to the stage
    for x in (-6.4, -3.2, 3.2, 6.4):
        beam(area, glow_mat(STEEL, 2.4), (x * 0.45, y0 + 0.01, sz1 + 0.6), (x, y0 + 0.01, z1 - 0.8), 0.035, 0.012, "glow")
    # vertical slots of light on the back wall
    for i in range(-9, 10):
        x = i * 1.15
        h = 2.0 + 4.6 * math.exp(-((x / 6.5) ** 2))
        strip(area, "#5f8fc4" if i % 3 else "#ffab55", 1.5, (x - 0.035, x + 0.035), (top + 0.1, min(y1 - 0.4, top + h)), (z0 + 0.02, z0 + 0.05))
    for x in (-7.5, -2.5, 2.5, 7.5):
        tube(area, T["black_metal"], (x, y1 - 0.75, -30.6), 0.22, 0.45, 0.16)
        spot((x, y1 - 0.8, -30.6), (x * 0.45, top, -35.8), 240, "#c4dcff" if abs(x) > 4 else "#fff0e0", 30, 0.6)
    area_light((0, top + 0.1, -33.4), (0, top + 2.2, -36.6), 13.0, 70, "#ffab55", size_y=0.4)
    area_light((0, y1 - 0.4, -25.0), (0, y0, -25.0), 8.0, 60, "#7d93b8", size_y=6.0)
    for x in (-8.4, 8.4):
        for z in (-23.8, -27.4):
            decor.lounge_chair(this, area, x, z, 180 - (18 if x > 0 else -18), T["velvet_steel"], y0)
    # the title, one letter at a time so the website can raise them
    t = P["games"]["title"]
    letters = "FRONTLINE"
    # each letter's width is measured so the word sets as the typeface intends
    widths = []
    for ch in letters:
        probe = text_mesh(area, "probe", T["black_metal"], ch, "800", t["size"], (0, 0, 0))
        xs = [v.co.x for v in probe.data.vertices]
        widths.append((min(xs), max(xs)))
        bpy.data.objects.remove(probe)
    gap = t["size"] * 0.1
    total = sum(b - a for a, b in widths) + gap * (len(letters) - 1)
    at = -total / 2
    for i, ch in enumerate(letters):
        lo, hi = widths[i]
        cx = at + (hi - lo) / 2
        shift = cx - (lo + hi) / 2
        text_mesh(area, f"letter{i}", T["black_metal"], ch, "800", t["size"], (shift, t["y"], t["z"]), extrude=0.17, bevel=0.02, name=f"letter{i}")
        text_mesh(area, f"face{i}", glow_mat("#ffe4c4", 1.7), ch, "800", t["size"], (shift, t["y"], t["z"] + 0.196), name=f"face{i}")
        at += (hi - lo) + gap
    print("TITLE width", round(total, 2))


# ------------------------------------------------------------------------------------------------- make
def inlay():
    """The floor under the chandelier: champagne rings and rays round a black marble dais with a bronze work on it."""
    area = "atrium"
    cx, cz = P["sculpture"]["centre"]
    for r0, r1 in ((4.35, 4.42), (4.7, 4.92), (5.2, 5.24), (7.1, 7.14)):
        ring(area, T["champagne"], (cx, 0, cz), r0, r1, 0.002, 0.012, 128)
    for k in range(24):
        a = 2 * math.pi * k / 24
        long = 7.1 if k % 3 == 0 else 6.2
        beam(area, T["champagne"], (cx + 5.24 * math.cos(a), 0.006, cz + 5.24 * math.sin(a)), (cx + long * math.cos(a), 0.006, cz + long * math.sin(a)), 0.05 if k % 3 == 0 else 0.025, 0.008)
    glow_ring(area, CHAMPAGNE, 2.4, (cx, 0, cz), 4.55, 4.58, 0.003, 0.012, 128)
    lathe(area, T["marble_black"], (cx, 0, cz), [(0.0, 0.0), (3.6, 0.0), (3.5, 0.22), (0.0, 0.22)], 96, "furnish", smooth=False, tile=6.0)
    ring(area, T["champagne"], (cx, 0, cz), 3.46, 3.62, 0.18, 0.25, 96)
    glow_ring(area, CREAM, 3.0, (cx, 0, cz), 3.3, 3.36, 0.22, 0.232, 96)
    lathe(area, T["marble_cream"], (cx, 0.22, cz), [(0.0, 0.0), (1.25, 0.0), (1.18, 0.16), (0.0, 0.16)], 64, "furnish", smooth=False, tile=2.4)
    glow_ring(area, MINT, 2.6, (cx, 0, cz), 1.27, 1.31, 0.23, 0.245, 64)
    lathe(area, T["champagne"], (cx, 0.38, cz), [(0.0, 0.0), (0.8, 0.0), (0.46, 0.14), (0.17, 0.7), (0.045, 2.1), (0.0, 2.15)], 56)
    luxe.torus(this, area, T["champagne"], (cx, 1.5, cz), 1.35, 0.04, 22, 15, 96, 10)
    luxe.torus(this, area, T["bronze"], (cx, 1.75, cz), 1.0, 0.035, -38, 70, 80, 10)
    luxe.torus(this, area, T["champagne"], (cx, 2.0, cz), 0.62, 0.028, 54, -35, 64, 8)
    area_light((cx, 11.0, cz), (cx, 0, cz), 5.0, 240, CREAM)


def skylight():
    """A stepped ivory cornice, a bronze lattice over a deep blue night, and the champagne rose the chandelier hangs from."""
    X, Z, ceil = 15.0, 18.0, P["ceiling"]
    ceiling("upper", T["ink_deep"], (-X, X), (-Z, Z), ceil + 0.35)
    for i in range(-5, 6):
        x = i * 2.6
        block("upper", T["bronze"], (x - 0.06, x + 0.06), (ceil - 0.18, ceil), (-14.4, 14.4))
    for k in range(-5, 6):
        z = k * 2.8
        block("upper", T["bronze"], (-13.0, 13.0), (ceil - 0.16, ceil - 0.04), (z - 0.05, z + 0.05))
    for i in range(-5, 5):
        for k in range(-5, 5):
            x, z = i * 2.6 + 1.3, k * 2.8 + 1.4
            strip("upper", "#28408c", 0.55, (x - 1.16, x + 1.16), (ceil + 0.02, ceil + 0.04), (z - 1.25, z + 1.25))
    for depth, y0, y1 in ((1.7, ceil - 0.2, ceil + 0.05), (1.05, ceil - 0.42, ceil - 0.2), (0.5, ceil - 0.62, ceil - 0.42)):
        for s in (-1, 1):
            block("upper", T["pale"], tuple(sorted((s * X, s * (X - depth)))), (y0, y1), (-Z, Z), kind="furnish", bevel=0.02)
            block("upper", T["champagne"], tuple(sorted((s * (X - depth), s * (X - depth - 0.05)))), (y0, y0 + 0.05), (-Z + depth, Z - depth))
            block("upper", T["pale"], (-X + depth, X - depth), (y0, y1), tuple(sorted((s * Z, s * (Z - depth)))), kind="furnish", bevel=0.02)
            block("upper", T["champagne"], (-X + depth, X - depth), (y0, y0 + 0.05), tuple(sorted((s * (Z - depth), s * (Z - depth - 0.05)))))
    for s in (-1, 1):
        strip("upper", CREAM, 3.6, tuple(sorted((s * 13.12, s * 12.96))), (ceil - 0.12, ceil - 0.08), (-14.4, 14.4), 0.2, "-y", 0.8)
    cx, cz = P["sculpture"]["centre"]
    ring("upper", T["black_metal"], (cx, 0, cz), 0.0, 2.0, ceil - 0.34, ceil - 0.22, 80)
    for r, t, y in ((4.7, 0.1, ceil - 0.3), (3.2, 0.07, ceil - 0.36), (2.05, 0.09, ceil - 0.4), (0.9, 0.08, ceil - 0.46)):
        luxe.torus(this, "upper", T["champagne"], (cx, y, cz), r, t, 0, 0, 96, 8)
    for k in range(8):
        a = math.pi * k / 4
        beam("upper", T["champagne"], (cx + 0.9 * math.cos(a), ceil - 0.3, cz + 0.9 * math.sin(a)), (cx + 4.7 * math.cos(a), ceil - 0.3, cz + 4.7 * math.sin(a)), 0.07, 0.06)
    glow_ring("upper", "#ffe6c2", 4.0, (cx, 0, cz), 2.5, 2.62, ceil - 0.24, ceil - 0.23, 80)
    area_light((0, ceil - 0.8, -2), (0, 0, -2), 17.0, 620, "#b9c6f2", size_y=22.0)
    area_light((0, 24.4, -2), (0, 10, -2), 7.0, 320, "#ffe0b8")
    # the chandelier's own light, falling on the balconies around it
    for y, power, colour in ((22.0, 160, "#ffe7c6"), (18.0, 210, "#ffe2ba"), (14.2, 150, "#d9ffe9")):
        lamp_point((cx, y, cz), power, colour, 2.2)
    area_light((0, 16.5, 8.0), (0, 2, -8), 6.0, 180, WARM)


def upper_lounges():
    """Sitting rooms along the upper floors, the planting between them and the works set out to be seen across the void."""
    area = "upper"
    for level in P["levels"]:
        for x, z, kind in ((-13.6, -13.4, "fig"), (13.6, 13.6, "fig"), (-13.6, 13.6, "palm"), (13.6, -13.4, "fig")):
            if level == 6 and x > 0 and z < 0:
                continue
            decor.tree(this, area, x, level, z, 2.0, True, kind, T["black_metal"])
    for x, z, f, y, fabric, accent, side, chairs in (
        (-14.3, 3.4, 90, 6.0, "boucle", "velvet", 1, False),
        (-14.3, -7.4, 90, 6.0, "leather_cream", "velvet_emerald", -1, True),
        (14.3, 9.6, 270, 6.0, "boucle", "velvet_violet", 1, False),
        (-14.3, 1.2, 90, 12.0, "boucle", "velvet_emerald", 1, True),
        (-14.3, -8.2, 90, 12.0, "velvet_violet", "boucle", -1, False),
        (14.3, -7.6, 270, 12.0, "leather_cream", "velvet", 1, True),
        (14.3, 5.2, 270, 12.0, "boucle", "velvet_emerald", -1, False),
        (0.0, 17.3, 180, 12.0, "boucle", "velvet", 1, True),
        (-14.3, -4.6, 90, 18.0, "leather_cream", "velvet", 1, False),
        (14.3, 6.6, 270, 18.0, "boucle", "velvet_violet", -1, False),
        (14.3, -7.0, 270, 18.0, "velvet", "boucle", 1, False),
        (0.0, 17.3, 180, 18.0, "leather_cream", "velvet_emerald", -1, False),
    ):
        luxe.lounge(this, area, x, z, f, y, fabric, accent, 3.0, side, chairs)
    for x, y, z, kind in ((-7.2, 12.0, -16.4, "rings"), (7.2, 12.0, -16.4, "ribbon"), (-7.4, 18.0, -16.4, "stones"), (0.0, 18.0, -16.4, "ribbon"), (7.4, 18.0, -16.4, "rings"), (-12.5, 12.0, -14.6, "stones"), (12.5, 18.0, 0.8, "vase"), (-12.5, 18.0, 8.6, "ribbon"), (12.5, 6.0, 6.6, "rings")):
        luxe.sculpture(this, area, x, z, y, kind, 0.85, 1.0, T["marble_cream"])
    for x, y, z in ((11.95, 12.0, 11.0), (-11.95, 6.0, 12.0), (11.95, 18.0, -3.0), (-11.95, 18.0, 2.6), (11.95, 6.0, 14.4), (-11.95, 12.0, -3.6)):
        luxe.planter(this, area, x, z, y, 1.6, 0.34, 90)


def suite():
    """The consultation suite: a private room of black marble and walnut where the three monthly packages are presented,
    each in its own bay with its own colour of light."""
    area = "suite"
    a = A[area]
    x0, x1 = a["x"]
    z0, z1 = a["z"]
    h = a["height"]
    shows = P["suite"]["displays"]
    floor(area, T["night"], (x0, x1), (z0, z1), 0.0, 8.0)
    wall(area, T["marble_black"], "z", z1, (x0, x1), (0, h), -1, tile=6.4)
    wall(area, T["walnut"], "z", z0, (x0, x1), (0, h), 1, tile=3.0)
    wall(area, T["trav"], "x", x0, (z0, z1), (0, h), 1)
    wall(area, T["trav"], "x", x1, (z0, z1), (0, h), -1)
    ceiling(area, T["pale"], (x0, x1), (z0, z1), h)
    # the presentation wall: a champagne frame round each display, a line of the package's colour, a marble console below
    for i, show in enumerate(shows):
        cx, cy, cz = show["centre"]
        w, ht = show["size"]
        colour = [EMERALD, SAPPHIRE, CHAMPAGNE][i]
        screen_frame(area, {"centre": show["centre"], "size": show["size"], "facing": "-z"}, colour)
        for s in (-1, 1):
            edge = cx + s * (w / 2 + 0.46)
            block(area, T["champagne"], (edge - 0.035, edge + 0.035), (0.0, h - 0.5), (z1 - 0.1, z1))
            strip(area, colour, 3.4, (edge + s * 0.06 - 0.012, edge + s * 0.06 + 0.012), (0.35, h - 0.8), (z1 - 0.05, z1 - 0.02), 0.2, "-z", 0.5)
        block(area, T["marble_cream"], (cx - 1.7, cx + 1.7), (0.5, 0.62), (z1 - 0.62, z1 - 0.04), kind="furnish", bevel=0.012)
        block(area, T["champagne"], (cx - 1.62, cx + 1.62), (0.46, 0.5), (z1 - 0.56, z1 - 0.06))
        block(area, T["walnut"], (cx - 1.5, cx + 1.5), (0.1, 0.46), (z1 - 0.5, z1 - 0.04), kind="furnish", bevel=0.01)
        strip(area, colour, 2.4, (cx - 1.5, cx + 1.5), (0.03, 0.05), (z1 - 0.52, z1 - 0.48), 0.2, "-z", 0.45)
        decor.styling(this, area, cx - 1.1, 0.62, z1 - 0.34)
        luxe.torus(this, area, T["champagne"], (cx + 1.15, 0.84, z1 - 0.32), 0.19, 0.022, 90, 25, 40, 8)
        area_light((cx, 0.15, z1 - 0.9), (cx, 2.6, z1), 3.4, 22, colour, size_y=0.25)
        spot((cx, h - 0.15, z1 - 2.4), (cx, 0.5, z1 - 0.5), 90, CREAM, 70)
    # a recessed coffer over each bay
    for i, show in enumerate(shows):
        cx = show["centre"][0]
        colour = [EMERALD, SAPPHIRE, CHAMPAGNE][i]
        zc = z1 - 3.9
        for half, drop in ((2.55, 0.2), (2.15, 0.12)):
            for lo, hi, zl, zh in ((cx - half, cx + half, zc - half, zc - half + 0.16), (cx - half, cx + half, zc + half - 0.16, zc + half), (cx - half, cx - half + 0.16, zc - half + 0.16, zc + half - 0.16), (cx + half - 0.16, cx + half, zc - half + 0.16, zc + half - 0.16)):
                block(area, T["champagne"] if half > 2.3 else T["pale"], (lo, hi), (h - drop, h), (zl, zh), kind=None if half > 2.3 else "furnish")
        for zl in (zc - 1.9, zc + 1.78):
            strip(area, CREAM, 2.8, (cx - 1.9, cx + 1.9), (h - 0.03, h - 0.01), (zl, zl + 0.12), 0.18, "-y", 0.5)
        ring(area, T["champagne"], (cx, h, zc), 0.75, 0.82, -0.1, 0.0, 56)
        glow_ring(area, colour, 3.0, (cx, h, zc), 0.66, 0.75, -0.05, -0.04, 56)
        glow_ring(area, "#ffe6c2", 3.4, (cx, h, zc), 0.0, 0.5, -0.04, -0.03, 40)
        area_light((cx, h - 0.15, zc), (cx, 0, zc), 2.6, 150, CREAM)
    for x in (-8.4, -2.8, 2.8, 8.4):
        for z in (z0 + 1.4, z0 + 3.4):
            ring(area, T["champagne"], (x, h, z), 0.11, 0.16, -0.02, 0.0, 20)
            glow_ring(area, "#ffe0b4", 6.0, (x, h, z), 0.0, 0.11, -0.012, -0.006, 20)
        spot((x, h - 0.1, z0 + 2.4), (x, 0, z0 + 2.8), 110, WARM, 90)
    # smoked glass screens part the bays
    for x in (-3.3, 3.3):
        za, zb = z1 - 4.4, z1 - 0.9
        quad(area, "glass", T["glass"], [(x, 0.18, za), (x, 0.18, zb), (x, 3.0, zb), (x, 3.0, za)])
        for z in (za, (za + zb) / 2, zb):
            tube(area, T["champagne"], (x, 0.0, z), 0.028, 3.05, sides=10, bevel=0.0)
        beam(area, T["champagne"], (x, 3.05, za), (x, 3.05, zb), 0.07, 0.05)
        block(area, T["marble_black"], (x - 0.12, x + 0.12), (0.0, 0.18), (za - 0.1, zb + 0.1), kind="furnish", bevel=0.012)
        beam(area, T["champagne"], (x, 0.008, z0 + 0.2), (x, 0.008, za - 0.2), 0.05, 0.008)
    # furniture, kept low in front of the displays
    care, plus, concierge_x = (s["centre"][0] for s in shows)
    for cx in (care, plus, concierge_x):
        block(area, T["rug_ivory"] if cx == plus else T["rug"], (cx - 2.6, cx + 2.6), (0.0, 0.016), (z1 - 5.9, z1 - 1.7), kind="furnish", tile=5.2)
    for s in (-1, 1):
        decor.lounge_chair(this, area, care + s * 1.35, z1 - 3.5, -s * 38, T["velvet_emerald"])
    luxe.marble_table(this, area, care, z1 - 3.0, 0.46, 0.4)
    luxe.marble_table(this, area, plus, z1 - 3.4, 0.85, 0.5)
    for s in (-1, 1):
        decor.lounge_chair(this, area, plus + s * 1.55, z1 - 3.3, -s * 90, T["velvet"])
    luxe.curved_sofa(this, area, concierge_x, z1 - 3.5, 1.75, 180 + 62, 112, T["boucle"], T["leather_cream"])
    luxe.marble_table(this, area, concierge_x, z1 - 3.5, 0.55, 0.4, stone=T["marble_black"])
    # the sides of the room: shelving, canvases, lamps, works and planting
    for x, f in ((x0 + 0.03, 90), (x1 - 0.03, 270)):
        luxe.shelving(this, area, x, 0.0, z0 + 3.0, f, 2.4, 4.2, seed=51 + f)
        luxe.art(this, area, x, 2.7, z0 + 6.4, f, 2.0, 2.4, T["gilt_a" if f < 180 else "gilt_c"])
        for s in (-1, 1):
            luxe.sconce(this, area, x, 2.7, z0 + 6.4 + s * 1.45, f, 1.0)
        luxe.shelving(this, area, x, 0.0, z0 + 9.8, f, 2.4, 4.2, seed=77 + f)
        s = 1 if f == 90 else -1
        luxe.sculpture(this, area, s * -9.9, z1 - 0.9, 0.0, "ribbon" if s > 0 else "rings", 0.95, 1.0, T["marble_cream"])
        decor.tree(this, area, s * -10.1, 0.0, z0 + 0.9, 3.0, True, "palm", T["black_metal"])
        luxe.lamp(this, area, s * -9.7, z0 + 6.4)
        luxe.planter(this, area, s * -9.0, z0 + 0.5, 0.0, 1.2, 0.36, 0)
        block(area, T["champagne"], tuple(sorted((x, x + s * 0.06))), (4.5, 4.56), (z0, z1))
    # the way in, closed behind the visitor: smoked glass doors in a champagne frame
    for lo, hi in ((-2.0, -0.04), (0.04, 2.0)):
        block(area, T["black_metal"], (lo, hi), (0.05, 3.7), (z0 + 0.04, z0 + 0.08))
        for xx in (lo, hi - 0.06):
            block(area, T["champagne"], (xx, xx + 0.06), (0.05, 3.7), (z0 + 0.08, z0 + 0.12))
    block(area, T["champagne"], (-2.2, 2.2), (3.7, 3.86), (z0, z0 + 0.16))
    area_light((0, 4.6, z0 + 1.4), (0, 0.8, z0 + 5.0), 3.0, 60, WARM)
    area_light((0, h - 0.3, (z0 + z1) / 2), (0, 0, (z0 + z1) / 2), 6.0, 160, CREAM, size_y=3.0)
    for s in (-1, 1):
        area_light((s * 8.0, 1.2, z0 + 6.4), (s * 11.0, 2.6, z0 + 6.4), 4.0, 55, WARM, size_y=1.6)


def configure(scene):
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 3
    scene.cycles.sample_clamp_indirect = 6.0
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.03
    scene.view_settings.view_transform = "Khronos PBR Neutral"
    scene.view_settings.exposure = 0.3


VIEWS = {
    "arrival": ((0.0, 2.2, 16.4), (0.0, 9.2, -12.0), 62),
    "atrium": ((6.5, 4.2, 9.0), (-2.0, 8.0, -9.0), 66),
    "gallery": ((-17.0, 2.2, -2.0), (-32.0, 2.6, -2.0), 62),
    "rotunda": ((0.0, 2.5, -21.6), (0.0, 2.8, -30.0), 62),
    "systems": ((16.6, 9.0, -2.0), (28.0, 7.4, -2.0), 64),
    "games": ((0.0, 14.4, -20.4), (0.0, 14.2, -35.0), 60),
    "lounge": ((-0.5, 3.0, 12.5), (8.5, 1.2, 6.0), 58),
    "concierge": ((-1.5, 2.3, 12.8), (-9.0, 1.4, 7.8), 56),
    "ascent": ((-12.7, 13.9, 6.4), (2.0, 15.2, -6.0), 66),
    "suite": ((0.0, 2.3, 19.4), (0.0, 2.4, 31.0), 66),
    "suitecare": ((3.7, 2.15, 21.6), (6.6, 2.4, 31.0), 52),
}


def make():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    lib._cache.clear()
    FONTS.clear()
    random.seed(11)
    themes()
    world()
    atrium()
    gallery()
    passage()
    rotunda()
    systems()
    games()
    suite()
    scene = bpy.context.scene
    scene.camera = lib.link(bpy.data.objects.new("cam", bpy.data.cameras.new("cam")))
    configure(scene)
    os.makedirs(os.path.join(OUT, "web"), exist_ok=True)
    json.dump(HALOS, open(os.path.join(OUT, "web", "halos.json"), "w"))
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "building.blend"), compress=True)
    counts = {}
    for o in scene.objects:
        if o.type == "MESH":
            counts[o.get("group", "?")] = counts.get(o.get("group", "?"), 0) + sum(len(p.vertices) - 2 for p in o.data.polygons)
    print("GROUPS", {k: counts[k] for k in sorted(counts)})
    print("TOTAL", sum(counts.values()), "halos", len(HALOS))


def render(names, samples=24, size=(1280, 720)):
    scene = bpy.context.scene
    configure(scene)
    scene.cycles.samples = samples
    scene.render.resolution_x, scene.render.resolution_y = size
    cam = scene.camera
    for name in names:
        pos, target, fov = VIEWS[name]
        cam.location = lib.point(pos)
        cam.rotation_euler = (lib.point(target) - lib.point(pos)).to_track_quat("-Z", "Y").to_euler()
        cam.data.angle = math.radians(fov) * 1.45 if size[0] > size[1] else math.radians(fov)
        scene.render.filepath = os.path.join(OUT, "renders", f"{name}.png")
        bpy.ops.render.render(write_still=True)
        print("RENDERED", name, flush=True)


this = sys.modules[__name__]

if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    if argv and argv[0] == "--render":
        render(argv[1].split(","), samples=int(argv[2]) if len(argv) > 2 else 24)
    else:
        make()
