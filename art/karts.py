"""The three kart bodies (light, medium, heavy), in clay.

Each kart: a body with a `Paint` material (the game recolours it per chicken), a seat, a steering wheel, and
four wheels as separate nodes wheel_fl / wheel_fr / wheel_rl / wheel_rr with their origin on the axle, so
the game can spin and steer them. A `Seat` empty marks where the chicken sits. Faces +y, ground at z = 0.
"""
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
import bpy  # noqa: E402,F401

import clay  # noqa: E402

KARTS = {
    # body size (w, l, h), body z, front/rear wheel radius, axle x, front/rear axle y, seat (y, z)
    "light": dict(size=(0.85, 1.75, 0.32), z=0.42, rf=0.24, rr=0.27, ax=0.56, yf=0.62, yr=-0.6, seat=(-0.12, 0.5)),
    "medium": dict(size=(1.05, 1.9, 0.42), z=0.48, rf=0.27, rr=0.32, ax=0.64, yf=0.68, yr=-0.62, seat=(-0.15, 0.56)),
    "heavy": dict(size=(1.2, 2.05, 0.55), z=0.58, rf=0.3, rr=0.42, ax=0.72, yf=0.74, yr=-0.62, seat=(-0.18, 0.7)),
}


def wheel(name, loc, r, width, tyre_m, hub_m, seed):
    tyre = clay.cylinder(name, tyre_m, loc, r, width, axis="X", lumps=0.006, seed=seed, segments=22)
    hub = clay.cylinder(name + "_hub", hub_m, (loc[0] + (0.01 if loc[0] > 0 else -0.01), loc[1], loc[2]), r * 0.5, width * 1.08, axis="X", segments=14)
    nut = clay.cylinder(name + "_nut", hub_m, (loc[0] + (width * 0.56 if loc[0] > 0 else -width * 0.56), loc[1], loc[2]), r * 0.18, 0.04, axis="X", segments=6)
    w = clay.join(name, [tyre, hub, nut])
    # origin on the axle so the wheel spins in place
    bpy.context.view_layer.objects.active = w
    bpy.context.scene.cursor.location = loc
    bpy.ops.object.select_all(action="DESELECT")
    w.select_set(True)
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    return w


def build_kart(kind, k):
    clay.reset_scene()
    paint = clay.clay("Paint", clay.hex_rgb(0xD0623A), rough=0.55, bump=0.5)
    trim = clay.clay("Trim", clay.hex_rgb(0xEFE6D2), rough=0.7)
    dark = clay.clay("Tyre", clay.hex_rgb(0x2A2522), rough=0.9, bump=1.0)
    seat_m = clay.clay("SeatClay", clay.hex_rgb(0x6B4423), rough=0.8)
    metal = clay.clay("Metal", clay.hex_rgb(0xB8BCC0), rough=0.35, bump=0.3)
    w, l, h = k["size"]
    z = k["z"]
    s = sum(map(ord, kind))
    parts = []
    if kind == "light":
        # soapbox: slim tub with a pointed nose
        parts.append(clay.rounded_box("tub", paint, (0, -0.05, z), (w, l * 0.85, h), bevel=0.45, lumps=0.012, seed=s))
        parts.append(clay.blob("nose", paint, (0, l * 0.42, z - 0.02), (w * 0.42, 0.32, h * 0.42), lumps=0.01, seed=s + 1))
        parts.append(clay.rounded_box("stripe", trim, (0, 0.05, z + h * 0.5), (0.18, l * 0.8, 0.04), bevel=0.4))
    elif kind == "medium":
        # rounded tub with side pods and a front bumper
        parts.append(clay.rounded_box("tub", paint, (0, 0, z), (w, l, h), bevel=0.4, lumps=0.012, seed=s))
        for side in (-1, 1):
            parts.append(clay.blob("pod", paint, (side * (w * 0.5 + 0.05), -0.1, z - 0.05), (0.14, 0.55, 0.16), lumps=0.01, seed=s + side))
        parts.append(clay.capsule("bumper", trim, (-w * 0.45, l * 0.52, z - 0.12), (w * 0.45, l * 0.52, z - 0.12), 0.07))
        parts.append(clay.rounded_box("hood", trim, (0, l * 0.32, z + h * 0.48), (w * 0.6, l * 0.25, 0.05), bevel=0.4))
    else:
        # heavy: chunky tractor-ish body with an engine hood and an exhaust stack
        parts.append(clay.rounded_box("chassis", paint, (0, -0.05, z), (w, l, h), bevel=0.35, lumps=0.014, seed=s))
        parts.append(clay.rounded_box("engine", paint, (0, l * 0.3, z + h * 0.45), (w * 0.62, l * 0.38, h * 0.55), bevel=0.4, lumps=0.012, seed=s + 1))
        parts.append(clay.rounded_box("grille", trim, (0, l * 0.5, z + h * 0.3), (w * 0.5, 0.06, h * 0.5), bevel=0.4))
        parts.append(clay.capsule("exhaust", metal, (w * 0.25, l * 0.32, z + h * 0.7), (w * 0.25, l * 0.32, z + h * 0.7 + 0.5), 0.05))
        parts.append(clay.cone("exhaust_cap", dark, (w * 0.25, l * 0.32, z + h * 0.7 + 0.55), 0.07, 0.06, 0.06))
        for side in (-1, 1):
            parts.append(clay.blob("fender", paint, (side * k["ax"], k["yr"], k["rr"] + 0.12), (0.22, 0.42, 0.2), lumps=0.01, seed=s + 3 + side))
    sy, sz = k["seat"]
    parts.append(clay.rounded_box("seat_base", seat_m, (0, sy, sz), (0.55, 0.5, 0.12), bevel=0.5, lumps=0.008))
    parts.append(clay.rounded_box("seat_back", seat_m, (0, sy - 0.27, sz + 0.25), (0.55, 0.12, 0.5), bevel=0.5, lumps=0.008))
    parts.append(clay.capsule("column", metal, (0, sy + 0.7, sz - 0.05), (0, sy + 0.55, sz + 0.12), 0.025))
    wheel_ring = clay.cylinder("steering", dark, (0, sy + 0.53, sz + 0.15), 0.13, 0.035, axis="Y", segments=18)
    wheel_ring.rotation_euler = (math.radians(90 - 35), 0, 0)  # tilted back, low: the chicken stays visible
    parts.append(wheel_ring)
    body = clay.join("KartBody", parts)
    # make the Paint slot first so the game can recolour it by name
    wheels = []
    for name, side, y, r in (("wheel_fl", -1, k["yf"], k["rf"]), ("wheel_fr", 1, k["yf"], k["rf"]),
                             ("wheel_rl", -1, k["yr"], k["rr"]), ("wheel_rr", 1, k["yr"], k["rr"])):
        wid = 0.22 if r < 0.3 else 0.3
        wheels.append(wheel(name, (side * k["ax"], y, r), r, wid, dark, metal, s + len(wheels)))
    seat = clay.empty("Seat", (0, sy, sz + 0.06))
    root = clay.empty("Kart", (0, 0, 0))
    for o in [body, seat] + wheels:
        o.parent = root
    return root, [root, body, seat] + wheels


def main(only=None):
    out = []
    for kind, k in KARTS.items():
        if only and kind not in only:
            continue
        root, objs = build_kart(kind, k)
        clay.save_blend(os.path.join(clay.BLEND_DIR, "karts", kind + ".blend"))
        glb = os.path.join(clay.GODOT_ASSETS, "models", "karts", kind + ".glb")
        clay.export_glb(glb, objs)
        out.append(glb)
        print("kart", kind, "->", glb)
    return out


if __name__ == "__main__":
    main(sys.argv[1:] or None)
