"""The three exhibition rooms behind the pavilion's doors. Each shares a plan (entry at +z, the great display on the far
wall, two panels on each side wall) and has its own architecture, materials and light, after its client's own website.

  blender -b --factory-startup --python scripts/blender/portfolio/rooms.py -- <room> preview [samples] [w] [h]

room: arkommunities | markov-automotive | logistics. Tagged "room.<kind>" as on the terrace. The website draws the
display, the phone, the panels' lettering and the drifting points of light.
"""
import math
import os
import sys

import bmesh
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import common as C  # noqa: E402

B, lib, T, M = C.B, C.lib, C.T, C.M
blk, cyl, glow, light, point, spot = C.blk, C.cyl, C.glow, C.light, C.point, C.spot
R = C.PLAN["room"]
A = "room"
X0, X1 = R["x"]
Z0, Z1 = R["z"]
H = R["height"]


def shell(floor_mat, wall_mat, side_mat, ceiling_mat, tile=3.0):
    B.floor(A, floor_mat, (X0, X1), (Z0, Z1), 0.0, tile)
    B.ceiling(A, ceiling_mat, (X0, X1), (Z0, Z1), H, 4.0)
    B.wall(A, wall_mat, "z", Z0, (X0, X1), (0.0, H), 1)
    B.wall(A, side_mat, "x", X0, (Z0, Z1), (0.0, H), 1)
    B.wall(A, side_mat, "x", X1, (Z0, Z1), (0.0, H), -1)
    B.wall(A, side_mat, "z", Z1, (X0, X1), (0.0, H), -1, holes=((-1.25, 1.25, 0.0, 3.5),))


def frames(frame_mat, backing_mat, line):
    """The bezels the website's pictures sit in: the display, the phone and four panels, each backed by a line of light."""
    for spec, pad, depth in ((R["screen"], 0.05, 0.07), (R["phone"], 0.04, 0.06)):
        (cx, cy, cz), (w, h) = spec["centre"], spec["size"]
        blk(A, frame_mat, (cx - w / 2 - pad, cx + w / 2 + pad), (cy - h / 2 - pad, cy + h / 2 + pad), (cz - depth, cz - 0.012), kind="metal", bevel=0.012)
        glow(A, line, 5, (cx - w / 2 - pad - 0.03, cx + w / 2 + pad + 0.03), (cy - h / 2 - pad - 0.045, cy - h / 2 - pad - 0.025), (Z0 + 0.02, Z0 + 0.045))
        light((cx, cy - h / 2 - 0.1, cz + 0.12), (cx, 0.0, cz + 0.9), w, 12, line, h=0.06)
    w, h = R["panel"]
    for p in R["panels"]:
        (cx, cy, cz), face = p["centre"], p["face"]
        wall = X0 if face > 0 else X1
        blk(A, frame_mat, sorted((wall + face * 0.06, cx - face * 0.012)), (cy - h / 2 - 0.035, cy + h / 2 + 0.035), (cz - w / 2 - 0.035, cz + w / 2 + 0.035), kind="metal", bevel=0.008)
        blk(A, backing_mat, sorted((wall + face * 0.02, wall + face * 0.06)), (cy - h / 2 - 0.12, cy + h / 2 + 0.12), (cz - w / 2 - 0.12, cz + w / 2 + 0.12), kind="shell", bevel=0.01)
        spot((cx + face * 1.0, H - 0.08, cz), (cx, cy - 0.25, cz), 40, "#ffe6cc", 62)


def downlights(colour, xs, zs, power=22):
    for x in xs:
        for z in zs:
            cyl(A, T["black_metal"], (x, H - 0.06, z), 0.07, 0.06, sides=16, kind="metal")
            glow(A, colour, 12, (x - 0.04, x + 0.04), (H - 0.072, H - 0.062), (z - 0.04, z + 0.04))
            spot((x, H - 0.08, z), (x, 0.0, z), power, colour, 62)


def arch(z, mat, edge, colour):
    """A rib across the room: two posts and a segmental arch, a thread of light on its room side."""
    spring, crown = 2.9, H - 0.04
    for s in (-1, 1):
        x = s * (X1 - 0.16)
        blk(A, mat, (x - 0.16, x + 0.16), (0.0, spring), (z - 0.13, z + 0.13), kind="furnish", bevel=0.016)
        blk(A, edge, (x - 0.19, x + 0.19), (0.0, 0.14), (z - 0.16, z + 0.16), kind="metal", bevel=0.008)
        glow(A, colour, 6, (x - s * 0.168 - 0.008, x - s * 0.168 + 0.008), (0.2, spring - 0.05), (z - 0.012, z + 0.012))
    n = 24
    half = X1 - 0.16
    prev = None
    for i in range(n + 1):
        t = -1 + 2 * i / n
        p = (t * half, spring + (crown - spring - 0.14) * math.sqrt(max(0.0, 1 - t * t * 0.98)), z)
        if prev:
            B.beam(A, mat, prev, p, 0.26, 0.2, "furnish")
            B.beam(A, B.glow_mat(colour, 6), (prev[0], prev[1] - 0.11, z + 0.1), (p[0], p[1] - 0.11, z + 0.1), 0.018, 0.012, "glow")
        prev = p


def arkommunities():
    """Daylight, limewashed plaster, pale oak and clay: a calm hall of arches, books and seats to talk in."""
    plaster = M("ark_plaster", "#d3c2a4", rough=0.9)
    plaster_deep = M("ark_plaster_deep", "#8f7a5e", rough=0.92)
    ceiling = M("ark_ceiling", "#b7a58a", rough=0.95)
    oak = M("ark_oak", "#a87c52", rough=0.46)
    floor = M("ark_floor", "#8e6a48", rough=0.3)
    clay = M("ark_clay", "#9c553a", rough=0.9)
    olive = M("ark_olive", "#59603f", rough=0.92)
    brass = T["champagne"]
    shell(floor, plaster, plaster, ceiling, 2.2)
    # boards in the floor, laid toward the display
    for k in range(-9, 10):
        blk(A, plaster_deep, (k * 0.52 - 0.004, k * 0.52 + 0.004), (0.0, 0.0015), (Z0 + 0.02, Z1 - 0.02), kind="furnish")
    for z in (-5.6, -1.85, 1.9):
        arch(z, oak, brass, "#ffead0")
    frames(brass, plaster_deep, "#ffd7a8")
    # tall windows of daylight either side near the entrance, with oak glazing bars
    for s in (-1, 1):
        x = s * X1
        glow(A, "#fff1d8", 5.5, sorted((x - s * 0.012, x - s * 0.03)), (0.45, 3.25), (2.25, 4.55))
        for z in (2.25, 3.02, 3.78, 4.55):
            blk(A, oak, sorted((x - s * 0.02, x - s * 0.09)), (0.4, 3.3), (z - 0.035, z + 0.035), kind="furnish", bevel=0.006)
        for y in (0.42, 2.35, 3.28):
            blk(A, oak, sorted((x - s * 0.02, x - s * 0.1)), (y - 0.04, y + 0.04), (2.2, 4.6), kind="furnish", bevel=0.006)
        light((x - s * 0.15, 2.0, 3.4), (-x * 0.4, 0.3, -1.4), 2.2, 150, "#fff1e0", h=2.6)
    # a round woven rug of clay with brass rings
    B.lathe(A, clay, (0.0, 0.0, -1.2), [(2.35, 0.0), (2.35, 0.012), (0.0, 0.012)], 72, "floor", False)
    for r in (2.32, 1.7, 0.55):
        B.ring(A, brass, (0.0, 0.0, -1.2), r - 0.008, r + 0.008, 0.012, 0.016, 72, "metal")
    C.armchair(A, -2.75, -2.3, 55, "linen", 0.0)
    C.armchair(A, -2.85, 0.0, 115, "linen_deep", 0.0)
    C.armchair(A, 2.75, -2.3, -55, "linen_deep", 0.0)
    C.armchair(A, 2.85, 0.0, -115, "linen", 0.0)
    for s in (-1, 1):
        C.table(A, s * 3.55, -1.2, 0.0, 0.52, False)
        C.prop("wooden_lantern_01", (s * 3.55, 0.255, -1.2), A, scale=0.95, keep=0.6)
        point((s * 3.55, 0.75, -1.2), 14, "#ffb877", 0.12)
        x = s * 4.05
        for y in (0.55, 1.2, 1.85, 2.5):
            blk(A, oak, (x - 0.62, x + 0.62), (y - 0.035, y), (Z0 + 0.02, Z0 + 0.34), bevel=0.006)
            glow(A, "#ffd29c", 2.6, (x - 0.58, x + 0.58), (y - 0.044, y - 0.036), (Z0 + 0.3, Z0 + 0.315))
            light((x, y - 0.06, Z0 + 0.3), (x, y - 0.6, Z0), 1.0, 3.0, "#ffc489", h=0.04)
        books(x - 0.5, 0.55, 8, 3 + s)
        books(x - 0.05, 1.2, 10, 11 + s)
        books(x - 0.55, 1.85, 6, 19 + s)
        C.prop("ceramic_vase_01", (x + 0.32, 0.55, Z0 + 0.19), A, scale=0.9)
        C.prop("brass_vase_01", (x - 0.35, 1.2, Z0 + 0.19), A, scale=0.55, keep=0.3)
        C.prop("potted_plant_02", (x + 0.25, 1.85, Z0 + 0.2), A, scale=0.42, keep=0.3)
        C.olive(A, s * 4.2, 1.55, 2.5, vessel="ceramic")
        spot((s * 3.4, H - 0.1, 1.9), (s * 4.2, 1.2, 1.55), 40, "#ffe2bd", 46)
    # a low oak bench with cushions of olive cloth
    blk(A, oak, (-0.95, 0.95), (0.26, 0.34), (-1.45, -0.95), kind="furnish", bevel=0.016)
    for x in (-0.82, 0.82):
        blk(A, brass, (x - 0.03, x + 0.03), (0.0, 0.26), (-1.4, -1.0), kind="metal", bevel=0.006)
    C.decor.cushion(B, A, olive, (-0.5, 0.39, -1.2), (0.6, 0.1, 0.42), (0.2, 0.08), 0.01, name="seat")
    C.prop("ceramic_vase_01", (0.45, 0.34, -1.2), A, scale=0.8)
    downlights("#fff2da", (-1.8, 1.8), (-3.7, 0.0), 24)
    for s in (-1, 1):
        glow(A, "#ffc58a", 2.2, (s * 4.9 - 0.08, s * 4.9 + 0.08), (H - 0.05, H - 0.03), (Z0 + 0.1, 2.1))
    light((0.0, H - 0.2, -1.2), (0.0, 0.0, -1.2), 3.0, 60, "#ffe8c8")
    light((0.0, 3.3, Z1 - 0.3), (0.0, 1.5, Z0), 2.0, 40, "#fff0da")


def books(x, y, count, seed):
    """A short run of cloth-bound books, each a little different, on a shelf at height y."""
    import random

    rng = random.Random(seed)
    colours = ("#1d2f63", "#7d6a45", "#2b2b31", "#8a8f9c", "#4a2420", "#cbbd9d", "#213b36")
    at = x
    for i in range(count):
        w, h = rng.uniform(0.028, 0.06), rng.uniform(0.22, 0.34)
        mat = M(f"book_{seed % 7}_{i % 7}", colours[(i + seed) % 7], rough=0.7)
        blk(A, mat, (at, at + w), (y, y + h), (Z0 + 0.07, Z0 + 0.27), kind="furnish", bevel=0.004, segments=1)
        blk(A, T["champagne"], (at + 0.004, at + w - 0.004), (y + h * 0.78, y + h * 0.8), (Z0 + 0.27, Z0 + 0.272), kind="metal")
        at += w + 0.004


def markov():
    """Graphite, deep red and steel under controlled white light: a design studio for cars, without a car in it."""
    graphite = M("mk_graphite", "#1b1c1f", rough=0.55)
    panel = M("mk_panel", "#26282c", rough=0.42)
    steel = M("mk_steel", "#8b9096", metal=1.0, rough=0.34)
    red = M("mk_red", "#7c0d10", rough=0.32)
    floor = M("mk_floor", "#ffffff", rough=0.16, image=lib.basalt(1024))
    black = T["black_metal"]
    shell(floor, graphite, graphite, M("mk_ceiling", "#0c0d0f", rough=0.8), 3.0)
    # sawn steel-grey wall panels with shadow gaps on both sides
    for s in (-1, 1):
        x = s * X1
        for k in range(8):
            z = Z0 + 0.75 + k * 1.5
            if z + 0.7 > Z1:
                break
            blk(A, panel, sorted((x - s * 0.015, x - s * 0.035)), (0.12, 0.92), (z - 0.7, z + 0.7), kind="shell", bevel=0.006)
        glow(A, "#ff2a22", 7, sorted((x - s * 0.01, x - s * 0.045)), (0.98, 1.0), (Z0 + 0.05, Z1 - 0.05))
        light((x - s * 0.12, 0.99, -1.0), (0.0, 0.99, -1.0), 11.0, 18, "#ff3328", h=0.04)
    # steel columns with a red web
    for z in (-5.4, -1.9, 1.6):
        for s in (-1, 1):
            x = s * (X1 - 0.19)
            blk(A, red, (x - 0.02, x + 0.02), (0.0, H), (z - 0.1, z + 0.1), kind="furnish")
            for dz in (-0.12, 0.12):
                blk(A, steel, (x - 0.11, x + 0.11), (0.0, H), (z + dz - 0.018, z + dz + 0.018), kind="metal", bevel=0.004)
            for k in range(7):
                cyl(A, black, (x - s * 0.02, 0.3 + k * 0.6, z + 0.14), 0.014, 0.012, sides=8, kind="metal")
        blk(A, black, (X0, X1), (H - 0.2, H - 0.04), (z - 0.09, z + 0.09), kind="metal", bevel=0.006)
    # the far wall: vertical steel fins either side of the display, a red band above it
    for s in (-1, 1):
        for k in range(7):
            x = s * (3.55 + k * 0.2)
            blk(A, steel, (x - 0.02, x + 0.02), (0.0, H - 0.2), (Z0 + 0.02, Z0 + 0.14), kind="metal", bevel=0.004, segments=1)
        glow(A, "#ff2a22", 4, (s * 3.42 - 0.012, s * 3.42 + 0.012), (0.1, H - 0.3), (Z0 + 0.015, Z0 + 0.04))
    blk(A, red, (-3.35, 3.35), (3.55, 3.75), (Z0 + 0.01, Z0 + 0.09), kind="shell", bevel=0.01)
    frames(steel, black, "#ffffff")
    # long white light bars overhead, angled into the room as in a photo studio
    for x in (-2.4, 0.0, 2.4):
        blk(A, black, (x - 0.14, x + 0.14), (H - 0.3, H - 0.2), (-4.9, 1.2), kind="metal", bevel=0.012)
        glow(A, "#f2f6ff", 7, (x - 0.1, x + 0.1), (H - 0.316, H - 0.3), (-4.8, 1.1))
        light((x, H - 0.34, -1.85), (x, 0.0, -1.85), 0.2, 34, "#e9efff", h=5.8)
    # floor markings: two red lines leading to the display, a steel inlay across
    for x in (-1.9, 1.9):
        blk(A, red, (x - 0.035, x + 0.035), (0.0, 0.004), (Z0 + 0.6, Z1 - 0.3), kind="furnish")
    for z in (-4.4, 1.4):
        blk(A, steel, (-1.86, 1.86), (0.0, 0.004), (z - 0.012, z + 0.012), kind="metal")
    # the studio's furniture: a tool cart and bench on one side, seats on the other
    C.prop("tool_cart", (-3.65, 0.0, -4.7), A, yaw=20, keep=0.5)
    blk(A, black, (-4.3, -3.1), (0.82, 0.9), (-3.1, -2.2), kind="furnish", bevel=0.012)
    for x in (-4.22, -3.18):
        for z in (-3.02, -2.28):
            blk(A, steel, (x - 0.03, x + 0.03), (0.0, 0.82), (z - 0.03, z + 0.03), kind="metal", bevel=0.006)
    C.prop("brass_vase_01", (-3.55, 0.9, -2.5), A, scale=0.45, keep=0.3)
    C.armchair(A, 3.4, -3.9, -45, "leather_black", 0.0)
    C.sofa(A, 3.95, -1.2, -90, 2.4, "leather_black", "velvet", 0.0)
    blk(A, red, (2.35, 2.95), (0.0, 0.38), (-1.75, -0.65), kind="furnish", bevel=0.02)
    for x, z in ((-3.4, -4.4), (3.4, -3.8), (-3.7, -2.6)):
        spot((x * 0.7, H - 0.3, z + 0.8), (x, 0.6, z), 55, "#fff2e6", 44)
    spot((0.0, H - 0.3, -3.4), (0.0, 0.0, -4.8), 60, "#ffffff", 70)
    light((0.0, 3.0, Z1 - 0.3), (0.0, 1.0, Z0), 2.0, 18, "#ffb0a8")


def logistics():
    """Midnight, steel and a restrained blue: a logistics command room with consoles, racking and a route table."""
    midnight = M("log_midnight", "#101a2b", rough=0.6)
    deep = M("log_deep", "#080d18", rough=0.82)
    silver = M("log_silver", "#aeb7c4", metal=1.0, rough=0.34)
    graphite = M("log_graphite", "#232a35", rough=0.4)
    floor = M("log_floor", "#121926", rough=0.18)
    screen = M("log_screen", "#05080f", rough=0.12)
    black = T["black_metal"]
    shell(floor, deep, midnight, deep, 3.0)
    for s in (-1, 1):
        x = s * X1
        # ribbed acoustic panels and a line of light at the floor
        for k in range(46):
            z = Z0 + 0.2 + k * 0.255
            if z > Z1 - 0.15:
                break
            blk(A, midnight, sorted((x - s * 0.01, x - s * 0.045)), (0.2, H - 0.45), (z - 0.045, z + 0.045), kind="shell")
        blk(A, silver, sorted((x - s * 0.01, x - s * 0.12)), (0.0, 0.1), (Z0, Z1), kind="metal")
        glow(A, "#3a8ef0", 7, sorted((x - s * 0.09, x - s * 0.11)), (0.115, 0.135), (Z0 + 0.05, Z1 - 0.05))
        light((x - s * 0.2, 0.14, -1.0), (0.0, 0.14, -1.0), 11.0, 14, "#4a94ff", h=0.04)
        # a bay of steel racking with crates, near the entrance
        for z in (1.9, 3.15, 4.4):
            for dx in (0.2, 0.86):
                blk(A, silver, sorted((x - s * dx, x - s * (dx + 0.05))), (0.0, 2.75), (z - 0.025, z + 0.025), kind="metal", bevel=0.004)
        for y in (0.06, 1.0, 1.94, 2.7):
            blk(A, black, sorted((x - s * 0.18, x - s * 0.93)), (y, y + 0.05), (1.86, 4.44), kind="metal", bevel=0.006)
        for i, (z, y, k) in enumerate(((2.5, 0.11, 1.25), (3.8, 0.11, 1.05), (2.45, 1.05, 0.9), (3.75, 1.05, 1.2), (3.1, 1.99, 0.8))):
            C.prop("wooden_crate_02", (x - s * 0.55, y, z), A, yaw=(-1) ** i * 7 * s, scale=k, keep=0.45)
        spot((x - s * 1.9, H - 0.12, 3.2), (x - s * 0.5, 0.9, 3.1), 45, "#dbe9ff", 52)
        # an operator's console: a long desk, two dark screens with a line of data light, and a chair
        blk(A, graphite, sorted((x - s * 0.95, x - s * 1.75)), (0.72, 0.8), (-5.1, -2.5), kind="furnish", bevel=0.018)
        for z in (-5.0, -2.6):
            blk(A, silver, sorted((x - s * 1.0, x - s * 1.7)), (0.0, 0.72), (z - 0.04, z + 0.04), kind="metal", bevel=0.006)
        glow(A, "#4aa0ff", 6, sorted((x - s * 1.745, x - s * 1.765)), (0.74, 0.755), (-5.05, -2.55))
        for z in (-4.45, -3.15):
            blk(A, black, sorted((x - s * 1.06, x - s * 1.1)), (0.8, 0.98), (z - 0.03, z + 0.03), kind="metal")
            blk(A, screen, sorted((x - s * 1.04, x - s * 1.075)), (0.96, 1.52), (z - 0.5, z + 0.5), kind="furnish", bevel=0.008)
            for j, (y, run) in enumerate(((1.38, 0.62), (1.28, 0.38), (1.18, 0.74), (1.06, 0.5))):
                glow(A, "#6db4ff" if j % 3 else "#d9ecff", 2.4, sorted((x - s * 1.077, x - s * 1.08)), (y, y + 0.012), (z - 0.4, z - 0.4 + run))
        C.armchair(A, x - s * 2.35, -3.8, 90 * s, "leather_black", 0.0)
        light((x - s * 1.4, 1.5, -3.8), (x - s * 2.4, 0.4, -3.8), 1.6, 10, "#6fb0ff", h=0.5)
    # ceiling: steel beams with tracks of light converging over the display
    for z in (-4.4, -1.2, 2.0):
        blk(A, black, (X0, X1), (H - 0.22, H - 0.05), (z - 0.07, z + 0.07), kind="metal", bevel=0.006)
    for x, xe in ((-3.6, -1.4), (-1.5, -0.5), (1.5, 0.5), (3.6, 1.4)):
        B.beam(A, silver, (x, H - 0.25, Z1 - 0.2), (xe, H - 0.25, Z0 + 0.2), 0.08, 0.05, "metal")
        B.beam(A, B.glow_mat("#a2ccff", 7), (x, H - 0.278, Z1 - 0.2), (xe, H - 0.278, Z0 + 0.2), 0.02, 0.008, "glow")
    frames(silver, deep, "#4a9dff")
    for s in (-1, 1):
        for x in (s * 3.65, s * 4.72):
            blk(A, silver, (x - 0.035, x + 0.035), (0.0, H), (Z0 + 0.01, Z0 + 0.09), kind="metal", bevel=0.008)
        for y in (0.9, 1.7, 2.5, 3.3):
            glow(A, "#4a9dff", 3, sorted((s * 3.75, s * 4.62)), (y, y + 0.014), (Z0 + 0.015, Z0 + 0.03))
    # the route table's edge: a thin steel frame round the lit map in the floor
    for z in (-5.38, 0.38):
        blk(A, silver, (-2.45, 2.45), (0.0, 0.022), (z - 0.022, z + 0.022), kind="metal", bevel=0.004)
    for x in (-2.45, 2.45):
        blk(A, silver, (x - 0.022, x + 0.022), (0.0, 0.022), (-5.38, 0.38), kind="metal", bevel=0.004)
    downlights("#dcebff", (-1.8, 1.8), (-2.8, 0.6), 34)
    light((0.0, H - 0.35, -2.0), (0.0, 0.0, -2.0), 3.0, 70, "#8fbcff")
    for s in (-1, 1):
        light((s * 2.2, H - 0.4, -4.6), (s * 4.6, 1.2, -4.6), 1.2, 24, "#c8dcff")


def exotics():
    """A private showroom: black marble, fluted champagne, a backlit stone wall, a ring of light over a round plinth."""
    black = M("ex_black", "#0b0a0a", rough=0.5)
    floor = M("ex_floor", "#0d0c0c", rough=0.07)
    charcoal = M("ex_charcoal", "#191716", rough=0.65)
    onyx = M("ex_onyx", "#2a2119", rough=0.2)
    champ = T["champagne"]
    shell(floor, charcoal, charcoal, black, 3.0)
    for s in (-1, 1):
        x = s * X1
        # fluted champagne piers between tall backlit stone panels
        for z in (-6.55, -5.35, -1.85, 1.65, 2.85, 4.05):
            for k in range(5):
                cyl(A, champ, (x - s * 0.05, 0.12, z - 0.16 + k * 0.08), 0.032, H - 0.5, sides=10, kind="metal")
        for z in (2.25, 3.45, 4.55):
            blk(A, onyx, sorted((x - s * 0.01, x - s * 0.03)), (0.35, H - 0.55), (z - 0.36, z + 0.36), kind="shell")
            glow(A, "#ffb566", 2.2, sorted((x - s * 0.028, x - s * 0.032)), (0.4, H - 0.6), (z - 0.012, z + 0.012))
        blk(A, champ, sorted((x - s * 0.01, x - s * 0.1)), (0.0, 0.1), (Z0, Z1), kind="metal")
        glow(A, "#ffc47a", 6, sorted((x - s * 0.08, x - s * 0.1)), (0.115, 0.13), (Z0 + 0.05, Z1 - 0.05))
        light((x - s * 0.2, 0.14, -1.0), (0.0, 0.14, -1.0), 11.0, 12, "#ffb866", h=0.04)
        blk(A, black, sorted((x - s * 0.01, x - s * 0.22)), (H - 0.42, H), (Z0, Z1), kind="shell", bevel=0.01)
        glow(A, "#ffcf92", 5, sorted((x - s * 0.2, x - s * 0.23)), (H - 0.43, H - 0.415), (Z0 + 0.05, Z1 - 0.05))
    frames(champ, black, "#ffc982")
    # the far wall: slender champagne blades beside the display
    for s in (-1, 1):
        for k in range(9):
            x = s * (3.5 + k * 0.17)
            blk(A, champ, (x - 0.012, x + 0.012), (0.0, H - 0.42), (Z0 + 0.02, Z0 + 0.12 + 0.02 * (k % 3)), kind="metal", bevel=0.003, segments=1)
        glow(A, "#ffb566", 3.5, (s * 3.38 - 0.012, s * 3.38 + 0.012), (0.1, H - 0.5), (Z0 + 0.015, Z0 + 0.035))
    # the plinth the car stands on, edged in champagne and light
    centre = (0.15, 0.0, -2.9)
    B.lathe(A, M("ex_plinth", "#121010", rough=0.12), centre, [(2.75, 0.0), (2.75, 0.07), (0.0, 0.07)], 96, "floor", False)
    B.ring(A, champ, centre, 2.74, 2.8, 0.0, 0.078, 96, "metal")
    for r, strength in ((2.9, 5.0), (1.9, 1.6)):
        B.ring(A, B.glow_mat("#ffc47a", strength), centre, r, r + 0.018, 0.002, 0.008 if r > 2 else 0.074, 96, "glow")
    # a great ring of light above it, with a second, finer one within
    B.ring(A, black, (0.15, H - 0.2, -2.9), 2.35, 2.75, 0.0, 0.14, 96, "metal")
    B.ring(A, B.glow_mat("#fff2de", 9), (0.15, H - 0.215, -2.9), 2.45, 2.65, 0.0, 0.012, 96, "glow")
    B.ring(A, B.glow_mat("#ffd9a6", 6), (0.15, H - 0.215, -2.9), 1.2, 1.24, 0.0, 0.012, 96, "glow")
    for k in range(8):
        a = k / 8 * math.pi * 2
        spot((0.15 + math.cos(a) * 2.55, H - 0.26, -2.9 + math.sin(a) * 2.55), (0.15 + math.cos(a) * 0.5, 0.3, -2.9 + math.sin(a) * 0.5), 34, "#fff0dc", 52)
    # a place to talk: two chairs and a stone table by the entrance
    C.armchair(A, -3.45, 1.7, 120, "leather_black", 0.0)
    C.armchair(A, -3.35, 3.35, 60, "leather_black", 0.0)
    C.table(A, -3.8, 2.55, 0.0, 0.5, False)
    C.prop("brass_vase_01", (-3.8, 0.25, 2.55), A, scale=0.5, keep=0.3)
    # a concierge desk opposite
    blk(A, M("ex_desk", "#17130f", rough=0.18), (3.45, 4.15), (0.0, 1.05), (1.3, 3.5), kind="furnish", bevel=0.03)
    blk(A, champ, (3.42, 4.18), (1.05, 1.09), (1.27, 3.53), kind="metal", bevel=0.008)
    glow(A, "#ffbe74", 5, (3.435, 3.45), (0.1, 0.12), (1.35, 3.45))
    light((0.0, 3.2, Z1 - 0.3), (0.0, 0.8, Z0), 2.2, 22, "#ffdcb4")


ROOMS = {"exotics": exotics, "arkommunities": arkommunities, "markov-automotive": markov, "logistics": logistics}


def make(name):
    global R
    R = {**C.PLAN["room"], **C.PLAN.get("roomFor", {}).get(name, {})}
    C.start()
    ROOMS[name]()
    C.dark("#05070d", 1.0)
    C.triangles()


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    name = argv[0]
    make(name)
    if len(argv) > 1 and argv[1] == "preview":
        samples = int(argv[2]) if len(argv) > 2 else 12
        w, h = (int(argv[3]), int(argv[4])) if len(argv) > 4 else (640, 360)
        C.preview((0.0, 1.75, 4.6), (0.0, 1.6, -7.0), 54, os.path.join(C.OUT, "preview", f"{name}.png"), w, h, samples, 0.2)
