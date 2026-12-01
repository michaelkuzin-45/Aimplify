"""Original, generated stone, canvas and fabric textures for the salon. Every pixel is computed here: no third-party
images. All of them tile.

  blender -b --factory-startup --python scripts/blender/salon/stone.py -- preview
"""
import os
import sys

import numpy as np


def _grid(cells, seed):
    return np.random.default_rng(seed).random((cells, cells)).astype(np.float32)


def noise(x, y, cells, seed):
    """Smooth value noise sampled anywhere; repeats every 1.0 in x and y."""
    g = _grid(cells, seed)
    tx, ty = x * cells, y * cells
    ix, iy = np.floor(tx), np.floor(ty)
    fx, fy = tx - ix, ty - iy
    fx = fx * fx * (3 - 2 * fx)
    fy = fy * fy * (3 - 2 * fy)
    x0, y0 = ix.astype(np.int64) % cells, iy.astype(np.int64) % cells
    x1, y1 = (x0 + 1) % cells, (y0 + 1) % cells
    a = g[y0, x0] * (1 - fx) + g[y0, x1] * fx
    b = g[y1, x0] * (1 - fx) + g[y1, x1] * fx
    return a * (1 - fy) + b * fy


def fbm(x, y, cells, octaves, seed, gain=0.55):
    out = np.zeros_like(x)
    amp, total = 1.0, 0.0
    for i in range(octaves):
        out += amp * noise(x, y, cells * 2**i, seed + 17 * i)
        total += amp
        amp *= gain
    return out / total


def colour(hexa):
    h = hexa.lstrip("#")
    return np.array([int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)], dtype=np.float32)


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(base, other, weight):
    return base + (other - base) * weight[..., None]


def coords(size):
    t = (np.arange(size, dtype=np.float32) + 0.5) / size
    return np.meshgrid(t, t)


def veins(x, y, seed, slope, count, width, warp, cells=3):
    """Long mineral veins running at a slope: bent by slow turbulence, jittered finely, swelling and fading along the way."""
    bend = fbm(x, y, cells, 4, seed) - 0.5
    jitter = fbm(x, y, cells * 12, 4, seed + 101) - 0.5
    t = (slope[0] * x + slope[1] * y) * count + warp * 3.2 * bend + 0.16 * jitter
    away = np.abs(((t + 0.5) % 1.0) - 0.5) * 2  # 0 on a vein, 1 midway between two
    swell = fbm(x, y, cells * 3, 4, seed + 303)
    thick = width * (0.12 + 2.6 * swell**3)
    core = np.exp(-((away / thick) ** 2))
    halo = np.exp(-((away / (thick * 5.0)) ** 1.4))
    present = smooth(0.34, 0.62, fbm(x, y, cells, 3, seed + 404))
    return core * present, halo * present


def cracks(x, y, seed, cells, width, warp):
    """The fine angular network between the main veins: the borders of irregular cells, broken up."""
    wx = (x + warp * (fbm(x, y, 5, 5, seed) - 0.5) * 0.7) * cells
    wy = (y + warp * (fbm(x, y, 5, 5, seed + 31) - 0.5) * 0.7) * cells
    rng = np.random.default_rng(seed + 61)
    px = rng.random((cells, cells)).astype(np.float32)
    py = rng.random((cells, cells)).astype(np.float32)
    ix, iy = np.floor(wx).astype(np.int32), np.floor(wy).astype(np.int32)
    near = np.full(x.shape, 9.0, np.float32)
    second = near.copy()
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            cx, cy = (ix + dx) % cells, (iy + dy) % cells
            d = np.hypot(ix + dx + px[cy, cx] - wx, iy + dy + py[cy, cx] - wy).astype(np.float32)
            second = np.minimum(second, np.maximum(near, d))
            near = np.minimum(near, d)
    edge = second - near
    present = smooth(0.5, 0.72, fbm(x, y, 4, 4, seed + 91))
    return np.exp(-((edge / (width * 3.5)) ** 2)) * present


def grain(x, y, seed):
    return noise(x, y, 512, seed) - 0.5


def noise2(x, y, cx, cy, seed):
    """Value noise with its own number of cells each way (stretched grain); repeats every 1.0 in x and y."""
    g = np.random.default_rng(seed).random((cy, cx)).astype(np.float32)
    tx, ty = x * cx, y * cy
    ix, iy = np.floor(tx), np.floor(ty)
    fx, fy = tx - ix, ty - iy
    fx = fx * fx * (3 - 2 * fx)
    fy = fy * fy * (3 - 2 * fy)
    x0, y0 = ix.astype(np.int64) % cx, iy.astype(np.int64) % cy
    x1, y1 = (x0 + 1) % cx, (y0 + 1) % cy
    a = g[y0, x0] * (1 - fx) + g[y0, x1] * fx
    b = g[y1, x0] * (1 - fx) + g[y1, x1] * fx
    return a * (1 - fy) + b * fy


def stretched(x, y, cx, cy, octaves, seed, gain=0.55):
    out = np.zeros_like(x)
    amp, total = 1.0, 0.0
    for i in range(octaves):
        out += amp * noise2(x, y, cx * 2**i, cy * 2**i, seed + 29 * i)
        total += amp
        amp *= gain
    return out / total


def flows(x, y, seed, lean, cx, cy, width, wander, cover=(0.42, 0.66), level=0.5):
    """Mineral flows: the places where a stretched, wandering noise field crosses one value. They bend, fork, pinch out and
    never repeat at a fixed spacing. Lean turns the grain (an integer shear keeps the picture tiling). Returns the thin
    core of each vein and the smoky stone around it."""
    wx = x + wander * (fbm(x, y, 2, 4, seed + 1) - 0.5) + 0.016 * (fbm(x, y, 21, 3, seed + 2) - 0.5)
    wy = y + wander * (fbm(x, y, 2, 4, seed + 3) - 0.5) + 0.016 * (fbm(x, y, 23, 3, seed + 4) - 0.5)
    # whole numbers of `lean` keep the picture tiling; the noise pushes each flow far enough that no spacing shows
    push = stretched(wx, wy, cx, cy, 3, seed + 5, 0.45) - 0.5
    t = lean[0] * wx + lean[1] * wy + 1.15 * push + level
    away = np.abs(((t + 0.5) % 1.0) - 0.5) / float(np.hypot(*lean)) * 0.62
    # swelling and thinning along the way
    swell = fbm(x, y, 7, 4, seed + 6)
    thick = width * (0.2 + 3.6 * np.clip(swell - 0.24, 0, 1) ** 2.2)
    # broken, grainy edges, as crystals leave them
    ragged = away + thick * 2.4 * (fbm(x, y, 64, 3, seed + 9) - 0.5)
    core = smooth(0.0, 1.0, np.clip(1.6 - ragged / thick, 0, 1)) * (0.6 + 0.4 * fbm(x, y, 40, 3, seed + 10))
    smoke = np.exp(-((away / (thick * 5.0)) ** 1.2)) * smooth(0.3, 0.7, fbm(x, y, 18, 4, seed + 12))
    # only stretches of each flow show, so veins start and end within the slab
    present = smooth(cover[0], cover[1], fbm(x, y, 4, 4, seed + 8))
    return core * present, smoke * present


def portoro(size=2048, seed=5):
    """Black marble with quiet, irregular veining: mostly warm grey, here and there turned to champagne."""
    x, y = coords(size)
    cloud = fbm(x, y, 4, 6, seed)
    out = mix(np.ones((size, size, 3), np.float32) * colour("#070606"), colour("#14110e"), smooth(0.44, 0.82, cloud))
    out = mix(out, colour("#1c1916"), 0.55 * smooth(0.58, 0.84, stretched(x + y, y, 4, 9, 6, seed + 2)))
    warmth = smooth(0.48, 0.68, fbm(x, y, 3, 4, seed + 7))
    pale = mix(np.ones((size, size, 3), np.float32) * colour("#6e675d"), colour("#8f744a"), warmth)
    core, smoke = flows(x, y, seed + 11, (1, 2), 3, 3, 0.0095, 0.3, (0.38, 0.64))
    out = mix(out, colour("#2b251f"), 0.55 * smoke)
    out = out + (pale - out) * (0.72 * core)[..., None]
    core2, smoke2 = flows(x, y, seed + 51, (-2, 1), 4, 4, 0.0042, 0.34, (0.44, 0.68))
    out = mix(out, colour("#201c18"), 0.4 * smoke2)
    out = out + (pale - out) * (0.5 * core2)[..., None]
    core3, _ = flows(x, y, seed + 91, (1, 1), 3, 4, 0.003, 0.28, (0.54, 0.74), 0.4)
    out = mix(out, colour("#ae915e"), 0.55 * core3)
    core4, _ = flows(x, y, seed + 131, (3, -1), 6, 6, 0.0024, 0.3, (0.5, 0.72), 0.7)
    out = mix(out, colour("#625c54"), 0.5 * core4)
    # fine fractures gathered round the flows
    near = np.clip(smoke * 1.4 + smoke2, 0, 1)
    out = mix(out, colour("#6d665e"), 0.42 * cracks(x, y, seed + 71, 17, 0.007, 0.34) * np.clip(near * 1.6 + 0.07, 0, 1))
    speck = smooth(0.8, 0.96, noise(x, y, 420, seed + 13)) * smooth(0.5, 0.82, fbm(x, y, 8, 3, seed + 14))
    out = mix(out, colour("#4f4a43"), 0.4 * speck)
    return np.clip(out * (1 + 0.12 * grain(x, y, seed + 9))[..., None], 0, 1)


def nero(size=2048, seed=23, joints=0):
    """Black marble with fine, irregular white-grey veining; joints saws it into that many slabs each way."""
    x, y = coords(size)
    sx, sy = x.copy(), y.copy()
    if joints:
        # every slab is cut from a different part of the block
        cx, cy = np.floor(x * joints), np.floor(y * joints)
        sx = x + 0.37 * cx + 0.19 * cy
        sy = y + 0.23 * cy + 0.41 * cx
    cloud = fbm(sx, sy, 4, 6, seed)
    out = mix(np.ones((size, size, 3), np.float32) * colour("#060607"), colour("#121214"), smooth(0.45, 0.82, cloud))
    core, smoke = flows(sx, sy, seed + 3, (1, 2), 3, 3, 0.0065, 0.3, (0.42, 0.66))
    streak = smooth(0.4, 0.75, stretched(sx + sy, sy, 5, 21, 4, seed + 6))
    out = mix(out, colour("#232225"), 0.5 * smoke)
    out = mix(out, colour("#3d3c3b"), 0.4 * smoke * streak)
    out = mix(out, colour("#85817a"), 0.7 * core * (0.55 + 0.45 * streak))
    core2, _ = flows(sx, sy, seed + 13, (2, -1), 4, 4, 0.003, 0.34, (0.5, 0.74))
    out = mix(out, colour("#6d6963"), 0.5 * core2)
    out = mix(out, colour("#6f6b66"), 0.3 * cracks(sx, sy, seed + 41, 17, 0.007, 0.3) * np.clip(smoke * 1.3, 0, 1))
    out = np.clip(out * (1 + 0.1 * grain(x, y, seed + 9))[..., None], 0, 1)
    if joints:
        px = max(2, size // 900)
        for i in range(joints):
            a = i * size // joints
            out[a : a + px, :] = colour("#241c10")
            out[:, a : a + px] = colour("#241c10")
    return out


def calacatta(size=1024, seed=41):
    """Ivory marble with soft grey flows, here and there warmed to gold."""
    x, y = coords(size)
    cloud = fbm(x, y, 4, 6, seed)
    out = mix(np.ones((size, size, 3), np.float32) * colour("#ece5d7"), colour("#dcd2c0"), smooth(0.42, 0.8, cloud))
    core, smoke = flows(x, y, seed + 5, (1, 2), 3, 3, 0.0085, 0.34, (0.36, 0.62))
    out = mix(out, colour("#cfc4b1"), 0.55 * smoke)
    out = mix(out, colour("#9d9282"), 0.62 * core)
    gold, haze = flows(x, y, seed + 43, (-2, 1), 4, 4, 0.0036, 0.3, (0.46, 0.7))
    out = mix(out, colour("#d8c6a0"), 0.45 * haze)
    out = mix(out, colour("#b08f54"), 0.7 * gold)
    out = mix(out, colour("#b4a995"), 0.3 * cracks(x, y, seed + 71, 15, 0.007, 0.3) * np.clip(smoke * 1.4 + 0.05, 0, 1))
    return np.clip(out * (1 + 0.04 * grain(x, y, seed + 9))[..., None], 0, 1)


def sodalite(size=2048, seed=61):
    """Blue-black stone with cool veining, for the sapphire room."""
    x, y = coords(size)
    cloud = fbm(x, y, 5, 6, seed)
    out = mix(np.ones((size, size, 3), np.float32) * colour("#03050c"), colour("#0d1a40"), smooth(0.4, 0.78, cloud))
    out = mix(out, colour("#1b3880"), 0.5 * smooth(0.62, 0.86, fbm(x, y, 9, 5, seed + 4)))
    core, halo = veins(x, y, seed + 3, (1, -1), 2, 0.018, 0.6)
    out = mix(out, colour("#233b74"), 0.4 * halo)
    out = mix(out, colour("#b9c8e6"), 0.6 * core)
    out = mix(out, colour("#7f9ad0"), 0.34 * cracks(x, y, seed + 41, 15, 0.008, 0.22) * np.clip(halo * 1.8 + 0.12, 0, 1))
    speck = smooth(0.9, 0.98, noise(x, y, 640, seed + 77))
    out = mix(out, colour("#d8c28a"), 0.5 * speck * smooth(0.55, 0.8, fbm(x, y, 7, 3, seed + 88)))
    return np.clip(out, 0, 1)

def onyx(size=1024, seed=91):
    """Honey onyx, lit from behind: flowing horizontal bands."""
    x, y = coords(size)
    wy = y + 0.3 * (fbm(x, y, 3, 5, seed) - 0.5) + 0.08 * (fbm(x, y, 11, 4, seed + 5) - 0.5)
    band = fbm(x * 0 + 0.31, wy, 7, 5, seed + 8)
    out = mix(np.ones((size, size, 3), np.float32) * colour("#3a1c08"), colour("#c4782c"), smooth(0.3, 0.62, band))
    out = mix(out, colour("#ffd58c"), smooth(0.56, 0.8, band))
    core, _ = veins(x, y, seed + 21, (1, 3), 1, 0.03, 0.36)
    out = mix(out, colour("#ffeac2"), 0.6 * core)
    out = mix(out, colour("#1d0d04"), 0.5 * cracks(x, y, seed + 33, 9, 0.007, 0.25))
    return np.clip(out, 0, 1)


def niche(size=512, seed=151):
    """The back wall of a lit gallery: fine upright reeds of warm timber, brightest under the hidden lamp at the top."""
    x, y = coords(size)
    reed = 0.5 + 0.5 * np.cos(x * np.pi * 2 * 34)
    wood = mix(np.ones((size, size, 3), np.float32) * colour("#2a170b"), colour("#8a5a30"), smooth(0.25, 0.75, fbm(x * 9, y, 6, 5, seed)))
    # row 0 is the foot of the picture
    fall = 0.1 + 0.62 * smooth(0.05, 1.0, y) ** 1.6
    spread = 1.0 - 0.55 * np.abs(x - 0.5) * 2 * smooth(0.0, 1.0, 1.0 - y) - 0.15 * np.abs(x - 0.5)
    return np.clip(wood * (0.45 + 0.55 * reed)[..., None] * (fall * spread * 1.35)[..., None], 0, 1)


def gilt_canvas(size=1024, seed=131):
    """An abstract canvas: broad sweeps of gold leaf over charcoal."""
    x, y = coords(size)
    out = np.ones((size, size, 3), np.float32) * colour("#0e0d0d")
    out = mix(out, colour("#24201b"), smooth(0.4, 0.7, fbm(x, y, 6, 5, seed)))
    wx = x + 0.35 * (fbm(x, y, 2, 5, seed + 1) - 0.5)
    wy = y + 0.35 * (fbm(x, y, 2, 5, seed + 2) - 0.5)
    sweep = np.exp(-(((wy - 0.62 + 0.45 * (wx - 0.5)) / 0.13) ** 2))
    ragged = smooth(0.34, 0.62, fbm(wx, wy * 3, 9, 5, seed + 3))
    leaf = mix(np.ones((size, size, 3), np.float32) * colour("#7c5a24"), colour("#f0d492"), smooth(0.35, 0.72, fbm(x, y, 28, 4, seed + 4)))
    out = out + (leaf - out) * np.clip(sweep * ragged * 1.3, 0, 1)[..., None]
    thin, _ = veins(x, y, seed + 9, (1, 1), 1, 0.008, 0.45, 2)
    out = mix(out, colour("#d9b873"), 0.8 * thin)
    fleck = smooth(0.9, 0.97, noise(x, y, 380, seed + 12)) * smooth(0.2, 0.9, sweep + 0.25)
    out = mix(out, colour("#f4dc9e"), fleck)
    return np.clip(out, 0, 1)


def weave(size=512, base="#14233f", seed=7):
    """Upholstery and carpet: a flat colour with the fine unevenness of pile."""
    x, y = coords(size)
    k = 0.9 + 0.2 * fbm(x, y, 18, 4, seed) + 0.22 * (noise(x, y, 256, seed + 2) - 0.5)
    return np.clip(colour(base) * k[..., None], 0, 1)


def rug(size=1024, field="#171a24", line="#b08a4e", seed=9):
    x, y = coords(size)
    out = weave(size, field, seed)
    edge = np.minimum(np.minimum(x, 1 - x), np.minimum(y, 1 - y))
    for at, width in ((0.055, 0.006), (0.082, 0.0025)):
        out = mix(out, colour(line), np.exp(-(((edge - at) / width) ** 2)))
    sweep, _ = veins(x, y, seed + 5, (1, 1), 1, 0.02, 0.35, 2)
    return np.clip(mix(out, colour(line), 0.35 * sweep * (edge > 0.1)), 0, 1)


if __name__ == "__main__":
    import time

    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "rooms"))
    import bpy

    root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
    out = os.path.join(root, "blender", "salon", "textures")
    os.makedirs(out, exist_ok=True)
    for name, make in (("portoro", portoro), ("nero", nero), ("sodalite", sodalite), ("onyx", onyx), ("gilt", gilt_canvas), ("rug", rug)):
        started = time.time()
        pixels = make(768)
        h, w, _ = pixels.shape
        image = bpy.data.images.new(name, w, h)
        rgba = np.ones((h, w, 4), np.float32)
        rgba[..., :3] = pixels
        image.pixels.foreach_set(rgba.ravel())
        image.filepath_raw = os.path.join(out, name + ".png")
        image.file_format = "PNG"
        image.save()
        print("TEXTURE", name, f"{time.time() - started:.1f}s")
