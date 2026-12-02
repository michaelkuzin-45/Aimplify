"""The FRONTLINE showroom: an esports studio, built, lit and baked in Blender 5.1 and exported for the website.

  blender -b --factory-startup --python scripts/blender/frontline/room.py -- preview <view> [samples] [w] [h]
  blender -b --factory-startup --python scripts/blender/frontline/room.py -- bake [samples] [scale]

Authored in the website's three.js frame (x right, y up, +z toward the entrance), metres. Every object is tagged
"lounge.<kind>": floor, shell and furnish are lightmapped in the browser; metal, glass, glow and screen are drawn live
(metals reflect, glass is clear, glow is light, screens show the concept footage). Nothing here is a third-party model;
the desks, computers, monitors, keyboards, mice, headsets and chairs are modelled from their real proportions.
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
sys.path.insert(0, os.path.join(HERE, "..", "atrium"))
import lib  # noqa: E402

ROOT = lib.ROOT
OUT = os.path.join(ROOT, "blender", "frontline")
WEB = os.path.join(OUT, "web")
M = lib.material
random.seed(7)

AREA = "lounge"
ORANGE, CYAN, VIOLET, WHITE = "#ff7a2a", "#35d0ff", "#8a5cff", "#fff0dc"

# the room: x from -7 to 7, z from -6 (the feature wall) to 6 (the entrance), 3.6 m high
X0, X1, Z0, Z1, H = -6.0, 6.0, -5.2, 4.6, 3.4
STATIONS = [-3.9, -1.3, 1.3, 3.9]  # x of each desk centre
DESK_Z = -3.75  # centre of the desks depth
DESK_TOP = 0.75


def tag(obj, kind):
    obj["group"] = f"{AREA}.{kind}"
    return obj


def blk(kind, mat, x, y, z, bevel=0.0, tile=None, seg=2, turn=0.0):
    o = lib.block(f"{AREA}.{kind}", mat, x, y, z, bevel=bevel, tile=tile, segments=seg, turn=turn)
    return o


def cyl(kind, mat, centre, r, h, r2=None, sides=32, bevel=0.0):
    o = lib.tube(f"{AREA}.{kind}", mat, centre, r, h, radius2=r2, sides=sides, bevel=bevel)
    return o


def put(obj, centre, rx=0.0, ry=0.0, rz=0.0):
    """Places an object built about the origin at a three.js point, turned about three.js x, y, z (degrees)."""
    obj.location = lib.point(centre)
    obj.rotation_euler = (math.radians(rx), -math.radians(rz), math.radians(ry))
    return obj


def around(kind, mat, size, centre, rx=0.0, ry=0.0, rz=0.0, bevel=0.0, seg=3, soft=False):
    """A block of `size` (x, y, z) about `centre`, turned."""
    h = (size[0] / 2, size[1] / 2, size[2] / 2)
    o = blk(kind, mat, (-h[0], h[0]), (-h[1], h[1]), (-h[2], h[2]), bevel=bevel, seg=seg)
    if soft:
        sub = o.modifiers.new("s", "SUBSURF")
        sub.levels = 1
        sub.render_levels = 1
    return put(o, centre, rx, ry, rz)


def mesh_obj(kind, mat, bm, name="part", smooth=True):
    o = lib.from_bmesh(name, bm, mat, smooth=smooth)
    return tag(o, kind)


# ------------------------------------------------------------------------------------------------- materials
def materials():
    t = {}
    t["black_metal"] = M("black_metal", "#101113", 0.92, 0.36)
    t["gunmetal"] = M("gunmetal", "#2a2c30", 0.9, 0.34)
    t["aluminium"] = M("aluminium", "#b4b7bd", 1.0, 0.3)
    t["brass"] = M("brass", "#a98b58", 1.0, 0.3)
    t["plastic"] = M("plastic", "#16171a", 0.0, 0.45)
    t["plastic_soft"] = M("plastic_soft", "#222326", 0.0, 0.7)
    t["keycap"] = M("keycap", "#1a1b1e", 0.0, 0.5)
    t["pcb"] = M("pcb", "#0d1a15", 0.0, 0.5)
    t["heatsink"] = M("heatsink", "#25272b", 0.0, 0.5)
    t["rubber"] = M("rubber", "#0c0c0d", 0.0, 0.9)
    t["cable"] = M("cable", "#08080a", 0.0, 0.6)
    t["leather"] = M("leather", "#131415", 0.0, 0.48)
    t["leather_orange"] = M("leather_orange", "#d8561a", 0.0, 0.5)
    t["stitch"] = M("stitch", "#ee6a22", 0.0, 0.6)
    t["felt"] = M("felt", "#1d2023", 0.0, 0.95)
    t["felt_deep"] = M("felt_deep", "#121416", 0.0, 0.95)
    t["rug"] = M("rug", "#2a2d31", 0.0, 0.96)
    t["ceiling"] = M("ceiling", "#c9c9c6", 0.0, 0.9)
    t["ceiling_dark"] = M("ceiling_dark", "#1a1c1f", 0.0, 0.8)
    t["plaster"] = M("plaster", "#2b2e32", 0.0, 0.85)
    t["panel_black"] = M("panel_black", "#0a0b0c", 0.0, 0.5)
    t["walnut"] = M("walnut", "#808080", 0.0, 0.5, image=lib.walnut(1024))
    t["floor"] = M("floor", "#808080", 0.0, 0.32, image=lib.basalt(1024))
    t["glass"] = M("glass", "#bcd0d8", 0.0, 0.03)
    t["screen"] = M("screen", "#050607", 0.0, 0.2)
    t["glow_white"] = M("glow_white", "#ffffff", 0.0, 0.5, emission=WHITE, strength=14.0)
    t["glow_soft"] = M("glow_soft", "#ffffff", 0.0, 0.5, emission=WHITE, strength=5.0)
    t["glow_orange"] = M("glow_orange", "#ffffff", 0.0, 0.5, emission=ORANGE, strength=6.0)
    t["glow_cyan"] = M("glow_cyan", "#ffffff", 0.0, 0.5, emission=CYAN, strength=5.0)
    t["glow_violet"] = M("glow_violet", "#ffffff", 0.0, 0.5, emission=VIOLET, strength=5.0)
    t["glow_dim_cyan"] = M("glow_dim_cyan", "#ffffff", 0.0, 0.5, emission=CYAN, strength=2.2)
    t["letter"] = M("letter", "#cfd1d6", 1.0, 0.22)
    return t


T = {}


# -------------------------------------------------------------------------------------------------- fans
def flat_ring(centre, inner, outer, mat, seg=48):
    """A thin ring of light facing +z."""
    bm = bmesh.new()
    for k in range(seg):
        a0, a1 = 2 * math.pi * k / seg, 2 * math.pi * (k + 1) / seg
        bm.faces.new([bm.verts.new((r * math.cos(a), r * math.sin(a), 0)) for r, a in ((inner, a0), (outer, a0), (outer, a1), (inner, a1))])
    o = mesh_obj("glow", mat, bm, "ring", smooth=False)
    o.location = lib.point(centre)
    o.rotation_euler = (math.radians(90), 0, 0)


def fan(centre, face, d, led, blades=9, frame=True, spin=0.0):
    """A cooling fan of diameter `d` facing `face` ('+z', '+x', '-x'), seen as: frame, hub, blades, a ring of light."""
    bm = bmesh.new()
    half = d / 2 + 0.004
    depth = 0.025 if frame else 0.012
    parts = []

    def add(fn):
        geom = fn()
        return geom

    # square frame: four bars
    if frame:
        for sx, sy, w, h in ((-1, 0, 0.007, d + 0.014), (1, 0, 0.007, d + 0.014), (0, -1, d + 0.014, 0.007), (0, 1, d + 0.014, 0.007)):
            r = bmesh.ops.create_cube(bm, size=1.0)
            bmesh.ops.scale(bm, vec=Vector((w, h, depth)), verts=r["verts"])
            bmesh.ops.translate(bm, vec=Vector((sx * half, sy * half, 0)), verts=r["verts"])
    # hub
    hub = bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=d * 0.15, radius2=d * 0.13, depth=depth * 0.9)
    # blades: thin boxes angled round the hub
    for i in range(blades):
        a = 2 * math.pi * i / blades + spin
        r = bmesh.ops.create_cube(bm, size=1.0)
        L = d * 0.34
        bmesh.ops.scale(bm, vec=Vector((L, d * 0.09, depth * 0.18)), verts=r["verts"])
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=__import__("mathutils").Matrix.Rotation(math.radians(24), 3, "X"), verts=r["verts"])
        bmesh.ops.translate(bm, vec=Vector((d * 0.15 + L / 2, 0, 0)), verts=r["verts"])
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=__import__("mathutils").Matrix.Rotation(a, 3, "Z"), verts=r["verts"])
    frame_obj = mesh_obj("metal", T["black_metal"], bm, "fan", smooth=False)
    # the ring of light
    ring_bm = bmesh.new()
    seg = 40
    ro, ri = d * 0.47, d * 0.44
    for k in range(seg):
        a0, a1 = 2 * math.pi * k / seg, 2 * math.pi * (k + 1) / seg
        vs = [ring_bm.verts.new((r * math.cos(a), r * math.sin(a), z)) for r, a, z in ((ri, a0, depth * 0.5), (ro, a0, depth * 0.5), (ro, a1, depth * 0.5), (ri, a1, depth * 0.5))]
        ring_bm.faces.new(vs)
    ring_obj = mesh_obj("glow", led, ring_bm, "fanled", smooth=False)
    rot = {"+z": (90, 0, 0), "+x": (0, 90, 0), "-x": (0, -90, 0)}[face]
    for o in (frame_obj, ring_obj):
        o.location = lib.point(centre)
        o.rotation_euler = tuple(math.radians(v) for v in rot)


# ------------------------------------------------------------------------------------------- the desk station
def desk(sx):
    z0, z1 = DESK_Z - 0.4, DESK_Z + 0.4
    top = DESK_TOP
    # the top: walnut, with a rounded front edge, and a black steel apron
    blk("furnish", T["walnut"], (sx - 0.9, sx + 0.9), (top - 0.045, top), (z0, z1), bevel=0.012, tile=0.9)
    blk("metal", T["black_metal"], (sx - 0.86, sx + 0.86), (top - 0.1, top - 0.045), (z0 + 0.05, z0 + 0.075), bevel=0.004)
    # frame: two leg frames and a rear stretcher
    for s in (-1, 1):
        x = sx + s * 0.8
        blk("metal", T["black_metal"], (x - 0.03, x + 0.03), (0.0, top - 0.045), (z0 + 0.06, z0 + 0.12), bevel=0.006)
        blk("metal", T["black_metal"], (x - 0.03, x + 0.03), (0.0, top - 0.045), (z1 - 0.12, z1 - 0.06), bevel=0.006)
        blk("metal", T["black_metal"], (x - 0.03, x + 0.03), (0.0, 0.035), (z0 + 0.04, z1 - 0.04), bevel=0.006)
        blk("metal", T["black_metal"], (x - 0.03, x + 0.03), (top - 0.09, top - 0.045), (z0 + 0.04, z1 - 0.04), bevel=0.006)
    blk("metal", T["black_metal"], (sx - 0.8, sx + 0.8), (0.46, 0.5), (z1 - 0.12, z1 - 0.1), bevel=0.003)
    # a cable tray under the top, and a soft line of light along the front edge below it
    blk("metal", T["gunmetal"], (sx - 0.55, sx + 0.55), (top - 0.17, top - 0.1), (z1 - 0.3, z1 - 0.08), bevel=0.004)
    blk("glow", T["glow_dim_cyan"], (sx - 0.84, sx + 0.84), (top - 0.108, top - 0.098), (z0 + 0.04, z0 + 0.046))
    # the desk mat, the keyboard, the mouse
    blk("furnish", T["plastic_soft"], (sx - 0.46, sx + 0.46), (top, top + 0.004), (z0 + 0.06, z0 + 0.46), bevel=0.0015, seg=1)
    keyboard(sx - 0.06, top + 0.004, z0 + 0.3)
    mouse(sx + 0.36, top + 0.004, z0 + 0.3)
    # the monitor stands behind the mat
    monitor(sx - 0.06, top, z1 - 0.25)
    pc(sx + 0.66, top, DESK_Z + 0.02)
    headset(sx - 0.74, top, DESK_Z + 0.08)
    cables(sx)


def keyboard(cx, y, cz):
    """A tenkeyless board: an aluminium plate, a bed of light, and 87 separate keys in their real rows."""
    w, d = 0.358, 0.134
    plate = around("metal", T["aluminium"], (w + 0.012, 0.018, d + 0.012), (cx, y + 0.0105, cz), rx=-3, bevel=0.004)
    plate.rotation_euler = (math.radians(-3), 0, 0)
    bm = bmesh.new()
    u = 0.0187  # key pitch
    rows = [
        [(1.0, 0), (1.0, 2.0)] + [(1.0, 1.0)] * 4 + [(1.0, 0.5)] * 4 + [(1.0, 0.5)] * 4 + [(1.0, 0.5)] * 3,
        [(1.0, 0)] * 13 + [(2.0, 0)] + [(1.0, 0.5)] * 3,
        [(1.5, 0)] + [(1.0, 0)] * 12 + [(1.5, 0)] + [(1.0, 0.5)] * 3,
        [(1.75, 0)] + [(1.0, 0)] * 11 + [(2.25, 0)],
        [(2.25, 0)] + [(1.0, 0)] * 10 + [(2.75, 0)] + [(1.0, 1.0)] + [],
        [(1.25, 0), (1.25, 0), (1.25, 0), (6.25, 0), (1.25, 0), (1.25, 0), (1.25, 0), (1.25, 0)] + [(1.0, 0.5)] * 3,
    ]
    top_edge = d / 2 - 0.012
    tilt = math.radians(5)
    for ri, row in enumerate(rows):
        x = -w / 2 + 0.012
        zrow = -top_edge + ri * (u * 1.0) + (0.0 if ri == 0 else 0.012)
        for width, gap_after in row:
            kw = width * u - 0.0022
            xc = x + kw / 2
            r = bmesh.ops.create_cube(bm, size=1.0)
            bmesh.ops.scale(bm, vec=Vector((kw, 0.012 - 0.002 * ri / 5, u - 0.0022)), verts=r["verts"])
            bmesh.ops.translate(bm, vec=Vector((xc, 0.012 + 0.0015 * ri, zrow)), verts=r["verts"])
            x += width * u + gap_after * u * 0.0
        # row gaps (function row, arrows) are handled by the row definitions above
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.0013, segments=1, affect="EDGES")
    keys = mesh_obj("furnish", T["keycap"], bm, "keys", smooth=False)
    keys.location = lib.point((cx, y + 0.003, cz))
    keys.rotation_euler = (math.radians(-3), 0, 0)
    # a thin line of light along the back edge
    blk("glow", T["glow_dim_cyan"], (cx - w / 2 + 0.01, cx + w / 2 - 0.01), (y + 0.0185, y + 0.0215), (cz - d / 2 - 0.004, cz - d / 2 - 0.001))


def mouse(cx, y, cz):
    """A right-handed mouse: a sloped shell, two buttons, a wheel and a seam of light, on a cable."""
    shell = around("furnish", T["plastic"], (0.066, 0.036, 0.118), (cx, y + 0.018, cz), bevel=0.014, seg=4)
    sub = shell.modifiers.new("s", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 2
    blk("furnish", T["rubber"], (cx - 0.001, cx + 0.001), (y + 0.034, y + 0.0365), (cz - 0.056, cz - 0.01))
    around("furnish", T["rubber"], (0.009, 0.012, 0.022), (cx, y + 0.036, cz - 0.035), bevel=0.003, seg=3)
    blk("glow", T["glow_dim_cyan"], (cx - 0.033, cx - 0.0315), (y + 0.006, y + 0.012), (cz - 0.04, cz + 0.05))
    cable_run([(cx, y + 0.012, cz - 0.059), (cx, y + 0.006, cz - 0.15), (cx + 0.02, y + 0.004, cz - 0.24), (cx + 0.02, y + 0.003, cz - 0.34)], 0.0018)


def monitor(cx, top, cz):
    """A 32-inch monitor: a thin bezel, a deep shell behind, a neck and a base. The panel is a separate, live screen."""
    w, h = 0.72, 0.415
    cy = top + 0.20 + h / 2
    # shell: a slim front frame and a tapered back
    for (x0, x1, y0, y1) in ((-w / 2, w / 2, h / 2 - 0.008, h / 2), (-w / 2, w / 2, -h / 2, -h / 2 + 0.014), (-w / 2, -w / 2 + 0.008, -h / 2, h / 2), (w / 2 - 0.008, w / 2, -h / 2, h / 2)):
        blk("metal", T["black_metal"], (cx + x0, cx + x1), (cy + y0, cy + y1), (cz - 0.006, cz + 0.008), bevel=0.002, seg=1)
    around("furnish", T["plastic"], (w - 0.02, h - 0.02, 0.012), (cx, cy, cz - 0.014), bevel=0.003)
    back = around("furnish", T["plastic"], (w * 0.62, h * 0.72, 0.03), (cx, cy + 0.02, cz - 0.04), bevel=0.012, seg=3)
    blk("metal", T["black_metal"], (cx - w / 2 + 0.01, cx + w / 2 - 0.01), (cy - h / 2 + 0.004, cy - h / 2 + 0.03), (cz - 0.012, cz - 0.004), bevel=0.003)
    # the screen: a live quad just in front of the bezel's inner edge
    scr = blk("screen", T["screen"], (cx - w / 2 + 0.008, cx + w / 2 - 0.008), (cy - h / 2 + 0.014, cy + h / 2 - 0.008), (cz + 0.0035, cz + 0.0045))
    scr["screen_index"] = len([o for o in bpy.data.objects if o.get("screen_index") is not None])
    # neck, hinge and a wide flat base
    blk("metal", T["gunmetal"], (cx - 0.035, cx + 0.035), (top + 0.02, cy - h / 2 + 0.02), (cz - 0.072, cz - 0.05), bevel=0.006)
    around("metal", T["gunmetal"], (0.11, 0.07, 0.03), (cx, cy - h / 2 + 0.05, cz - 0.058), bevel=0.006)
    blk("metal", T["gunmetal"], (cx - 0.24, cx + 0.24), (top, top + 0.02), (cz - 0.19, cz - 0.03), bevel=0.008)
    blk("glow", T["glow_dim_cyan"], (cx - 0.012, cx + 0.012), (cy - h / 2 + 0.002, cy - h / 2 + 0.006), (cz + 0.006, cz + 0.0075))


def headset(cx, top, cz):
    """A headset on its stand: a weighted base, a rod, the band and two cups with soft pads."""
    cyl("metal", T["gunmetal"], (cx, top, cz), 0.075, 0.014, bevel=0.003)
    cyl("metal", T["gunmetal"], (cx, top + 0.014, cz), 0.011, 0.245, sides=16, bevel=0.0)
    around("metal", T["gunmetal"], (0.05, 0.02, 0.05), (cx, top + 0.265, cz), bevel=0.006)
    # the headband: an arch of short beams
    pts = []
    for k in range(13):
        a = math.radians(-78 + 156 * k / 12)
        pts.append((cx + 0.092 * math.sin(a), top + 0.285 + 0.11 * math.cos(a) - 0.04, cz))
    for k in range(12):
        a, b = Vector(pts[k]), Vector(pts[k + 1])
        mid = (a + b) / 2
        d = (b - a)
        ang = math.degrees(math.atan2(d.y, d.x))
        o = around("furnish", T["leather"], (d.length + 0.003, 0.02, 0.05), tuple(mid), rz=ang, bevel=0.005)
    for s in (-1, 1):
        p = (cx + s * 0.092, top + 0.205, cz)
        c = cyl("furnish", T["plastic"], (0, 0, 0), 0.052, 0.045, sides=36, bevel=0.008)
        put(c, p, 0, 0, 90)
        c2 = cyl("furnish", T["leather"], (0, 0, 0), 0.056, 0.022, sides=36, bevel=0.007)
        put(c2, (p[0] - s * 0.032, p[1], p[2]), 0, 0, 90)
        g = cyl("glow", T["glow_dim_cyan"], (0, 0, 0), 0.034, 0.004, sides=32)
        put(g, (p[0] + s * 0.025, p[1], p[2]), 0, 0, 90)
        blk("metal", T["gunmetal"], (p[0] + s * 0.02 - 0.004, p[0] + s * 0.02 + 0.004), (p[1] - 0.02, p[1] + 0.05), (p[2] - 0.006, p[2] + 0.006))


def cable_run(points, radius, kind="furnish"):
    """A sleeved cable following the points (three.js coordinates)."""
    curve = bpy.data.curves.new("cable", "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius
    curve.bevel_resolution = 3
    curve.resolution_u = 12
    spline = curve.splines.new("BEZIER")
    spline.bezier_points.add(len(points) - 1)
    for p, bp in zip(points, spline.bezier_points):
        bp.co = lib.point(p)
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    holder = lib.link(bpy.data.objects.new("cable", curve))
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(holder.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(holder)
    me.materials.clear()
    me.materials.append(T["cable"])
    me.shade_smooth()
    if not me.uv_layers:
        me.uv_layers.new(name="UVMap")
    return tag(lib.link(bpy.data.objects.new("cable", me)), kind)


def cables(sx):
    top = DESK_TOP
    z1 = DESK_Z + 0.4
    # monitor and keyboard cables run back and drop through a grommet to the tray
    cable_run([(sx - 0.06, top + 0.03, DESK_Z + 0.15), (sx - 0.04, top + 0.006, z1 - 0.2), (sx - 0.02, top + 0.002, z1 - 0.1), (sx, top - 0.05, z1 - 0.07), (sx + 0.02, top - 0.16, z1 - 0.1)], 0.0025)
    cable_run([(sx - 0.06, top + 0.22, z1 - 0.26), (sx - 0.04, top + 0.1, z1 - 0.2), (sx + 0.02, top + 0.002, z1 - 0.12), (sx + 0.03, top - 0.06, z1 - 0.09), (sx + 0.05, top - 0.16, z1 - 0.1)], 0.003)
    blk("metal", T["gunmetal"], (sx - 0.02, sx + 0.03), (top, top + 0.003), (z1 - 0.13, z1 - 0.09), bevel=0.0015)
    # power and network trunks down the back leg to the floor
    cable_run([(sx + 0.05, top - 0.16, z1 - 0.1), (sx + 0.4, top - 0.2, z1 - 0.08), (sx + 0.78, top - 0.3, z1 - 0.07), (sx + 0.78, 0.2, z1 - 0.07), (sx + 0.9, 0.0, z1 - 0.2)], 0.006)


# ------------------------------------------------------------------------------------------------ the computer
def pc(cx, top, cz):
    """A mid-tower with tempered glass on two sides. Its front faces +x, the long glass faces the room (+z).
    Inside: a board on the back tray, a vertical graphics card with three fans, a tower cooler, memory,
    a power supply under a shroud, and the cables between them. Everything rests on something."""
    W, Hh, D = 0.236, 0.50, 0.49  # across z, up, along x
    y0 = top + 0.018
    # four feet
    for sx in (-1, 1):
        for sz in (-1, 1):
            cyl("metal", T["black_metal"], (cx + sx * 0.19, top, cz + sz * 0.085), 0.016, 0.018, bevel=0.003)
    # the frame: two end panels, a floor, a roof, and the corner posts
    xa, xb = cx - D / 2, cx + D / 2
    za, zb = cz - W / 2, cz + W / 2
    ya, yb = y0, y0 + Hh
    blk("metal", T["black_metal"], (xa, xb), (ya, ya + 0.012), (za, zb), bevel=0.003)
    blk("metal", T["black_metal"], (xa, xb), (yb - 0.012, yb), (za, zb), bevel=0.004)
    for x in (xa, xb - 0.012):
        blk("metal", T["black_metal"], (x, x + 0.012), (ya, yb), (za, zb), bevel=0.003)
    for x in (xa + 0.006, xb - 0.006):
        pass
    for x, z in ((xa, za), (xa, zb - 0.01), (xb - 0.01, za), (xb - 0.01, zb - 0.01)):
        blk("metal", T["black_metal"], (x, x + 0.01), (ya, yb), (z, z + 0.01), bevel=0.002, seg=1)
    # the back tray the board sits on (inside, at -z)
    blk("furnish", T["plastic"], (xa + 0.012, xb - 0.012), (ya + 0.012, yb - 0.012), (za + 0.006, za + 0.012))
    # roof vent mesh and a top panel switch
    for k in range(9):
        blk("furnish", T["rubber"], (xa + 0.04 + k * 0.04, xa + 0.062 + k * 0.04), (yb, yb + 0.002), (za + 0.04, zb - 0.04))
    cyl("metal", T["gunmetal"], (xb - 0.05, yb, cz), 0.014, 0.006, bevel=0.002)
    # tempered glass: the long side (+z) and the front (+x), each in a thin black rim
    blk("glass", T["glass"], (xa + 0.012, xb), (ya + 0.014, yb - 0.014), (zb - 0.004, zb))
    blk("glass", T["glass"], (xb - 0.004, xb), (ya + 0.014, yb - 0.014), (za + 0.01, zb))
    # board: dark PCB with its heat sinks and the pump head of the cooler
    bx0, bx1 = xa + 0.06, xa + 0.36
    by0, by1 = ya + 0.1, ya + 0.4
    blk("furnish", T["pcb"], (bx0, bx1), (by0, by1), (za + 0.012, za + 0.02), bevel=0.001, seg=1)
    blk("furnish", T["heatsink"], (bx0 + 0.01, bx1 - 0.03), (by1 - 0.07, by1 - 0.03), (za + 0.02, za + 0.04), bevel=0.004)  # upper VRM sink
    blk("furnish", T["heatsink"], (bx0 + 0.01, bx0 + 0.07), (by0 + 0.06, by1 - 0.07), (za + 0.02, za + 0.038), bevel=0.004)  # rear I/O shroud
    blk("furnish", T["heatsink"], (bx0 + 0.09, bx1 - 0.02), (by0 + 0.015, by0 + 0.055), (za + 0.02, za + 0.036), bevel=0.003)  # chipset sink
    # memory: four sticks standing at the board's front edge, each with a lit top bar
    for k in range(4):
        xm = bx1 - 0.075 + k * 0.014
        blk("furnish", T["heatsink"], (xm, xm + 0.011), (by0 + 0.08, by1 - 0.075), (za + 0.02, za + 0.036), bevel=0.001, seg=1)
        blk("glow", [T["glow_cyan"], T["glow_violet"]][k % 2], (xm + 0.0005, xm + 0.0105), (by1 - 0.083, by1 - 0.075), (za + 0.021, za + 0.0355))
    # the cooler: a round pump head on the CPU with a lit ring, hoses to a radiator on the roof
    pump = cyl("furnish", T["heatsink"], (0, 0, 0), 0.04, 0.03, sides=40, bevel=0.004)
    put(pump, (bx0 + 0.13, by0 + 0.155, za + 0.035), 90, 0, 0)
    flat_ring((bx0 + 0.13, by0 + 0.155, za + 0.0515), 0.027, 0.034, T["glow_orange"])
    cable_run([(bx0 + 0.15, by0 + 0.185, za + 0.04), (bx0 + 0.17, by1 + 0.03, za + 0.045), (bx0 + 0.15, yb - 0.04, za + 0.05)], 0.007)
    cable_run([(bx0 + 0.11, by0 + 0.185, za + 0.04), (bx0 + 0.09, by1 + 0.03, za + 0.045), (bx0 + 0.11, yb - 0.04, za + 0.05)], 0.007)
    # the radiator and its fans on the roof, seen edge-on through the front glass
    blk("metal", T["gunmetal"], (bx0 + 0.02, bx0 + 0.27), (yb - 0.05, yb - 0.012), (za + 0.04, za + 0.094), bevel=0.003)
    # the graphics card: stood upright on a riser so its three fans face the glass
    gx0, gx1 = cx - 0.01, cx + 0.19
    gz = za + 0.095
    blk("furnish", T["heatsink"], (gx0, gx1), (ya + 0.09, ya + 0.43), (gz, gz + 0.058), bevel=0.006)
    blk("metal", T["black_metal"], (gx0 - 0.002, gx1 + 0.002), (ya + 0.09, ya + 0.43), (gz + 0.058, gz + 0.062), bevel=0.002)  # fan shroud face
    for k in range(3):
        fy = ya + 0.1 + 0.052 + k * 0.1
        fan((cx + 0.09, fy, gz + 0.062), "+z", 0.092, T["glow_cyan"] if k != 1 else T["glow_violet"], blades=11, frame=False, spin=k * 0.3)
    blk("metal", T["gunmetal"], (gx1 - 0.014, gx1 + 0.002), (ya + 0.09, ya + 0.43), (gz, gz + 0.062), bevel=0.003)  # the card's edge plate
    blk("glow", T["glow_white"], (gx1 - 0.012, gx1), (ya + 0.12, ya + 0.4), (gz + 0.062, gz + 0.064))
    # the riser lead from the card to the board, and the I/O bracket
    blk("furnish", T["pcb"], (gx0 + 0.04, gx0 + 0.14), (ya + 0.02, ya + 0.09), (gz + 0.01, gz + 0.012))
    # the power supply under its shroud, with vents and a line of light
    blk("furnish", T["plastic"], (xa + 0.012, xb - 0.012), (ya + 0.012, ya + 0.095), (za + 0.012, zb - 0.006), bevel=0.004)
    for k in range(10):
        blk("furnish", T["rubber"], (xa + 0.05 + k * 0.034, xa + 0.062 + k * 0.034), (ya + 0.095, ya + 0.0965), (za + 0.04, zb - 0.04))
    blk("glow", T["glow_orange"], (xa + 0.03, xb - 0.03), (ya + 0.093, ya + 0.096), (zb - 0.012, zb - 0.01))
    # three intake fans at the front, behind the front glass
    for k in range(3):
        fan((xb - 0.04, ya + 0.17 + k * 0.125, cz - 0.0), "+x", 0.118, T["glow_cyan"] if k != 1 else T["glow_violet"], blades=9, spin=k * 0.4)
    # the exhaust fan at the back
    fan((xa + 0.04, ya + 0.375, cz), "-x", 0.118, T["glow_cyan"], blades=9)
    # cables: the power lead to the card, the board's 24-pin, and a USB lead
    cable_run([(xa + 0.07, ya + 0.095, cz + 0.02), (xa + 0.1, ya + 0.15, cz - 0.01), (gx0 + 0.03, ya + 0.2, gz + 0.03), (gx0 + 0.05, ya + 0.34, gz + 0.03)], 0.0085)
    cable_run([(xa + 0.05, ya + 0.095, cz - 0.03), (xa + 0.06, ya + 0.24, za + 0.04), (xa + 0.06, ya + 0.36, za + 0.04)], 0.01)
    # a pair of cables out of the back to the desk tray
    cable_run([(xa, ya + 0.05, cz), (xa - 0.04, ya + 0.0, cz), (xa - 0.12, top - 0.02, cz + 0.02), (xa - 0.3, top - 0.1, cz + 0.02)], 0.005)
    # the maker's mark, as a small light on the roof edge
    blk("glow", T["glow_soft"], (xb - 0.07, xb - 0.04), (yb - 0.002, yb), (zb - 0.03, zb - 0.027))


# --------------------------------------------------------------------------------------------------- the chair
def chair(cx, cz, turn=0.0):
    """An ergonomic gaming chair: a five-star base on casters, a gas lift, a bucket seat with bolsters, a tall
    shaped back with a lumbar band and a head cushion, and four-way arms. It faces -z (the desk)."""
    parts = []

    def p(o, *args, **kw):
        o.location = lib.point((cx, 0, cz)) + Vector((0, 0, 0))
        return o

    def at(x, y, z):
        c = math.cos(math.radians(turn))
        s = math.sin(math.radians(turn))
        return (cx + x * c + z * s, y, cz - x * s + z * c)

    # the base: five legs, casters, and a lift
    for k in range(5):
        a = k * 72 + 18 + turn
        leg = around("metal", T["gunmetal"], (0.34, 0.034, 0.05), (cx + 0.17 * math.cos(math.radians(a)), 0.1, cz - 0.17 * math.sin(math.radians(a))), ry=a, bevel=0.01)
        leg.rotation_euler = (0, math.radians(0), math.radians(a))
        leg.location = lib.point((cx + 0.17 * math.cos(math.radians(a)), 0.105, cz - 0.17 * math.sin(math.radians(a))))
        c = cyl("furnish", T["plastic"], (cx + 0.335 * math.cos(math.radians(a)), 0.0, cz - 0.335 * math.sin(math.radians(a))), 0.026, 0.05, sides=20, bevel=0.006)
        cyl("metal", T["black_metal"], (cx + 0.335 * math.cos(math.radians(a)), 0.05, cz - 0.335 * math.sin(math.radians(a))), 0.008, 0.02, sides=10)
    cyl("metal", T["gunmetal"], (cx, 0.115, cz), 0.065, 0.045, r2=0.045, sides=36, bevel=0.006)
    cyl("metal", T["aluminium"], (cx, 0.16, cz), 0.028, 0.22, sides=24, bevel=0.0)
    cyl("furnish", T["plastic"], (cx, 0.3, cz), 0.05, 0.12, r2=0.04, sides=30, bevel=0.005)
    # the seat: a plate, the cushion, and raised side bolsters
    s_at = at(0, 0.43, 0)
    around("furnish", T["plastic"], (0.44, 0.03, 0.44), at(0, 0.42, 0), ry=turn, bevel=0.01)
    around("furnish", T["leather"], (0.5, 0.085, 0.5), at(0, 0.485, 0.01), ry=turn, bevel=0.035, seg=5, soft=True)
    for s in (-1, 1):
        around("furnish", T["leather"], (0.11, 0.1, 0.5), at(s * 0.215, 0.53, 0.01), ry=turn, bevel=0.04, seg=5, soft=True)
        around("furnish", T["leather_orange"], (0.012, 0.012, 0.44), at(s * 0.16, 0.532, 0.01), ry=turn, bevel=0.004, seg=2)
    # the back: leaning a few degrees, every part set along the one tilted axis from the seat's pivot
    tilt = 8
    t = math.radians(tilt)
    def along(s_, x=0.0, back_off=0.0):
        # a point s_ metres up the back, x across, back_off behind its face (chair-local, then turned)
        return at(x, 0.5 + s_ * math.cos(t), 0.26 + s_ * math.sin(t) + back_off)

    def part(s_, h, w, d, mat, x=0.0, off=0.0, bevel=0.03):
        # rotation about three x: positive leans the top toward -z, so the back leans with a negative angle
        return around('furnish', mat, (w, h, d), along(s_, x, off), rx=-tilt, ry=turn, bevel=bevel, seg=5, soft=True)

    part(0.22, 0.36, 0.46, 0.1, T['leather'])  # lumbar band
    part(0.58, 0.62, 0.46, 0.09, T['leather'])  # main back
    for s_ in (-1, 1):
        part(0.46, 0.7, 0.1, 0.13, T['leather'], x=s_ * 0.2, off=-0.015)  # raised side wings
    part(0.9, 0.22, 0.4, 0.09, T['leather'])  # shoulder panel
    part(0.58, 0.64, 0.024, 0.012, T['leather_orange'], x=0.0, off=-0.052, bevel=0.004)  # centre stripe
    part(1.0, 0.1, 0.26, 0.07, T['leather_orange'], off=-0.01, bevel=0.03)  # head cushion
    around('metal', T['gunmetal'], (0.07, 0.5, 0.02), along(0.35, 0.0, 0.07), rx=-tilt, ry=turn, bevel=0.004)  # steel spine
    around('metal', T['gunmetal'], (0.14, 0.1, 0.12), at(0, 0.48, 0.2), ry=turn, bevel=0.01)  # the pivot
    # four-way arms: a post from the seat's side, and a padded rest
    for s in (-1, 1):
        post = at(s * 0.31, 0.52, 0.1)
        around("metal", T["gunmetal"], (0.04, 0.22, 0.06), post, ry=turn, bevel=0.008)
        around("furnish", T["plastic_soft"], (0.075, 0.04, 0.27), at(s * 0.31, 0.655, 0.02), ry=turn, bevel=0.015, seg=4, soft=True)
        around("metal", T["gunmetal"], (0.04, 0.03, 0.12), at(s * 0.31, 0.63, 0.1), ry=turn, bevel=0.006)


# -------------------------------------------------------------------------------------------------- the room
def lettering(body, size, pos, mat, extrude, bevel=0.0, spacing=1.0, kind="letter"):
    curve = bpy.data.curves.new(body, "FONT")
    curve.body = body
    curve.font = bpy.data.fonts.load(os.path.join(ROOT, "blender", "fonts", "syne-800.ttf"))
    curve.size = size
    curve.extrude = extrude
    curve.bevel_depth = bevel
    curve.bevel_resolution = 2
    curve.resolution_u = 8
    curve.align_x = "CENTER"
    curve.space_character = spacing
    holder = lib.link(bpy.data.objects.new(body, curve))
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(holder.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(holder)
    me.materials.clear()
    me.materials.append(mat)
    if not me.uv_layers:
        me.uv_layers.new(name="UVMap")
    obj = lib.link(bpy.data.objects.new(body, me))
    obj.location = lib.point(pos)
    obj.rotation_euler = (math.radians(90), 0, 0)
    return tag(obj, kind)


def slats(x0, x1, y0, y1, z, face=1, width=0.035, gap=0.02, depth=0.045, backing="felt"):
    """A wall of timber slats over felt: the room's acoustic panels. `face` is +1 for a wall facing +z."""
    blk("shell", T[backing], (x0, x1), (y0, y1), (z - 0.03 * face if face > 0 else z, z if face > 0 else z + 0.03))
    n = int((x1 - x0) / (width + gap))
    for k in range(n):
        xa = x0 + gap / 2 + k * (width + gap)
        if face > 0:
            blk("furnish", T["walnut"], (xa, xa + width), (y0 + 0.02, y1 - 0.02), (z, z + depth), bevel=0.004, tile=0.9, seg=1)
        else:
            blk("furnish", T["walnut"], (xa, xa + width), (y0 + 0.02, y1 - 0.02), (z - depth, z), bevel=0.004, tile=0.9, seg=1)


def side_slats(x, y0, y1, z0, z1, face=1, width=0.035, gap=0.02, depth=0.045):
    """The same, on a side wall (x fixed). `face` is +1 for a wall facing +x."""
    blk("shell", T["felt"], (x - 0.03 * face if face > 0 else x, x if face > 0 else x + 0.03), (y0, y1), (z0, z1))
    n = int((z1 - z0) / (width + gap))
    for k in range(n):
        za = z0 + gap / 2 + k * (width + gap)
        if face > 0:
            blk("furnish", T["walnut"], (x, x + depth), (y0 + 0.02, y1 - 0.02), (za, za + width), bevel=0.004, tile=0.9, seg=1)
        else:
            blk("furnish", T["walnut"], (x - depth, x), (y0 + 0.02, y1 - 0.02), (za, za + width), bevel=0.004, tile=0.9, seg=1)


def wall_display(x, y, z, face, w=1.22, h=0.69):
    """A 55-inch display on a slim frame, set in a recess: a live screen plus its housing."""
    cx = x
    if face > 0:
        blk("metal", T["black_metal"], (cx, cx + 0.05), (y - h / 2 - 0.02, y + h / 2 + 0.02), (z - w / 2 - 0.02, z + w / 2 + 0.02), bevel=0.006)
        s = blk("screen", T["screen"], (cx + 0.0505, cx + 0.052), (y - h / 2, y + h / 2), (z - w / 2, z + w / 2))
    else:
        blk("metal", T["black_metal"], (cx - 0.05, cx), (y - h / 2 - 0.02, y + h / 2 + 0.02), (z - w / 2 - 0.02, z + w / 2 + 0.02), bevel=0.006)
        s = blk("screen", T["screen"], (cx - 0.052, cx - 0.0505), (y - h / 2, y + h / 2), (z - w / 2, z + w / 2))
    s["screen_index"] = len([o for o in bpy.data.objects if o.get("screen_index") is not None])
    s["wall"] = face


def lights():
    def area(name, pos, target, size, power, colour=WHITE, size_y=None, spread=None):
        lib.area_light(name, pos, target, size, power, colour, size_y, spread)

    # soft ceiling light: long panels over the aisle and the stations
    for z in (-3.2, -0.4, 2.4):
        area(f"ceil{z}", (0, H - 0.1, z), (0, 0, z), 12.0, 900, "#fff1e0", size_y=0.5)
    # a wash down the feature wall from a cove, and one up its sign
    area("wash", (0, H - 0.25, Z0 + 0.45), (0, 1.0, Z0), 12.5, 420, "#ffe6cc", size_y=0.12)
    area("fill", (0, 2.4, Z1 - 0.5), (0, 1.2, 0), 10.0, 220, "#e8eeff", size_y=2.2)
    # warm side walls
    for s in (-1, 1):
        area(f"side{s}", (s * (X1 - 0.35), 2.0, 0), (s * 2, 1.2, 0), 8.0, 160, "#ffd9b0", size_y=0.6)
    # each station: a small light over the keyboard and the lit parts of the computer
    for sx in STATIONS:
        area(f"stn{sx}", (sx, H - 0.35, DESK_Z + 1.4), (sx, 0.8, DESK_Z), 0.8, 60, "#ffe9d2", size_y=0.8)


def room():
    for name, mat in materials().items():
        T[name] = mat
    # shell
    blk("floor", T["floor"], (X0, X1), (-0.02, 0.0), (Z0, Z1), seg=1, tile=3.0)
    blk("shell", T["ceiling"], (X0, X1), (H, H + 0.04), (Z0, Z1))
    # perimeter walls (the three sides; the entrance side is glazed)
    blk("shell", T["plaster"], (X0 - 0.2, X0), (0, H), (Z0, Z1))
    blk("shell", T["plaster"], (X1, X1 + 0.2), (0, H), (Z0, Z1))
    blk("shell", T["plaster"], (X0, X1), (0, H), (Z0 - 0.2, Z0))
    # the entrance wall: piers and a glass front
    blk("shell", T["plaster"], (X0, X1), (2.9, H), (Z1, Z1 + 0.2))
    for x0, x1 in ((X0, -4.4), (4.4, X1), (-0.05, 0.05)):
        blk("shell", T["plaster"], (x0, x1), (0, 2.9), (Z1, Z1 + 0.2))
    blk("glass", T["glass"], (-4.4, 4.4), (0.0, 2.9), (Z1 + 0.09, Z1 + 0.1))
    # a ceiling with a perimeter shadow gap, recessed panels and drops
    blk("shell", T["ceiling_dark"], (X0, X1), (H - 0.28, H), (Z0, Z0 + 0.3))
    blk("shell", T["ceiling_dark"], (X0, X1), (H - 0.28, H), (Z1 - 0.3, Z1))
    blk("shell", T["ceiling_dark"], (X0, X0 + 0.3), (H - 0.28, H), (Z0, Z1))
    blk("shell", T["ceiling_dark"], (X1 - 0.3, X1), (H - 0.28, H), (Z0, Z1))
    for z in (-3.2, -0.4, 2.4):
        blk("shell", T["ceiling_dark"], (X0 + 0.3, X1 - 0.3), (H - 0.12, H), (z - 0.5, z + 0.5), bevel=0.01)
        blk("glow", T["glow_white"], (-5.2, 5.2), (H - 0.125, H - 0.12), (z - 0.2, z + 0.2))
        for s in (-1, 1):
            blk("metal", T["black_metal"], (-5.26, 5.26), (H - 0.14, H - 0.1), (z + s * 0.21 - 0.01, z + s * 0.21 + 0.01), bevel=0.004)
    # the cove over the feature wall
    blk("shell", T["ceiling_dark"], (X0 + 0.3, X1 - 0.3), (H - 0.38, H - 0.28), (Z0 + 0.3, Z0 + 0.7), bevel=0.01)
    blk("glow", T["glow_soft"], (X0 + 0.6, X1 - 0.6), (H - 0.39, H - 0.385), (Z0 + 0.32, Z0 + 0.46))
    # the feature wall: slats over felt on the lower half, a dark panel carrying the sign above
    slats(X0 + 0.2, X1 - 0.2, 0.0, 1.75, Z0 + 0.04)
    blk("shell", T["panel_black"], (X0 + 0.2, X1 - 0.2), (1.75, H - 0.38), (Z0, Z0 + 0.06), bevel=0.01)
    # the side walls: slats in bays, a display in each of two
    side_slats(X0, 0.0, H - 0.28, Z0 + 0.3, Z1 - 0.3, face=1)
    side_slats(X1, 0.0, H - 0.28, Z0 + 0.3, Z1 - 0.3, face=-1)
    for z in (-2.6, 0.4):
        wall_display(X0 + 0.07, 1.65, z, 1)
        wall_display(X1 - 0.07, 1.65, z, -1)
    # a skirting of shadow, and a long rug under the stations
    blk("furnish", T["rug"], (-5.4, 5.4), (0.0, 0.012), (-4.5, -1.5), bevel=0.004, seg=1)
    # the sign: brushed letters standing off the dark panel on a lit halo
    z_sign = Z0 + 0.1
    blk("glow", T["glow_white"], (-3.1, 3.1), (2.2, 2.22), (z_sign + 0.005, z_sign + 0.012))
    lettering("FRONTLINE", 0.62, (0.0, 2.38, z_sign + 0.065), T["letter"], extrude=0.05, bevel=0.0015, spacing=1.03)
    lettering("COMING MARCH 25, 2027", 0.125, (-1.6, 1.99, z_sign + 0.04), T["letter"], extrude=0.012, spacing=1.12)
    lettering("IN DEVELOPMENT", 0.125, (2.1, 1.99, z_sign + 0.04), T["letter"], extrude=0.012, spacing=1.12)
    blk("glow", T["glow_orange"], (0.246, 0.254), (1.97, 2.12), (z_sign + 0.03, z_sign + 0.034))
    # the stations
    for i, sx in enumerate(STATIONS):
        desk(sx)
        chair(sx - 0.05, DESK_Z + 1.0, turn=(-1) ** i * 6)
    lights()


# ----------------------------------------------------------------------------------------------- cameras
VIEWS = {
    "hero": ((-1.6, 1.65, 3.4), (0.4, 1.2, -3.8), 50),
    "row": ((-5.4, 1.35, 0.6), (1.5, 1.0, -3.8), 54),
    "close": ((-0.2, 1.3, -1.2), (1.3, 1.0, -3.7), 46),
    "pc": ((3.0, 1.3, -2.1), (4.56, 1.05, -3.7), 34),
    "chair": ((-1.8, 1.25, -0.9), (-1.3, 0.85, -2.7), 42),
    "wide": ((0.0, 1.8, 4.2), (0.0, 1.6, -3.5), 62),
}


def configure(scene, samples):
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 3
    scene.cycles.transmission_bounces = 4
    scene.cycles.sample_clamp_indirect = 6.0
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.03
    scene.view_settings.view_transform = "Khronos PBR Neutral"
    scene.view_settings.exposure = 0.3


def world():
    w = bpy.data.worlds.new("w")
    bpy.context.scene.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.01, 0.01, 0.012, 1)
    w.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.2


def make():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    lib._cache.clear()
    T.clear()
    world()
    room()


def preview(view, samples, w, h, path=None):
    make()
    scene = bpy.context.scene
    configure(scene, samples)
    # screens glow a little in a preview, as the browser will make them
    for o in scene.objects:
        if o.get("screen_index") is not None:
            o.data.materials[0] = lib.material("screen_lit", "#1c2a22", 0.0, 0.3, emission="#6f8f78", strength=1.2)
    for m in bpy.data.materials:
        if m.name == "glass":
            b = m.node_tree.nodes["Principled BSDF"]
            b.inputs["Transmission Weight"].default_value = 1.0
            b.inputs["IOR"].default_value = 1.45
    pos, target, lens = VIEWS[view]
    cam = bpy.data.cameras.new("cam")
    cam.lens = 36 / (2 * math.tan(math.radians(lens) / 2)) * 0.5625 / 0.5625 if False else 18 / math.tan(math.radians(lens) / 2) * 0.5625 / 0.5625
    cam.sensor_width = 36
    cam.sensor_fit = "VERTICAL"
    cam.sensor_height = 24
    cam.lens = 12 / math.tan(math.radians(lens) / 2)
    obj = lib.link(bpy.data.objects.new("cam", cam))
    obj.location = lib.point(pos)
    obj.rotation_euler = (lib.point(target) - lib.point(pos)).to_track_quat("-Z", "Y").to_euler()
    scene.camera = obj
    scene.render.resolution_x, scene.render.resolution_y = w, h
    scene.render.image_settings.file_format = "JPEG"
    scene.render.filepath = path or os.path.join(OUT, "renders", f"{view}.jpg")
    os.makedirs(os.path.dirname(scene.render.filepath), exist_ok=True)
    bpy.ops.render.render(write_still=True)
    print("RENDERED", scene.render.filepath, flush=True)


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1 :]
    if argv[0] == "preview":
        preview(argv[1], int(argv[2]) if len(argv) > 2 else 24, int(argv[3]) if len(argv) > 3 else 960, int(argv[4]) if len(argv) > 4 else 540)
