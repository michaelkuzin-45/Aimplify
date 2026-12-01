"""Three original sports cars for the Maraval demonstration site, modelled here from numbers alone: a coupe, an open
spyder and a long grand tourer. No real manufacturer's design, badge or model file is used.

  blender -b --factory-startup --python scripts/blender/showcase/cars.py              build and export
  blender -b --factory-startup --python scripts/blender/showcase/cars.py -- preview   also render preview pictures

Axes: x forward, y to the left, z up (the web sees x forward, y up). Each car is lofted through cross-sections, rounded
by subdivision with creases along its shoulder and sill, then has its wheel arches and intakes cut from it.
"""
import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
OUT = os.path.join(ROOT, "blender", "showcase")
os.makedirs(OUT, exist_ok=True)


def mat(name, colour, metal=0.0, rough=0.4, emit=None, strength=0.0, coat=0.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*colour, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    if coat:
        b.inputs["Coat Weight"].default_value = coat
        b.inputs["Coat Roughness"].default_value = 0.03
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = strength
    return m


def materials():
    return {
        "paint": mat("paint", (0.42, 0.02, 0.012), 0.55, 0.24, coat=1.0),
        "glass": mat("glass", (0.008, 0.01, 0.014), 0.1, 0.03, coat=1.0),
        "dark": mat("dark", (0.006, 0.006, 0.007), 0.2, 0.55),
        "carbon": mat("carbon", (0.012, 0.012, 0.014), 0.5, 0.32, coat=0.6),
        "chrome": mat("chrome", (0.72, 0.74, 0.78), 1.0, 0.16),
        "head": mat("head", (0.8, 0.85, 0.9), 0.0, 0.2, (0.75, 0.88, 1.0), 12.0),
        "tail": mat("tail", (0.2, 0.0, 0.0), 0.0, 0.3, (1.0, 0.02, 0.01), 7.0),
        "tire": mat("tire", (0.008, 0.008, 0.008), 0.0, 0.82),
        "rim": mat("rim", (0.16, 0.16, 0.17), 1.0, 0.22),
        "disc": mat("disc", (0.3, 0.3, 0.31), 1.0, 0.42),
        "caliper": mat("caliper", (0.85, 0.42, 0.02), 0.4, 0.3, coat=0.7),
    }


def link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def obj_from(name, verts, faces, material, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(material)
    if smooth:
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(38))
    return link(bpy.data.objects.new(name, me))


def apply_all(obj):
    deps = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(obj.evaluated_get(deps))
    old = obj.data
    obj.modifiers.clear()
    obj.data = me
    bpy.data.meshes.remove(old)
    return obj


def lerp(a, b, t):
    return a + (b - a) * t


def at_x(table, x):
    """Smooth (Catmull-Rom) value of every column of a station table at position x. Rows are (x, v1, v2, ...)."""
    n = len(table)
    if x <= table[0][0]:
        return list(table[0][1:])
    if x >= table[-1][0]:
        return list(table[-1][1:])
    i = next(k for k in range(n - 1) if table[k][0] <= x <= table[k + 1][0])
    p0, p1, p2, p3 = table[max(0, i - 1)], table[i], table[i + 1], table[min(n - 1, i + 2)]
    t = (x - p1[0]) / (p2[0] - p1[0])
    out = []
    for c in range(1, len(p1)):
        m1 = (p2[c] - p0[c]) / max(1e-6, p2[0] - p0[0]) * (p2[0] - p1[0])
        m2 = (p3[c] - p1[c]) / max(1e-6, p3[0] - p1[0]) * (p2[0] - p1[0])
        t2, t3 = t * t, t * t * t
        out.append((2 * t3 - 3 * t2 + 1) * p1[c] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[c] + (t3 - t2) * m2)
    return out


def loft(name, sections, material, creases=()):
    """A closed, left-right symmetric skin through half cross-sections [(x, [(y, z), ...bottom centre → top centre])]."""
    ring = len(sections[0][1])
    around = 2 * ring - 2
    verts, faces = [], []
    for x, half in sections:
        full = [(x, y, z) for y, z in half] + [(x, -y, z) for y, z in reversed(half[1:-1])]
        verts += full
    for s in range(len(sections) - 1):
        a, b = s * around, (s + 1) * around
        for i in range(around):
            j = (i + 1) % around
            faces.append((a + i, a + j, b + j, b + i))
    # the two ends, closed with strips across so subdivision stays even
    for s, flip in ((0, True), (len(sections) - 1, False)):
        base = s * around
        left = [base + i for i in range(ring)]
        right = [base] + [base + around - i for i in range(1, ring - 1)] + [base + ring - 1]
        for i in range(ring - 1):
            f = [left[i], left[i + 1], right[i + 1], right[i]]
            f = list(dict.fromkeys(f))
            faces.append(tuple(reversed(f)) if flip else tuple(f))
    obj = obj_from(name, verts, faces, material)
    if creases:
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        layer = bm.edges.layers.float.get("crease_edge") or bm.edges.layers.float.new("crease_edge")
        bm.verts.ensure_lookup_table()
        for index, weight in creases:
            for side in (index, around - index if 0 < index < ring - 1 else None):
                if side is None:
                    continue
                for e in bm.edges:
                    a, b = e.verts[0].index, e.verts[1].index
                    if a % around == side and b % around == side:
                        e[layer] = weight
        bm.to_mesh(obj.data)
        bm.free()
    return obj


def subdivide(obj, levels=3):
    m = obj.modifiers.new("sub", "SUBSURF")
    m.levels = m.render_levels = levels
    apply_all(obj)
    obj.data.shade_smooth()
    obj.data.set_sharp_from_angle(angle=math.radians(46))
    return obj


def cut(body, tool):
    m = body.modifiers.new("cut", "BOOLEAN")
    m.operation = "DIFFERENCE"
    m.solver = "EXACT"
    m.object = tool
    m.material_mode = "TRANSFER"
    apply_all(body)
    bpy.data.objects.remove(tool)


def cylinder_y(name, x, z, radius, y0, y1, material, sides=64):
    verts, faces = [], []
    for y in (y0, y1):
        verts += [(x + radius * math.cos(2 * math.pi * i / sides), y, z + radius * math.sin(2 * math.pi * i / sides)) for i in range(sides)]
    for i in range(sides):
        j = (i + 1) % sides
        faces.append((i, j, sides + j, sides + i))
    faces.append(tuple(range(sides)))
    faces.append(tuple(range(2 * sides - 1, sides - 1, -1)))
    return obj_from(name, verts, faces, material, False)


def prism(name, outline, y0, y1, material):
    """A solid from an (x, z) outline pushed from y0 to y1."""
    n = len(outline)
    verts = [(x, y0, z) for x, z in outline] + [(x, y1, z) for x, z in outline]
    faces = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    faces += [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    return obj_from(name, verts, faces, material, False)


def slab(name, outline, z0, z1, material, bevel=0.012):
    """A solid from an (x, y) outline between two heights."""
    n = len(outline)
    verts = [(x, y, z0) for x, y in outline] + [(x, y, z1) for x, y in outline]
    faces = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    faces += [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
    obj = obj_from(name, verts, faces, material, False)
    if bevel:
        m = obj.modifiers.new("b", "BEVEL")
        m.width = bevel
        m.segments = 2
        apply_all(obj)
    return obj


def tube(name, points, radius, material, closed=False):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius
    curve.bevel_resolution = 2
    curve.use_fill_caps = True
    spline = curve.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for i, p in enumerate(points):
        spline.points[i].co = (*p, 1)
    spline.use_cyclic_u = closed
    holder = link(bpy.data.objects.new(name + "_c", curve))
    deps = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(holder.evaluated_get(deps))
    bpy.data.objects.remove(holder)
    me.materials.clear()
    me.materials.append(material)
    me.shade_smooth()
    return link(bpy.data.objects.new(name, me))


class Surface:
    """Rays onto the finished body, so lamps and shut lines lie exactly on it."""

    def __init__(self, obj):
        self.tree = BVHTree.FromObject(obj, bpy.context.evaluated_depsgraph_get())

    def hit(self, origin, direction, lift=0.004):
        p, n, _, _ = self.tree.ray_cast(Vector(origin), Vector(direction).normalized())
        return None if p is None else tuple(p + n * lift)

    def line(self, rays, lift=0.004):
        out = []
        for o, d in rays:
            p = self.hit(o, d, lift)
            if p:
                out.append(p)
        return out


# --- the three bodies ------------------------------------------------------------------------------
# x, floor, sill, widest height, shoulder height, centre height, half width, shoulder half width
BODIES = {
    "corsa": [
        (-2.24, 0.36, 0.47, 0.62, 0.80, 0.815, 0.80, 0.70),
        (-2.08, 0.27, 0.40, 0.62, 0.87, 0.865, 0.94, 0.80),
        (-1.74, 0.20, 0.34, 0.62, 0.945, 0.885, 1.00, 0.84),
        (-1.34, 0.18, 0.33, 0.60, 0.975, 0.895, 1.015, 0.85),
        (-0.90, 0.17, 0.32, 0.55, 0.875, 0.865, 0.965, 0.82),
        (-0.40, 0.17, 0.31, 0.50, 0.765, 0.805, 0.905, 0.79),
        (0.20, 0.17, 0.31, 0.50, 0.745, 0.785, 0.905, 0.79),
        (0.80, 0.17, 0.32, 0.54, 0.825, 0.750, 0.940, 0.80),
        (1.36, 0.18, 0.33, 0.60, 0.895, 0.690, 0.990, 0.82),
        (1.80, 0.19, 0.31, 0.50, 0.725, 0.585, 0.960, 0.79),
        (2.12, 0.19, 0.28, 0.37, 0.505, 0.470, 0.855, 0.66),
        (2.30, 0.22, 0.27, 0.32, 0.385, 0.375, 0.620, 0.46),
    ],
    "meridian": [
        (-2.42, 0.38, 0.52, 0.68, 0.88, 0.895, 0.78, 0.66),
        (-2.26, 0.28, 0.44, 0.67, 0.93, 0.945, 0.92, 0.78),
        (-1.88, 0.21, 0.36, 0.65, 0.985, 0.965, 0.99, 0.83),
        (-1.44, 0.19, 0.35, 0.62, 1.000, 0.955, 1.005, 0.84),
        (-0.90, 0.18, 0.34, 0.58, 0.905, 0.925, 0.955, 0.82),
        (-0.30, 0.18, 0.33, 0.55, 0.825, 0.860, 0.915, 0.80),
        (0.40, 0.18, 0.33, 0.55, 0.810, 0.835, 0.915, 0.80),
        (0.98, 0.18, 0.34, 0.58, 0.880, 0.815, 0.950, 0.81),
        (1.56, 0.19, 0.35, 0.62, 0.930, 0.780, 0.985, 0.82),
        (2.02, 0.20, 0.33, 0.53, 0.785, 0.695, 0.955, 0.79),
        (2.34, 0.21, 0.30, 0.42, 0.600, 0.585, 0.870, 0.68),
        (2.52, 0.24, 0.30, 0.37, 0.475, 0.465, 0.640, 0.50),
    ],
}
BODIES["aperta"] = BODIES["corsa"]

# x, roof height, half width at the base (the base follows the body)
CABINS = {
    "corsa": [(-1.50, 0.915, 0.46), (-1.15, 0.985, 0.56), (-0.75, 1.105, 0.66), (-0.30, 1.195, 0.70), (0.12, 1.185, 0.70), (0.50, 1.055, 0.72), (0.82, 0.900, 0.72), (1.06, 0.765, 0.66)],
    "meridian": [(-2.12, 0.975, 0.44), (-1.68, 1.095, 0.58), (-1.10, 1.235, 0.67), (-0.45, 1.315, 0.71), (0.12, 1.295, 0.71), (0.60, 1.150, 0.73), (0.98, 0.965, 0.73), (1.24, 0.825, 0.66)],
}

SPECS = {
    "corsa": {"front": 1.38, "rear": -1.34, "radius": 0.365, "track": 0.845},
    "aperta": {"front": 1.38, "rear": -1.34, "radius": 0.365, "track": 0.845},
    "meridian": {"front": 1.58, "rear": -1.46, "radius": 0.38, "track": 0.845},
}


def body_sections(table, steps=34):
    x0, x1 = table[0][0], table[-1][0]
    out = []
    for k in range(steps):
        # stations crowd toward the ends, where the shape turns fastest
        t = k / (steps - 1)
        t = 0.5 - 0.5 * math.cos(math.pi * t) * 0.55 - 0.45 * (0.5 - t)  * 0 - 0.0 if False else t
        x = lerp(x0, x1, t)
        zb, zs, zw, zsh, zt, w, wsh = at_x(table, x)
        half = [
            (0.0, zb), (w * 0.62, zb), (w * 0.90, zb + 0.012), (w * 0.955, zb + 0.075), (w * 0.975, zs),
            (w * 1.0, zw), (w * 0.975, lerp(zw, zsh, 0.55)), (wsh, zsh), (wsh * 0.84, lerp(zsh, zt, 0.5) + 0.006),
            (wsh * 0.50, lerp(zsh, zt, 0.94)), (0.0, zt),
        ]
        out.append((x, half))
    return out


def cabin_sections(name, table, steps=22):
    cab = CABINS[name]
    out = []
    for k in range(steps):
        x = lerp(cab[0][0], cab[-1][0], k / (steps - 1))
        roof, wide = at_x(cab, x)
        zb, zs, zw, zsh, zt, w, wsh = at_x(table, x)
        base = zt - 0.07
        high = max(base + 0.025, roof)
        half = [(0.0, base), (wide * 0.8, base), (wide, base + 0.05), (wide * 0.93, lerp(base, high, 0.5)), (wide * 0.76, lerp(base, high, 0.84)), (wide * 0.45, lerp(base, high, 0.975)), (0.0, high)]
        out.append((x, half))
    return out


def car(name, M):
    table = BODIES[name]
    spec = SPECS[name]
    parts = []
    body = subdivide(loft(f"{name}:paint", body_sections(table), M["paint"], creases=((3, 0.55), (7, 0.42), (2, 0.5))), 2)
    # wheel arches
    for x in (spec["front"], spec["rear"]):
        for s in (-1, 1):
            cut(body, cylinder_y("arch", x, spec["radius"] + 0.002, spec["radius"] + 0.048, s * 0.62, s * 1.4, M["dark"]))
    front, rear = spec["front"], spec["rear"]
    nose, tail = table[-1][0], table[0][0]
    # side intakes ahead of the rear wheels, and the openings in the nose
    for s in (-1, 1):
        a = rear + 0.47
        cut(body, prism("intake", [(a, 0.43), (a + 0.46, 0.50), (a + 0.62, 0.64), (a + 0.12, 0.69)], s * 0.82, s * 1.3, M["dark"]))
        cut(body, prism("brake_duct", [(nose - 0.34, 0.235), (nose + 0.2, 0.235), (nose + 0.2, 0.345), (nose - 0.22, 0.37)], s * 0.46, s * 0.75, M["dark"]))
    cut(body, prism("mouth", [(nose - 0.16, 0.225), (nose + 0.2, 0.225), (nose + 0.2, 0.30), (nose - 0.1, 0.31)], -0.34, 0.34, M["dark"]))
    cut(body, prism("rear_vent", [(tail - 0.2, 0.40), (tail + 0.1, 0.40), (tail + 0.13, 0.60), (tail - 0.2, 0.60)], -0.56, 0.56, M["dark"]))
    parts.append(body)
    skin = Surface(body)

    if name != "aperta":
        sections = cabin_sections(name, table)
        cabin = loft(f"{name}:glass", sections, M["glass"], creases=((2, 0.3),))
        # the roof panel and rear pillars take the body colour, chosen on the control cage so their edges stay smooth
        cabin.data.materials.append(M["paint"])
        cab = CABINS[name]
        ring = len(sections[0][1])
        around = 2 * ring - 2
        for index, poly in enumerate(cabin.data.polygons):
            if index >= (len(sections) - 1) * around:
                continue
            s, i = divmod(index, around)
            j = i if i < ring - 1 else around - 1 - i
            x = (sections[s][0] + sections[s + 1][0]) / 2
            roof = j >= 4 and cab[1][0] + 0.25 < x < 0.2
            pillar = j in (2, 3) and x < cab[2][0] - 0.05
            if roof or pillar:
                poly.material_index = 1
        cabin = subdivide(cabin, 3)
        parts.append(cabin)
        lid = Surface(cabin)
        # a fine bright line round the side windows
        for s in (-1, 1):
            xs = [lerp(cab[1][0] + 0.2, cab[-1][0] - 0.08, k / 40) for k in range(41)]
            pts = lid.line([((x, s * 1.6, at_x(cab, x)[0] - 0.075), (0, -s, 0)) for x in xs], 0.003)
            if len(pts) > 3:
                parts.append(tube(f"{name}:carbon.window{s}", pts, 0.005, M["carbon"]))
    else:
        # an open cockpit: a tub, a low screen, two seats and fairings behind the heads
        tub = loft(f"{name}:tub", [(x, [(0.0, 0.60), (w * 0.8, 0.60), (w, 0.68), (w * 0.96, 0.80), (w * 0.6, 0.99), (0.0, 0.99)]) for x, w in ((-0.92, 0.50), (-0.55, 0.62), (0.2, 0.64), (0.74, 0.56))], M["dark"])
        cut(body, subdivide(tub, 1))
        floor = slab(f"{name}:dark.floor", [(-0.9, -0.55), (0.72, -0.55), (0.72, 0.55), (-0.9, 0.55)], 0.47, 0.53, M["dark"])
        parts.append(floor)
        skin = Surface(body)
        for s in (-1, 1):
            seat = loft(f"{name}:carbon.seat{s}", [(x, [(0.0, z - 0.09), (0.17, z - 0.07), (0.21, z), (0.17, z + 0.06), (0.0, z + 0.05)]) for x, z in ((-0.72, 0.93), (-0.62, 0.80), (-0.45, 0.62), (-0.1, 0.58), (0.12, 0.62))], M["carbon"])
            subdivide(seat, 2)
            seat.location.y = s * 0.31
            parts.append(seat)
            hump = loft(f"{name}:paint.hump{s}", [(x, [(0.0, z0), (w * 0.9, z0), (w, lerp(z0, z1, 0.5)), (w * 0.6, z1), (0.0, z1 + 0.015)]) for x, w, z0, z1 in ((-1.75, 0.04, 0.84, 0.87), (-1.35, 0.15, 0.82, 0.96), (-0.98, 0.20, 0.80, 1.06), (-0.84, 0.17, 0.80, 1.03))], M["paint"])
            subdivide(hump, 3)
            hump.location.y = s * 0.33
            parts.append(hump)
            parts.append(tube(f"{name}:chrome.hoop{s}", [(-0.86, s * 0.33 + dy, 0.86 + 0.2 * math.cos(dy * 6.5)) for dy in [i / 20 * 0.4 - 0.2 for i in range(21)]], 0.018, M["chrome"]))
        wheel_ring = [(0.50, 0.31 + 0.15 * math.cos(a), 0.79 + 0.12 * math.sin(a)) for a in [i / 32 * 2 * math.pi for i in range(32)]]
        parts.append(tube(f"{name}:carbon.steer", wheel_ring, 0.017, M["carbon"], True))
        screen_pts = [(0.98 - 0.16 * (1 - (i / 24 * 2 - 1) ** 2) - 0.1, (i / 24 * 2 - 1) * 0.74, 0.93 - 0.09 * (i / 24 * 2 - 1) ** 4) for i in range(25)]
        base_pts = [(x + 0.2, y, 0.755) for x, y, z in screen_pts]
        n = len(screen_pts)
        parts.append(obj_from(f"{name}:glass.screen", base_pts + screen_pts, [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], M["glass"]))
        parts.append(tube(f"{name}:chrome.screenline", screen_pts, 0.008, M["chrome"]))

    # lamps: a blade each side at the front, a full-width bar across the tail
    for s in (-1, 1):
        ys = [s * lerp(0.36, 0.76, k / 22) for k in range(23)]
        pts = skin.line([((nose + 1.0, y, 0.405 + 0.11 * ((abs(y) - 0.36) / 0.4) ** 1.3), (-1, 0, -0.02)) for y in ys], 0.006)
        if len(pts) > 3:
            parts.append(tube(f"{name}:head.{s}", pts, 0.017, M["head"]))
        under = skin.line([((nose + 1.0, y, 0.372 + 0.075 * ((abs(y) - 0.36) / 0.4) ** 1.3), (-1, 0, -0.02)) for y in ys[2:-3]], 0.004)
        if len(under) > 3:
            parts.append(tube(f"{name}:dark.lamp{s}", under, 0.016, M["dark"]))
    bar_z = 0.735 if name != "meridian" else 0.80
    bar = skin.line([((tail - 1.0, lerp(-0.72, 0.72, k / 60), bar_z), (1, 0, 0)) for k in range(61)], 0.005)
    if len(bar) > 3:
        parts.append(tube(f"{name}:tail.bar", bar, 0.014, M["tail"]))

    # shut lines: doors, bonnet and engine cover
    for s in (-1, 1):
        door = [(front - 0.55, 0.72), (front - 0.62, 0.36), (front - 0.75, 0.30), (rear + 0.98, 0.30), (rear + 0.9, 0.46), (rear + 0.84, 0.74)]
        rays = []
        for (x0, z0), (x1, z1) in zip(door, door[1:]):
            for k in range(14):
                rays.append(((lerp(x0, x1, k / 14), s * 1.8, lerp(z0, z1, k / 14)), (0, -s, 0)))
        pts = skin.line(rays, 0.001)
        if len(pts) > 5:
            parts.append(tube(f"{name}:dark.door{s}", pts, 0.0032, M["dark"]))
        hood = skin.line([((lerp(front - 0.35, nose - 0.18, k / 30), s * lerp(0.56, 0.40, k / 30), 2.0), (0, 0, -1)) for k in range(31)], 0.001)
        if len(hood) > 5:
            parts.append(tube(f"{name}:dark.hood{s}", hood, 0.0032, M["dark"]))
        handle = skin.line([((rear + 1.05 + k * 0.02, s * 1.8, 0.70), (0, -s, 0)) for k in range(9)], 0.007)
        if len(handle) > 3:
            parts.append(tube(f"{name}:chrome.handle{s}", handle, 0.008, M["chrome"]))

    # splitter, sills, diffuser and tail pipes
    parts.append(slab(f"{name}:carbon.splitter", [(nose - 0.62, 0.90), (nose - 0.14, 0.82), (nose + 0.035, 0.46), (nose + 0.07, 0.0), (nose + 0.035, -0.46), (nose - 0.14, -0.82), (nose - 0.62, -0.90)], 0.155, 0.19, M["carbon"]))
    for s in (-1, 1):
        parts.append(slab(f"{name}:carbon.sill{s}", [(rear + 0.45, s * 0.80), (front - 0.45, s * 0.80), (front - 0.48, s * 0.975), (rear + 0.48, s * 0.995)], 0.15, 0.215, M["carbon"]))
        # mirrors on slim arms
        mx = front - 0.55 if name != "meridian" else front - 0.62
        mz = 0.90 if name != "meridian" else 0.97
        arm = tube(f"{name}:carbon.arm{s}", [(mx - 0.03, s * 0.72, mz - 0.09), (mx - 0.06, s * 0.98, mz)], 0.014, M["carbon"])
        shell = loft(f"{name}:paint.mirror{s}", [(x, [(0.0, -h), (w * 0.8, -h * 0.8), (w, 0.0), (w * 0.8, h * 0.8), (0.0, h)]) for x, w, h in ((-0.09, 0.07, 0.02), (-0.03, 0.12, 0.052), (0.05, 0.10, 0.045), (0.1, 0.03, 0.012))], M["paint"])
        subdivide(shell, 3)
        shell.location = (mx - 0.05, s * 1.07, mz + 0.01)
        parts += [arm, shell]
    parts.append(slab(f"{name}:carbon.diffuser", [(tail + 0.42, -0.74), (tail + 0.42, 0.74), (tail + 0.02, 0.66), (tail + 0.02, -0.66)], 0.2, 0.31, M["carbon"]))
    for i in range(-3, 4):
        parts.append(prism(f"{name}:carbon.fin{i + 3}", [(tail - 0.02, 0.17), (tail + 0.34, 0.17), (tail + 0.34, 0.24), (tail - 0.02, 0.30)], i * 0.19 - 0.008, i * 0.19 + 0.008, M["carbon"]))
    for s in (-1, 1):
        for dy in (0.0, 0.0):
            pipe = [(tail + 0.005, s * 0.33 + 0.075 * math.cos(a), 0.42 + 0.06 * math.sin(a)) for a in [i / 28 * 2 * math.pi for i in range(28)]]
            parts.append(tube(f"{name}:chrome.pipe{s}", pipe, 0.013, M["chrome"], True))
    return parts


# --- the wheel -----------------------------------------------------------------------------------
def lathe_y(name, profile, material, sides=64):
    """Turns (radius, y) pairs about the wheel's axle."""
    verts, faces = [], []
    for r, y in profile:
        verts += [(r * math.cos(2 * math.pi * i / sides), y, r * math.sin(2 * math.pi * i / sides)) for i in range(sides)]
    for k in range(len(profile) - 1):
        a, b = k * sides, (k + 1) * sides
        for i in range(sides):
            j = (i + 1) % sides
            faces.append((a + i, a + j, b + j, b + i))
    return obj_from(name, verts, faces, material)


def wheel(M, R=0.365):
    """A wheel facing +y (the left side), centred on its axle."""
    parts = []
    w = 0.135
    k = R / 0.365
    parts.append(lathe_y("wheel:tire", [(0.268 * k, -w), (0.31 * k, -w - 0.012), (0.345 * k, -w + 0.004), (0.362 * k, -w + 0.03), (R, -w + 0.055), (R, -0.045), (R - 0.006, -0.04), (R - 0.006, -0.032), (R, -0.027), (R, 0.027), (R - 0.006, 0.032), (R - 0.006, 0.04), (R, 0.045), (R, w - 0.055), (0.362 * k, w - 0.03), (0.345 * k, w - 0.004), (0.31 * k, w + 0.012), (0.268 * k, w)], M["tire"], 72))
    parts.append(lathe_y("wheel:rim.barrel", [(0.268 * k, w + 0.002), (0.272 * k, w + 0.012), (0.256 * k, w + 0.016), (0.244 * k, w - 0.004), (0.236 * k, w - 0.05), (0.232 * k, -w + 0.02), (0.268 * k, -w)], M["rim"], 72))
    # ten spokes in five pairs, dished toward the hub
    for pair in range(5):
        for s in (-1, 1):
            a = 2 * math.pi * pair / 5 + s * 0.17
            inner = 2 * math.pi * pair / 5 + s * 0.09
            path = []
            for i in range(9):
                t = i / 8
                r = lerp(0.062, 0.244 * k, t)
                ang = lerp(inner, a, t)
                y = w - 0.052 + 0.056 * t ** 1.7
                path.append((r, ang, y, lerp(0.030, 0.019, t)))
            verts, faces = [], []
            for r, ang, y, wide in path:
                tx, tz = -math.sin(ang), math.cos(ang)
                cx, cz = r * math.cos(ang), r * math.sin(ang)
                for dw, dy in ((-wide / 2, -0.03), (wide / 2, -0.03), (wide / 2 * 0.6, 0.0), (-wide / 2 * 0.6, 0.0)):
                    verts.append((cx + tx * dw, y + dy, cz + tz * dw))
            for i in range(8):
                a0, a1 = i * 4, (i + 1) * 4
                for q in range(4):
                    p = (q + 1) % 4
                    faces.append((a0 + q, a0 + p, a1 + p, a1 + q))
            faces.append((0, 3, 2, 1))
            faces.append((32, 33, 34, 35))
            parts.append(obj_from(f"wheel:rim.spoke{pair}{s}", verts, faces, M["rim"], False))
    parts.append(lathe_y("wheel:rim.hub", [(0.0, w - 0.02), (0.045, w - 0.022), (0.068, w - 0.045), (0.084, w - 0.07), (0.08, w - 0.09)], M["rim"], 40))
    parts.append(lathe_y("wheel:chrome.cap", [(0.0, w - 0.006), (0.024, w - 0.008), (0.031, w - 0.022)], M["chrome"], 32))
    for i in range(5):
        a = 2 * math.pi * (i + 0.5) / 5
        nut = lathe_y(f"wheel:chrome.nut{i}", [(0.0, w - 0.028), (0.008, w - 0.03), (0.011, w - 0.05)], M["chrome"], 10)
        nut.location = (0.05 * math.cos(a), 0, 0.05 * math.sin(a))
        parts.append(nut)
    parts.append(lathe_y("wheel:disc.face", [(0.075, -0.005), (0.208 * k, -0.005), (0.208 * k, 0.012), (0.2 * k, 0.015), (0.115, 0.015), (0.1, 0.03), (0.075, 0.03)], M["disc"], 72))
    # the caliper straddles the disc toward the back
    verts, faces = [], []
    steps = 16
    for i in range(steps + 1):
        a = math.radians(lerp(128, 212, i / steps))
        for r, y in ((0.138, -0.034), (0.226 * k, -0.034), (0.232 * k, -0.018), (0.232 * k, 0.034), (0.222 * k, 0.047), (0.15, 0.047), (0.138, 0.036)):
            verts.append((r * math.cos(a), y, r * math.sin(a)))
    for i in range(steps):
        a0, a1 = i * 7, (i + 1) * 7
        for q in range(7):
            p = (q + 1) % 7
            faces.append((a0 + q, a0 + p, a1 + p, a1 + q))
    faces.append(tuple(range(6, -1, -1)))
    faces.append(tuple(range(steps * 7, steps * 7 + 7)))
    parts.append(obj_from("wheel:caliper.body", verts, faces, M["caliper"], False))
    return parts


# --- make ------------------------------------------------------------------------------------------
def join(name, objects):
    bpy.context.view_layer.update()
    bm = bmesh.new()
    slots = []
    for o in objects:
        me = o.data.copy()
        me.transform(o.matrix_world)
        index = []
        for m in me.materials:
            if m not in slots:
                slots.append(m)
            index.append(slots.index(m))
        for p in me.polygons:
            p.material_index = index[p.material_index] if index else 0
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
    out = bpy.data.meshes.new(name)
    bm.to_mesh(out)
    bm.free()
    for m in slots:
        out.materials.append(m)
    for o in objects:
        bpy.data.objects.remove(o)
    out.shade_smooth()
    out.set_sharp_from_angle(angle=math.radians(40))
    return link(bpy.data.objects.new(name, out))


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    M = materials()
    made = {}
    for name in ("corsa", "aperta", "meridian"):
        made[name] = join(name, car(name, M))
        tris = sum(len(p.vertices) - 2 for p in made[name].data.polygons)
        print("CAR", name, tris, [round(v, 2) for v in made[name].dimensions], flush=True)
    rolling = join("wheel", wheel(M))
    print("WHEEL", sum(len(p.vertices) - 2 for p in rolling.data.polygons))
    for o in (*made.values(), rolling):
        if o.data.uv_layers:
            for layer in list(o.data.uv_layers):
                o.data.uv_layers.remove(layer)
    bpy.context.view_layer.update()
    for o in bpy.context.view_layer.objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "cars.glb"), use_selection=True, export_format="GLB", export_yup=True, export_apply=True, export_cameras=False, export_lights=False, export_animations=False)
    json.dump(SPECS, open(os.path.join(ROOT, "src", "showcase", "maraval", "cars.json"), "w"))
    print("EXPORTED", os.path.getsize(os.path.join(OUT, "cars.glb")))
    return made, rolling


def preview(made, rolling, names=("corsa", "aperta", "meridian"), views=("front", "side")):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 40
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 960, 540
    scene.view_settings.view_transform = "Khronos PBR Neutral"
    world = bpy.data.worlds.new("w")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.012, 0.012, 0.016, 1)
    ground = slab("ground", [(-9, -9), (9, -9), (9, 9), (-9, 9)], -0.05, 0.0, mat("floor", (0.016, 0.016, 0.018), 0.0, 0.18), 0.0)

    def softbox(pos, power, size, size_y, colour=(1, 1, 1)):
        light = bpy.data.lights.new("a", "AREA")
        light.shape = "RECTANGLE"
        light.size, light.size_y, light.energy, light.color = size, size_y, power, colour
        o = link(bpy.data.objects.new("a", light))
        o.location = pos
        o.rotation_euler = (Vector((0, 0, 0.5)) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()

    softbox((0, 0, 4.2), 190, 6.0, 1.2)
    softbox((1.5, -4.0, 2.2), 90, 5.0, 0.6)
    softbox((-1.5, 4.0, 2.4), 110, 5.0, 0.6, (0.75, 0.82, 1.0))
    softbox((-4.5, -1.0, 1.2), 50, 0.5, 2.4, (1.0, 0.7, 0.5))
    cam = link(bpy.data.objects.new("cam", bpy.data.cameras.new("cam")))
    scene.camera = cam
    cam.data.lens = 70
    copies = []
    for name, car_obj in made.items():
        car_obj.hide_render = True
    rolling.hide_render = True
    for name in names:
        made[name].hide_render = False
        spec = SPECS[name]
        wheels = []
        for x in (spec["front"], spec["rear"]):
            for s in (-1, 1):
                w = rolling.copy()
                w.hide_render = False
                link(w)
                w.location = (x, s * spec["track"], spec["radius"])
                w.scale = (spec["radius"] / 0.365, 1, spec["radius"] / 0.365)
                if s < 0:
                    w.rotation_euler = (0, 0, math.pi)
                wheels.append(w)
        for view in views:
            pos = {"front": (6.6, -4.6, 2.05), "side": (0.2, -9.2, 1.15), "rear": (-6.6, -4.4, 2.1), "top": (3.5, -3.5, 6.5)}[view]
            cam.location = pos
            cam.rotation_euler = (Vector((0, 0, 0.52)) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
            scene.render.filepath = os.path.join(OUT, f"{name}-{view}.png")
            bpy.ops.render.render(write_still=True)
            print("RENDERED", name, view, flush=True)
        for w in wheels:
            bpy.data.objects.remove(w)
        made[name].hide_render = True


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    made, rolling = build()
    if argv and argv[0] == "preview":
        preview(made, rolling, tuple(argv[1].split(",")) if len(argv) > 1 else ("corsa", "aperta", "meridian"), tuple(argv[2].split(",")) if len(argv) > 2 else ("front", "side"))
