"""The hotel-grade pieces: fluted columns, balcony fascias, framed art, built-in shelving, curved sofas, sculpture on
plinths, marble tables and planters. All original geometry.

`B` is the builder module (build.py). Positions are in the website's coordinates: x right, y up, z toward the entrance.
`facing` is the direction a piece looks, in degrees: 0 is +z, 90 is +x.
"""
import math
import random

import bmesh
from mathutils import Vector

import decor


def frame(x, z, facing):
    """A piece's own coordinates (looking toward its +z) turned into the building's."""
    a = math.radians(facing)

    def at(lx, y, lz):
        return (x + lx * math.cos(a) + lz * math.sin(a), y, z - lx * math.sin(a) + lz * math.cos(a))

    return at


def box(B, area, mat, at, facing, local, size, bevel=0.0, kind=None):
    """A box of `size` (across, up, deep) centred on `local` in a piece's own coordinates."""
    cx, cy, cz = at(*local)
    w, h, d = size
    return B.block(area, mat, (cx - w / 2, cx + w / 2), (cy - h / 2, cy + h / 2), (cz - d / 2, cz + d / 2), kind=kind, bevel=bevel, turn=facing)


def closed(B, obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    return obj


# --- columns ------------------------------------------------------------------------------------------
def fluted_shaft(B, area, mat, x, z, y0, y1, radius=0.44, flutes=20, depth=0.032):
    """A round shaft with shallow upright flutes, narrowing a little toward the top."""
    steps = flutes * (4 if area == "upper" else 6)
    verts, faces = [], []
    for k, (y, r) in enumerate(((y0, radius), (y1, radius * 0.95))):
        for i in range(steps):
            a = 2 * math.pi * i / steps
            cut = depth * max(0.0, math.sin(flutes * a)) ** 0.6
            verts.append((x + (r - cut) * math.cos(a), y, z + (r - cut) * math.sin(a)))
    for i in range(steps):
        j = (i + 1) % steps
        faces.append((i, steps + i, steps + j, j))
    obj = B.mesh(area, "shell", mat, verts, faces, smooth=True, name="shaft")
    obj.data.uv_layers.new(name="UVMap")
    B.lib.tile_uv(obj, 2.4)
    return obj


def collar(B, area, x, y, z, radius, tall=0.34):
    """A capital: stacked champagne mouldings opening upward."""
    B.lathe(area, B.T["champagne"], (x, y, z), [(radius, 0.0), (radius + 0.05, 0.02), (radius + 0.02, 0.08), (radius + 0.05, 0.12), (radius + 0.17, tall - 0.08), (radius + 0.2, tall - 0.06), (radius + 0.2, tall), (radius - 0.1, tall)], 40, "metal", smooth=False)


def base_mould(B, area, x, y, z, radius):
    B.block(area, B.T["marble_black"], (x - radius - 0.24, x + radius + 0.24), (y, y + 0.22), (z - radius - 0.24, z + radius + 0.24), kind="furnish", bevel=0.02)
    B.lathe(area, B.T["champagne"], (x, y + 0.22, z), [(radius + 0.2, 0.0), (radius + 0.21, 0.05), (radius + 0.1, 0.09), (radius + 0.14, 0.14), (radius + 0.02, 0.2), (radius - 0.1, 0.2)], 40, "metal", smooth=False)


# --- turned and swept forms ---------------------------------------------------------------------------
def torus(B, area, mat, centre, r, thick, tilt=0.0, turn=0.0, sides=64, bore=10, kind=None):
    """A ring of round section, tipped `tilt` degrees from flat and turned `turn` about the vertical."""
    kind = kind or ("metal" if B.is_metal(mat) else "furnish")
    if area == "upper" and r < 1.0:
        sides, bore = min(sides, 18), 5
    ct, st = math.cos(math.radians(tilt)), math.sin(math.radians(tilt))
    cu, su = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    verts, faces = [], []
    for i in range(sides):
        a = 2 * math.pi * i / sides
        for j in range(bore):
            b = 2 * math.pi * j / bore
            rr = r + thick * math.cos(b)
            x, y, z = rr * math.cos(a), thick * math.sin(b), rr * math.sin(a)
            y, z = y * ct - z * st, y * st + z * ct
            x, z = x * cu + z * su, -x * su + z * cu
            verts.append((centre[0] + x, centre[1] + y, centre[2] + z))
    for i in range(sides):
        k = (i + 1) % sides
        for j in range(bore):
            m = (j + 1) % bore
            faces.append((i * bore + j, k * bore + j, k * bore + m, i * bore + m))
    obj = B.mesh(area, kind, mat, verts, faces, smooth=True, name="torus")
    obj.data.uv_layers.new(name="UVMap")
    return closed(B, obj)


def ribbon(B, area, mat, x, y, z, height, width, twist=1.5, swell=0.22):
    """A standing band of metal that twists as it rises."""
    steps = 40
    verts, faces = [], []
    for k in range(steps + 1):
        t = k / steps
        a = twist * math.pi * t
        w = width * (0.35 + 0.65 * math.sin(math.pi * (0.1 + 0.85 * t)))
        cx = x + swell * math.sin(2 * math.pi * t * 0.8)
        cz = z + swell * 0.6 * math.cos(2 * math.pi * t * 0.8)
        dx, dz = math.cos(a) * w / 2, math.sin(a) * w / 2
        nx, nz = -math.sin(a) * 0.018, math.cos(a) * 0.018
        yy = y + height * t
        verts += [(cx - dx + nx, yy, cz - dz + nz), (cx + dx + nx, yy, cz + dz + nz), (cx + dx - nx, yy, cz + dz - nz), (cx - dx - nx, yy, cz - dz - nz)]
    for k in range(steps):
        a, b = k * 4, (k + 1) * 4
        for i in range(4):
            j = (i + 1) % 4
            faces.append((a + i, a + j, b + j, b + i))
    faces.append((0, 3, 2, 1))
    faces.append((steps * 4, steps * 4 + 1, steps * 4 + 2, steps * 4 + 3))
    obj = B.mesh(area, "metal" if B.is_metal(mat) else "furnish", mat, verts, faces, smooth=False, name="ribbon")
    obj.data.uv_layers.new(name="UVMap")
    return closed(B, obj)


def sculpture(B, area, x, z, y=0.0, kind="ribbon", plinth=0.85, scale=1.0, stone=None):
    """A work on a marble plinth, lit from above by whoever places it."""
    stone = stone or B.T["marble_black"]
    s = scale
    B.block(area, stone, (x - 0.3 * s, x + 0.3 * s), (y, y + plinth), (z - 0.3 * s, z + 0.3 * s), kind="furnish", bevel=0.015)
    B.block(area, B.T["champagne"], (x - 0.32 * s, x + 0.32 * s), (y + plinth, y + plinth + 0.025), (z - 0.32 * s, z + 0.32 * s), bevel=0.006)
    top = y + plinth + 0.025
    if kind == "ribbon":
        ribbon(B, area, B.T["bronze"], x, top, z, 1.05 * s, 0.42 * s, 1.6, 0.07 * s)
    elif kind == "rings":
        torus(B, area, B.T["champagne"], (x, top + 0.4 * s, z), 0.34 * s, 0.038 * s, 78, 20, 48, 8)
        torus(B, area, B.T["bronze"], (x, top + 0.46 * s, z), 0.25 * s, 0.032 * s, 66, 112, 48, 8)
    elif kind == "stones":
        at = top
        for i, (r, h) in enumerate(((0.24, 0.2), (0.19, 0.17), (0.14, 0.15), (0.09, 0.12))):
            B.lathe(area, B.T["marble_cream"] if i % 2 == 0 else B.T["bronze"], (x + 0.02 * s * (i % 3 - 1), at, z), [(0.0, 0.0), (r * 0.7 * s, 0.0), (r * s, h * 0.5 * s), (r * 0.6 * s, h * s), (0.0, h * s)], 24)
            at += h * s
    else:  # "vase"
        B.lathe(area, B.T["ceramic"], (x, top, z), [(0.0, 0.0), (0.09 * s, 0.0), (0.2 * s, 0.2 * s), (0.17 * s, 0.42 * s), (0.06 * s, 0.6 * s), (0.08 * s, 0.68 * s), (0.0, 0.68 * s)], 28)


# --- walls --------------------------------------------------------------------------------------------
def art(B, area, x, y, z, facing, wide, tall, picture, depth=0.06):
    """A canvas in a slim champagne frame, hung on a wall whose face passes through (x, z)."""
    at = frame(x, z, facing)
    corners = [at(-wide / 2, y - tall / 2, depth), at(wide / 2, y - tall / 2, depth), at(wide / 2, y + tall / 2, depth), at(-wide / 2, y + tall / 2, depth)]
    B.mesh(area, "furnish", picture, corners, [(0, 1, 2, 3)], [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)], name="canvas")
    t = 0.045
    for lx, ly, w, h in ((-wide / 2 - t / 2, 0, t, tall + 2 * t), (wide / 2 + t / 2, 0, t, tall + 2 * t), (0, tall / 2 + t / 2, wide, t), (0, -tall / 2 - t / 2, wide, t)):
        box(B, area, B.T["champagne"], at, facing, (lx, y + ly, depth), (w, h, 0.07))
    box(B, area, B.T["black_metal"], at, facing, (0, y, depth / 2 - 0.006), (wide + 0.02, tall + 0.02, depth - 0.02))


def sconce(B, area, x, y, z, facing, tall=0.8, colour="#ffcf94", lit=True):
    """An upright bar of warm light in a champagne holder."""
    at = frame(x, z, facing)
    box(B, area, B.T["champagne"], at, facing, (0, y, 0.025), (0.12, tall * 0.5, 0.05), bevel=0.008)
    B.tube(area, B.glow_mat(colour, 4.2), at(0, y - tall / 2, 0.09), 0.028, tall, kind="glow", sides=10, bevel=0.0)
    for end in (-tall / 2 - 0.03, tall / 2):
        B.tube(area, B.T["champagne"], at(0, y + end, 0.09), 0.036, 0.03, sides=12, bevel=0.0)
    if lit:
        B.lamp_point(at(0, y, 0.24), 9, colour, 0.08)


def shelving(B, area, x, y, z, facing, wide=1.9, tall=3.4, seed=1):
    """A built-in walnut case: lit shelves holding books, vessels and small bronzes."""
    rng = random.Random(seed)
    at = frame(x, z, facing)
    deep = 0.34
    box(B, area, B.T["walnut"], at, facing, (0, y + tall / 2, 0.03), (wide, tall, 0.06), kind="furnish")
    for s in (-1, 1):
        box(B, area, B.T["champagne"], at, facing, (s * (wide / 2 - 0.02), y + tall / 2, deep / 2), (0.04, tall, deep))
    shelves = 5
    for i in range(shelves):
        sy = y + 0.12 + (tall - 0.24) * i / (shelves - 1)
        box(B, area, B.T["walnut"], at, facing, (0, sy, deep / 2), (wide - 0.04, 0.045, deep), kind="furnish")
        box(B, area, B.T["champagne"], at, facing, (0, sy, deep + 0.008), (wide - 0.04, 0.02, 0.016))
        if i:
            box(B, area, B.glow_mat("#ffcf94", 2.6), at, facing, (0, sy - 0.034, deep - 0.05), (wide - 0.14, 0.012, 0.02), kind="glow")
        if i == shelves - 1:
            continue
        cursor = -wide / 2 + 0.14
        while cursor < wide / 2 - 0.3:
            pick = rng.random()
            if pick < 0.42:
                for _ in range(rng.randint(3, 6)):
                    bw, bh = rng.uniform(0.035, 0.06), rng.uniform(0.2, 0.34)
                    mat = B.T[rng.choice(["leather_black", "leather_cream", "velvet_emerald", "velvet", "leather_cream"])]
                    box(B, area, mat, at, facing, (cursor + bw / 2, sy + 0.022 + bh / 2, 0.17), (bw * 0.9, bh, 0.2), kind="furnish")
                    cursor += bw
                cursor += rng.uniform(0.1, 0.24)
            elif pick < 0.72:
                r, h = rng.uniform(0.06, 0.11), rng.uniform(0.16, 0.36)
                mat = B.T[rng.choice(["ceramic", "bronze", "champagne"])]
                B.lathe(area, mat, at(cursor + r, sy + 0.022, 0.18), [(0.0, 0.0), (r * 0.55, 0.0), (r, h * 0.35), (r * 0.8, h * 0.7), (r * 0.28, h * 0.9), (r * 0.4, h), (0.0, h)], 16)
                cursor += 2 * r + rng.uniform(0.12, 0.3)
            elif pick < 0.86:
                torus(B, area, B.T["champagne"], at(cursor + 0.14, sy + 0.17, 0.18), 0.115, 0.017, 90, facing, 28, 6)
                cursor += 0.4
            else:
                cursor += rng.uniform(0.2, 0.4)


# --- furniture ----------------------------------------------------------------------------------------
def curved_sofa(B, area, cx, cz, radius, middle, sweep, mat, accent, y=0.0):
    """A sofa bent round the point (cx, cz): its seats look in toward it. `middle` is the bearing of its centre seat from
    that point (degrees, 0 is +z) and `sweep` the angle it covers."""
    seats = max(3, int(round(radius * math.radians(sweep) / 0.74)))
    step = sweep / seats
    for i in range(seats):
        bearing = middle - sweep / 2 + step * (i + 0.5)
        a = math.radians(bearing)
        facing = bearing + 180

        def on(r, h):
            return (cx + r * math.sin(a), y + h, cz + r * math.cos(a))

        chord = 2 * radius * math.sin(math.radians(step) / 2)
        decor.cushion(B, area, mat, on(radius + 0.05, 0.2), (chord * 1.2, 0.2, 0.98), (0.2, 0.16), 0.0, facing)
        decor.cushion(B, area, mat, on(radius - 0.02, 0.385), (chord * 0.98, 0.19, 0.78), (0.42, 0.22), 0.03, facing)
        back = 2 * (radius + 0.46) * math.sin(math.radians(step) / 2)
        decor.cushion(B, area, mat, on(radius + 0.42, 0.64), (back * 1.06, 0.52, 0.24), (0.45, 0.3), 0.02, facing, -9)
        px, _, pz = on(radius + 0.05, 0)
        B.tube(area, B.T["champagne"], (px, y, pz), 0.026, 0.1, 0.034, sides=10, bevel=0.0)
        if i in (0, seats - 1):
            ex, ey, ez = on(radius + 0.06, 0.62)
            decor.cushion(B, area, accent, (ex, ey, ez), (0.4, 0.36, 0.13), (0.75, 0.4), 0.03, facing + (14 if i == 0 else -14), -18)


def marble_table(B, area, x, z, radius, height=0.42, y=0.0, stone=None, dress=True):
    """A round marble top on a waisted champagne drum."""
    stone = stone or B.T["marble_cream"]
    B.lathe(area, B.T["champagne"], (x, y, z), [(0.0, 0.0), (radius * 0.56, 0.0), (radius * 0.56, 0.03), (radius * 0.28, height * 0.5), (radius * 0.46, height - 0.06), (0.0, height - 0.06)], 36)
    B.lathe(area, stone, (x, y + height - 0.06, z), [(0.0, 0.0), (radius - 0.03, 0.0), (radius, 0.025), (radius - 0.015, 0.06), (0.0, 0.06)], 56, "furnish", smooth=False, tile=2.2)
    if dress:
        decor.styling(B, area, x - radius * 0.2, y + height, z)


def lamp(B, area, x, z, y=0.0, tall=1.62, power=24):
    """A floor lamp: marble foot, champagne stem, a warm linen drum."""
    B.tube(area, B.T["marble_black"], (x, y, z), 0.19, 0.05, kind="furnish", sides=32)
    B.tube(area, B.T["champagne"], (x, y + 0.05, z), 0.015, tall - 0.05, sides=8, bevel=0.0)
    B.tube(area, B.glow_mat("#ffc67e", 3.2), (x, y + tall - 0.04, z), 0.25, 0.3, 0.18, kind="glow", sides=28, bevel=0.0)
    for h, r in ((-0.05, 0.256), (0.26, 0.186)):
        torus(B, area, B.T["champagne"], (x, y + tall + h, z), r, 0.008, 0, 0, 28, 6)
    B.lamp_point((x, y + tall + 0.05, z), power, "#ffc67e", 0.16)


def planter(B, area, x, z, y=0.0, wide=1.2, deep=0.36, facing=0.0, tall=0.52):
    """A long marble trough of upright leaves with a champagne lip."""
    at = frame(x, z, facing)
    box(B, area, B.T["marble_black"], at, facing, (0, y + tall / 2, 0), (wide, tall, deep), bevel=0.02, kind="furnish")
    box(B, area, B.T["champagne"], at, facing, (0, y + tall + 0.012, 0), (wide + 0.03, 0.025, deep + 0.03), bevel=0.006)
    count = max(2, int(wide / 0.34))
    for i in range(count):
        px, py, pz = at(-wide / 2 + wide * (i + 0.5) / count, y + tall, 0)
        decor.snake_plant(B, area, px, py, pz, 0.46 + 0.14 * ((i * 7) % 3) / 2, 0.11)


def lounge(B, area, x, z, facing, y=0.0, fabric="boucle", accent="velvet", seats=3.0, lamp_side=1, chairs=False):
    """A sitting group against a wall: sofa, marble table, lamp, and optionally two chairs looking back at it."""
    at = frame(x, z, facing)
    px, _, pz = at(0, 0, 0)
    decor.sofa(B, area, px, pz, facing, seats, B.T[fabric], B.T[accent], y)
    tx, _, tz = at(0, 0, 1.28)
    marble_table(B, area, tx, tz, 0.55, 0.4, y)
    lx, _, lz = at(lamp_side * (seats / 2 + 0.42), 0, -0.1)
    lamp(B, area, lx, lz, y)
    if chairs:
        for s in (-1, 1):
            cx, _, cz = at(s * 1.35, 0, 2.15)
            decor.lounge_chair(B, area, cx, cz, facing + 180 + s * 28, B.T[accent], y)
