"""Farm props and animals for the Barnyard Run, in clay.

Each model is saved to art/blend/farm/<name>.blend and exported to godot/assets/models/farm/<name>.glb.
Moving parts are separate child nodes the game animates by name (windmill `blades`, farmer `arm_r`,
cat `tail`, dog `tail`, washing `cloth*`, tractor `wheel_*`, crow `wing_l/wing_r`).
Blender axes: z up, models face +y, origin on the ground.
"""
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
import bpy  # noqa: E402,F401

import clay  # noqa: E402
from clay import blob, capsule, cone, cylinder, hex_rgb, rounded_box  # noqa: E402

M = {}


def mat(name, hexcol, rough=0.82, bump=0.6):
    return clay.clay(name, hex_rgb(hexcol), rough=rough, bump=bump)


def mats():
    return dict(
        red=mat("BarnRed", 0xA8362A), white=mat("Trim", 0xF1EAD8), wood=mat("Wood", 0x9A6B3F), dark=mat("DarkWood", 0x5E3F24),
        straw=mat("Straw", 0xE2BE5C, bump=1.0), roof=mat("Roof", 0x6E4A3A), stone=mat("Stone", 0xB9B1A2), glass=mat("Window", 0x8FB8CC, rough=0.2, bump=0.1),
        green=mat("Leaves", 0x5E8F3A), green2=mat("Leaves2", 0x7AA346), bark=mat("Bark", 0x6B4A2E), tyre=mat("Tyre", 0x2A2522, bump=1.0),
        metal=mat("Metal", 0xA7ACB0, rough=0.4, bump=0.3), black=mat("Black", 0x1A1614, rough=0.3, bump=0.05), eye=mat("EyeWhite", 0xFBFAF4, rough=0.35, bump=0.1),
        pink=mat("Pink", 0xF2A7B0), cow=mat("CowWhite", 0xF3EFE6), patch=mat("CowPatch", 0x2E2A27), tan=mat("Tan", 0xC79A63),
        goat=mat("GoatGrey", 0xD9D2C4), horn=mat("Horn", 0x8C7B66), orange=mat("Orange", 0xE98A2C), yellow=mat("Yellow", 0xF2C84B),
        blue=mat("Blue", 0x3D6FB0), denim=mat("Denim", 0x46618A), skin=mat("Skin", 0xE9B48F), shirt=mat("Shirt", 0xC8453A),
        mud=mat("Muck", 0x5C3B1E, bump=1.0), water=mat("Water", 0x5C8FA8, rough=0.15, bump=0.2), tractor=mat("TractorGreen", 0x3F8A3A, rough=0.6),
        cream=mat("Cream", 0xEFE3C2), purple=mat("Purple", 0x7A4C9A), beak=mat("Beak", 0xF2A93B, rough=0.6),
    )


def eyes(m, parent_name, x, y, z, r=0.05, gap=0.07):
    out = []
    for s in (-1, 1):
        out.append(blob(parent_name + "_eye", m["eye"], (x + s * gap, y, z), (r, r * 0.8, r)))
        out.append(blob(parent_name + "_pupil", m["black"], (x + s * gap * 1.05, y + r * 0.7, z), (r * 0.5, r * 0.3, r * 0.55)))
    return out


def group(name, objs, children=None):
    """Joins objs into one mesh `name` and parents named child parts (dict name -> [objs]) under it."""
    root = clay.empty(name, (0, 0, 0))
    body = clay.join(name + "_body", objs)
    body.parent = root
    out = [root, body]
    for cname, (pivot, cobjs) in (children or {}).items():
        c = clay.join(cname, cobjs)
        bpy.context.scene.cursor.location = pivot
        bpy.ops.object.select_all(action="DESELECT")
        c.select_set(True)
        bpy.context.view_layer.objects.active = c
        bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
        c.parent = root
        out.append(c)
    return out


# --- buildings and big props ----------------------------------------------------

def farmhouse(m):
    o = [rounded_box("walls", m["cream"], (0, 0, 3.2), (14, 9, 6.4), bevel=0.04, lumps=0.05)]
    for s in (-1, 1):
        o.append(rounded_box("roof", m["roof"], (0, s * 2.6, 8.0), (15.5, 6.2, 0.5), bevel=0.3, lumps=0.04))
        o[-1].rotation_euler = (s * math.radians(-38), 0, 0)
    o.append(rounded_box("gable", m["cream"], (0, 0, 7.2), (13.6, 6.0, 2.6), bevel=0.1))
    o.append(rounded_box("chimney", m["stone"], (4.5, -1.5, 9.8), (1.2, 1.2, 3.0), bevel=0.2, lumps=0.03))
    o.append(rounded_box("door", m["dark"], (0, 4.55, 1.3), (1.6, 0.2, 2.6), bevel=0.2))
    o.append(rounded_box("porch", m["wood"], (0, 5.6, 0.2), (6, 2.2, 0.4), bevel=0.3))
    o.append(rounded_box("porch_roof", m["roof"], (0, 5.6, 3.1), (6.4, 2.6, 0.25), bevel=0.3))
    for x in (-2.8, 2.8):
        o.append(capsule("post", m["white"], (x, 6.5, 0.3), (x, 6.5, 3.0), 0.12))
    for x in (-4.6, 4.6):
        for z in (1.8, 4.8):
            o.append(rounded_box("win", m["glass"], (x, 4.55, z), (1.6, 0.15, 1.4), bevel=0.2))
            o.append(rounded_box("sill", m["white"], (x, 4.65, z - 0.8), (1.9, 0.25, 0.15), bevel=0.4))
    o.append(rounded_box("win_up", m["glass"], (0, 4.55, 4.8), (1.4, 0.15, 1.2), bevel=0.2))
    return group("farmhouse", o)


def windmill(m):
    o = [cone("tower", m["white"], (0, 0, 7), 2.6, 1.2, 14, lumps=0.04)]
    o.append(cone("cap", m["red"], (0, 0, 15.2), 1.7, 0.2, 2.6))
    o.append(rounded_box("door", m["dark"], (0, 2.45, 1.2), (1.2, 0.2, 2.4), bevel=0.3))
    blades = [cylinder("hub", m["dark"], (0, 1.6, 14.0), 0.45, 0.6, axis="Y")]
    for i in range(4):
        a = i * math.pi / 2
        b = rounded_box("blade", m["white"], (math.cos(a) * 3.6, 1.75, 14.0 + math.sin(a) * 3.6), (1.3, 0.12, 6.2), bevel=0.2)
        b.rotation_euler = (0, -a + math.pi / 2, 0)
        blades.append(b)
    return group("windmill", o, {"blades": ((0, 1.6, 14.0), blades)})


def tree(m, kind):
    r = clay.seeded(len(kind) * 31)
    o = [capsule("trunk", m["bark"], (0, 0, 0), (0, 0, 5.0 if kind == "oak" else 3.5), 0.45, lumps=0.05)]
    if kind == "oak":
        for i in range(7):
            a = i * 2.4
            o.append(blob("crown", m["green"] if i % 2 else m["green2"], (math.cos(a) * 1.8, math.sin(a) * 1.8, 6.5 + r.uniform(-0.6, 1.2)),
                          (2.6, 2.6, 2.2), lumps=0.25, seed=i))
        o.append(blob("crown_top", m["green2"], (0, 0, 8.5), (2.4, 2.4, 2.0), lumps=0.25, seed=9))
    else:  # apple / fruit tree
        o.append(blob("crown", m["green2"], (0, 0, 5.0), (2.6, 2.6, 2.2), lumps=0.2, seed=3))
        for i in range(8):
            a = i * 0.78
            o.append(blob("apple", m["shirt"], (math.cos(a) * 2.3, math.sin(a) * 2.3, 4.6 + (i % 3) * 0.5), (0.18, 0.18, 0.18), lumps=0.0))
    return group("tree_" + kind, o)


def hay_bale(m, round_bale):
    if round_bale:
        o = [cylinder("bale", m["straw"], (0, 0, 0.9), 0.9, 1.4, axis="X", lumps=0.04, segments=20)]
        for x in (-0.35, 0.35):
            o.append(cylinder("twine", m["dark"], (x, 0, 0.9), 0.92, 0.05, axis="X", segments=20))
        return group("hay_round", o)
    o = [rounded_box("bale", m["straw"], (0, 0, 0.45), (1.6, 0.9, 0.9), bevel=0.2, lumps=0.04)]
    for y in (-0.25, 0.25):
        o.append(rounded_box("twine", m["dark"], (0, y, 0.45), (1.62, 0.05, 0.92), bevel=0.3))
    return group("hay_bale", o)


def crate(m):
    o = [rounded_box("crate", m["wood"], (0, 0, 0.8), (1.6, 1.6, 1.6), bevel=0.08, lumps=0.03)]
    for s in (-1, 1):
        for ax in ("x", "y"):
            p = (s * 0.81, 0, 0.8) if ax == "x" else (0, s * 0.81, 0.8)
            size = (0.06, 1.62, 0.2) if ax == "x" else (1.62, 0.06, 0.2)
            o.append(rounded_box("slat", m["dark"], p, size, bevel=0.3))
            d = rounded_box("diag", m["dark"], p, (size[0], size[1], 0.18) if True else size, bevel=0.3)
            d.scale = (1, 1, 1)
            d.rotation_euler = (math.radians(45), 0, 0) if ax == "x" else (0, math.radians(45), 0)
            o.append(d)
    return group("crate", o)


def fence(m, white=False):
    c = m["white"] if white else m["wood"]
    o = []
    for x in (-2.0, 2.0):
        o.append(rounded_box("post", c, (x, 0, 0.6), (0.2, 0.2, 1.3), bevel=0.3, lumps=0.01))
    for z in (0.45, 0.95):
        o.append(rounded_box("rail", c, (0, 0, z), (4.2, 0.1, 0.16), bevel=0.3, lumps=0.01))
    return group("fence_white" if white else "fence", o)


def washing_line(m):
    o = []
    for x in (-4, 4):
        o.append(capsule("pole", m["wood"], (x, 0, 0), (x, 0, 2.4), 0.07))
    o.append(capsule("line", m["white"], (-4, 0, 2.3), (4, 0, 2.3), 0.015, subdiv=0))
    cloths = {}
    cols = [m["shirt"], m["blue"], m["yellow"], m["white"], m["pink"]]
    for i, x in enumerate((-3, -1.5, 0, 1.5, 3)):
        cloths["cloth%d" % i] = ((x, 0, 2.3), [rounded_box("cloth", cols[i], (x, 0, 1.85), (1.0, 0.05, 0.9), bevel=0.2, lumps=0.02, seed=i)])
    return group("washing_line", o, cloths)


def pond_plank_posts(m):
    o = []
    for x in (-1.6, 1.6):
        o.append(capsule("post", m["dark"], (x, 0, -2.0), (x, 0, 0.4), 0.15))
    return group("plank_post", o)


def seed_box(m):
    o = [rounded_box("box", m["wood"], (0, 0, 0.55), (1.1, 1.1, 1.1), bevel=0.2, lumps=0.02)]
    o.append(rounded_box("band", m["yellow"], (0, 0, 0.55), (1.12, 1.12, 0.22), bevel=0.3))
    for s in (-1, 1):
        o.append(blob("seed", m["yellow"], (0, s * 0.57, 0.9), (0.18, 0.05, 0.22)))
        o.append(blob("seed", m["yellow"], (s * 0.57, 0, 0.9), (0.05, 0.18, 0.22)))
    return group("seed_box", o)


def kernel(m):
    return group("kernel", [blob("kernel", m["yellow"], (0, 0, 0.25), (0.18, 0.13, 0.22), lumps=0.0)])


def straw_arrows(m):
    o = []
    for i in range(3):
        y = -1.4 + i * 1.4
        for s in (-1, 1):
            a = rounded_box("arrow", m["straw"], (s * 0.55, y, 0.05), (1.4, 0.35, 0.1), bevel=0.4, lumps=0.01, seed=i)
            a.rotation_euler = (0, 0, s * math.radians(-40))
            o.append(a)
    return group("straw_arrows", o)


def hay_hook(m):
    o = [capsule("shank", m["metal"], (0, 0, 0.2), (0, 0, 1.0), 0.07)]
    o.append(blob("curve", m["metal"], (0, 0.18, 0.12), (0.08, 0.22, 0.1)))
    o.append(blob("bundle", m["straw"], (0, 0.1, -0.35), (0.6, 0.5, 0.45), lumps=0.06))
    return group("hay_hook", o)


def garden_gate(m):
    o = []
    for x in (-3.0, -1.0, 1.0, 3.0):
        o.append(rounded_box("bar", m["white"], (x, 0, 0.8), (0.14, 0.12, 1.6), bevel=0.3))
    for z in (0.3, 1.4):
        o.append(rounded_box("rail", m["white"], (0, 0, z), (6.4, 0.12, 0.16), bevel=0.3))
    d = rounded_box("brace", m["white"], (0, 0, 0.85), (6.4, 0.1, 0.14), bevel=0.3)
    d.rotation_euler = (0, math.radians(-18), 0)
    o.append(d)
    return group("garden_gate", o)


def stall(m):
    o = []
    for x in (-3, 3):
        o.append(rounded_box("side", m["wood"], (x, 0, 0.75), (0.2, 5.0, 1.5), bevel=0.15, lumps=0.02))
    o.append(rounded_box("trough", m["dark"], (0, 2.2, 0.4), (4.6, 0.7, 0.6), bevel=0.3))
    o.append(blob("straw", m["straw"], (0, 0, 0.1), (2.8, 2.4, 0.18), lumps=0.08))
    return group("stall", o)


def hay_pile(m):
    o = []
    r = clay.seeded(5)
    for i in range(9):
        a = i * 0.7
        o.append(blob("hay", m["straw"], (math.cos(a) * 3.0 * r.uniform(0.3, 1), math.sin(a) * 3.0 * r.uniform(0.3, 1), 0.8),
                      (2.6, 2.4, 1.4), lumps=0.2, seed=i))
    return group("hay_pile", o)


def post(m):
    return group("post", [rounded_box("post", m["dark"], (0, 0, 2.0), (0.5, 0.5, 4.0), bevel=0.2, lumps=0.02)])


# --- vehicles -----------------------------------------------------------------

def tractor(m):
    o = [rounded_box("chassis", m["tractor"], (0, 0.4, 1.3), (1.6, 3.2, 0.9), bevel=0.25, lumps=0.03)]
    o.append(rounded_box("hood", m["tractor"], (0, 1.2, 1.9), (1.2, 1.8, 0.9), bevel=0.35, lumps=0.03))
    o.append(rounded_box("grille", m["metal"], (0, 2.15, 1.8), (1.0, 0.1, 0.8), bevel=0.3))
    o.append(rounded_box("cab", m["tractor"], (0, -0.6, 2.6), (1.8, 1.4, 0.15), bevel=0.3))
    for x in (-0.8, 0.8):
        for y in (-1.2, 0.0):
            o.append(capsule("cab_post", m["black"], (x, y, 1.7), (x, y, 2.6), 0.05))
    o.append(rounded_box("seat", m["black"], (0, -0.6, 1.9), (0.7, 0.6, 0.2), bevel=0.4))
    o.append(capsule("exhaust", m["metal"], (0.45, 1.5, 2.2), (0.45, 1.5, 3.2), 0.07))
    # the farmer driving
    o.append(blob("driver", m["denim"], (0, -0.6, 2.25), (0.35, 0.3, 0.4), lumps=0.02))
    o.append(blob("driver_head", m["skin"], (0, -0.55, 2.8), (0.22, 0.22, 0.24), lumps=0.01))
    o.append(cylinder("driver_hat", m["straw"], (0, -0.55, 3.0), 0.36, 0.06, axis="Z"))
    wheels = {}
    for name, x, y, r, w in (("wheel_rl", -1.1, -0.9, 1.0, 0.6), ("wheel_rr", 1.1, -0.9, 1.0, 0.6),
                             ("wheel_fl", -0.95, 1.5, 0.6, 0.4), ("wheel_fr", 0.95, 1.5, 0.6, 0.4)):
        wheels[name] = ((x, y, r), [cylinder(name, m["tyre"], (x, y, r), r, w, axis="X", segments=22),
                                    cylinder(name + "_hub", m["yellow"], (x + (0.05 if x > 0 else -0.05), y, r), r * 0.5, w, axis="X", segments=14)])
    return group("tractor", o, wheels)


def muck_spreader(m):
    o = [rounded_box("hopper", m["red"], (0, 0, 1.4), (1.8, 3.0, 1.2), bevel=0.2, lumps=0.03)]
    o.append(blob("muck", m["mud"], (0, 0, 2.0), (0.8, 1.35, 0.3), lumps=0.08))
    o.append(capsule("drawbar", m["metal"], (0, 1.5, 0.9), (0, 2.8, 0.7), 0.08))
    o.append(cylinder("beater", m["metal"], (0, -1.6, 1.4), 0.45, 1.7, axis="X"))
    for x in (-1.05, 1.05):
        o.append(cylinder("wheel", m["tyre"], (x, 0.2, 0.6), 0.6, 0.35, axis="X"))
    return group("muck_spreader", o)


# --- animals and people -------------------------------------------------------

def pig(m):
    o = [blob("body", m["pink"], (0, 0, 0.55), (0.45, 0.7, 0.4), lumps=0.03)]
    o.append(blob("head", m["pink"], (0, 0.7, 0.65), (0.33, 0.3, 0.3), lumps=0.02))
    o.append(cylinder("snout", m["pink"], (0, 0.98, 0.6), 0.14, 0.12, axis="Y"))
    for s in (-1, 1):
        o.append(blob("nostril", m["black"], (s * 0.05, 1.04, 0.6), (0.025, 0.01, 0.035)))
        o.append(blob("ear", m["pink"], (s * 0.2, 0.62, 0.95), (0.1, 0.04, 0.13), rot=(0.5, s * 0.3, 0)))
    o += eyes(m, "pig", 0, 0.92, 0.75, r=0.045, gap=0.11)
    for x in (-0.25, 0.25):
        for y in (-0.4, 0.4):
            o.append(capsule("leg", m["pink"], (x, y, 0.0), (x, y, 0.3), 0.09))
    o.append(blob("tail", m["pink"], (0, -0.72, 0.7), (0.05, 0.08, 0.08)))
    o.append(blob("mud", m["mud"], (0.2, -0.1, 0.4), (0.3, 0.35, 0.2), lumps=0.04))
    return group("pig", o)


def cow(m):
    o = [blob("body", m["cow"], (0, 0, 1.05), (0.6, 1.1, 0.55), lumps=0.03)]
    for i, (x, y, z) in enumerate([(0.45, 0.3, 1.2), (-0.5, -0.4, 1.05), (0.2, -0.7, 1.4)]):
        o.append(blob("patch", m["patch"], (x, y, z), (0.25, 0.35, 0.3), lumps=0.02, seed=i))
    o.append(blob("head", m["cow"], (0, 1.2, 1.35), (0.32, 0.4, 0.33), lumps=0.02))
    o.append(blob("muzzle", m["pink"], (0, 1.55, 1.22), (0.28, 0.2, 0.2)))
    for s in (-1, 1):
        o.append(cone("horn", m["horn"], (s * 0.25, 1.1, 1.7), 0.06, 0.02, 0.3, rot=(0, s * 0.6, 0)))
        o.append(blob("ear", m["cow"], (s * 0.38, 1.05, 1.5), (0.16, 0.06, 0.08)))
    o += eyes(m, "cow", 0, 1.48, 1.48, r=0.06, gap=0.16)
    for x in (-0.35, 0.35):
        for y in (-0.7, 0.7):
            o.append(capsule("leg", m["cow"], (x, y, 0.0), (x, y, 0.6), 0.13))
            o.append(cylinder("hoof", m["patch"], (x, y, 0.06), 0.14, 0.12, axis="Z"))
    o.append(capsule("tail", m["cow"], (0, -1.05, 1.3), (0, -1.25, 0.6), 0.04))
    o.append(blob("bell", m["yellow"], (0, 1.25, 0.95), (0.1, 0.1, 0.12)))
    return group("cow", o)


def goat(m):
    o = [blob("body", m["goat"], (0, 0, 0.75), (0.35, 0.65, 0.35), lumps=0.03)]
    o.append(blob("head", m["goat"], (0, 0.7, 1.15), (0.2, 0.3, 0.22), lumps=0.02))
    o.append(blob("beard", m["goat"], (0, 0.88, 0.9), (0.06, 0.05, 0.12)))
    for s in (-1, 1):
        o.append(cone("horn", m["horn"], (s * 0.1, 0.62, 1.4), 0.05, 0.01, 0.3, rot=(-0.6, 0, 0)))
    o += eyes(m, "goat", 0, 0.88, 1.2, r=0.045, gap=0.1)
    for x in (-0.2, 0.2):
        for y in (-0.4, 0.4):
            o.append(capsule("leg", m["goat"], (x, y, 0.0), (x, y, 0.5), 0.07))
    return group("goat", o)


def dog(m):
    o = [blob("body", m["patch"], (0, 0, 0.55), (0.25, 0.55, 0.25), lumps=0.02)]
    o.append(blob("chest", m["cow"], (0, 0.35, 0.55), (0.2, 0.18, 0.22)))
    o.append(blob("head", m["patch"], (0, 0.62, 0.85), (0.18, 0.22, 0.18), lumps=0.01))
    o.append(blob("snout", m["cow"], (0, 0.84, 0.8), (0.1, 0.12, 0.08)))
    o.append(blob("nose", m["black"], (0, 0.95, 0.83), (0.04, 0.03, 0.03)))
    for s in (-1, 1):
        o.append(blob("ear", m["patch"], (s * 0.13, 0.55, 1.0), (0.06, 0.04, 0.1), rot=(0.3, s * 0.4, 0)))
    o += eyes(m, "dog", 0, 0.78, 0.92, r=0.04, gap=0.08)
    for x in (-0.13, 0.13):
        for y in (-0.35, 0.35):
            o.append(capsule("leg", m["patch"], (x, y, 0.0), (x, y, 0.4), 0.06))
    tail = [capsule("tail", m["patch"], (0, -0.5, 0.65), (0, -0.8, 0.9), 0.05)]
    return group("dog", o, {"tail": ((0, -0.5, 0.65), tail)})


def crow(m):
    o = [blob("body", m["black"], (0, 0, 0.3), (0.16, 0.25, 0.16), lumps=0.01)]
    o.append(blob("head", m["black"], (0, 0.22, 0.48), (0.11, 0.11, 0.11)))
    o.append(cone("beak", m["horn"], (0, 0.36, 0.47), 0.04, 0.0, 0.14, rot=(-math.pi / 2, 0, 0)))
    o += eyes(m, "crow", 0, 0.3, 0.52, r=0.025, gap=0.05)
    o.append(blob("tail", m["black"], (0, -0.3, 0.32), (0.08, 0.14, 0.03)))
    for s in (-1, 1):
        o.append(capsule("leg", m["horn"], (s * 0.05, 0, 0.0), (s * 0.05, 0, 0.16), 0.015))
    wl = [blob("wing_l", m["black"], (-0.22, -0.02, 0.33), (0.14, 0.2, 0.03), lumps=0.005)]
    wr = [blob("wing_r", m["black"], (0.22, -0.02, 0.33), (0.14, 0.2, 0.03), lumps=0.005)]
    return group("crow", o, {"wing_l": ((-0.12, 0, 0.33), wl), "wing_r": ((0.12, 0, 0.33), wr)})


def cat(m):
    o = [blob("body", m["orange"], (0, 0, 0.3), (0.18, 0.32, 0.22), lumps=0.01)]
    o.append(blob("head", m["orange"], (0, 0.22, 0.55), (0.15, 0.14, 0.13)))
    for s in (-1, 1):
        o.append(cone("ear", m["orange"], (s * 0.08, 0.2, 0.7), 0.05, 0.0, 0.1))
    o += eyes(m, "cat", 0, 0.34, 0.58, r=0.035, gap=0.06)
    tail = [capsule("tail", m["orange"], (0, -0.3, 0.2), (0.05, -0.45, 0.6), 0.035)]
    return group("cat", o, {"tail": ((0, -0.3, 0.2), tail)})


def duck(m):
    o = [blob("body", m["white"], (0, 0, 0.18), (0.16, 0.26, 0.13), lumps=0.005)]
    o.append(blob("head", m["white"], (0, 0.18, 0.38), (0.09, 0.09, 0.09)))
    o.append(blob("bill", m["beak"], (0, 0.29, 0.36), (0.05, 0.07, 0.02)))
    o += eyes(m, "duck", 0, 0.25, 0.42, r=0.02, gap=0.05)
    return group("duck", o)


def hen(m):
    o = [blob("body", m["tan"], (0, 0, 0.3), (0.18, 0.24, 0.17), lumps=0.01)]
    o.append(blob("head", m["tan"], (0, 0.2, 0.5), (0.1, 0.1, 0.1)))
    o.append(blob("comb", m["shirt"], (0, 0.2, 0.62), (0.02, 0.06, 0.04)))
    o.append(cone("beak", m["beak"], (0, 0.31, 0.49), 0.03, 0.0, 0.07, rot=(-math.pi / 2, 0, 0)))
    o += eyes(m, "hen", 0, 0.27, 0.52, r=0.025, gap=0.05)
    o.append(blob("tail", m["tan"], (0, -0.24, 0.4), (0.05, 0.08, 0.1), rot=(-0.5, 0, 0)))
    for s in (-1, 1):
        o.append(capsule("leg", m["beak"], (s * 0.06, 0, 0.0), (s * 0.06, 0, 0.16), 0.015))
    return group("hen", o)


def farmer(m):
    o = [blob("legs", m["denim"], (0, 0, 0.55), (0.28, 0.2, 0.55), lumps=0.02)]
    o.append(blob("body", m["shirt"], (0, 0, 1.3), (0.33, 0.24, 0.4), lumps=0.02))
    o.append(rounded_box("overalls", m["denim"], (0, 0.18, 1.2), (0.45, 0.08, 0.4), bevel=0.4))
    o.append(blob("head", m["skin"], (0, 0.02, 1.9), (0.22, 0.22, 0.24), lumps=0.01))
    o.append(blob("nose", m["skin"], (0, 0.24, 1.88), (0.06, 0.06, 0.07)))
    o.append(blob("moustache", m["tan"], (0, 0.22, 1.78), (0.14, 0.04, 0.04)))
    o += eyes(m, "farmer", 0, 0.19, 1.97, r=0.035, gap=0.08)
    o.append(cylinder("brim", m["straw"], (0, 0.02, 2.1), 0.42, 0.05, axis="Z"))
    o.append(blob("crown", m["straw"], (0, 0.02, 2.2), (0.22, 0.22, 0.14)))
    o.append(capsule("arm_l", m["shirt"], (-0.35, 0, 1.55), (-0.45, 0.05, 1.05), 0.09))
    arm = [capsule("arm_r", m["shirt"], (0.35, 0, 1.55), (0.45, 0.25, 2.1), 0.09), blob("fist", m["skin"], (0.47, 0.28, 2.2), (0.1, 0.1, 0.1))]
    o.append(capsule("pitchfork", m["wood"], (-0.5, 0.1, 0.0), (-0.5, 0.1, 2.3), 0.03))
    return group("farmer", o, {"arm_r": ((0.35, 0, 1.55), arm)})


# --- items ----------------------------------------------------------------------

def egg(m):
    return group("egg", [blob("egg", m["cream"], (0, 0, 0.32), (0.25, 0.25, 0.32), lumps=0.005)])


def corn_cob(m):
    o = [capsule("cob", m["yellow"], (0, -0.35, 0.25), (0, 0.35, 0.25), 0.18, lumps=0.02)]
    for s in (-1, 1):
        h = blob("husk", m["green2"], (s * 0.12, -0.3, 0.25), (0.08, 0.35, 0.16), rot=(0, 0, s * 0.3))
        o.append(h)
    return group("corn_cob", o)


def bee(m):
    o = [blob("body", m["yellow"], (0, 0, 0.0), (0.1, 0.14, 0.1))]
    for y in (-0.05, 0.04):
        o.append(blob("stripe", m["black"], (0, y, 0.0), (0.105, 0.025, 0.105)))
    for s in (-1, 1):
        o.append(blob("wing", m["glass"], (s * 0.1, 0, 0.1), (0.08, 0.05, 0.02), rot=(0, s * 0.5, 0)))
    return group("bee", o)


def muck_bucket(m):
    o = [cone("bucket", m["metal"], (0, 0, 0.3), 0.3, 0.38, 0.6, lumps=0.01)]
    o.append(blob("muck", m["mud"], (0, 0, 0.58), (0.33, 0.33, 0.1), lumps=0.03))
    o.append(capsule("handle", m["black"], (-0.36, 0, 0.6), (0.36, 0, 0.6), 0.02, subdiv=0))
    return group("muck_bucket", o)


def fox_mask(m):
    o = [blob("face", m["orange"], (0, 0, 0.5), (0.4, 0.15, 0.35), lumps=0.01)]
    o.append(blob("snout", m["cow"], (0, 0.14, 0.4), (0.16, 0.18, 0.13)))
    o.append(blob("nose", m["black"], (0, 0.3, 0.44), (0.05, 0.03, 0.04)))
    for s in (-1, 1):
        o.append(cone("ear", m["orange"], (s * 0.25, 0, 0.9), 0.12, 0.0, 0.3))
    o += eyes(m, "fox", 0, 0.14, 0.6, r=0.04, gap=0.13)
    return group("fox_mask", o)


MODELS = {
    "farmhouse": farmhouse, "windmill": windmill, "tree_oak": lambda m: tree(m, "oak"), "tree_apple": lambda m: tree(m, "apple"),
    "hay_round": lambda m: hay_bale(m, True), "hay_bale": lambda m: hay_bale(m, False), "crate": crate,
    "fence": lambda m: fence(m), "fence_white": lambda m: fence(m, True), "washing_line": washing_line, "plank_post": pond_plank_posts,
    "seed_box": seed_box, "kernel": kernel, "straw_arrows": straw_arrows, "hay_hook": hay_hook, "garden_gate": garden_gate,
    "stall": stall, "hay_pile": hay_pile, "post": post, "tractor": tractor, "muck_spreader": muck_spreader,
    "pig": pig, "cow": cow, "goat": goat, "dog": dog, "crow": crow, "cat": cat, "duck": duck, "hen": hen, "farmer": farmer,
    "egg": egg, "corn_cob": corn_cob, "bee": bee, "muck_bucket": muck_bucket, "fox_mask": fox_mask,
}


def main(only=None):
    out = []
    for name, fn in MODELS.items():
        if only and name not in only:
            continue
        clay.reset_scene()
        objs = fn(mats())
        clay.save_blend(os.path.join(clay.BLEND_DIR, "farm", name + ".blend"))
        glb = os.path.join(clay.GODOT_ASSETS, "models", "farm", name + ".glb")
        clay.export_glb(glb, objs)
        out.append(glb)
        print("farm", name, "->", glb)
    return out


if __name__ == "__main__":
    main(sys.argv[1:] or None)
