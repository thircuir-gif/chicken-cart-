#!/usr/bin/env python3
"""Tiling detail textures for the clay shader and the ground.

One RGBA texture per kind and size, packed to keep the download small:
  R, G  surface normal x, y (z is rebuilt in the shader)
  B     brightness multiplier / 1.25 (so 0.8 means "unchanged")
  A     mask (rust on metal, wetness on mud, otherwise 1)

Writes godot/assets/textures/detail/<kind>_<size>.png for sizes 512 and 256, plus a lossy .import beside each.
Every pattern is periodic, so it tiles with no seams.
"""
import os
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "godot", "assets", "textures", "detail")
N = 512
KINDS = ["clay", "wood", "straw", "metal", "cloth", "stone", "water",
         "ground_grass", "ground_dry", "ground_dirt", "ground_mud", "ground_gravel"]

yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)


def norm01(a):
    a = a - a.min()
    m = a.max()
    return a / m if m > 0 else a


def fbm(rng, beta=2.0, aniso=(1.0, 1.0), lo=1.0):
    """Periodic 1/f^beta noise via the FFT, scaled 0..1. `aniso` stretches the spectrum (x, y)."""
    w = rng.standard_normal((N, N))
    fy = np.fft.fftfreq(N)[:, None] * N * aniso[1]
    fx = np.fft.fftfreq(N)[None, :] * N * aniso[0]
    f = np.sqrt(fx * fx + fy * fy)
    f[0, 0] = 1.0
    amp = 1.0 / np.maximum(f, lo) ** (beta / 2.0)
    amp[0, 0] = 0.0
    return norm01(np.real(np.fft.ifft2(np.fft.fft2(w) * amp)))


def wrapd(a, b):
    d = np.abs(a - b)
    return np.minimum(d, N - d)


def voronoi(rng, cells):
    pts = rng.uniform(0, N, (cells, 2))
    d1 = np.full((N, N), 1e9, np.float32)
    d2 = np.full((N, N), 1e9, np.float32)
    idx = np.zeros((N, N), np.int32)
    for i, (px, py) in enumerate(pts):
        d = np.sqrt(wrapd(xx, px) ** 2 + wrapd(yy, py) ** 2)
        closer = d < d1
        d2 = np.where(closer, d1, np.minimum(d2, d))
        idx = np.where(closer, i, idx)
        d1 = np.where(closer, d, d1)
    return d1, d2, idx


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


# --- kinds: each returns (height 0..1, brightness ~0.5..1.2, mask 0..1) ---

def clay(rng):
    lumps = fbm(rng, 3.2)
    fine = fbm(rng, 1.2)
    prints = np.zeros((N, N), np.float32)
    for _ in range(46):
        cx, cy = rng.uniform(0, N, 2)
        r = rng.uniform(26, 58)
        ang = rng.uniform(0, np.pi)
        dx, dy = (xx - cx + N / 2) % N - N / 2, (yy - cy + N / 2) % N - N / 2
        u = dx * np.cos(ang) + dy * np.sin(ang)
        v = -dx * np.sin(ang) + dy * np.cos(ang)
        e = np.sqrt((u / r) ** 2 + (v / (r * 0.72)) ** 2)
        ridges = 0.5 + 0.5 * np.sin(e * r / 9.0 * 2 * np.pi)
        fall = 1 - smooth((e - 0.6) / 0.4)
        prints = np.maximum(prints, ridges * fall * rng.uniform(0.6, 1.0))
    h = 0.55 * lumps + 0.3 * prints + 0.15 * fine
    val = 0.93 + 0.1 * (lumps - 0.5) - 0.05 * prints
    return h, val, np.ones_like(h)


def wood(rng):
    planks = 4
    pw = N / planks
    warp = fbm(rng, 3.0, aniso=(0.25, 1.0)) * 40
    grain = 0.5 + 0.5 * np.sin((yy + warp) / pw * 2 * np.pi * 7)
    streak = fbm(rng, 1.6, aniso=(0.08, 1.0))
    edge = np.abs(((yy % pw) - pw / 2) / (pw / 2))  # 0 middle, 1 at the seam
    seam = smooth((edge - 0.93) / 0.07)
    # each plank a slightly different shade, offset grain
    shade = np.floor(yy / pw)
    tone = 0.9 + 0.12 * np.sin(shade * 2.7)
    knots = np.zeros((N, N), np.float32)
    for _ in range(5):
        cx, cy = rng.uniform(0, N, 2)
        d = np.sqrt(wrapd(xx, cx) ** 2 / 3.0 + wrapd(yy, cy) ** 2)
        knots = np.maximum(knots, 1 - smooth(d / 14))
    h = 0.5 * grain * 0.4 + 0.3 * streak - 0.6 * seam + 0.2 * knots
    val = tone * (0.82 + 0.16 * grain * 0.7 + 0.1 * streak) - 0.35 * seam - 0.25 * knots
    return h, val, np.ones_like(h)


def straw(rng):
    strands = fbm(rng, 1.4, aniso=(0.04, 1.0))
    cross = fbm(rng, 1.4, aniso=(1.0, 0.05))
    s = np.maximum(strands, cross * 0.8)
    h = s
    val = 0.78 + 0.35 * s
    return h, val, np.ones_like(h)


def metal(rng):
    dents = fbm(rng, 3.4)
    rust = fbm(rng, 2.4)
    rust_mask = smooth((rust - 0.52) / 0.16)
    grit = fbm(rng, 0.8)
    h = 0.7 * dents + 0.3 * grit * rust_mask
    val = 0.9 + 0.12 * (dents - 0.5) - 0.06 * grit
    return h, val, rust_mask


def cloth(rng):
    p = 16.0
    a = np.sin(xx / p * np.pi)
    b = np.sin(yy / p * np.pi)
    over = (np.floor(xx / p) + np.floor(yy / p)) % 2
    threads = np.where(over > 0, np.abs(a) * 0.6 + np.abs(b) * 0.4, np.abs(b) * 0.6 + np.abs(a) * 0.4)
    fuzz = fbm(rng, 1.0)
    h = threads * 0.8 + 0.2 * fuzz
    val = 0.86 + 0.14 * threads + 0.05 * (fuzz - 0.5)
    return h, val, np.ones_like(h)


def stone(rng):
    d1, d2, idx = voronoi(rng, 22)
    crack = 1 - smooth((d2 - d1) / 6.0)
    bumps = fbm(rng, 2.4)
    tone = 0.85 + 0.2 * ((idx * 0.618) % 1.0)
    h = 0.6 * bumps - 0.7 * crack + 0.2 * smooth(d2 - d1)
    val = tone * (0.9 + 0.15 * (bumps - 0.5)) - 0.35 * crack
    return h, val, np.ones_like(h)


def water(rng):
    h = np.zeros((N, N), np.float32)
    for _ in range(9):
        kx, ky = rng.integers(-6, 7, 2)
        if kx == 0 and ky == 0:
            continue
        h += np.sin((kx * xx + ky * yy) / N * 2 * np.pi + rng.uniform(0, 6.28)) / np.hypot(kx, ky)
    h = norm01(h)
    return h, 0.95 + 0.08 * h, np.ones_like(h)


def ground_grass(rng):
    blades = fbm(rng, 0.9)
    patch = fbm(rng, 3.0)
    h = 0.6 * blades + 0.4 * patch
    val = 0.8 + 0.3 * blades * patch + 0.1 * (patch - 0.5)
    return h, val, np.ones_like(h)


def ground_dry(rng):
    h, val, m = ground_grass(rng)
    return h, 0.75 + (val - 0.75) * 1.5, m


def ground_dirt(rng):
    d1, d2, idx = voronoi(rng, 160)
    pebble = 1 - smooth(d1 / 9.0)
    base = fbm(rng, 2.0)
    h = 0.5 * base + 0.5 * pebble * ((idx % 3) > 0)
    val = 0.85 + 0.2 * (base - 0.5) + 0.1 * pebble
    return h, val, np.ones_like(h)


def ground_mud(rng):
    lumps = fbm(rng, 3.4)
    fine = fbm(rng, 1.4)
    wet = smooth((0.42 - lumps) / 0.12)   # wet in the hollows
    h = 0.8 * lumps + 0.2 * fine
    val = 0.88 + 0.15 * (lumps - 0.5) - 0.18 * wet
    return h, val, wet


def ground_gravel(rng):
    d1, d2, idx = voronoi(rng, 360)
    stone_h = np.sqrt(smooth((d2 - d1) / 12.0))
    tone = 0.75 + 0.35 * ((idx * 0.618) % 1.0)
    h = stone_h
    val = tone * (0.55 + 0.45 * stone_h)
    return h, val, np.ones_like(h)


def pack(h, val, mask, size, depth):
    """Height -> normal, then pack R,G normal; B brightness/1.25; A mask. Resamples to `size`."""
    if size != N:
        def rs(a):
            return np.asarray(Image.fromarray(a.astype(np.float32), mode="F").resize((size, size), Image.LANCZOS))
        h, val, mask = rs(h), rs(val), rs(mask)
    k = depth * size / 512.0
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5 * k
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5 * k
    n = np.stack([-dx, dy, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    rgba = np.stack([n[..., 0] * 0.5 + 0.5, n[..., 1] * 0.5 + 0.5, np.clip(val / 1.25, 0, 1), np.clip(mask, 0, 1)], -1)
    return Image.fromarray((rgba * 255 + 0.5).astype(np.uint8), "RGBA")


DEPTH = {"clay": 9, "wood": 10, "straw": 8, "metal": 7, "cloth": 6, "stone": 12, "water": 4,
         "ground_grass": 8, "ground_dry": 8, "ground_dirt": 10, "ground_mud": 7, "ground_gravel": 12}

IMPORT = """[remap]

importer="texture"
type="CompressedTexture2D"

[params]

compress/mode=1
compress/lossy_quality=0.8
compress/normal_map=2
mipmaps/generate=true
detect_3d/compress_to=0
"""


def main():
    os.makedirs(OUT, exist_ok=True)
    for i, kind in enumerate(KINDS):
        rng = np.random.default_rng(1000 + i)
        h, val, mask = globals()[kind](rng)
        h = norm01(h)
        for size in (512, 256):
            path = os.path.join(OUT, f"{kind}_{size}.png")
            pack(h, val, mask, size, DEPTH[kind]).save(path, optimize=True)
            imp = path + ".import"
            if not os.path.exists(imp):
                with open(imp, "w") as f:
                    f.write(IMPORT)
        print("detail", kind)


if __name__ == "__main__":
    main()
