"""The upper floor of the hotel: a lounge, sliding glass doors, and the rooftop terrace with its water channels, seating,
bar, garden and dancing circle, ending in a stone pavilion with three doorways, one to each client's exhibition room.

  blender -b --factory-startup --python scripts/blender/portfolio/terrace.py -- preview <view,..> [samples] [w] [h]

Everything is tagged "roof.<kind>". floor, shell and furnish are lightmapped; metal, glass, glow, foliage and water are
drawn live; "slider" (the lounge's glass doors) and "door" (the project doors) move, and are drawn live too.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import common as C  # noqa: E402

B, lib, T = C.B, C.lib, C.T
blk, cyl, glow, light, point, spot = C.blk, C.cyl, C.glow, C.light, C.point, C.spot
P = C.PLAN
A = "roof"
LX, LZ, LH = P["lounge"]["x"], P["lounge"]["z"], P["lounge"]["height"]
TX, TZ = P["terrace"]["x"], P["terrace"]["z"]
SL = P["slider"]
PO = P["portals"]
WARM = "#ffc88f"


def floors():
    # terrace: honed travertine pavers, with a darker stone walk from the glass doors to the pavilion
    for x0, x1 in ((TX[0], -2.2), (2.2, TX[1])):
        B.floor(A, T["paver"], (x0, x1), (TZ[0], SL["z"]), 0.0, 2.4)
    B.floor(A, T["paver"], (-1.9, 1.9), (TZ[0], SL["z"]), 0.0, 3.6)
    for s in (-1, 1):
        B.floor(A, T["night"], (min(s * 1.9, s * 2.2), max(s * 1.9, s * 2.2)), (TZ[0], SL["z"]), 0.0, 3.0)
        blk(A, T["champagne"], (s * 1.9 - 0.012, s * 1.9 + 0.012), (0.0, 0.004), (TZ[0], SL["z"]))
    # the slab's own edge, so the terrace is the top of a building
    blk(A, T["trav"], (TX[0] - 0.35, TX[1] + 0.35), (-1.1, -0.01), (TZ[0] - 3.2, SL["z"]), kind="shell")
    # lounge: cream marble with a champagne line round it
    B.floor(A, T["cream_floor"], tuple(LX), (LZ[0], LZ[1]), 0.0, 3.6)
    for x in (LX[0] + 0.55, LX[1] - 0.55):
        blk(A, T["champagne"], (x - 0.012, x + 0.012), (0.0, 0.004), (LZ[0] + 0.5, LZ[1] - 0.5))
    for z in (LZ[0] + 0.55, LZ[1] - 0.55):
        blk(A, T["champagne"], (LX[0] + 0.55, LX[1] - 0.55), (0.0, 0.004), (z - 0.012, z + 0.012))


def balustrade(a, b):
    """Stone kerb, clear glass, champagne posts and a walnut-capped champagne rail."""
    (ax, az), (bx, bz) = a, b
    B.beam(A, T["trav"], (ax, 0.1, az), (bx, 0.1, bz), 0.24, 0.2, "shell")
    B.quad(A, "glass", T["glass"], [(ax, 0.2, az), (bx, 0.2, bz), (bx, 1.04, bz), (ax, 1.04, az)])
    B.beam(A, T["champagne"], (ax, 1.07, az), (bx, 1.07, bz), 0.09, 0.05)
    B.beam(A, T["walnut"], (ax, 1.11, az), (bx, 1.11, bz), 0.075, 0.025, "furnish")
    length = math.hypot(bx - ax, bz - az)
    n = max(2, int(length / 1.5) + 1)
    for i in range(n):
        t = i / (n - 1)
        blk(A, T["champagne"], (ax + (bx - ax) * t - 0.018, ax + (bx - ax) * t + 0.018), (0.2, 1.05), (az + (bz - az) * t - 0.018, az + (bz - az) * t + 0.018))


def edges():
    for s in (-1, 1):
        x = s * (TX[1] - 0.12)
        balustrade((x, SL["z"] - 0.4), (x, TZ[0] + 0.6))
        # planting along the rail, leaving openings to the view
        for z in (3.6, -8.6, -15.2):
            C.planter(A, s * (TX[1] - 0.55), z, along="z", length=2.2)
        spot((s * 10.3, 0.6, -15.2), (s * 10.9, 2.0, -15.2), 14, WARM, 70)


def facade():
    """The hotel's own wall, seen from the terrace: stone piers, tall glass, a deep canopy and two floors above."""
    z = SL["z"]
    half = SL["half"]
    # piers between bays of glass
    for x in (-11.0, -7.0, -half - 0.22, half + 0.22, 7.0, 11.0):
        blk(A, T["trav"], (x - 0.22, x + 0.22), (0.0, 4.8), (z - 0.14, z + 0.14), kind="shell", bevel=0.02)
        blk(A, T["champagne"], (x - 0.025, x + 0.025), (0.1, 3.6), (z - 0.17, z - 0.14))
    for a, b in ((-6.78, -half - 0.44), (half + 0.44, 6.78)):
        B.quad(A, "glass", T["glass"], [(a, 0.05, z), (b, 0.05, z), (b, SL["height"], z), (a, SL["height"], z)])
        for k in range(1, 4):
            x = a + (b - a) * k / 4
            blk(A, T["champagne"], (x - 0.015, x + 0.015), (0.0, SL["height"]), (z - 0.03, z + 0.03))
    for a, b in ((-10.78, -7.22), (7.22, 10.78)):
        blk(A, T["walnut"], (a, b), (0.0, SL["height"]), (z - 0.08, z + 0.05), kind="shell")
        for k in range(18):
            x = a + (b - a) * (k + 0.5) / 18
            blk(A, T["walnut"], (x - 0.045, x + 0.045), (0.0, SL["height"]), (z - 0.13, z - 0.08))
    # the lintel over the glass, then the canopy that reaches out over the threshold
    blk(A, T["trav"], (-11.2, 11.2), (SL["height"], 4.8), (z - 0.16, z + 0.16), kind="shell", bevel=0.015)
    blk(A, T["walnut"], (-4.6, 4.6), (SL["height"] + 0.28, SL["height"] + 0.44), (z - 1.9, z - 0.16), kind="shell", bevel=0.015)
    blk(A, T["champagne"], (-4.62, 4.62), (SL["height"] + 0.24, SL["height"] + 0.28), (z - 1.92, z - 1.84))
    for x in (-3.2, -1.1, 1.1, 3.2):
        glow(A, "#ffd9ae", 8, (x - 0.07, x + 0.07), (SL["height"] + 0.262, SL["height"] + 0.28), (z - 1.1, z - 0.96))
        spot((x, SL["height"] + 0.24, z - 1.03), (x, 0.0, z - 1.3), 45, WARM, 80)
    # two floors above, set back, with their rooms lit
    for level, back in ((4.8, 0.7), (8.0, 1.5)):
        blk(A, T["trav"], (-11.2 + back, 11.2 - back), (level, level + 0.35), (z + back - 0.3, z + back + 1.2), kind="shell", bevel=0.015)
        span = 22.4 - back * 2
        bays = 9
        for i in range(bays + 1):
            x = -span / 2 + span * i / bays
            blk(A, T["trav"], (x - 0.13, x + 0.13), (level + 0.35, level + 3.2), (z + back, z + back + 0.3), kind="shell")
        for i in range(bays):
            a, b = -span / 2 + span * i / bays + 0.13, -span / 2 + span * (i + 1) / bays - 0.13
            lit = (i * 7 + int(level)) % 3 != 0
            glow(A, "#ffcf9a", 1.4 if lit else 0.12, (a, b), (level + 0.35, level + 3.05), (z + back + 0.22, z + back + 0.24))
            blk(A, T["black_metal"], ((a + b) / 2 - 0.018, (a + b) / 2 + 0.018), (level + 0.35, level + 3.05), (z + back + 0.17, z + back + 0.2))
        B.quad(A, "glass", T["glass"], [(-span / 2, level + 0.36, z + back - 0.24), (span / 2, level + 0.36, z + back - 0.24), (span / 2, level + 1.35, z + back - 0.24), (-span / 2, level + 1.35, z + back - 0.24)])
        blk(A, T["champagne"], (-span / 2, span / 2), (level + 1.35, level + 1.4), (z + back - 0.27, z + back - 0.21))
    blk(A, T["trav"], (-9.0, 9.0), (11.2, 11.6), (z + 1.4, z + 2.8), kind="shell")


def sliders():
    """The lounge's two glass doors; the website slides them apart as the visitor approaches."""
    z, half, h = SL["z"], SL["half"], SL["height"]
    for side in (-1, 1):
        a, b = (-half, -0.006) if side < 0 else (0.006, half)
        parts = []
        for x0, x1, y0, y1 in ((a, a + 0.06, 0.02, h), (b - 0.06, b, 0.02, h), (a, b, 0.02, 0.13), (a, b, h - 0.07, h)):
            parts.append(lib.block("slider", T["champagne"], (x0, x1), (y0, y1), (z - 0.028, z + 0.028), bevel=0.006))
        hx = b - 0.16 if side < 0 else a + 0.16
        parts.append(lib.block("slider", T["champagne"], (hx - 0.014, hx + 0.014), (0.85, 1.55), (z - 0.075, z - 0.05), bevel=0.006))
        parts.append(lib.block("slider", T["champagne"], (hx - 0.014, hx + 0.014), (0.85, 1.55), (z + 0.05, z + 0.075), bevel=0.006))
        for i, o in enumerate(parts):
            B.tag(o, A, "slider")
        frame = lib.join(f"X_slider_frame{side}", parts)
        frame["group"] = f"{A}.slider"
        frame["slide"] = side
        pane = B.quad(A, "slider", T["glass"], [(a + 0.06, 0.13, z), (b - 0.06, 0.13, z), (b - 0.06, h - 0.07, z), (a + 0.06, h - 0.07, z)])
        pane.name = f"X_slider_pane{side}"
        pane["slide"] = side
        pane["pane"] = 1
    blk(A, T["champagne"], (-half - 0.22, half + 0.22), (h, h + 0.06), (z - 0.1, z + 0.1))
    blk(A, T["black_metal"], (-half, half), (0.0, 0.012), (z - 0.06, z + 0.06))


def lounge():
    """The upper-floor lounge the visit starts in: walnut and stone, deep seating, olives, and a lit niche toward the atrium."""
    z0, z1 = SL["z"] + 0.16, LZ[1]
    # side walls: walnut battens over dark backing, with a pale stone pilaster rhythm
    for s in (-1, 1):
        x = s * LX[1]
        B.wall(A, T["charcoal"], "x", x, (z0, z1), (0.0, LH), -s)
        for k in range(44):
            z = z0 + 0.35 + k * 0.24
            if k % 14 in (12, 13) or z > z1 - 0.2:
                continue
            blk(A, T["walnut"], (x - s * 0.07 - 0.025, x - s * 0.07 + 0.025), (0.12, LH - 0.35), (z - 0.055, z + 0.055), kind="shell", bevel=0.008, segments=1)
        for z in (z0 + 3.4, z0 + 6.8):
            blk(A, T["marble_cream"], (x - s * 0.12 - 0.03, x - s * 0.12 + 0.03), (0.0, LH), (z - 0.25, z + 0.25), kind="shell", bevel=0.01)
            glow(A, "#ffcf9a", 7, (x - s * 0.17 - 0.012, x - s * 0.17 + 0.012), (1.5, 2.7), (z - 0.035, z + 0.035))
            point((x - s * 0.5, 2.1, z), 18)
        blk(A, T["champagne"], (x - s * 0.1 - 0.015, x - s * 0.1 + 0.015), (0.0, 0.12), (z0, z1))
    # the back wall, with an arched niche glowing like the atrium beyond it
    B.wall(A, T["marble_black"], "z", z1, (LX[0], LX[1]), (0.0, LH), -1)
    for x in (-1.75, 1.75):
        blk(A, T["marble_cream"], (x - 0.18, x + 0.18), (0.0, 3.5), (z1 - 0.2, z1), kind="shell", bevel=0.015)
    blk(A, T["marble_cream"], (-1.93, 1.93), (3.5, 3.8), (z1 - 0.2, z1), kind="shell", bevel=0.015)
    glow(A, "#ffb877", 2.2, (-1.57, 1.57), (0.0, 3.5), (z1 - 0.045, z1 - 0.035))
    for k in range(7):
        x = -1.35 + k * 0.45
        blk(A, T["champagne"], (x - 0.012, x + 0.012), (0.0, 3.5), (z1 - 0.08, z1 - 0.05))
    # ceiling: a pale tray with a cove of light
    B.ceiling(A, T["pale"], tuple(LX), (z0 - 0.16, z1), LH, 4.0)
    for x0, x1 in ((LX[0], LX[0] + 0.8), (LX[1] - 0.8, LX[1])):
        blk(A, T["plaster"], (x0, x1), (LH - 0.32, LH), (z0, z1), kind="shell")
    for x in (LX[0] + 0.82, LX[1] - 0.84):
        glow(A, "#ffd6a6", 6, (x, x + 0.02), (LH - 0.09, LH - 0.05), (z0 + 0.2, z1 - 0.2))
    for x in (LX[0] + 1.05, LX[1] - 1.05):
        light((x, LH - 0.1, (z0 + z1) / 2), (x * 1.05, LH + 1, (z0 + z1) / 2), 0.2, 45, "#ffd6a6", h=9.0)
    # two rings of light on short stems
    for z in (9.4, 13.4):
        for r, y in ((0.95, 3.55), (0.62, 3.75)):
            B.ring(A, T["champagne"], (0.0, 0.0, z), r - 0.035, r + 0.035, y, y + 0.06, 64, "metal")
            B.ring(A, B.glow_mat("#ffe2bd", 9), (0.0, 0.0, z), r - 0.03, r + 0.03, y - 0.006, y, 64, "glow")
        cyl(A, T["champagne"], (0.0, 3.78, z), 0.012, LH - 3.78, sides=8, kind="metal")
        for sx, sz in ((0.62, 0), (-0.62, 0), (0.95, 0), (-0.95, 0)):
            cyl(A, T["black_metal"], (sx * 0.98, 3.6 if abs(sx) > 0.8 else 3.8, z + sz), 0.004, LH - (3.6 if abs(sx) > 0.8 else 3.8), sides=6, kind="metal")
        point((0.0, 3.3, z), 70, "#ffdcb0", 0.8)
    # furnishing, kept clear of the walk down the middle (|x| < 1.8)
    for s in (-1, 1):
        blk(A, T["rug_ivory"], (min(s * 2.2, s * 6.2), max(s * 2.2, s * 6.2)), (0.0, 0.012), (8.2, 13.6), kind="furnish")
    C.sofa(A, -5.45, 10.9, 90, 3.0, "boucle", "velvet")
    C.table(A, -3.7, 10.9, 0.012, 0.9)
    C.armchair(A, -3.2, 9.0, 25, "leather_cream", 0.012)
    C.armchair(A, -3.2, 12.9, 155, "leather_cream", 0.012)
    C.sofa(A, 5.45, 10.9, -90, 3.0, "boucle", "velvet")
    C.table(A, 3.7, 10.9, 0.012, 0.9)
    C.prop("mid_century_lounge_chair", (3.2, 0.012, 8.95), A, yaw=-160, keep=1.0)
    C.prop("mid_century_lounge_chair", (3.25, 0.012, 12.85), A, yaw=-20, keep=1.0)
    for x, z in ((-6.1, 7.2), (6.1, 7.2)):
        C.olive(A, x, z, 2.5, vessel="ceramic")
        spot((x * 0.86, 4.2, z + 0.5), (x, 1.2, z), 60, WARM, 40)
    for s in (-1, 1):
        x = s * 4.2
        blk(A, T["walnut"], (x - 1.0, x + 1.0), (0.2, 0.82), (z1 - 0.62, z1 - 0.12), bevel=0.012)
        blk(A, T["marble_cream"], (x - 1.03, x + 1.03), (0.82, 0.86), (z1 - 0.65, z1 - 0.1), bevel=0.008)
        for sx in (-0.85, 0.85):
            blk(A, T["champagne"], (x + sx - 0.02, x + sx + 0.02), (0.0, 0.2), (z1 - 0.5, z1 - 0.22))
        C.prop("ceramic_vase_01", (x - 0.5, 0.86, z1 - 0.37), A, scale=1.0)
        C.prop("brass_vase_01", (x + 0.55, 0.86, z1 - 0.37), A, scale=0.7, keep=0.3)
        art = T["gilt_a"] if s < 0 else T["gilt_b"]
        blk(A, T["champagne"], (x - 0.84, x + 0.84), (1.35, 3.25), (z1 - 0.06, z1 - 0.02))
        B.quad(A, "furnish", art, [(x - 0.8, 1.39, z1 - 0.065), (x + 0.8, 1.39, z1 - 0.065), (x + 0.8, 3.21, z1 - 0.065), (x - 0.8, 3.21, z1 - 0.065)], 1.82)
        spot((x, 4.2, z1 - 1.1), (x, 2.2, z1), 55, "#ffe2c0", 55)


def water():
    """Two still channels beside the walk, edged in stone, each with a quiet line of light under its coping."""
    for s in (-1, 1):
        x0, x1 = sorted((s * 2.45, s * 3.15))
        z0, z1 = -11.6, -1.2
        for a, b, c, d in ((x0 - 0.12, x0, z0 - 0.12, z1 + 0.12), (x1, x1 + 0.12, z0 - 0.12, z1 + 0.12), (x0, x1, z0 - 0.12, z0), (x0, x1, z1, z1 + 0.12)):
            blk(A, T["marble_black"], (a, b), (0.0, 0.2), (c, d), kind="furnish", bevel=0.012)
        B.floor(A, T["night"], (x0, x1), (z0, z1), 0.012, 3.0)
        B.quad(A, "water", T["water"], [(x0, 0.15, z1), (x1, 0.15, z1), (x1, 0.15, z0), (x0, 0.15, z0)])
        edge = x0 if s > 0 else x1
        glow(A, "#ffc88f", 3.5, (edge - 0.006, edge + 0.006), (0.162, 0.172), (z0 + 0.1, z1 - 0.1))
        for k in range(4):
            point((edge + s * 0.12, 0.28, z0 + 1.3 + k * 2.6), 3.5, WARM, 0.05)


def east_lounge():
    """Seating to the right of the walk: two sofas facing across marble tables, armchairs, olives and lanterns."""
    blk(A, T["rug"], (4.2, 9.6), (0.0, 0.014), (-4.6, 2.4), kind="furnish")
    C.sofa(A, 8.9, -1.1, -90, 3.4, "linen", "velvet_emerald", 0.014)
    C.sofa(A, 6.4, -4.2, 0, 2.8, "linen", "linen_deep", 0.014)
    C.armchair(A, 4.95, 0.5, 70, "linen", 0.014)
    C.armchair(A, 6.5, 1.75, 165, "linen", 0.014)
    C.table(A, 6.7, -1.2, 0.014, 1.0)
    C.table(A, 5.1, -2.5, 0.014, 0.5, False)
    C.prop("wooden_lantern_01", (5.1, 0.259, -2.5), A, scale=0.9, keep=0.6)
    for x, z, tall in ((9.9, 1.9, 3.4), (9.9, -4.4, 3.2), (4.4, -5.6, 2.8), (10.0, -6.7, 2.6)):
        C.olive(A, x, z, tall)
        spot((x - 0.7, 0.15, z + 0.5), (x, 1.9, z), 22, WARM, 55)
    for x, z in ((6.7, -1.2), (8.6, 1.4), (8.6, -3.4)):
        point((x, 0.9, z), 16, "#ffbd80", 0.15)
    C.planter(A, 7.0, 3.9, along="x", length=3.4)


def bar():
    """The bar along the west edge, under a walnut pergola on champagne columns, with a lit stone back-bar."""
    x_back = -10.35
    zc, half = -3.0, 3.4
    # back bar: cabinet, backlit onyx, three glass shelves of bottles and glasses
    blk(A, T["walnut"], (x_back - 0.25, x_back + 0.25), (0.0, 0.95), (zc - half, zc + half), bevel=0.012)
    blk(A, T["marble_black"], (x_back - 0.28, x_back + 0.3), (0.95, 1.0), (zc - half - 0.02, zc + half + 0.02), bevel=0.006)
    blk(A, T["walnut"], (x_back - 0.25, x_back - 0.17), (1.0, 2.85), (zc - half, zc + half), kind="shell")
    B.quad(A, "glow", T["onyx"], [(x_back - 0.16, 1.05, zc + half - 0.14), (x_back - 0.16, 1.05, zc - half + 0.14), (x_back - 0.16, 2.72, zc - half + 0.14), (x_back - 0.16, 2.72, zc + half - 0.14)], 3.4)
    for y in (1.46, 1.93, 2.4):
        blk(A, T["champagne"], (x_back - 0.16, x_back + 0.1), (y - 0.018, y), (zc - half + 0.1, zc + half - 0.1))
    for i in range(1, 4):
        z = zc - half + half * 2 * i / 4
        blk(A, T["champagne"], (x_back - 0.16, x_back + 0.1), (1.0, 2.75), (z - 0.014, z + 0.014))
    for y, offset in ((1.0, 0.0), (1.46, 0.5), (1.93, 0.2), (2.4, 0.7)):
        for k in range(4):
            z = zc - half + 0.62 + k * 1.7 + (0.18 if offset > 0.4 else -0.1)
            if (k + int(offset * 10)) % 4 != 3:
                C.prop("wine_bottles_01", (x_back - 0.02, y, z), A, yaw=90, scale=0.95, keep=0.12)
            else:
                for j in range(5):
                    glass_stem((x_back - 0.02, y, z - 0.3 + j * 0.15))
    for z in (zc - 2.2, zc, zc + 2.2):
        light((x_back + 0.55, 2.95, z), (x_back - 0.2, 1.4, z), 0.6, 14, WARM, h=0.1)
    # the counter: fluted walnut front, marble top, a champagne foot rail, a line of light under the lip
    cx = -8.45
    blk(A, T["walnut"], (cx - 0.28, cx + 0.2), (0.1, 1.06), (zc - 2.9, zc + 2.9), bevel=0.012)
    for k in range(58):
        z = zc - 2.85 + k * 0.1
        cyl(A, T["walnut"], (cx + 0.2, 0.12, z), 0.034, 0.9, sides=8, kind="furnish")
    blk(A, T["black_metal"], (cx - 0.24, cx + 0.16), (0.0, 0.1), (zc - 2.86, zc + 2.86))
    blk(A, T["marble_cream"], (cx - 0.38, cx + 0.42), (1.06, 1.12), (zc - 3.0, zc + 3.0), bevel=0.014)
    glow(A, "#ffbb78", 6, (cx + 0.3, cx + 0.32), (1.035, 1.05), (zc - 2.9, zc + 2.9))
    light((cx + 0.36, 1.0, zc), (cx + 0.5, 0.0, zc), 0.06, 20, "#ffbb78", h=5.6)
    cyl_z(T["champagne"], (cx + 0.34, 0.22), 0.018, zc - 2.85, zc + 2.85)
    for k in range(5):
        C.prop("bar_chair_round_01", (cx + 0.82, 0.0, zc - 2.2 + k * 1.1), A, yaw=90, keep=0.5)
    for z in (zc - 2.3, zc - 1.4, zc + 1.5):
        glass_stem((cx + 0.05, 1.12, z))
        glass_stem((cx + 0.1, 1.12, z + 0.16))
    C.prop("brass_vase_01", (cx - 0.08, 1.12, zc + 2.55), A, scale=0.75, keep=0.3)
    # the pergola: four columns, two long beams, walnut rafters, and pendants hung from the rafters
    for x in (-10.65, -6.55):
        for z in (zc - 3.75, zc + 3.75):
            cyl(A, T["champagne"], (x, 0.0, z), 0.075, 3.25, sides=20, kind="metal")
            cyl(A, T["marble_black"], (x, 0.0, z), 0.14, 0.12, sides=24, kind="furnish", bevel=0.012)
        blk(A, T["walnut"], (x - 0.09, x + 0.09), (3.25, 3.47), (zc - 4.0, zc + 4.0), kind="furnish", bevel=0.012)
    for k in range(17):
        z = zc - 3.9 + k * 0.4875
        blk(A, T["walnut"], (-10.95, -6.25), (3.47, 3.58), (z - 0.035, z + 0.035), kind="furnish", bevel=0.006, segments=1)
    for k in range(4):
        z = zc - 2.4 + k * 1.6
        x = cx + 0.05
        rafter = zc - 3.9 + round((z - (zc - 3.9)) / 0.4875) * 0.4875
        cyl(A, T["black_metal"], (x, 2.45, rafter), 0.005, 1.02, sides=6, kind="metal")
        B.lathe(A, T["champagne"], (x, 2.26, rafter), [(0.15, 0.0), (0.135, 0.07), (0.07, 0.16), (0.015, 0.2)], 24, "metal")
        glow(A, "#ffd8a6", 11, (x - 0.05, x + 0.05), (2.27, 2.3), (rafter - 0.05, rafter + 0.05))
        point((x, 2.18, rafter), 34, "#ffc489", 0.08)


def cyl_z(mat, xy, r, z0, z1):
    """A round bar lying along z at (x, y)."""
    o = lib.tube("metal", mat, (0, 0, 0), r, z1 - z0, sides=10, bevel=0.0)
    o.rotation_euler = (math.radians(90), 0, 0)
    o.location = lib.point((xy[0], xy[1], (z0 + z1) / 2))
    B.tag(o, A, "metal")


def glass_stem(at):
    x, y, z = at
    B.lathe(A, T["glass"], (x, y, z), [(0.03, 0.0), (0.004, 0.006), (0.004, 0.08), (0.028, 0.1), (0.038, 0.14), (0.034, 0.175)], 12, "glass")


def dancing():
    """The dancing circle: dark marble inlaid with champagne rings, a curved bench, and a ring of light on four columns."""
    cx, cz = 7.0, -11.0
    B.lathe(A, T["night"], (cx, 0.0, cz), [(2.45, 0.0), (2.45, 0.03), (0.0, 0.03)], 72, "floor", False)
    for r in (2.45, 1.7, 0.7):
        B.ring(A, T["champagne"], (cx, 0.0, cz), r - 0.018, r + 0.018, 0.03, 0.034, 72, "metal")
    B.ring(A, B.glow_mat("#ffc88f", 3), (cx, 0.0, cz), 2.5, 2.53, 0.004, 0.022, 72, "glow")
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        x, z = cx + math.cos(a) * 2.8, cz + math.sin(a) * 2.8
        cyl(A, T["champagne"], (x, 0.0, z), 0.065, 3.2, sides=18, kind="metal")
        cyl(A, T["marble_black"], (x, 0.0, z), 0.13, 0.12, sides=24, kind="furnish", bevel=0.012)
    B.ring(A, T["walnut"], (cx, 0.0, cz), 2.68, 2.94, 3.2, 3.34, 72, "furnish")
    B.ring(A, B.glow_mat("#ffd6a8", 7), (cx, 0.0, cz), 2.72, 2.76, 3.188, 3.2, 72, "glow")
    for k in range(8):
        a = k * math.pi / 4
        point((cx + math.cos(a) * 2.7, 3.05, cz + math.sin(a) * 2.7), 14, WARM, 0.12)
    # a curved banquette on the far side from the walk
    for k in range(7):
        deg = -62 + k * 20.7
        a = math.radians(deg)
        x, z = cx + math.cos(a) * 3.35, cz - math.sin(a) * 3.35
        facing = math.degrees(math.atan2(cx - x, cz - z))
        C.decor.cushion(B, A, T["velvet_steel"], (x, 0.27, z), (1.12, 0.32, 0.72), (0.25, 0.14), 0.02, facing, name="bench")
        bx, bz = cx + math.cos(a) * 3.7, cz - math.sin(a) * 3.7
        C.decor.cushion(B, A, T["velvet_steel"], (bx, 0.68, bz), (1.18, 0.55, 0.2), (0.35, 0.2), 0.0, facing, -8, name="benchback")
    C.table(A, 4.9, -8.2, 0.0, 0.45, False)
    C.prop("wooden_lantern_01", (4.9, 0.221, -8.2), A, scale=0.9, keep=0.6)


def garden():
    """The quieter west corner: low seating round a long fire, screened by olives."""
    blk(A, T["rug"], (-9.6, -4.1), (0.0, 0.014), (-15.6, -8.6), kind="furnish")
    blk(A, T["marble_black"], (-7.45, -6.25), (0.014, 0.36), (-13.3, -10.9), bevel=0.02)
    blk(A, T["black_metal"], (-7.1, -6.6), (0.36, 0.38), (-13.0, -11.2))
    for k in range(34):
        z = -12.96 + k * 0.053
        h = 0.05 + 0.09 * ((k * 37) % 11) / 11
        glow(A, "#ff9c45", 7, (-6.86 - 0.012, -6.86 + 0.012 + (k % 3) * 0.006), (0.38, 0.38 + h), (z - 0.016, z + 0.016))
    light((-6.85, 0.62, -12.1), (-6.85, 2.0, -12.1), 0.2, 28, "#ff9c52", h=1.8)
    C.sofa(A, -8.9, -12.1, 90, 3.0, "linen", "linen_deep", 0.014)
    C.armchair(A, -4.9, -11.25, -90, "leather_cream", 0.014)
    C.armchair(A, -4.9, -13.0, -90, "leather_cream", 0.014)
    for x, z, tall in ((-10.1, -9.4, 3.2), (-10.1, -14.9, 3.4), (-4.5, -15.4, 2.8), (-4.0, -8.6, 2.2)):
        C.olive(A, x, z, tall)
        spot((x + 0.7, 0.15, z + 0.5), (x, 1.9, z), 22, WARM, 55)
    C.planter(A, -6.9, -8.2, along="x", length=3.2)


def walk_planting():
    for s in (-1, 1):
        C.olive(A, s * 5.3, 4.5, 2.5)
        spot((s * 4.8, 0.12, 5.0), (s * 5.3, 1.8, 4.5), 26, WARM, 55)
        for z in (4.5, 3.4, -12.6):
            cyl(A, T["black_metal"], (s * 2.32, 0.0, z), 0.035, 0.42, sides=12, kind="metal")
            glow(A, "#ffd2a0", 9, (s * 2.32 - 0.03, s * 2.32 + 0.03), (0.42, 0.45), (z - 0.03, z + 0.03))
            point((s * 2.32, 0.56, z), 4, WARM, 0.05)


def door_leaf(index, side, cx, w, h, z):
    """One leaf of a project door: walnut with raised champagne lines and a long handle. Its origin is its hinge."""
    half = w / 2
    a, b = (cx - half, cx - 0.004) if side < 0 else (cx + 0.004, cx + half)
    hinge = cx + side * half
    parts = [lib.block("door", T["walnut"], (a, b), (0.02, h), (z - 0.035, z + 0.035), bevel=0.006, tile=1.6)]
    for k in range(1, 5):
        x = a + (b - a) * k / 5
        parts.append(lib.block("door", T["champagne"], (x - 0.005, x + 0.005), (0.14, h - 0.12), (z + 0.035, z + 0.042)))
    for y in (0.14, h - 0.125):
        parts.append(lib.block("door", T["champagne"], (a + (b - a) / 5, b - (b - a) / 5), (y, y + 0.008), (z + 0.035, z + 0.042)))
    hx = b - 0.12 if side < 0 else a + 0.12
    parts.append(lib.block("door", T["champagne"], (hx - 0.018, hx + 0.018), (0.8, 1.9), (z + 0.08, z + 0.11), bevel=0.008))
    for y in (0.9, 1.8):
        parts.append(lib.block("door", T["champagne"], (hx - 0.012, hx + 0.012), (y - 0.012, y + 0.012), (z + 0.035, z + 0.09)))
    o = lib.join(f"X_door{index}_{side}", parts)
    pivot = lib.point((hinge, 0.0, z))
    bpy.context.view_layer.update()
    from mathutils import Matrix
    o.data.transform(Matrix.Translation(-pivot))
    o.location = pivot
    o["group"] = f"{A}.door"
    o["door"] = index
    o["side"] = side


def pavilion():
    """The stone pavilion: three deep doorways, each with its sign panel, sconces and a dim vestibule in its client's colour."""
    z = PO["z"]
    w, h = PO["width"], PO["height"]
    holes = [(x - w / 2, x + w / 2, 0.0, h) for x in PO["x"]]
    front = z + 0.35
    # the wall in pieces between the openings, 0.7 m deep
    edges_x = [TX[0] - 0.35]
    for a, b, _, _ in holes:
        edges_x += [a, b]
    edges_x.append(TX[1] + 0.35)
    for i in range(0, len(edges_x), 2):
        blk(A, T["trav"], (edges_x[i], edges_x[i + 1]), (0.0, h), (z - 0.35, front), kind="shell", bevel=0.012)
    blk(A, T["trav"], (TX[0] - 0.35, TX[1] + 0.35), (h, 5.0), (z - 0.35, front), kind="shell", bevel=0.012)
    blk(A, T["marble_black"], (TX[0] - 0.55, TX[1] + 0.55), (5.0, 5.28), (z - 0.5, front + 0.45), kind="shell", bevel=0.02)
    glow(A, "#ffd0a0", 5, (TX[0] - 0.4, TX[1] + 0.4), (4.975, 5.0), (front + 0.3, front + 0.33))
    light((0.0, 4.9, front + 0.32), (0.0, 2.0, front - 0.1), 22.0, 130, WARM, h=0.08)
    # fins of walnut between the doors
    spans = [(TX[0], holes[0][0] - 0.55)] + [(holes[i][1] + 0.55, holes[i + 1][0] - 0.55) for i in range(len(holes) - 1)] + [(holes[-1][1] + 0.55, TX[1])]
    for a, b in spans:
        n = max(int((b - a) / 0.2), 0)
        for k in range(n):
            x = a + (b - a) * (k + 0.5) / n
            blk(A, T["walnut"], (x - 0.04, x + 0.04), (0.16, 4.7), (front, front + 0.09), kind="shell", bevel=0.006, segments=1)
    sw, sh = PO["sign"]["size"]
    sy = PO["sign"]["y"]
    accents = ("#e8b25c", "#ff4638", "#35b6ff", "#ffae68")
    for i, x in enumerate(PO["x"]):
        # architrave: dark marble jambs standing proud, a champagne line inside them
        for s in (-1, 1):
            edge = x + s * w / 2
            blk(A, T["marble_black"], sorted((edge, edge + s * 0.3)), (0.0, h + 0.28), (front, front + 0.2), kind="shell", bevel=0.015)
            blk(A, T["champagne"], sorted((edge, edge + s * 0.04)), (0.0, h), (front + 0.19, front + 0.215))
            # sconces on the fins
            gx = x + s * (w / 2 + 0.48)
            blk(A, T["champagne"], (gx - 0.04, gx + 0.04), (1.75, 2.55), (front + 0.09, front + 0.15), bevel=0.008)
            glow(A, "#ffd6a6", 9, (gx - 0.022, gx + 0.022), (1.78, 2.52), (front + 0.15, front + 0.165))
            point((gx, 2.15, front + 0.34), 20, "#ffc88f", 0.1)
        blk(A, T["marble_black"], (x - w / 2 - 0.3, x + w / 2 + 0.3), (h, h + 0.28), (front, front + 0.2), kind="shell", bevel=0.015)
        blk(A, T["champagne"], (x - w / 2, x + w / 2), (h, h + 0.04), (front + 0.19, front + 0.215))
        # the sign panel; the website letters it
        blk(A, T["champagne"], (x - sw / 2 - 0.035, x + sw / 2 + 0.035), (sy - sh / 2 - 0.035, sy + sh / 2 + 0.035), (front + 0.18, front + 0.22), kind="metal")
        blk(A, T["black_metal"], (x - sw / 2, x + sw / 2), (sy - sh / 2, sy + sh / 2), (front + 0.2, front + 0.235), kind="furnish")
        spot((x, 4.97, front + 0.8), (x, 2.4, front), 55, WARM, 62)
        # the threshold and the vestibule behind the doors
        blk(A, T["champagne"], (x - w / 2, x + w / 2), (0.0, 0.008), (front - 0.02, front + 0.2))
        B.floor(A, T["night"], (x - w / 2, x + w / 2), (z - 3.0, front), 0.003, 3.0)
        for s in (-1, 1):
            blk(A, T["ink_deep"], sorted((x + s * w / 2, x + s * (w / 2 + 0.1))), (0.0, h), (z - 3.0, z - 0.35), kind="shell")
            glow(A, accents[i], 4, sorted((x + s * (w / 2 - 0.02), x + s * w / 2)), (0.02, 0.05), (z - 2.95, z - 0.4))
        blk(A, T["ink_deep"], (x - w / 2 - 0.1, x + w / 2 + 0.1), (h, h + 0.1), (z - 3.0, z - 0.35), kind="shell")
        glow(A, accents[i], 0.9, (x - w / 2, x + w / 2), (0.0, h), (z - 3.02, z - 3.0))
        for side in (-1, 1):
            door_leaf(i, side, x, w, h - 0.01, z + 0.06)
        # a pair of clipped olives either side of the middle door's walk
    for s in (-1, 1):
        C.olive(A, s * 4.5, z + 0.85, 2.2, vessel="ceramic")
        C.olive(A, s * 9.45, z + 1.15, 2.6, vessel="ceramic")


def sky_fill():
    # the low sun's last warmth from the west, and the cool of the evening sky from above
    light((-30.0, 9.0, -8.0), (0.0, 0.0, -6.0), 6.0, 2600, "#ffab6e")
    light((6.0, 16.0, -6.0), (0.0, 0.0, -6.0), 14.0, 900, "#9fb8ff")


def make():
    C.start()
    floors()
    edges()
    facade()
    sliders()
    lounge()
    water()
    east_lounge()
    bar()
    dancing()
    garden()
    walk_planting()
    pavilion()
    sky_fill()
    C.sky(0.5, 216)
    C.triangles()


VIEWS = {
    "lounge": ((0.0, 1.65, 15.4), (0.0, 1.55, 6.0), 56),
    "threshold": ((0.0, 1.65, 8.4), (0.0, 1.5, -6.0), 56),
    "balcony": ((0.6, 1.75, 3.2), (-11.0, 1.2, -6.0), 58),
    "terrace": ((0.0, 3.3, 4.2), (0.0, 0.7, -9.0), 58),
    "east": ((2.0, 1.8, 3.2), (8.4, 0.7, -3.4), 56),
    "bar": ((-3.9, 1.85, 2.2), (-9.6, 1.35, -3.9), 54),
    "dance": ((2.1, 2.1, -6.4), (7.8, 0.8, -12.0), 56),
    "doors": ((0.0, 1.9, -6.2), (0.0, 2.2, -18.0), 52),
    "door": ((-6.75, 1.7, -13.0), (-6.75, 2.2, -18.0), 56),
    "back": ((0.0, 2.2, -10.0), (0.0, 3.4, 6.0), 62),
}

if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    make()
    if argv and argv[0] == "preview":
        samples = int(argv[2]) if len(argv) > 2 else 16
        w, h = (int(argv[3]), int(argv[4])) if len(argv) > 4 else (800, 450)
        for name in argv[1].split(","):
            pos, target, fov = VIEWS[name]
            C.preview(pos, target, fov, os.path.join(C.OUT, "preview", f"{name}.png"), w, h, samples)
