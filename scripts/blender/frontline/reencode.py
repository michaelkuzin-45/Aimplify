"""Re-encodes one baked light picture from its saved 32-bit result with a different ceiling, without baking again: a
lower ceiling spends the picture's 8 bits on the room rather than on the few texels beside the light fittings.

  blender -b --factory-startup --python scripts/blender/frontline/reencode.py -- shell 97
"""
import json
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bake  # noqa: E402

kind, percentile = sys.argv[sys.argv.index("--") + 1:][:2]
image = bpy.data.images.load(os.path.join(bake.WEB, f"lm_{kind}_denoised.exr"))
w, h = image.size
px = np.empty(w * h * 4, dtype=np.float32)
image.pixels.foreach_get(px)
px = px.reshape(h, w, 4)
lit = px[..., :3][px[..., :3].sum(axis=2) > 1e-5]
top = float(max(0.4, np.percentile(lit, float(percentile))))
enc = bpy.data.images.new("enc", w, h, alpha=False)
enc.colorspace_settings.name = "sRGB"
rgba = np.ones((h, w, 4), dtype=np.float32)
rgba[..., :3] = bake.encode(px[..., :3], top)
enc.pixels.foreach_set(rgba.ravel())
enc.filepath_raw = os.path.join(bake.WEB, f"lm_{kind}.png")
enc.file_format = "PNG"
enc.save()
path = os.path.join(bake.WEB, "light.json")
meta = json.load(open(path))
meta[kind] = round(top, 4)
json.dump(meta, open(path, "w"))
print(f"REENCODED {kind} ceiling {top:.2f}", flush=True)
