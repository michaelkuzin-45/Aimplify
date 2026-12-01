"""Planting and lounge furniture for the salon, all original geometry. Plants are single leaves on stems (palm, fig,
olive and snake plant), so their silhouettes are open and uneven; seating is built from soft, crowned cushions.

`B` is the builder module (build.py), whose helpers these use. Positions are in the website's coordinates: x right,
y up, z toward the front of the building.
"""
import math
import random

import bmesh
import bpy
from mathutils import Matrix, Vector

UP = Vector((0.0, 1.0, 0.0))


# --- planting -----------------------------------------------------------------------------------------
class Growth:
    """Gathers one plant's leaves and stems into a single mesh, each corner carrying its own colour (no lightmap)."""

    def __init__(self, B, rng):
        self.B, self.rng = B, rng
        self.verts, self.faces, self.colours = [], [], []

    def shade(self, dark, light, lit):
        a, b = self.B.lib.hex_linear(dark), self.B.lib.hex_linear(light)
        lit = max(0.0, min(1.0, lit))
        return tuple(a[i] * (1 - lit) + b[i] * lit for i in range(3))

    def face(self, points, colours):
        n = len(self.verts)
        self.verts.extend(self.B.lib.point(p) for p in points)
        self.colours.extend(colours)
        self.faces.append(tuple(range(n, n + len(points))))

    def stem(self, path, r0, r1, colour="#3b2e20", sides=4):
        """A tapering stalk through the points of `path`."""
        rings = []
        for k, p in enumerate(path):
            along = (path[min(k + 1, len(path) - 1)] - path[max(k - 1, 0)]).normalized()
            side = along.orthogonal().normalized()
            other = along.cross(side)
            r = r0 + (r1 - r0) * k / max(1, len(path) - 1)
            rings.append([p + (side * math.cos(a) + other * math.sin(a)) * r for a in (2 * math.pi * i / sides for i in range(sides))])
        base = self.B.lib.hex_linear(colour)[:3]
        for k in range(len(path) - 1):
            for i in range(sides):
                j = (i + 1) % sides
                k_light = 0.55 + 0.6 * (i / sides)
                c = tuple(v * k_light for v in base)
                self.face([rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]], [c] * 4)

    def blade(self, root, direction, face, length, width, dark, light, lit, fold=0.18, droop=0.0, fine=True):
        """One leaf from `root` along `direction`, lying across `face`, folded along its midrib."""
        d = direction.normalized()
        side = d.cross(face)
        side = side.normalized() if side.length > 1e-4 else d.orthogonal().normalized()
        up = side.cross(d).normalized()
        if up.y < 0:
            up.negate()

        def at(t, w):
            return root + d * (length * t) + side * (width * w) + up * (abs(w) * width * fold * 2) - UP * (droop * length * t * t)

        mid = self.shade(dark, light, lit)
        edge = self.shade(dark, light, lit * 0.8)
        far = self.shade(dark, light, lit * 1.15)
        if not fine:
            self.face([at(0, 0), at(0.45, -0.5), at(1, 0), at(0.45, 0.5)], [edge, mid, far, mid])
            return
        spine = [at(0, 0), at(0.34, 0), at(0.72, 0), at(1, 0)]
        left = [at(0.3, -0.5), at(0.72, -0.42)]
        right = [at(0.3, 0.5), at(0.72, 0.42)]
        self.face([spine[0], left[0], spine[1]], [edge, edge, mid])
        self.face([spine[0], spine[1], right[0]], [edge, mid, mid])
        self.face([spine[1], left[0], left[1], spine[2]], [mid, edge, edge, mid])
        self.face([spine[1], spine[2], right[1], right[0]], [mid, mid, mid, mid])
        self.face([spine[2], left[1], spine[3]], [far, edge, far])
        self.face([spine[2], spine[3], right[1]], [far, far, mid])

    def done(self, area, name):
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.verts, [], self.faces)
        me.update()
        attr = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
        for i, colour in enumerate(self.colours):
            attr.data[i].color = (*colour[:3], 1.0)
        mat = bpy.data.materials.get("foliage")
        if not mat:
            mat = bpy.data.materials.new("foliage")
            mat.use_nodes = True
            nodes, links = mat.node_tree.nodes, mat.node_tree.links
            node = nodes.new("ShaderNodeVertexColor")
            node.layer_name = "Col"
            links.new(node.outputs["Color"], nodes["Principled BSDF"].inputs["Base Color"])
            nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.8
        me.materials.append(mat)
        return self.B.tag(self.B.lib.link(bpy.data.objects.new(name, me)), area, "foliage")


def _heading(angle, rise):
    return Vector((math.cos(angle) * math.cos(rise), math.sin(rise), math.sin(angle) * math.cos(rise)))


def _bend(start, direction, length, steps, rng, pull=0.0, wander=0.0):
    """A path that leaves `start` along `direction`, bending down (pull > 0) or up, with a little crookedness."""
    points, d = [start.copy()], direction.normalized()
    for _ in range(steps):
        d = (d - UP * pull + Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1))) * wander).normalized()
        points.append(points[-1] + d * (length / steps))
    return points


def palm(g, base, tall):
    """A kentia palm: slender canes, long arching fronds of narrow leaflets."""
    rng = g.rng
    count = 11
    for k in range(count):
        turn = k * 2.39996 + rng.uniform(-0.2, 0.2)
        young = k / count
        foot = base + Vector((math.cos(turn) * 0.05, 0.0, math.sin(turn) * 0.05))
        rise = 0.95 + 0.5 * young + rng.uniform(-0.12, 0.12)
        cane = _bend(foot, _heading(turn, 1.4 - 0.25 * (1 - young)), tall * (0.26 + 0.34 * young), 4, rng, 0.0, 0.05)
        g.stem(cane, 0.016, 0.01, "#4a5226")
        frond = _bend(cane[-1], _heading(turn, rise), tall * (0.46 + 0.12 * rng.random()), 8, rng, 0.17 + 0.06 * (1 - young), 0.015)
        g.stem(frond, 0.009, 0.002, "#51602c", 3)
        for i in range(1, 22):
            t = i / 22
            seg = min(int(t * 8), 7)
            p = frond[seg].lerp(frond[seg + 1], t * 8 - seg)
            along = (frond[seg + 1] - frond[seg]).normalized()
            across = along.cross(UP)
            across = across.normalized() if across.length > 1e-4 else Vector((1, 0, 0))
            size = tall * 0.2 * math.sin(math.pi * (0.12 + 0.82 * t)) * rng.uniform(0.85, 1.12)
            lit = 0.22 + 0.55 * young + 0.28 * rng.random()
            for s in (-1, 1):
                d = (across * s * 0.85 + along * 0.65 - UP * rng.uniform(0.05, 0.3)).normalized()
                g.blade(p, d, UP, size, size * 0.11, "#0e1f0c", "#6c8a3c", lit, 0.35, 0.28, False)


def fig(g, base, tall):
    """A fiddle-leaf fig: a few upright stems carrying large, glossy, broad leaves."""
    rng = g.rng
    for k in range(3):
        turn = k * 2.1 + rng.uniform(-0.3, 0.3)
        reach = tall * (0.97 - 0.17 * k)
        stem = _bend(base + Vector((math.cos(turn) * 0.04, 0.0, math.sin(turn) * 0.04)), _heading(turn, 1.42), reach, 7, rng, -0.03, 0.07)
        g.stem(stem, 0.022 * tall / 2.4, 0.006, "#4a3a27", 5)
        leaves = 22
        for i in range(leaves):
            t = 0.38 + 0.62 * i / (leaves - 1)
            seg = min(int(t * 7), 6)
            p = stem[seg].lerp(stem[seg + 1], t * 7 - seg)
            a = turn + i * 2.39996
            d = _heading(a, rng.uniform(0.05, 0.75) + 0.5 * max(0.0, t - 0.86) * 6)
            size = tall * 0.115 * rng.uniform(0.75, 1.15) * (1.0 if t < 0.92 else 0.72)
            tip = p + d * 0.05
            g.stem([p, tip], 0.004, 0.003, "#4c5a28", 3)
            g.blade(tip, d, _heading(a, 1.3), size, size * 0.66, "#0c1c0a", "#52772f", 0.12 + 0.6 * t * rng.uniform(0.6, 1.1) + 0.2 * rng.random(), 0.16, 0.2)


def olive(g, base, tall):
    """An indoor olive: crooked trunks, reaching branches and sprays of small silver-green leaves, light showing through."""
    rng = g.rng
    for k in range(2):
        turn = k * math.pi + rng.uniform(-0.5, 0.5)
        trunk = _bend(base + Vector((math.cos(turn) * 0.035, 0.0, math.sin(turn) * 0.035)), _heading(turn, 1.38), tall * (0.56 - 0.08 * k), 6, rng, -0.02, 0.14)
        g.stem(trunk, 0.034 * tall / 2.7, 0.015, "#55432f", 6)
        for b in range(6):
            a = turn + b * 1.9 + rng.uniform(-0.4, 0.4)
            start = trunk[3 + b % 4]
            limb = _bend(start, _heading(a, rng.uniform(0.25, 1.15)), tall * rng.uniform(0.2, 0.38), 4, rng, 0.03, 0.18)
            g.stem(limb, 0.012, 0.003, "#4c3d2a", 4)
            for s in range(7):
                at = limb[1 + s % 4]
                spray = _bend(at, _heading(a + rng.uniform(-1.6, 1.6), rng.uniform(-0.25, 0.9)), tall * rng.uniform(0.07, 0.15), 3, rng, 0.14, 0.12)
                g.stem(spray, 0.003, 0.0012, "#4f5230", 3)
                for i in range(16):
                    t = (i + 1) / 16
                    seg = min(int(t * 3), 2)
                    p = spray[seg].lerp(spray[seg + 1], t * 3 - seg)
                    along = (spray[seg + 1] - spray[seg]).normalized()
                    out = _heading(rng.uniform(0, 6.28), rng.uniform(-0.5, 0.6))
                    d = (along * 0.75 + out * 0.75).normalized()
                    height = (p.y - base.y) / tall
                    silver = rng.random()
                    g.blade(p, d, out.orthogonal(), tall * rng.uniform(0.026, 0.04), tall * 0.0085, "#18230f", "#a3ae86" if silver > 0.72 else "#6f8148", 0.15 + 0.65 * height * rng.uniform(0.5, 1.2), 0.2, 0.05, False)


def swords(g, base, tall, spread):
    """A snake plant: upright, pointed blades with a pale margin, each twisting a little."""
    rng = g.rng
    for k in range(17):
        a = k * 2.39996
        r = spread * math.sqrt((k + 0.5) / 17)
        root = base + Vector((math.cos(a) * r, 0.0, math.sin(a) * r))
        height = tall * rng.uniform(0.55, 1.0)
        lean = _heading(a, rng.uniform(1.28, 1.52))
        path = _bend(root, lean, height, 5, rng, 0.012, 0.035)
        side = Vector((math.cos(a + 1.57 + rng.uniform(-0.6, 0.6)), 0.0, math.sin(a + 1.57)))
        widths = (0.026, 0.044, 0.046, 0.038, 0.022, 0.0)
        lit = 0.25 + 0.6 * rng.random()
        dark, pale = g.shade("#0b180c", "#3c5a30", lit), g.shade("#4c5524", "#b3b46a", lit)
        for i in range(5):
            twist = Matrix.Rotation(i * 0.16, 3, "Y")
            next_twist = Matrix.Rotation((i + 1) * 0.16, 3, "Y")
            s0, s1 = (twist @ side).normalized(), (next_twist @ side).normalized()
            p0, p1 = path[i], path[i + 1]
            w0, w1 = widths[i], widths[i + 1]
            for part, edge in ((-1, True), (1, True)):
                g.face([p0, p0 + s0 * w0 * part * 0.72, p1 + s1 * w1 * part * 0.72, p1], [dark] * 4)
                g.face([p0 + s0 * w0 * part * 0.72, p0 + s0 * w0 * part, p1 + s1 * w1 * part, p1 + s1 * w1 * part * 0.72], [pale] * 4)


KINDS = {"palm": palm, "fig": fig, "olive": olive}


def tree(B, area, x, y, z, tall=2.8, vessel=True, kind="olive", mat=None):
    """A potted tree: "olive", "fig" (also "ficus") or "palm"."""
    base = y
    if vessel:
        h = 0.5 + 0.05 * tall
        B.pot(area, mat or B.T["ceramic"], x, y, z, 0.2 + 0.08 * tall, h)
        base = y + h * 0.86
    kind = "fig" if kind == "ficus" else kind
    g = Growth(B, random.Random(int(abs(x * 131 + z * 977 + y * 17)) + len(kind)))
    KINDS[kind](g, Vector((x, base, z)), tall)
    g.done(area, "leaves")


def snake_plant(B, area, x, y, z, tall=0.7, spread=0.16):
    g = Growth(B, random.Random(int(abs(x * 211 + z * 613 + y * 7)) + 3))
    swords(g, Vector((x, y, z)), tall, spread)
    g.done(area, "swords")


# --- soft furnishing ----------------------------------------------------------------------------------
def cushion(B, area, mat, centre, size, soft=(0.34, 0.22), crown=0.0, yaw=0.0, tilt=0.0, around=None, name="cushion"):
    """A soft, rounded volume: `size` is (width, height, depth). `soft` rounds it top-to-bottom and in plan (small is
    boxier, 1 is round). `crown` plumps the top. `yaw` turns it about the vertical and `tilt` leans it back (degrees)."""
    a, b, c = (s / 2 for s in size)
    e1, e2 = soft
    # small flutes need few facets; seats and sofas a few more
    around_n, up_n = (26, 10) if max(size[0], size[2]) > 0.5 else (20, 9) if size[0] > 0.25 else (14, 8)
    if area == "upper":
        around_n, up_n = (16, 7) if max(size[0], size[2]) > 0.5 else (12, 6)

    def power(v, e):
        return math.copysign(abs(v) ** e, v)

    spin = Matrix.Rotation(math.radians(yaw), 3, "Y") @ Matrix.Rotation(math.radians(tilt), 3, "X")
    origin = Vector(centre)

    def place(x, y, z):
        if crown and y > 0:
            y += crown * max(0.0, 1 - (x / a) ** 2) * max(0.0, 1 - (z / c) ** 2) * (y / b)
        return origin + spin @ Vector((x, y, z))

    verts = [place(0.0, -b, 0.0)]
    for j in range(1, up_n):
        v = -math.pi / 2 + math.pi * j / up_n
        for i in range(around_n):
            u = 2 * math.pi * i / around_n
            verts.append(place(a * power(math.cos(v), e1) * power(math.cos(u), e2), b * power(math.sin(v), e1), c * power(math.cos(v), e1) * power(math.sin(u), e2)))
    verts.append(place(0.0, b, 0.0))
    top = len(verts) - 1
    faces = []
    for i in range(around_n):
        k = (i + 1) % around_n
        faces.append((0, 1 + i, 1 + k))
        last = 1 + (up_n - 2) * around_n
        faces.append((top, last + k, last + i))
    for j in range(up_n - 2):
        for i in range(around_n):
            k = (i + 1) % around_n
            r0, r1 = 1 + j * around_n, 1 + (j + 1) * around_n
            faces.append((r0 + i, r1 + i, r1 + k, r0 + k))
    obj = B.mesh(area, "furnish", mat, [tuple(v) for v in verts], faces, smooth=True, name=name)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.uv_layers.new(name="UVMap")
    return obj


def _frame(x, z, facing):
    """Turns a piece's own coordinates (facing +z) into the building's, for a piece at (x, z) turned `facing` degrees."""
    a = math.radians(facing)

    def at(lx, y, lz):
        return (x + lx * math.cos(a) + lz * math.sin(a), y, z - lx * math.sin(a) + lz * math.cos(a))

    return at


def lounge_chair(B, area, x, z, facing, mat, y=0.0):
    """A barrel lounge chair: a fluted back wrapping a deep round seat, on a brass swivel disc."""
    at = _frame(x, z, facing)
    brass = B.T["brass"]
    B.tube(area, brass, (x, y, z), 0.31, 0.022, sides=40, bevel=0.006)
    B.tube(area, B.T["black_metal"], (x, y + 0.022, z), 0.07, 0.12, sides=16, bevel=0.0)
    cushion(B, area, mat, (x, y + 0.245, z), (0.82, 0.23, 0.82), (0.28, 1.0))
    cushion(B, area, mat, at(0, y + 0.415, 0.03), (0.7, 0.15, 0.7), (0.55, 0.92), 0.02, facing)
    B.tube(area, brass, (x, y + 0.14, z), 0.395, 0.012, sides=48, bevel=0.0)
    flutes = 13
    sweep = 236.0
    for i in range(flutes):
        deg = -sweep / 2 + sweep * (i + 0.5) / flutes  # 0 is straight behind the sitter
        r = math.radians(deg)
        top = 0.66 + 0.24 * math.cos(r * 0.74) ** 2
        height = top - 0.3
        cushion(B, area, mat, at(math.sin(r) * 0.43, y + 0.3 + height / 2, -math.cos(r) * 0.43), (0.145, height, 0.125), (0.3, 0.75), 0.0, facing - deg, name="flute")


def sofa(B, area, x, z, facing, width, mat, accent, y=0.0):
    """A deep hospitality sofa: a recessed brass-footed plinth, crowned seat and back cushions and two throw pillows."""
    at = _frame(x, z, facing)
    brass = B.T["brass"]

    def soft(local, size, **kw):
        kw.setdefault("yaw", facing)
        return cushion(B, area, kw.pop("mat", mat), at(local[0], y + local[1], local[2]), size, **kw)

    for sx in (-1, 1):
        for sz in (-1, 1):
            px, _, pz = at(sx * (width / 2 - 0.14), 0, sz * 0.36)
            B.tube(area, brass, (px, y, pz), 0.022, 0.1, 0.03, sides=12, bevel=0.0)
    soft((0, 0.19, 0.0), (width, 0.2, 1.02), soft=(0.18, 0.09))
    inner = width - 0.4
    seats = 3
    each = inner / seats
    for i in range(seats):
        cx = -inner / 2 + each * (i + 0.5)
        soft((cx, 0.375, 0.09), (each - 0.012, 0.19, 0.8), soft=(0.42, 0.18), crown=0.028)
        soft((cx, 0.665, -0.255), (each - 0.02, 0.45, 0.22), soft=(0.5, 0.3), crown=0.02, tilt=-11)
    soft((0, 0.5, -0.42), (width - 0.02, 0.46, 0.18), soft=(0.22, 0.14))
    for s in (-1, 1):
        soft((s * (width / 2 - 0.1), 0.44, 0.0), (0.2, 0.34, 1.0), soft=(0.3, 0.18))
        soft((s * (inner / 2 - 0.2), 0.66, -0.08), (0.42, 0.38, 0.13), mat=accent, soft=(0.75, 0.4), crown=0.03, yaw=facing - s * 20, tilt=-20)


def styling(B, area, x, y, z):
    """Two books and a slim ceramic vase with a few olive stems, for a table top at height y."""
    B.block(area, B.T["leather_black"], (x - 0.15, x + 0.12), (y, y + 0.035), (z - 0.1, z + 0.1), bevel=0.006)
    B.block(area, B.T["leather_cream"], (x - 0.12, x + 0.1), (y + 0.035, y + 0.062), (z - 0.085, z + 0.075), bevel=0.005)
    vx, vz = x + 0.23, z - 0.05
    B.lathe(area, B.T["ceramic"], (vx, y, vz), [(0.0, 0.0), (0.045, 0.0), (0.075, 0.07), (0.062, 0.16), (0.022, 0.22), (0.03, 0.245), (0.0, 0.245)], 20)
    g = Growth(B, random.Random(int(abs(vx * 97 + vz * 53))))
    for k in range(5):
        a = k * 1.35
        stem = _bend(Vector((vx, y + 0.22, vz)), _heading(a, 1.1), 0.26, 3, g.rng, 0.08, 0.12)
        g.stem(stem, 0.003, 0.001, "#4f5230", 3)
        for i in range(12):
            t = (i + 1) / 12
            seg = min(int(t * 3), 2)
            p = stem[seg].lerp(stem[seg + 1], t * 3 - seg)
            out = _heading(g.rng.uniform(0, 6.28), g.rng.uniform(-0.2, 0.7))
            g.blade(p, ((stem[seg + 1] - stem[seg]).normalized() + out).normalized(), out.orthogonal(), 0.06, 0.017, "#1c2813", "#8c9a68", 0.4 + 0.5 * t, 0.2, 0.05, False)
    g.done(area, "stems")
