#!/usr/bin/env python3
"""Item pictures for the HUD (128 px, transparent): rendered from the clay item models by a headless
Godot pass (godot/scripts/dev/item_icons.gd) where a model exists, drawn here in the same clay palette
where it does not (pepper, triple pepper, shield, golden worm). Every picture gets a dark ink outline so
it reads on the HUD panel.

    python3 tools/make_item_icons.py            # needs Godot at $GODOT or ~/godot/godot and xvfb-run
"""
import os
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "godot", "assets", "textures", "items")
GODOT = os.environ.get("GODOT", os.path.expanduser("~/godot/godot"))
SIZE = 128
S = 512  # drawing size before scaling down
INK = (58, 42, 30)
RENDERED = ["egg", "corn", "triple_corn", "bees", "muck", "fox"]
ITEMS = ["pepper", "triple_pepper", "egg", "corn", "triple_corn", "bees", "muck", "shield", "fox", "golden_worm"]


def render_models(tmp):
    cmd = ["xvfb-run", "-a", "-s", "-screen 0 256x256x24", GODOT, "--path", os.path.join(ROOT, "godot"),
           "--rendering-driver", "opengl3", "--resolution", "256x256", "-s", "res://scripts/dev/item_icons.gd", "--", tmp]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=300)


def clay(mask, base, light=(0.32, 0.25), alpha=1.0):
    """Fills a boolean mask with a soft clay shading lit from the upper left, plus a highlight."""
    h, w = mask.shape
    ys, xs = np.nonzero(mask)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    yy, xx = np.mgrid[0:h, 0:w]
    u = (xx - x0) / max(1, x1 - x0)
    v = (yy - y0) / max(1, y1 - y0)
    d = np.sqrt((u - light[0]) ** 2 + (v - light[1]) ** 2)
    shade = np.clip(1.15 - d * 0.75, 0.55, 1.15)
    hi = np.clip(1.0 - d / 0.16, 0.0, 1.0) * 0.35
    rgb = np.clip(np.array(base, float)[None, None, :] * shade[..., None] + 255 * hi[..., None], 0, 255)
    img = np.zeros((h, w, 4), np.uint8)
    img[..., :3] = rgb.astype(np.uint8)
    img[..., 3] = (mask * 255 * alpha).astype(np.uint8)
    return Image.fromarray(img, "RGBA")


def circles(centres, radii):
    yy, xx = np.mgrid[0:S, 0:S]
    m = np.zeros((S, S), bool)
    for (cx, cy), r in zip(centres, radii):
        m |= (xx - cx) ** 2 + (yy - cy) ** 2 <= r * r
    return m


def pepper():
    t = np.linspace(0, 1, 40)
    cx = 300 - 150 * t + 40 * np.sin(t * 3.0)
    cy = 120 + 290 * t
    r = 62 * (1 - t) ** 0.7 + 8
    body = clay(circles(zip(cx, cy), r), (205, 48, 36))
    stem_m = circles([(305 + 8 * k, 92 - 9 * k) for k in range(8)], [18] * 8)
    cap_m = circles([(290 + dx, 112) for dx in (-40, -20, 0, 20, 40)], [22] * 5)
    img = Image.new("RGBA", (S, S))
    img.alpha_composite(body)
    img.alpha_composite(clay(cap_m, (70, 140, 52)))
    img.alpha_composite(clay(stem_m, (88, 120, 50)))
    return img


def triple_pepper():
    one = pepper().resize((360, 360), Image.LANCZOS)
    img = Image.new("RGBA", (S, S))
    for ang, dx in ((28, -95), (-28, 95), (0, 0)):
        img.alpha_composite(one.rotate(ang, resample=Image.BICUBIC, expand=False), (76 + dx, 90))
    return img


def shield():
    m = circles([(256, 256)], [200])
    img = clay(m, (120, 180, 235), light=(0.3, 0.22), alpha=0.8)
    rim = circles([(256, 256)], [200]) & ~circles([(256, 256)], [178])
    img.alpha_composite(clay(rim, (235, 245, 255)))
    shine = circles([(190, 175)], [42]) | circles([(160, 220)], [16])
    img.alpha_composite(clay(shine, (255, 255, 255), alpha=0.85))
    return img


def golden_worm():
    t = np.linspace(0, 1, 9)
    cx = 90 + 330 * t
    cy = 300 + 70 * np.sin(t * 6.0)
    r = 46 + 10 * np.sin(t * 3.1)
    img = Image.new("RGBA", (S, S))
    for x, y, rr in zip(cx, cy, r):
        img.alpha_composite(clay(circles([(x, y)], [rr]), (236, 184, 52)))
    hx, hy = cx[-1], cy[-1]
    eyes = circles([(hx - 14, hy - 22), (hx + 18, hy - 22)], [13, 13])
    img.alpha_composite(clay(eyes, (255, 255, 255)))
    pupils = circles([(hx - 10, hy - 20), (hx + 22, hy - 20)], [6, 6])
    img.alpha_composite(clay(pupils, (40, 30, 20)))
    sparkle = circles([(150, 170), (330, 150), (420, 210)], [10, 14, 9])
    img.alpha_composite(clay(sparkle, (255, 240, 170)))
    return img


def outlined(img, width=10):
    """Fits the picture to the frame with a margin and puts a dark ink outline behind it."""
    a = img.split()[3]
    box = a.point(lambda v: 255 if v > 24 else 0).getbbox()
    img = img.crop(box)
    w, h = img.size
    scale = (S - 2 * (width + 24)) / max(w, h)
    img = img.resize((max(1, int(w * scale)), max(1, int(h * scale))), Image.LANCZOS)
    canvas = Image.new("RGBA", (S, S))
    canvas.alpha_composite(img, ((S - img.width) // 2, (S - img.height) // 2))
    mask = canvas.split()[3].point(lambda v: 255 if v > 40 else 0).filter(ImageFilter.MaxFilter(width * 2 + 1))
    ink = Image.new("RGBA", (S, S), INK + (0,))
    ink.putalpha(mask.filter(ImageFilter.GaussianBlur(1.5)))
    ink.alpha_composite(canvas)
    return ink.resize((SIZE, SIZE), Image.LANCZOS)


IMPORT = """[remap]

importer="texture"
type="CompressedTexture2D"

[deps]

source_file="res://assets/textures/items/{name}.png"

[params]

compress/mode=0
mipmaps/generate=true
"""


def main():
    os.makedirs(OUT, exist_ok=True)
    drawn = {"pepper": pepper, "triple_pepper": triple_pepper, "shield": shield, "golden_worm": golden_worm}
    with tempfile.TemporaryDirectory() as tmp:
        render_models(tmp)
        for item in ITEMS:
            if item in drawn:
                src = drawn[item]()
            else:
                src = Image.open(os.path.join(tmp, item + ".png")).convert("RGBA").resize((S, S), Image.LANCZOS)
            outlined(src).save(os.path.join(OUT, item + ".png"))
            imp = os.path.join(OUT, item + ".png.import")
            if not os.path.exists(imp):
                with open(imp, "w") as f:
                    f.write(IMPORT.format(name=item))
            print("wrote", item)


if __name__ == "__main__":
    sys.exit(main())
