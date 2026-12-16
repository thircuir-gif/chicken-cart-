"""The richer Barnyard: village buildings, barn dressing, vehicles, clutter, people, animals, plants and
distant scenery, in hand-made clay.

Each model is saved to art/blend/farm2/<name>.blend and exported to godot/assets/models/farm2/<name>.glb.
Materials are named "<kind>_<name>" (wood_, straw_, metal_, cloth_, stone_, water_, else clay) so the game's
clay shader gives each its surface. Every model is wobbled by hand_made() and has AO baked into its
vertex colours. Named child nodes the game uses: chimney (smoke anchor), door, wheel/wheels_*, arm_l/arm_r,
head, wing_l/wing_r, light, blades.
Blender axes: z up, models face +y, origin on the ground.
"""
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
import bpy  # noqa: E402,F401
from mathutils import Matrix, Vector  # noqa: E402

import clay  # noqa: E402
from clay import blob, capsule, cone, cylinder, kind_mat, prism, rounded_box, slab  # noqa: E402

# --- palette ---------------------------------------------------------------------

def mats():
    k = kind_mat
    return dict(
        cream=k("clay", "render", 0xE2CFA6), whitewash=k("clay", "whitewash", 0xE6DAC2), brick=k("stone", "brick", 0xA65A45),
        stone=k("stone", "wall", 0xC9BFA8), grey=k("stone", "grey", 0xA39C90), dark_stone=k("stone", "dark", 0x7E776C),
        slate=k("stone", "slate", 0x4F5560), tile=k("clay", "tile", 0xA8503A),
        thatch=k("straw", "thatch", 0xB98D4A), straw=k("straw", "bale", 0xE2BE5C),
        frame=k("wood", "frame", 0x6B4A2E), oak=k("wood", "oak", 0x9A6B3F), light_wood=k("wood", "light", 0xC09A66),
        door_green=k("wood", "green", 0x3E6B4A), door_blue=k("wood", "blue", 0x4A6E8C), door_red=k("wood", "red", 0x9C3B2E),
        barn_red=k("wood", "barnred", 0xA8362A), white_wood=k("wood", "white", 0xEDE6D6),
        glass=k("water", "glass", 0x9CC3D1, rough=0.1), pipe=k("metal", "pipe", 0x3A3A3C), galv=k("metal", "galv", 0xA7ACB0),
        brass=k("metal", "brass", 0xC9A045), red_metal=k("metal", "red", 0xB23A2E), green_metal=k("metal", "green", 0x3F8A3A),
        awning_a=k("cloth", "stripe_red", 0xC8453A), awning_b=k("cloth", "stripe_white", 0xF1EAD8),
        leaf=k("clay", "leaf", 0x5E8F3A), leaf2=k("clay", "leaf2", 0x7AA346), soil=k("clay", "soil", 0x5C3B1E),
        fl_red=k("clay", "flower_red", 0xD8433A), fl_yellow=k("clay", "flower_yellow", 0xF2C84B),
        fl_pink=k("clay", "flower_pink", 0xF2A7B0), fl_purple=k("clay", "flower_purple", 0x8E5CB5), fl_white=k("clay", "flower_white", 0xF8F4EA),
        black=k("clay", "black", 0x1F1A17), rubber=k("clay", "rubber", 0x2A2522), hessian=k("cloth", "hessian", 0xC9A876),
        rope=k("straw", "rope", 0xB9A27A), truck=k("metal", "truck", 0x6F8FA0), float_white=k("metal", "white", 0xEDEAE2),
        iron=k("metal", "iron", 0x4A4744), canvas=k("cloth", "canvas", 0x8E8F62), muck=k("clay", "muck", 0x5C3B1E),
        fl_blue=k("cloth", "flag_blue", 0x3D6FB0), flag_red=k("cloth", "flag_red", 0xC8453A), flag_yellow=k("cloth", "flag_yellow", 0xF2C84B),
        flag_green=k("cloth", "flag_green", 0x4E9A4A), flag_white=k("cloth", "flag_white", 0xF1EAD8), skin=k("clay", "skin", 0xE9B48F),
        denim=k("cloth", "denim", 0x46618A), shirt=k("cloth", "shirt", 0xC8453A), hat=k("straw", "hat", 0xD8B96A),
        cap=k("cloth", "cap", 0x6B5E4E), wellies=k("clay", "wellies", 0x2F4A2E), cord=k("cloth", "cord", 0x8A6A3E),
        skirt=k("cloth", "skirt", 0x6E4C7A), scarf=k("cloth", "scarf", 0xD9A441), hair=k("clay", "hair", 0x5A3A22),
        grey_hair=k("clay", "greyhair", 0xC9C4BC), nose=k("clay", "nose", 0xE09A80), eye_w=k("clay", "eyewhite", 0xFBFAF4),
        wool=k("clay", "wool", 0xF1ECE0), face_dark=k("clay", "sheepface", 0x2E2A27), goose_w=k("clay", "goose", 0xF6F3EC),
        beak=k("clay", "beak", 0xF2A93B), cow_w=k("clay", "cow", 0xF3EFE6), cow_patch=k("clay", "cowpatch", 0x3A332E),
        pink=k("clay", "pink", 0xF2A7B0), horn=k("clay", "horn", 0xCDBB98), horse=k("clay", "horse", 0x8A5A35),
        mane=k("clay", "mane", 0x3C2A1C), dog_b=k("clay", "dogblack", 0x24201E), dog_w=k("clay", "dogwhite", 0xF2EEE6),
        bird=k("clay", "bird", 0x4A4744), stem=k("clay", "stem", 0x4F7F35), corn_y=k("clay", "corn", 0xE8C14A),
        wheat=k("straw", "wheat", 0xD9B860), cabbage=k("clay", "cabbage", 0x8DB46A), reed=k("clay", "reed", 0x6E8A46),
        trunk=k("wood", "trunk", 0x6B4A2E), canopy=k("clay", "canopy", 0x5A8A3A), canopy2=k("clay", "canopy2", 0x6E9C44),
        far_a=k("clay", "field_a", 0x7FA552), far_b=k("clay", "field_b", 0xA8B85E), far_c=k("clay", "field_c", 0xC9B45C),
        far_d=k("clay", "field_d", 0x6A9446), far_hedge=k("clay", "far_hedge", 0x3F6630), far_wood=k("clay", "far_wood", 0x4A7236),
        far_wall=k("clay", "far_wall", 0xD9CBB0), far_roof=k("clay", "far_roof", 0x8E4A38), far_slate=k("clay", "far_slate", 0x5A6070), sign=k("wood", "sign", 0x2F4A3A), gold=k("clay", "gold", 0xE5B53A),
    )


# --- placing parts ---------------------------------------------------------------------

def put(objs, pos=(0, 0, 0), yaw=0.0):
    """Moves and turns already-built parts as one piece (about the origin)."""
    if not isinstance(objs, list):
        objs = [objs]
    m = Matrix.Translation(Vector(pos)) @ Matrix.Rotation(yaw, 4, "Z")
    for o in objs:
        o.matrix_basis = m @ o.matrix_basis
    return objs


def build(name, objs, anchors=None, children=None, lumps=0.03, sag=0.012, seed=0, ao=True):
    """Joins parts into one hand-made body with baked AO, plus empties (anchors: name -> position) and
    separately moving children (name -> (pivot, parts))."""
    root = clay.empty(name, (0, 0, 0))
    body = clay.join(name + "_body", objs)
    body.parent = root
    clay.hand_made(body, lumps=lumps, sag=sag, seed=seed)
    if ao:
        clay.bake_ao(body)
    out = [root, body]
    for cname, (pivot, cobjs) in (children or {}).items():
        c = clay.join(cname, cobjs)
        bpy.context.scene.cursor.location = pivot
        bpy.ops.object.select_all(action="DESELECT")
        c.select_set(True)
        bpy.context.view_layer.objects.active = c
        bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
        clay.hand_made(c, lumps=lumps * 0.5, sag=0.0, seed=seed + 1)
        if ao:
            clay.bake_ao(c, ground=False)
        c.parent = root
        out.append(c)
    for aname, pos in (anchors or {}).items():
        out.append(clay.empty(aname, pos, root))
    return out


# --- building kit (all face +y) ----------------------------------------------------------

def walls(m, w, d, h, mat):
    return [slab("walls", mat, (0, 0, h / 2), (w, d, h), seg=1.3, bevel=0.12)]


def gable_roof(w, d, wall_h, pitch, roof_mat, gable_mat, overhang=0.5, thick=0.25, thatch=False):
    """Ridge along x. Returns parts; the ridge height is wall_h + pitch."""
    o = []
    run = d / 2 + overhang
    a = math.atan2(pitch, d / 2)
    length = run / math.cos(a)
    for s in (-1, 1):
        y = s * (run / 2)
        z = wall_h + pitch - (run / 2) * math.tan(a) + thick * 0.4
        o.append(slab("roof", roof_mat, (0, y, z), (w + 2 * overhang * (1.4 if thatch else 1.0), length, thick),
                      seg=1.4, bevel=thick * (0.45 if thatch else 0.3), rot=(s * -a, 0, 0)))
    for s in (-1, 1):
        o.append(prism("gable", gable_mat, (s * (w / 2 - 0.15), 0, wall_h), d, 0.3, pitch, rot=(0, 0, math.pi / 2)))
    if thatch:
        o.append(capsule("ridge", roof_mat, (-w / 2 - overhang, 0, wall_h + pitch + thick * 0.4),
                         (w / 2 + overhang, 0, wall_h + pitch + thick * 0.4), thick * 0.9, lumps=0.05, subdiv=0))
    else:
        o.append(capsule("ridge", roof_mat, (-w / 2 - overhang * 0.6, 0, wall_h + pitch + thick * 0.2),
                         (w / 2 + overhang * 0.6, 0, wall_h + pitch + thick * 0.2), thick * 0.6, subdiv=0))
    return o


def window(m, w=1.0, h=1.2, bars=True, shutters=None, box=None):
    """A window centred at the origin on a wall facing +y."""
    o = [slab("wframe", m["frame"], (0, 0.05, 0), (w + 0.2, 0.16, h + 0.2), seg=2, bevel=0.04),
         slab("glass", m["glass"], (0, 0.08, 0), (w, 0.1, h), seg=2, bevel=0.0),
         slab("sill", m["grey"], (0, 0.16, -h / 2 - 0.12), (w + 0.4, 0.3, 0.1), seg=2, bevel=0.03)]
    if bars:
        o.append(slab("bar", m["frame"], (0, 0.14, 0), (0.06, 0.06, h), seg=2, bevel=0.0))
        o.append(slab("bar", m["frame"], (0, 0.14, 0), (w, 0.06, 0.06), seg=2, bevel=0.0))
    if shutters is not None:
        for s in (-1, 1):
            o.append(slab("shutter", shutters, (s * (w / 2 + 0.32), 0.08, 0), (0.45, 0.06, h + 0.1), seg=0.5, bevel=0.02))
    if box is not None:
        o += flower_box(m, w + 0.2, box, z=-h / 2 - 0.3, y=0.3)
    return o


def flower_box(m, w, colours, z=0.0, y=0.0):
    o = [slab("fbox", m["oak"], (0, y, z), (w, 0.3, 0.25), seg=0.5, bevel=0.03)]
    n = max(3, int(w / 0.22))
    for i in range(n):
        x = -w / 2 + 0.12 + i * (w - 0.24) / (n - 1)
        c = colours[i % len(colours)]
        o.append(blob("leafy", m["leaf"], (x, y, z + 0.18), (0.13, 0.12, 0.1), lumps=0.0, subdiv=0, segments=6))
        o.append(blob("bloom", m[c], (x + 0.03, y + 0.05, z + 0.28), (0.07, 0.07, 0.06), lumps=0.0, subdiv=0, segments=6))
    return o


def door(m, mat, w=1.1, h=2.1, step=True, half=False):
    o = [slab("dframe", m["frame"], (0, 0.04, h / 2), (w + 0.24, 0.16, h + 0.12), seg=2, bevel=0.04),
         slab("door", mat, (0, 0.1, h / 2), (w, 0.1, h), seg=0.6, bevel=0.03),
         blob("knob", m["brass"], (w * 0.32, 0.18, h * 0.48), (0.05, 0.05, 0.05), lumps=0.0, subdiv=0, segments=8)]
    if half:
        o.append(slab("rail", m["frame"], (0, 0.16, h * 0.5), (w, 0.06, 0.08), seg=2, bevel=0.0))
    if step:
        o.append(slab("step", m["grey"], (0, 0.45, 0.08), (w + 0.5, 0.6, 0.16), seg=1, bevel=0.04))
    return o


def chimney(m, x, y, z0, h, mat):
    o = [slab("chimney", mat, (x, y, z0 + h / 2), (0.8, 0.7, h), seg=0.6, bevel=0.06),
         slab("chimcap", m["grey"], (x, y, z0 + h + 0.05), (0.95, 0.85, 0.12), seg=1, bevel=0.03),
         cylinder("pot", m["tile"], (x, y, z0 + h + 0.3), 0.14, 0.45, axis="Z", subdiv=0, segments=10)]
    return o, (x, y, z0 + h + 0.55)


def drainpipe(m, x, y, h):
    return [capsule("pipe", m["pipe"], (x, y, 0.1), (x, y, h), 0.06, subdiv=0),
            slab("gutter", m["pipe"], (x, y, h), (0.25, 0.2, 0.12), seg=1, bevel=0.02)]


def climber(m, x, y, h, w, seed=0):
    rnd = clay.seeded(seed)
    o = []
    for _ in range(int(w * h * 1.6)):
        o.append(blob("ivy", m[rnd.choice(["leaf", "leaf2"])], (x + rnd.uniform(-w / 2, w / 2), y, rnd.uniform(0.2, h)),
                      (rnd.uniform(0.15, 0.3),) * 2 + (rnd.uniform(0.12, 0.25),), lumps=0.0, subdiv=0, segments=7))
    return o


def house(m, w, d, h, wall, roof, pitch, door_mat, thatch=False, chim=(0.3, 0.0), wins=2, shutters=None,
          boxes=None, upstairs=True, side_wins=True, seed=0):
    """A cottage-like house: walls, gable roof, front door, windows, chimney, drainpipe."""
    o = walls(m, w, d, h, wall)
    o += gable_roof(w, d, h, pitch, roof, wall, overhang=0.6 if thatch else 0.35, thick=0.55 if thatch else 0.2, thatch=thatch)
    o += put(door(m, door_mat), (0, d / 2, 0))
    xs = [(-w / 2 + (i + 0.5) * w / (wins + 1)) if i < wins // 2 else (w / 2 - (wins - i - 0.5) * w / (wins + 1)) for i in range(wins)]
    for x in xs:
        o += put(window(m, 1.0, 1.1, shutters=shutters, box=boxes), (x, d / 2, 1.3))
        if upstairs and h > 4.0:
            o += put(window(m, 0.9, 0.9, shutters=shutters), (x, d / 2, h - 1.1))
    if side_wins:
        for s in (-1, 1):
            o += put(window(m, 0.8, 0.9), (s * w / 2, 0, h * 0.55), -s * math.pi / 2)
    ch, top = chimney(m, chim[0] * w, chim[1] * d, h + pitch * 0.35, pitch * 0.65 + 1.0, m["stone"] if wall != m["stone"] else m["brick"])
    o += ch
    o += drainpipe(m, w / 2 - 0.15, d / 2 + 0.1, h)
    return o, top


# --- buildings ------------------------------------------------------------------------------

def farmhouse2(m):
    o, top = house(m, 11, 8, 5.4, m["cream"], m["tile"], 3.4, m["door_green"], chim=(0.32, 0.0), wins=4,
                   shutters=m["door_green"], boxes=["fl_red", "fl_white", "fl_yellow"])
    o += put(slab("porch", m["oak"], (0, 0, 0.15), (5, 2.2, 0.3), seg=0.8, bevel=0.05), (0, 5.1, 0))
    o += put(slab("porch_roof", m["tile"], (0, 0, 3.0), (5.6, 2.6, 0.18), seg=0.8, bevel=0.05, rot=(0.18, 0, 0)), (0, 5.1, 0))
    for x in (-2.3, 2.3):
        o.append(capsule("ppost", m["white_wood"], (x, 6.0, 0.3), (x, 6.0, 2.85), 0.1, subdiv=0))
    o += climber(m, -4.6, 4.08, 3.6, 1.6, seed=3)
    o.append(rounded_box("bench", m["oak"], (3.6, 4.7, 0.45), (1.6, 0.45, 0.12), bevel=0.2, subdiv=0))
    o += [cylinder("milk", m["galv"], (-1.6, 4.6, 0.35), 0.2, 0.7, axis="Z", subdiv=0, segments=12)]
    return build("farmhouse2", o, anchors={"chimney": top})


def cottage_a(m):   # thatched, whitewashed
    o, top = house(m, 8, 6, 3.4, m["whitewash"], m["thatch"], 3.2, m["door_blue"], thatch=True, chim=(-0.35, 0.0),
                   wins=2, boxes=["fl_pink", "fl_purple"], upstairs=False, seed=1)
    o += climber(m, 2.9, 3.08, 2.4, 0.9, seed=5)
    o += [slab("path", m["grey"], (0, 4.2, 0.03), (1.2, 2.2, 0.06), seg=1.2, bevel=0.02)]
    return build("cottage_a", o, anchors={"chimney": top}, seed=1, lumps=0.03, sag=0.014)


def cottage_b(m):   # stone with slate
    o, top = house(m, 7, 6, 4.4, m["stone"], m["slate"], 2.6, m["door_red"], chim=(0.38, 0.0), wins=2,
                   shutters=None, boxes=["fl_yellow", "fl_red"], seed=2)
    o += [slab("porchhood", m["slate"], (0, 3.4, 2.45), (1.8, 0.9, 0.12), seg=0.5, bevel=0.03, rot=(0.3, 0, 0))]
    return build("cottage_b", o, anchors={"chimney": top}, seed=2)


def cottage_c(m):   # brick with tiles, lean-to
    o, top = house(m, 7.5, 5.5, 4.2, m["brick"], m["tile"], 2.8, m["door_green"], chim=(0.0, 0.0), wins=2,
                   shutters=m["white_wood"], seed=3)
    o.append(slab("leanto", m["light_wood"], (-5.0, 0, 1.2), (2.6, 4, 2.4), seg=0.6, bevel=0.06))
    o.append(slab("leanroof", m["galv"], (-5.1, 0, 2.6), (3.0, 4.4, 0.1), seg=0.8, bevel=0.02, rot=(0, -0.25, 0)))
    o += [cylinder("butt", m["green_metal"], (3.9, 2.9, 0.5), 0.35, 1.0, axis="Z", subdiv=0, segments=12)]
    return build("cottage_c", o, anchors={"chimney": top}, seed=3)


def pub(m):
    o, top = house(m, 12, 8, 5.6, m["stone"], m["slate"], 3.2, m["oak"], chim=(-0.36, 0.0), wins=4,
                   boxes=["fl_red", "fl_yellow", "fl_white"], seed=4)
    # hanging sign on a bracket
    o.append(capsule("bracket", m["pipe"], (4.0, 4.1, 3.6), (4.0, 5.4, 3.6), 0.05, subdiv=0))
    o.append(slab("sign", m["sign"], (4.0, 5.1, 2.9), (0.1, 1.2, 1.0), seg=1, bevel=0.03))
    o.append(blob("signpic", m["gold"], (4.06, 5.1, 2.95), (0.04, 0.3, 0.3), lumps=0.0, subdiv=0, segments=8))
    for x in (-3.5, 3.5):   # benches and tables out front
        o.append(slab("table", m["oak"], (x, 6.4, 0.75), (1.8, 0.9, 0.1), seg=1, bevel=0.03))
        for s in (-1, 1):
            o.append(slab("tbench", m["oak"], (x, 6.4 + s * 0.8, 0.45), (1.8, 0.3, 0.08), seg=1, bevel=0.02))
            o.append(slab("tleg", m["oak"], (x + s * 0.7, 6.4, 0.35), (0.1, 1.9, 0.7), seg=1, bevel=0.0))
    o += [cylinder("barrel", m["oak"], (5.6, 4.6, 0.45), 0.4, 0.9, axis="Z", subdiv=0, segments=12)]
    return build("pub", o, anchors={"chimney": top}, seed=4)


def chapel(m):
    # roof ridge runs front to back: build it along x and turn it a quarter
    o = walls(m, 7, 12, 5.0, m["grey"]) + put(gable_roof(12, 7, 5.0, 4.0, m["slate"], m["grey"], overhang=0.3), (0, 0, 0), math.pi / 2)
    # tower at the front with a spire
    o.append(slab("tower", m["grey"], (0, 7.0, 4.5), (3.0, 3.0, 9.0), seg=0.9, bevel=0.1))
    o.append(cone("spire", m["slate"], (0, 7.0, 11.5), 2.1, 0.05, 5.0, subdiv=0))
    o.append(capsule("vane", m["gold"], (0, 7.0, 14.0), (0, 7.0, 14.9), 0.04, subdiv=0))
    o += put(door(m, m["oak"], w=1.4, h=2.6), (0, 8.5, 0))
    for y in (-3.5, 0.0, 3.5):   # tall arched windows along both sides
        for s in (-1, 1):
            o += put(window(m, 0.9, 2.2, bars=False), (s * 3.5, y, 2.6), -s * math.pi / 2)
            o.append(blob("arch", m["frame"], (s * 3.6, y, 3.8), (0.1, 0.55, 0.35), lumps=0.0, subdiv=0, segments=6))
    o.append(blob("bellhole", m["black"], (0, 8.52, 7.4), (0.6, 0.05, 0.8), lumps=0.0, subdiv=0, segments=10))
    return build("chapel", o, seed=5)


def shop(m):
    o, top = house(m, 7, 6, 4.4, m["cream"], m["tile"], 2.6, m["door_blue"], chim=(-0.36, 0.0), wins=0,
                   side_wins=True, seed=6)
    o.append(slab("shopwin", m["glass"], (-2.0, 3.06, 1.5), (2.4, 0.12, 1.8), seg=2, bevel=0.0))
    o.append(slab("shopframe", m["door_blue"], (-2.0, 3.0, 1.5), (2.7, 0.14, 2.1), seg=2, bevel=0.04))
    o.append(slab("fascia", m["sign"], (0, 3.12, 3.15), (6.4, 0.14, 0.6), seg=1, bevel=0.04))
    for i in range(8):   # striped awning
        x = -3.2 + 0.4 + i * 0.8
        o.append(slab("awning", m["awning_a" if i % 2 else "awning_b"], (x, 3.7, 2.7), (0.8, 1.3, 0.06), seg=0.5,
                      bevel=0.0, rot=(0.4, 0, 0)))
    for x, c in ((1.4, "fl_red"), (2.3, "fl_yellow"), (3.0, "leaf2")):   # veg crates outside
        o.append(slab("crate", m["light_wood"], (x, 3.9, 0.3), (0.7, 0.5, 0.5), seg=0.4, bevel=0.03))
        for j in range(4):
            o.append(blob("veg", m[c], (x - 0.2 + j * 0.13, 3.9 + (j % 2) * 0.1, 0.6), (0.1, 0.1, 0.09), lumps=0.0, subdiv=0, segments=8))
    return build("shop", o, anchors={"chimney": top}, seed=6)


def greenhouse(m):
    o = [slab("base", m["brick"], (0, 0, 0.3), (6, 3.4, 0.6), seg=0.8, bevel=0.05)]
    for x in [-3 + i * 1.0 for i in range(7)]:
        for s in (-1, 1):
            o.append(slab("rib", m["white_wood"], (x, s * 1.7, 1.3), (0.08, 0.08, 1.4), seg=2, bevel=0.0))
        o.append(prism("ribtop", m["white_wood"], (x, 0, 2.0), 3.4, 0.08, 1.1, rot=(0, 0, math.pi / 2)))
    for s in (-1, 1):
        o.append(slab("pane", m["glass"], (0, s * 1.7, 1.3), (6, 0.04, 1.4), seg=1.5, bevel=0.0))
        o.append(slab("rpane", m["glass"], (0, s * 0.85, 2.55), (6, 1.95, 0.04), seg=1.5, bevel=0.0, rot=(s * -math.atan2(1.1, 1.7), 0, 0)))
    for x in (-3.0, 3.0):
        o.append(prism("gpane", m["glass"], (x, 0, 2.0), 3.4, 0.04, 1.1, rot=(0, 0, math.pi / 2)))
        o.append(slab("gwall", m["glass"], (x, 0, 1.3), (0.04, 3.4, 1.4), seg=1.5, bevel=0.0))
    for i in range(6):   # tomato plants inside
        o.append(blob("tomplant", m["leaf"], (-2.4 + i * 0.95, 1.0, 1.1), (0.25, 0.25, 0.5), lumps=0.0, subdiv=0, segments=8))
        o.append(blob("tomato", m["fl_red"], (-2.3 + i * 0.95, 1.2, 1.2), (0.08, 0.08, 0.08), lumps=0.0, subdiv=0, segments=8))
    return build("greenhouse", o, seed=7, sag=0.004)


def coop(m):
    o = [slab("hut", m["light_wood"], (0, 0, 1.4), (2.4, 1.8, 1.4), seg=0.4, bevel=0.05)]
    for x in (-1.0, 1.0):
        for y in (-0.7, 0.7):
            o.append(slab("leg", m["frame"], (x, y, 0.35), (0.15, 0.15, 0.7), seg=1, bevel=0.02))
    o += gable_roof(2.4, 1.8, 2.1, 0.8, m["galv"], m["light_wood"], overhang=0.2, thick=0.08)
    o.append(slab("ramp", m["oak"], (0.4, 1.62, 0.36), (0.5, 1.55, 0.06), seg=0.3, bevel=0.0, rot=(-0.48, 0, 0)))
    for i in range(5):
        t = 0.15 + i * 0.17
        o.append(slab("cleat", m["frame"], (0.4, 2.3 - t * 1.35 / 0.85 * 0.85, 0.04 + t * 0.7 / 0.85 * 0.85 + 0.03), (0.5, 0.05, 0.04), seg=1, bevel=0.0))
    o.append(slab("hole", m["black"], (0.4, 0.92, 1.1), (0.4, 0.04, 0.45), seg=1, bevel=0.02))
    o.append(slab("nestbox", m["oak"], (1.55, 0, 1.35), (0.7, 1.4, 0.6), seg=0.4, bevel=0.04))
    return build("coop", o, seed=8, sag=0.015)


def silo(m):
    o = [cylinder("silo", m["galv"], (0, 0, 5.0), 2.0, 10.0, axis="Z", subdiv=0, segments=24, bevel=0.02),
         blob("dome", m["galv"], (0, 0, 10.0), (2.05, 2.05, 1.3), lumps=0.0, subdiv=0, segments=20)]
    for z in (1.5, 4.0, 6.5, 9.0):
        o.append(cylinder("band", m["red_metal"], (0, 0, z), 2.06, 0.18, axis="Z", subdiv=0, segments=24, bevel=0.1))
    for x in (-0.25, 0.25):
        o.append(capsule("rail", m["pipe"], (x, 2.15, 0.2), (x, 2.15, 10.0), 0.04, subdiv=0))
    for i in range(24):
        o.append(slab("rung", m["pipe"], (0, 2.15, 0.4 + i * 0.4), (0.5, 0.05, 0.05), seg=2, bevel=0.0))
    o.append(slab("hatch", m["red_metal"], (0, 2.02, 0.9), (1.0, 0.1, 1.3), seg=1, bevel=0.03))
    return build("silo", o, seed=9, sag=0.006)


def water_tower(m):
    o = []
    for x in (-1.6, 1.6):
        for y in (-1.6, 1.6):
            o.append(slab("tleg", m["oak"], (x, y, 3.0), (0.3, 0.3, 6.0), seg=0.8, bevel=0.03))
    for z in (2.0, 4.2):
        for s in (-1, 1):
            o.append(slab("brace", m["oak"], (0, s * 1.6, z), (3.4, 0.12, 0.2), seg=0.8, bevel=0.0))
            o.append(slab("brace", m["oak"], (s * 1.6, 0, z), (0.12, 3.4, 0.2), seg=0.8, bevel=0.0))
    o.append(slab("deck", m["oak"], (0, 0, 6.1), (4.2, 4.2, 0.2), seg=0.7, bevel=0.03))
    o.append(cylinder("tank", m["light_wood"], (0, 0, 7.7), 2.0, 3.0, axis="Z", subdiv=0, segments=24, bevel=0.04))
    for z in (6.7, 7.7, 8.7):
        o.append(cylinder("hoop", m["pipe"], (0, 0, z), 2.04, 0.1, axis="Z", subdiv=0, segments=24, bevel=0.1))
    o.append(cone("tcap", m["slate"], (0, 0, 9.7), 2.3, 0.1, 1.2, subdiv=0))
    o.append(capsule("spout", m["pipe"], (0, 2.0, 7.0), (0, 2.6, 6.2), 0.12, subdiv=0))
    return build("water_tower", o, seed=10, sag=0.01)


def stable(m):
    w, d, h = 10, 6, 3.4
    o = walls(m, w, d, h, m["barn_red"])
    o += gable_roof(w, d, h, 1.8, m["slate"], m["barn_red"], overhang=0.6, thick=0.18)
    for x in (-3.3, 0.0, 3.3):   # half doors (stalls) with a horse-height opening
        o += put(door(m, m["white_wood"], w=1.3, h=2.3, step=False, half=True), (x, d / 2, 0))
        o.append(slab("opening", m["black"], (x, d / 2 + 0.16, 1.85), (1.1, 0.04, 0.6), seg=1, bevel=0.0))
    o.append(slab("hayrack", m["frame"], (-w / 2 - 0.2, 0, 1.5), (0.3, 2.0, 0.8), seg=0.4, bevel=0.03))
    o.append(blob("hay", m["straw"], (-w / 2 - 0.35, 0, 1.8), (0.25, 0.9, 0.4), lumps=0.02, subdiv=0, segments=10))
    o.append(slab("weather", m["white_wood"], (0, d / 2 + 0.05, h + 1.0), (0.8, 0.08, 0.5), seg=1, bevel=0.02))
    return build("stable", o, seed=11)


def outhouse(m):
    o = [slab("box", m["oak"], (0, 0, 1.1), (1.2, 1.2, 2.2), seg=0.3, bevel=0.03)]
    o.append(slab("lid", m["galv"], (0, 0, 2.24), (1.45, 1.45, 0.08), seg=0.5, bevel=0.02, rot=(0.12, 0, 0)))
    o += put(door(m, m["door_green"], w=0.9, h=1.9, step=False), (0, 0.6, 0))
    o.append(blob("star", m["black"], (0, 0.77, 1.65), (0.12, 0.03, 0.12), lumps=0.0, subdiv=0, segments=6))
    return build("outhouse", o, seed=12, sag=0.03)


# --- barn dressing ----------------------------------------------------------------------------

def beam_set(m):   # roof trusses for the inside of the big barn: three A-frames 6 m apart, 14 m wide
    o = []
    for y in (-6.0, 0.0, 6.0):
        o.append(slab("tie", m["frame"], (0, y, 0), (14, 0.35, 0.35), seg=1.5, bevel=0.05))
        for s in (-1, 1):
            o.append(slab("rafter", m["frame"], (s * 3.5, y, 1.9), (7.96, 0.3, 0.3), seg=1.5, bevel=0.05, rot=(0, s * 0.497, 0)))
        o.append(slab("king", m["frame"], (0, y, 1.9), (0.3, 0.3, 3.8), seg=1, bevel=0.04))
    o.append(slab("purlin", m["frame"], (0, 0, 3.8), (0.3, 13, 0.3), seg=1.5, bevel=0.04))
    return build("beam_set", o, seed=20, ao=False)


def hay_loft(m):   # a 6x4 m platform on posts with hay on top, deck 3 m up
    o = [slab("deck", m["oak"], (0, 0, 3.0), (6, 4, 0.2), seg=0.6, bevel=0.03)]
    for x in (-2.8, 2.8):
        for y in (-1.8, 1.8):
            o.append(slab("post", m["frame"], (x, y, 1.45), (0.3, 0.3, 2.9), seg=1, bevel=0.04))
    o.append(slab("rail", m["frame"], (0, 1.95, 3.6), (6, 0.12, 0.12), seg=1.5, bevel=0.0))
    for i in range(7):
        x, y = -2.3 + (i % 4) * 1.5, -1.0 + (i // 4) * 1.4
        o.append(rounded_box("bale", m["straw"], (x, y, 3.45), (1.2, 0.7, 0.6), bevel=0.25, subdiv=0, lumps=0.03, seed=i))
    o.append(blob("loose", m["straw"], (1.6, 1.2, 3.3), (1.2, 0.8, 0.4), lumps=0.05, subdiv=0, segments=10))
    return build("hay_loft", o, seed=21)


def ladder(m):
    o = [slab("rail", m["oak"], (s * 0.25, 0, 1.6), (0.08, 0.08, 3.2), seg=1, bevel=0.01) for s in (-1, 1)]
    for i in range(9):
        o.append(slab("rung", m["oak"], (0, 0, 0.3 + i * 0.35), (0.5, 0.06, 0.06), seg=1, bevel=0.0))
    return build("ladder", o, seed=22, sag=0.02)


def lantern(m):
    o = [cylinder("base", m["iron"], (0, 0, 0.03), 0.13, 0.06, axis="Z", subdiv=0, segments=10),
         cylinder("glass", m["glass"], (0, 0, 0.2), 0.1, 0.28, axis="Z", subdiv=0, segments=10),
         cone("top", m["iron"], (0, 0, 0.4), 0.14, 0.04, 0.14, subdiv=0),
         capsule("handle", m["iron"], (-0.08, 0, 0.48), (0.08, 0, 0.48), 0.015, subdiv=0)]
    for a in range(3):
        x, y = math.cos(a * 2.1) * 0.11, math.sin(a * 2.1) * 0.11
        o.append(slab("strut", m["iron"], (x, y, 0.2), (0.02, 0.02, 0.3), seg=1, bevel=0.0))
    return build("lantern", o, anchors={"light": (0, 0, 0.2)}, seed=23, sag=0.0, lumps=0.005)


def tool_rack(m):   # a board on the wall with tools hanging
    o = [slab("board", m["oak"], (0, 0, 1.4), (2.4, 0.1, 1.2), seg=0.6, bevel=0.02)]
    o.append(capsule("rake", m["light_wood"], (-0.9, 0.12, 0.3), (-0.9, 0.12, 1.9), 0.03, subdiv=0))
    o.append(slab("rakehead", m["iron"], (-0.9, 0.14, 0.3), (0.5, 0.06, 0.08), seg=1, bevel=0.0))
    o.append(capsule("spade", m["light_wood"], (-0.3, 0.12, 0.6), (-0.3, 0.12, 1.9), 0.03, subdiv=0))
    o.append(slab("blade", m["galv"], (-0.3, 0.13, 0.45), (0.25, 0.04, 0.35), seg=1, bevel=0.03))
    o.append(blob("coil", m["rope"], (0.4, 0.18, 1.5), (0.3, 0.08, 0.3), lumps=0.02, subdiv=0, segments=10))
    o.append(slab("saw", m["galv"], (0.95, 0.13, 1.3), (0.6, 0.02, 0.2), seg=1, bevel=0.0))
    return build("tool_rack", o, seed=24)


def wheel_parts(m, name, r, w, spokes=0, rim=None, tyre=True):
    rim = rim or m["iron"]
    o = []
    if tyre:
        o.append(cylinder(name + "_tyre", m["rubber"], (0, 0, 0), r, w, axis="X", subdiv=0, segments=18, bevel=0.35))
        o.append(cylinder(name + "_hub", rim, (0, 0, 0), r * 0.55, w * 1.08, axis="X", subdiv=0, segments=12, bevel=0.2))
    else:
        o.append(cylinder(name + "_rim", rim, (0, 0, 0), r, w, axis="X", subdiv=0, segments=18, bevel=0.2))
    for i in range(spokes):
        a = i * math.pi * 2 / spokes
        o.append(slab(name + "_spoke", rim, (w * 0.4, 0, 0), (0.05, 0.06, r * 1.8), seg=2, bevel=0.0, rot=(a, 0, 0)))
    return o


def cart_wheel(m):   # an old wooden wheel leaning on a wall
    o = wheel_parts(m, "cw", 0.6, 0.1, spokes=8, rim=m["oak"], tyre=False)
    o.append(cylinder("cwhub", m["frame"], (0, 0, 0), 0.12, 0.2, axis="X", subdiv=0, segments=10))
    put(o, (0, 0, 0.6))
    for p in o:
        p.matrix_basis = Matrix.Rotation(0.25, 4, "Y") @ p.matrix_basis
    return build("cart_wheel", o, seed=25)


def sacks(m):
    o = []
    for i, (x, y, z, r) in enumerate([(-0.4, 0, 0.35, 0), (0.4, 0.05, 0.35, 0.3), (0, 0, 0.95, 1.4), (0.1, 0.6, 0.35, 0.8)]):
        o.append(blob("sack", m["hessian"], (x, y, z), (0.38, 0.3, 0.38), rot=(0, 0, r), lumps=0.04, subdiv=0, seed=i, segments=12))
        o.append(blob("tie", m["rope"], (x, y, z + 0.36), (0.1, 0.1, 0.08), lumps=0.0, subdiv=0, segments=6))
    return build("sacks", o, seed=26)


def stall2(m):   # a cattle stall: low wooden walls, gate, manger, straw
    o = []
    for s in (-1, 1):
        o.append(slab("side", m["oak"], (s * 1.6, 0, 0.7), (0.12, 3.4, 1.4), seg=0.5, bevel=0.03))
    o.append(slab("back", m["oak"], (0, -1.7, 0.7), (3.2, 0.12, 1.4), seg=0.5, bevel=0.03))
    for x in (-1.0, 1.0):
        o.append(slab("gate", m["white_wood"], (x * 0.75, 1.7, 0.6), (1.4, 0.08, 1.1), seg=0.5, bevel=0.02))
    o.append(slab("manger", m["frame"], (0, -1.45, 0.9), (2.0, 0.4, 0.35), seg=0.5, bevel=0.03))
    o.append(blob("hayin", m["straw"], (0, -1.45, 1.1), (0.9, 0.2, 0.2), lumps=0.04, subdiv=0, segments=10))
    o.append(slab("bedding", m["straw"], (0, 0, 0.05), (3.0, 3.2, 0.1), seg=0.5, bevel=0.03))
    return build("stall2", o, seed=27)


# --- vehicles (each wheel a separate child named wheels_* so the game can turn it) -------------------

def _wheels(m, spots):
    kids = {}
    for name, (x, y, r, w) in spots.items():
        parts = wheel_parts(m, name, r, w)
        put(parts, (x, y, r))
        kids["wheels_" + name] = ((x, y, r), parts)
    return kids


def tractor2(m):
    g, red = m["green_metal"], m["red_metal"]
    o = [slab("bonnet", g, (0, 1.2, 1.2), (1.1, 2.2, 0.9), seg=0.5, bevel=0.18),
         slab("grille", m["iron"], (0, 2.32, 1.15), (0.9, 0.06, 0.7), seg=1, bevel=0.02),
         slab("chassis", m["iron"], (0, 0.4, 0.7), (1.0, 3.4, 0.3), seg=0.6, bevel=0.05),
         slab("seatbase", g, (0, -0.6, 1.2), (1.2, 0.9, 0.5), seg=0.5, bevel=0.1),
         blob("seat", m["rubber"], (0, -0.75, 1.55), (0.3, 0.3, 0.12), lumps=0.0, subdiv=0, segments=10),
         capsule("column", m["iron"], (0, 0.1, 1.3), (0, -0.2, 1.9), 0.04, subdiv=0),
         cylinder("steer", m["rubber"], (0, -0.24, 1.92), 0.22, 0.04, axis="Z", subdiv=0, segments=12, bevel=0.4),
         cylinder("exhaust", m["iron"], (0.35, 1.6, 2.0), 0.07, 1.0, axis="Z", subdiv=0, segments=8)]
    for s in (-1, 1):
        o.append(slab("mudguard", g, (s * 0.95, -0.8, 1.55), (0.5, 1.4, 0.1), seg=0.5, bevel=0.03))
        o.append(blob("lamp", m["fl_yellow"], (s * 0.35, 2.33, 1.45), (0.1, 0.05, 0.1), lumps=0.0, subdiv=0, segments=8))
    kids = _wheels(m, {"rl": (-0.95, -0.8, 0.75, 0.45), "rr": (0.95, -0.8, 0.75, 0.45),
                       "fl": (-0.75, 1.6, 0.42, 0.28), "fr": (0.75, 1.6, 0.42, 0.28)})
    for k in kids.values():
        for p in k[1]:
            if p.name.endswith("_hub") or "_hub" in p.name:
                p.data.materials[0] = red
    return build("tractor2", o, children=kids, seed=30, sag=0.008)


def farm_truck(m):   # a boxy little farm truck of our own design: round lamps, flat bed
    t = m["truck"]
    o = [slab("chassis", m["iron"], (0, 0, 0.55), (1.6, 4.2, 0.25), seg=0.7, bevel=0.05),
         slab("bonnet", t, (0, 1.4, 1.0), (1.6, 1.3, 0.7), seg=0.5, bevel=0.15),
         slab("cab", t, (0, 0.25, 1.4), (1.6, 1.1, 1.5), seg=0.5, bevel=0.15),
         slab("windscreen", m["glass"], (0, 0.82, 1.75), (1.4, 0.06, 0.6), seg=1, bevel=0.02),
         slab("bed", m["oak"], (0, -1.2, 0.85), (1.7, 2.0, 0.12), seg=0.5, bevel=0.03),
         slab("grille", m["iron"], (0, 2.06, 1.0), (1.1, 0.06, 0.5), seg=1, bevel=0.02),
         slab("bumper", m["iron"], (0, 2.15, 0.6), (1.8, 0.12, 0.15), seg=1, bevel=0.03)]
    for s in (-1, 1):
        o.append(slab("bedside", m["oak"], (s * 0.82, -1.2, 1.1), (0.08, 2.0, 0.45), seg=0.5, bevel=0.02))
        o.append(blob("headlamp", m["fl_white"], (s * 0.6, 2.08, 1.15), (0.13, 0.06, 0.13), lumps=0.0, subdiv=0, segments=10))
        o.append(slab("sidewin", m["glass"], (s * 0.81, 0.25, 1.75), (0.06, 0.8, 0.5), seg=1, bevel=0.01))
        o.append(slab("wing", t, (s * 0.85, 1.4, 0.75), (0.3, 1.0, 0.2), seg=0.5, bevel=0.06))
    o.append(blob("sack1", m["hessian"], (0.3, -1.4, 1.15), (0.3, 0.25, 0.25), lumps=0.03, subdiv=0, segments=10))
    o.append(cylinder("churn1", m["galv"], (-0.35, -1.6, 1.25), 0.2, 0.7, axis="Z", subdiv=0, segments=12))
    kids = _wheels(m, {"fl": (-0.8, 1.4, 0.42, 0.25), "fr": (0.8, 1.4, 0.42, 0.25),
                       "rl": (-0.8, -1.3, 0.42, 0.25), "rr": (0.8, -1.3, 0.42, 0.25)})
    return build("farm_truck", o, children=kids, seed=31, sag=0.01)


def trailer(m):
    o = [slab("bed", m["oak"], (0, 0, 0.9), (1.9, 3.2, 0.15), seg=0.5, bevel=0.03),
         slab("hitch", m["iron"], (0, 2.1, 0.7), (0.12, 1.2, 0.12), seg=0.5, bevel=0.0)]
    for s in (-1, 1):
        o.append(slab("side", m["oak"], (s * 0.92, 0, 1.25), (0.08, 3.2, 0.6), seg=0.5, bevel=0.02))
    o.append(slab("tail", m["oak"], (0, -1.58, 1.25), (1.9, 0.08, 0.6), seg=0.5, bevel=0.02))
    for i in range(3):
        o.append(rounded_box("bale", m["straw"], (-0.4 + i * 0.4, -0.5 + i * 0.5, 1.35), (1.0, 0.6, 0.55), bevel=0.25, subdiv=0, lumps=0.03, seed=i))
    kids = _wheels(m, {"l": (-1.05, 0, 0.5, 0.25), "r": (1.05, 0, 0.5, 0.25)})
    return build("trailer", o, children=kids, seed=32)


def bicycle(m):   # leaning on its stand, with a basket
    f = m["red_metal"]
    o = [capsule("top", f, (0, -0.35, 0.85), (0, 0.35, 0.85), 0.025, subdiv=0),
         capsule("down", f, (0, 0.35, 0.85), (0, 0.0, 0.35), 0.025, subdiv=0),
         capsule("seatpost", f, (0, -0.35, 0.85), (0, -0.05, 0.35), 0.025, subdiv=0),
         capsule("fork", f, (0, 0.38, 0.95), (0, 0.5, 0.35), 0.02, subdiv=0),
         blob("saddle", m["rubber"], (0, -0.38, 0.95), (0.06, 0.12, 0.03), lumps=0.0, subdiv=0, segments=8),
         capsule("bars", m["iron"], (-0.25, 0.36, 1.0), (0.25, 0.36, 1.0), 0.02, subdiv=0),
         slab("basket", m["straw"], (0, 0.55, 0.95), (0.35, 0.28, 0.22), seg=0.5, bevel=0.03)]
    for y in (-0.5, 0.5):
        o.append(cylinder("wheel", m["rubber"], (0, y, 0.35), 0.33, 0.04, axis="X", subdiv=0, segments=16, bevel=0.3))
        o.append(cylinder("rim", m["galv"], (0, y, 0.35), 0.29, 0.03, axis="X", subdiv=0, segments=16, bevel=0.1))
    return build("bicycle", o, seed=33, sag=0.0, lumps=0.005)


def wheelbarrow(m):
    o = [slab("tray", m["green_metal"], (0, 0.1, 0.55), (0.65, 0.95, 0.35), seg=0.4, bevel=0.1),
         blob("load", m["muck"], (0, 0.1, 0.72), (0.28, 0.4, 0.12), lumps=0.03, subdiv=0, segments=10)]
    for s in (-1, 1):
        o.append(capsule("handle", m["light_wood"], (s * 0.22, 0.4, 0.35), (s * 0.28, -0.9, 0.6), 0.03, subdiv=0))
        o.append(capsule("leg", m["iron"], (s * 0.22, -0.3, 0.4), (s * 0.22, -0.35, 0.0), 0.02, subdiv=0))
    o += put(wheel_parts(m, "wb", 0.2, 0.08), (0, 0.65, 0.2))
    return build("wheelbarrow", o, seed=34)


def milk_float(m):   # a little electric milk van with crates of bottles
    w = m["float_white"]
    o = [slab("chassis", m["iron"], (0, 0, 0.45), (1.4, 3.2, 0.2), seg=0.7, bevel=0.04),
         slab("cab", w, (0, 1.0, 1.2), (1.4, 1.1, 1.5), seg=0.5, bevel=0.15),
         slab("stripe", m["red_metal"], (0, 1.0, 0.75), (1.44, 1.14, 0.18), seg=0.5, bevel=0.05),
         slab("windscreen", m["glass"], (0, 1.57, 1.55), (1.2, 0.05, 0.55), seg=1, bevel=0.02),
         slab("roof", w, (0, -0.2, 2.0), (1.5, 3.3, 0.1), seg=0.7, bevel=0.04),
         slab("deck", m["galv"], (0, -0.6, 0.6), (1.4, 2.0, 0.1), seg=0.7, bevel=0.02)]
    for x in (-0.68, 0.68):
        for y in (-1.6, 0.3):
            o.append(slab("pillar", w, (x, y, 1.3), (0.06, 0.06, 1.4), seg=1, bevel=0.0))
    for i in range(4):
        x, y = -0.32 + (i % 2) * 0.64, -1.1 + (i // 2) * 0.7
        o.append(slab("crate", m["red_metal"], (x, y, 0.85), (0.55, 0.55, 0.4), seg=0.5, bevel=0.03))
        for j in range(4):
            o.append(cylinder("bottle", m["fl_white"], (x - 0.12 + (j % 2) * 0.24, y - 0.12 + (j // 2) * 0.24, 1.15), 0.05, 0.22,
                              axis="Z", subdiv=0, segments=6, bevel=0.3))
    kids = _wheels(m, {"fl": (-0.7, 1.0, 0.3, 0.18), "fr": (0.7, 1.0, 0.3, 0.18),
                       "rl": (-0.7, -1.0, 0.3, 0.18), "rr": (0.7, -1.0, 0.3, 0.18)})
    return build("milk_float", o, children=kids, seed=35, sag=0.006)


# --- clutter -------------------------------------------------------------------------------

def churn(m):
    o = [cylinder("body", m["galv"], (0, 0, 0.35), 0.2, 0.7, axis="Z", subdiv=0, segments=12, bevel=0.15),
         cone("shoulder", m["galv"], (0, 0, 0.78), 0.2, 0.1, 0.18, subdiv=0),
         cylinder("lid", m["galv"], (0, 0, 0.9), 0.12, 0.08, axis="Z", subdiv=0, segments=10, bevel=0.3)]
    for s in (-1, 1):
        o.append(capsule("handle", m["iron"], (s * 0.2, -0.06, 0.65), (s * 0.2, 0.06, 0.65), 0.02, subdiv=0))
    return build("churn", o, seed=40, lumps=0.006)


def bucket(m):
    o = [cone("pail", m["galv"], (0, 0, 0.18), 0.13, 0.17, 0.36, subdiv=0),
         capsule("bail", m["iron"], (-0.17, 0, 0.36), (0.17, 0, 0.36), 0.01, subdiv=0),
         cylinder("water", m["glass"], (0, 0, 0.32), 0.15, 0.02, axis="Z", subdiv=0, segments=10)]
    return build("bucket", o, seed=41, lumps=0.005)


def sack(m):
    o = [blob("sack", m["hessian"], (0, 0, 0.38), (0.3, 0.24, 0.4), lumps=0.04, subdiv=0, segments=12),
         blob("neck", m["hessian"], (0, 0, 0.82), (0.1, 0.1, 0.1), lumps=0.0, subdiv=0, segments=8),
         blob("tie", m["rope"], (0, 0, 0.76), (0.11, 0.11, 0.03), lumps=0.0, subdiv=0, segments=8)]
    return build("sack", o, seed=42)


def crate2(m):
    o = [slab("box", m["light_wood"], (0, 0, 0.3), (0.7, 0.5, 0.55), seg=0.3, bevel=0.03)]
    for s in (-1, 1):
        o.append(slab("cleat", m["oak"], (s * 0.36, 0, 0.3), (0.04, 0.5, 0.55), seg=1, bevel=0.01))
    for j in range(5):
        o.append(blob("apple", m["fl_red"] if j % 2 else m["leaf2"], (-0.24 + j * 0.12, (j % 2) * 0.1 - 0.05, 0.6),
                      (0.07, 0.07, 0.07), lumps=0.0, subdiv=0, segments=7))
    return build("crate2", o, seed=43)


def barrel(m):
    o = [cylinder("staves", m["oak"], (0, 0, 0.45), 0.33, 0.9, axis="Z", subdiv=0, segments=14, bevel=0.1),
         blob("bulge", m["oak"], (0, 0, 0.45), (0.36, 0.36, 0.38), lumps=0.0, subdiv=0, segments=14)]
    for z in (0.12, 0.45, 0.78):
        o.append(cylinder("hoop", m["iron"], (0, 0, z), 0.35 if z != 0.45 else 0.37, 0.05, axis="Z", subdiv=0, segments=14, bevel=0.2))
    return build("barrel", o, seed=44)


def watering_can(m):
    o = [cylinder("can", m["green_metal"], (0, 0, 0.17), 0.13, 0.32, axis="Z", subdiv=0, segments=12, bevel=0.2),
         capsule("spout", m["green_metal"], (0, 0.1, 0.12), (0, 0.38, 0.32), 0.025, subdiv=0),
         cone("rose", m["green_metal"], (0, 0.4, 0.34), 0.03, 0.06, 0.05, rot=(-1.0, 0, 0), subdiv=0),
         capsule("handle", m["green_metal"], (0, -0.08, 0.34), (0, 0.06, 0.38), 0.02, subdiv=0)]
    return build("watering_can", o, seed=45, lumps=0.005)


def pitchfork(m):   # leaning, about 1.5 m
    o = [capsule("shaft", m["light_wood"], (0, 0, 0.35), (0, 0, 1.5), 0.025, subdiv=0),
         slab("yoke", m["iron"], (0, 0, 0.33), (0.25, 0.03, 0.04), seg=1, bevel=0.0)]
    for x in (-0.1, 0.0, 0.1):
        o.append(capsule("tine", m["iron"], (x, 0, 0.33), (x, 0.02, 0.02), 0.012, subdiv=0))
    put(o, (0, 0, 0))
    for p in o:
        p.matrix_basis = Matrix.Rotation(0.25, 4, "X") @ p.matrix_basis
    return build("pitchfork", o, seed=46, sag=0.0, lumps=0.004)


def oil_drum(m):
    o = [cylinder("drum", m["red_metal"], (0, 0, 0.45), 0.3, 0.9, axis="Z", subdiv=0, segments=14, bevel=0.08)]
    for z in (0.3, 0.6):
        o.append(cylinder("rib", m["red_metal"], (0, 0, z), 0.31, 0.03, axis="Z", subdiv=0, segments=14, bevel=0.2))
    o.append(cylinder("cap", m["iron"], (0.15, 0, 0.91), 0.04, 0.03, axis="Z", subdiv=0, segments=8))
    return build("oil_drum", o, seed=47, lumps=0.008)


def tyre(m):
    o = [cylinder("tyre", m["rubber"], (0, 0, 0.15), 0.45, 0.3, axis="Z", subdiv=0, segments=18, bevel=0.45),
         cylinder("hole", m["black"], (0, 0, 0.16), 0.25, 0.31, axis="Z", subdiv=0, segments=14, bevel=0.1),
         blob("flowers", m["leaf"], (0, 0, 0.3), (0.24, 0.24, 0.1), lumps=0.0, subdiv=0, segments=8)]
    for i in range(4):
        o.append(blob("bloom", m[["fl_red", "fl_yellow", "fl_pink", "fl_white"][i]], (math.cos(i * 1.6) * 0.12, math.sin(i * 1.6) * 0.12, 0.38),
                      (0.06, 0.06, 0.05), lumps=0.0, subdiv=0, segments=6))
    return build("tyre", o, seed=48)


def gas_bottle(m):
    o = [cylinder("bottle", m["red_metal"], (0, 0, 0.4), 0.16, 0.7, axis="Z", subdiv=0, segments=12, bevel=0.4),
         cylinder("valve", m["brass"], (0, 0, 0.82), 0.04, 0.1, axis="Z", subdiv=0, segments=8),
         cylinder("collar", m["red_metal"], (0, 0, 0.8), 0.1, 0.12, axis="Z", subdiv=0, segments=10, bevel=0.1)]
    return build("gas_bottle", o, seed=49, lumps=0.006)


def signpost(m):   # a finger post with three arms
    o = [slab("post", m["white_wood"], (0, 0, 1.3), (0.14, 0.14, 2.6), seg=1, bevel=0.02),
         blob("finial", m["white_wood"], (0, 0, 2.65), (0.1, 0.1, 0.1), lumps=0.0, subdiv=0, segments=8)]
    for i, (z, yaw) in enumerate([(2.3, 0.3), (2.0, 2.2), (1.7, -1.4)]):
        arm = [slab("arm", m["white_wood"], (0.55, 0, z), (1.0, 0.06, 0.2), seg=1, bevel=0.02),
               slab("text", m["black"], (0.55, 0.035, z), (0.7, 0.01, 0.06), seg=1, bevel=0.0)]
        o += put(arm, (0, 0, 0), yaw)
    return build("signpost", o, seed=50)


def letterbox(m):   # a round red post box (our own shape)
    o = [cylinder("pillar", m["red_metal"], (0, 0, 0.65), 0.25, 1.3, axis="Z", subdiv=0, segments=14, bevel=0.1),
         blob("cap", m["red_metal"], (0, 0, 1.3), (0.28, 0.28, 0.16), lumps=0.0, subdiv=0, segments=12),
         slab("slot", m["black"], (0, 0.24, 1.05), (0.25, 0.04, 0.04), seg=1, bevel=0.0),
         slab("plate", m["fl_white"], (0, 0.245, 0.85), (0.18, 0.02, 0.12), seg=1, bevel=0.0),
         cylinder("plinth", m["black"], (0, 0, 0.05), 0.3, 0.1, axis="Z", subdiv=0, segments=14)]
    return build("letterbox", o, seed=51, lumps=0.006)


def scarecrow(m):
    o = [slab("pole", m["oak"], (0, 0, 1.05), (0.09, 0.09, 2.1), seg=1, bevel=0.0),
         slab("arms", m["oak"], (0, 0, 1.55), (1.6, 0.07, 0.07), seg=1, bevel=0.0),
         blob("body", m["shirt"], (0, 0, 1.3), (0.32, 0.2, 0.42), lumps=0.04, subdiv=0, segments=10),
         blob("trousers", m["denim"], (0, 0, 0.8), (0.28, 0.18, 0.25), lumps=0.03, subdiv=0, segments=10),
         blob("head", m["hessian"], (0, 0, 1.95), (0.2, 0.18, 0.22), lumps=0.03, subdiv=0, segments=10),
         cylinder("brim", m["hat"], (0, 0, 2.12), 0.34, 0.04, axis="Z", subdiv=0, segments=14, bevel=0.3),
         cone("crown", m["hat"], (0, 0, 2.22), 0.18, 0.13, 0.18, subdiv=0)]
    for s in (-1, 1):
        o.append(blob("sleeve", m["shirt"], (s * 0.55, 0, 1.55), (0.28, 0.11, 0.11), lumps=0.03, subdiv=0, segments=8))
        o.append(blob("straw", m["straw"], (s * 0.86, 0, 1.53), (0.1, 0.06, 0.08), lumps=0.03, subdiv=0, segments=6))
        o.append(blob("eye", m["black"], (s * 0.07, 0.17, 1.98), (0.03, 0.02, 0.03), lumps=0.0, subdiv=0, segments=6))
    o.append(blob("patch", m["fl_yellow"], (0.12, 0.19, 1.2), (0.08, 0.02, 0.08), lumps=0.0, subdiv=0, segments=6))
    return build("scarecrow", o, seed=52, sag=0.02)


def gate2(m):   # a five-bar field gate, 3.6 m
    o = [slab("hpost", m["oak"], (-1.85, 0, 0.7), (0.2, 0.2, 1.4), seg=1, bevel=0.03),
         slab("spost", m["oak"], (1.85, 0, 0.7), (0.2, 0.2, 1.4), seg=1, bevel=0.03)]
    for i in range(5):
        o.append(slab("bar", m["light_wood"], (0, 0, 0.25 + i * 0.25), (3.5, 0.06, 0.1), seg=1, bevel=0.01))
    o.append(slab("brace", m["light_wood"], (0, 0, 0.75), (3.6, 0.06, 0.1), seg=1, bevel=0.01, rot=(0, -0.28, 0)))
    return build("gate2", o, seed=53, sag=0.015)


def wall_stone(m):   # a 4 m dry-stone wall segment: piled stones, a row of coping stones
    rnd = clay.seeded(54)
    o = [slab("core", m["dark_stone"], (0, 0, 0.45), (4.0, 0.55, 0.9), seg=0.8, bevel=0.1)]
    for i in range(9):
        o.append(blob("cope", m["grey"], (-1.8 + i * 0.45, 0, 0.98), (0.12, 0.3, 0.18), rot=(0, rnd.uniform(-0.3, 0.3), 0),
                      lumps=0.02, subdiv=0, seed=i, segments=8))
    return build("wall_stone", o, seed=54, sag=0.02, lumps=0.05)


def hedge(m):   # a 4 m clipped hedge
    rnd = clay.seeded(55)
    o = [slab("core", m["leaf"], (0, 0, 0.7), (4.0, 1.0, 1.4), seg=0.5, bevel=0.3)]
    for i in range(10):
        o.append(blob("bump", m[rnd.choice(["leaf", "leaf2"])], (rnd.uniform(-1.8, 1.8), rnd.choice([-0.45, 0.45]), rnd.uniform(0.3, 1.3)),
                      (0.3, 0.2, 0.25), lumps=0.0, subdiv=0, segments=7))
    return build("hedge", o, seed=55, sag=0.02, lumps=0.08)


def bunting(m):   # an 8 m string of flags between two poles, sagging in the middle
    o = []
    for x in (-4.0, 4.0):
        o.append(capsule("pole", m["white_wood"], (x, 0, 0), (x, 0, 3.0), 0.05, subdiv=0))
    cols = ["flag_red", "flag_yellow", "fl_blue", "flag_green", "flag_white"]
    for i in range(16):
        x = -3.75 + i * 0.5
        z = 2.85 - 0.6 * (1 - (x / 4.0) ** 2)
        o.append(prism("flag", m[cols[i % 5]], (x, 0, z), 0.32, 0.02, -0.38))
    for i in range(16):
        x0, x1 = -4.0 + i * 0.5, -3.5 + i * 0.5
        z0, z1 = 2.9 - 0.6 * (1 - (x0 / 4) ** 2), 2.9 - 0.6 * (1 - (x1 / 4) ** 2)
        o.append(slab("string", m["rope"], ((x0 + x1) / 2, 0, (z0 + z1) / 2), (0.52, 0.02, 0.02), seg=1, bevel=0.0,
                      rot=(0, -math.atan2(z1 - z0, x1 - x0), 0)))
    return build("bunting", o, seed=56, sag=0.0, lumps=0.0, ao=False)


def notice_board(m):
    o = [slab("board", m["sign"], (0, 0, 1.4), (1.4, 0.1, 0.9), seg=0.5, bevel=0.03),
         slab("roof", m["slate"], (0, 0, 1.95), (1.6, 0.4, 0.06), seg=0.5, bevel=0.01)]
    for x in (-0.65, 0.65):
        o.append(slab("leg", m["oak"], (x, 0, 0.9), (0.1, 0.1, 1.9), seg=1, bevel=0.01))
    for i, c in enumerate(["flag_white", "flag_yellow", "fl_pink", "flag_white"]):
        o.append(slab("poster", m[c], (-0.4 + i * 0.27, 0.06, 1.4 + (i % 2) * 0.12), (0.22, 0.01, 0.3), seg=1, bevel=0.0))
    return build("notice_board", o, seed=57)


def band_stand(m):   # an eight-sided bandstand with a green roof, 5 m across
    o = [cylinder("plinth", m["stone"], (0, 0, 0.4), 2.6, 0.8, axis="Z", subdiv=0, segments=8, bevel=0.05),
         cone("roof", m["green_metal"], (0, 0, 4.2), 3.0, 0.2, 1.6, subdiv=0),
         blob("finial", m["gold"], (0, 0, 5.1), (0.15, 0.15, 0.25), lumps=0.0, subdiv=0, segments=8)]
    for i in range(8):
        a = i * math.pi / 4
        x, y = math.cos(a) * 2.3, math.sin(a) * 2.3
        o.append(capsule("column", m["white_wood"], (x, y, 0.8), (x, y, 3.4), 0.08, subdiv=0))
        if i != 2:
            o.append(slab("rail", m["white_wood"], (x * 0.96, y * 0.96, 1.35), (1.75, 0.06, 0.08), seg=1, bevel=0.0, rot=(0, 0, a + math.pi / 2)))
    for i in range(4):
        o.append(slab("step", m["grey"], (0, 2.8 + i * 0.3, 0.6 - i * 0.2), (1.4, 0.35, 0.2), seg=1, bevel=0.02))
    return build("band_stand", o, seed=58)


def hay_stand(m):   # a grandstand of straw bales, 8 m long, three tiers facing +y
    rnd = clay.seeded(59)
    o = []
    for tier in range(3):
        for i in range(7):
            o.append(rounded_box("bale", m["straw"], (-3.4 + i * 1.13 + rnd.uniform(-0.05, 0.05), -tier * 0.75, 0.3 + tier * 0.55),
                                 (1.1, 0.7, 0.55), bevel=0.25, subdiv=0, lumps=0.03, seed=tier * 7 + i))
    return build("hay_stand", o, seed=59, sag=0.01)


def jetty(m):   # 6 m of planks on posts over the pond, 1.6 m wide
    o = []
    for i in range(14):
        o.append(slab("plank", m["oak"], (0, i * 0.43, 0.5), (1.6, 0.38, 0.06), seg=1, bevel=0.01, rot=(0, (i % 3 - 1) * 0.02, 0)))
    for y in (0.2, 3.0, 5.8):
        for s in (-1, 1):
            o.append(cylinder("post", m["frame"], (s * 0.75, y, 0.2), 0.08, 1.4, axis="Z", subdiv=0, segments=8))
    o.append(blob("coil", m["rope"], (0.5, 5.4, 0.6), (0.18, 0.18, 0.05), lumps=0.0, subdiv=0, segments=8))
    return build("jetty", o, seed=60, sag=0.012)


def rowing_boat(m):
    o = [blob("hull", m["door_blue"], (0, 0, 0.25), (0.65, 1.7, 0.35), lumps=0.0, subdiv=0, segments=14),
         blob("inside", m["oak"], (0, 0, 0.42), (0.55, 1.55, 0.2), lumps=0.0, subdiv=0, segments=14),
         slab("seat", m["light_wood"], (0, 0.1, 0.48), (1.1, 0.25, 0.05), seg=1, bevel=0.01)]
    for s in (-1, 1):
        o.append(capsule("oar", m["light_wood"], (s * 0.5, -0.6, 0.5), (s * 0.3, 1.0, 0.5), 0.03, subdiv=0))
    return build("rowing_boat", o, seed=61)


def water_mill(m):   # a small stone mill house with a big wheel on its side
    o = walls(m, 5, 5, 4.5, m["stone"])
    o += gable_roof(5, 5, 4.5, 2.2, m["slate"], m["stone"], overhang=0.35)
    o += put(door(m, m["oak"]), (0, 2.5, 0))
    o += put(window(m, 0.8, 0.9), (0, 2.5, 3.1))
    o.append(slab("race", m["oak"], (3.6, -0.5, 4.2), (0.8, 4.0, 0.3), seg=0.5, bevel=0.02))
    o.append(capsule("axle", m["iron"], (2.4, 0, 2.2), (3.3, 0, 2.2), 0.1, subdiv=0))
    wheel = [cylinder("hub", m["iron"], (3.5, 0, 2.2), 0.3, 0.5, axis="X", subdiv=0, segments=10)]
    for x in (3.25, 3.75):
        wheel.append(cylinder("rimw", m["oak"], (x, 0, 2.2), 2.0, 0.12, axis="X", subdiv=0, segments=24, bevel=0.1))
    for i in range(12):
        a = i * math.pi / 6
        wheel.append(slab("paddle", m["light_wood"], (3.5, math.cos(a) * 1.75, 2.2 + math.sin(a) * 1.75), (0.6, 0.06, 0.5),
                          seg=1, bevel=0.0, rot=(a, 0, 0)))
        wheel.append(slab("spoke", m["oak"], (3.5, math.cos(a) * 0.9, 2.2 + math.sin(a) * 0.9), (0.08, 0.06, 1.6),
                          seg=1, bevel=0.0, rot=(a + math.pi / 2, 0, 0)))
    return build("water_mill", o, children={"wheel": ((3.5, 0, 2.2), wheel)}, seed=62)


def trough(m):
    o = [slab("trough", m["grey"], (0, 0, 0.3), (2.0, 0.6, 0.6), seg=0.5, bevel=0.06),
         slab("water", m["glass"], (0, 0, 0.55), (1.8, 0.45, 0.04), seg=1, bevel=0.0)]
    return build("trough", o, seed=63, sag=0.02)


def muck_heap(m):
    rnd = clay.seeded(64)
    o = [blob("heap", m["muck"], (0, 0, 0.2), (1.6, 1.3, 0.75), lumps=0.08, subdiv=0, segments=14)]
    for i in range(8):
        x, y = rnd.uniform(-0.9, 0.9), rnd.uniform(-0.7, 0.7)
        z = 0.2 + 0.75 * math.sqrt(max(0.0, 1 - (x / 1.6) ** 2 - (y / 1.3) ** 2)) + 0.02
        o.append(blob("straw", m["straw"], (x, y, z),
                      (0.2, 0.08, 0.04), rot=(0, 0, rnd.uniform(0, 3)), lumps=0.0, subdiv=0, segments=6))
    return build("muck_heap", o, seed=64, sag=0.02, lumps=0.06)


def lcap(name, mat, a, b, r, **kw):
    """A low-poly rounded rod (people and animals)."""
    return capsule(name, mat, a, b, r, subdiv=0, segments=8, rings=6, **{k: v for k, v in kw.items() if k != "subdiv"})


def lblob(name, mat, loc, scale, rot=(0, 0, 0), lumps=0.0, seed=0, segments=10, **kw):
    """A low-poly ball (people and animals): segments around, half as many rings."""
    return blob(name, mat, loc, scale, rot=rot, lumps=lumps, seed=seed, subdiv=0, segments=min(segments, 10),
                rings=max(4, min(segments, 10) // 2 + 1))


def tiny(name, mat, loc, scale, rot=(0, 0, 0)):
    """A ~30-triangle ball for plants."""
    return blob(name, mat, loc, scale, rot=rot, lumps=0.0, subdiv=0, segments=5, rings=4)


def pblob(name, mat, loc, scale, rot=(0, 0, 0), lumps=0.0, subdiv=0, segments=6, seed=0):
    """A small low-poly ball for plants."""
    return blob(name, mat, loc, scale, rot=rot, lumps=lumps, subdiv=0, segments=min(segments, 6), rings=4, seed=seed)


def stick(name, mat, a, b, r, r2=None):
    """A 3-sided stalk from a to b (plants)."""
    a, b = Vector(a), Vector(b)
    d = b - a
    c = cone(name, mat, (a + b) * 0.5, r, r if r2 is None else r2, d.length, subdiv=0, segments=3)
    c.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    return c


# --- people (original farm folk: round bodies, big hands, wellies) -----------------------------------

def _person(m, name, shirt, legs, hat=None, hair=None, seated=False, held_r=None, held_l=None, arms_up=False, seed=0, h=1.0):
    """Body is one mesh; arm_l, arm_r (pivot at the shoulder) and head (pivot at the neck) are children."""
    z_hip = 0.45 if seated else 0.85
    o = [lblob("torso", shirt, (0, 0, z_hip + 0.38), (0.27, 0.2, 0.42), lumps=0.03, subdiv=0, segments=12, seed=seed),
         lblob("belly", shirt, (0, 0.05, z_hip + 0.25), (0.28, 0.22, 0.3), lumps=0.02, subdiv=0, segments=10)]
    if legs == "skirt":
        o.append(cone("skirt", m["skirt"], (0, 0, z_hip - 0.05), 0.33, 0.24, 0.45, subdiv=0))
    for s in (-1, 1):
        x = s * 0.12
        if seated:
            o.append(lcap("thigh", m[legs] if legs in m else m["denim"], (x, 0, 0.5), (x, 0.42, 0.5), 0.09, subdiv=0))
            o.append(lcap("shin", m["wellies"], (x, 0.42, 0.5), (x, 0.48, 0.05), 0.08, subdiv=0))
        else:
            o.append(lcap("leg", m[legs] if legs in m else m["denim"], (x, 0, z_hip), (x, 0, 0.35), 0.1, subdiv=0))
            o.append(lcap("boot", m["wellies"], (x, 0, 0.38), (x, 0.03, 0.06), 0.09, subdiv=0))
            o.append(lblob("toe", m["wellies"], (x, 0.08, 0.06), (0.09, 0.13, 0.06), lumps=0.0, subdiv=0, segments=8))
    neck = (0, 0, z_hip + 0.8)
    head = [lblob("head", m["skin"], (0, 0, z_hip + 0.98), (0.17, 0.16, 0.19), lumps=0.02, subdiv=0, segments=12, seed=seed + 1),
            lblob("nose", m["nose"], (0, 0.16, z_hip + 0.96), (0.055, 0.06, 0.05), lumps=0.0, subdiv=0, segments=8)]
    for s in (-1, 1):
        head.append(lblob("eye", m["eye_w"], (s * 0.06, 0.13, z_hip + 1.03), (0.035, 0.025, 0.035), lumps=0.0, subdiv=0, segments=8))
        head.append(lblob("pupil", m["black"], (s * 0.06, 0.155, z_hip + 1.03), (0.016, 0.01, 0.018), lumps=0.0, subdiv=0, segments=6))
        head.append(lblob("ear", m["skin"], (s * 0.17, 0, z_hip + 0.98), (0.03, 0.04, 0.05), lumps=0.0, subdiv=0, segments=6))
    if hair:
        head.append(lblob("hair", m[hair], (0, -0.04, z_hip + 1.06), (0.18, 0.17, 0.14), lumps=0.03, subdiv=0, segments=10))
    if hat == "cap":
        head.append(lblob("capcrown", m["cap"], (0, 0, z_hip + 1.12), (0.18, 0.18, 0.07), lumps=0.0, subdiv=0, segments=10))
        head.append(lblob("peak", m["cap"], (0, 0.16, z_hip + 1.1), (0.13, 0.08, 0.02), lumps=0.0, subdiv=0, segments=8))
    elif hat == "straw":
        head.append(cylinder("brim", m["hat"], (0, 0, z_hip + 1.12), 0.32, 0.03, axis="Z", subdiv=0, segments=14, bevel=0.3))
        head.append(cone("crown", m["hat"], (0, 0, z_hip + 1.2), 0.17, 0.13, 0.16, subdiv=0))
    elif hat == "bobble":
        head.append(lblob("beanie", m["scarf"], (0, 0, z_hip + 1.1), (0.18, 0.18, 0.12), lumps=0.0, subdiv=0, segments=10))
        head.append(lblob("bobble", m["flag_white"], (0, 0, z_hip + 1.24), (0.05, 0.05, 0.05), lumps=0.0, subdiv=0, segments=6))
    elif hat == "scarf":
        head.append(lblob("headscarf", m["scarf"], (0, -0.02, z_hip + 1.06), (0.19, 0.18, 0.15), lumps=0.02, subdiv=0, segments=10))
    kids = {"head": (neck, head)}
    for s, nm, held in ((-1, "arm_l", held_l), (1, "arm_r", held_r)):
        sh = (s * 0.3, 0, z_hip + 0.68)
        if arms_up:
            hand = (s * 0.42, 0.05, z_hip + 1.2)
        elif seated:
            hand = (s * 0.22, 0.4, z_hip + 0.5)
        else:
            hand = (s * 0.36, 0.05, z_hip + 0.15)
        arm = [lcap("arm", shirt, sh, hand, 0.075, subdiv=0),
               lblob("hand", m["skin"], hand, (0.07, 0.07, 0.08), lumps=0.0, subdiv=0, segments=8)]
        if held is not None:
            arm += held(hand)
        kids[nm] = (sh, arm)
    for p in sum([k[1] for k in kids.values()], o):
        p.matrix_basis = Matrix.Scale(h, 4) @ p.matrix_basis
    kids = {k: (tuple(Vector(v[0]) * h), v[1]) for k, v in kids.items()}
    return build(name, o, children=kids, seed=seed, sag=0.0, lumps=0.012)


def _fork(m):
    def held(hand):
        x, y, z = hand
        return [lcap("fshaft", m["light_wood"], (x, y + 0.05, z - 0.5), (x, y + 0.05, z + 0.8), 0.022, subdiv=0),
                slab("fhead", m["iron"], (x, y + 0.05, z + 0.85), (0.2, 0.03, 0.2), seg=1, bevel=0.0)]
    return held


def _pail(m):
    def held(hand):
        x, y, z = hand
        return [cone("pail", m["galv"], (x, y, z - 0.22), 0.11, 0.14, 0.28, subdiv=0)]
    return held


def farmer_fork(m):
    return _person(m, "farmer_fork", m["shirt"], "cord", hat="cap", held_r=_fork(m), seed=70)


def farmer_bucket(m):
    return _person(m, "farmer_bucket", m["scarf"], "skirt", hat="scarf", held_l=_pail(m), seed=71)


def farmer_driver(m):
    return _person(m, "farmer_driver", m["denim"], "cord", hat="straw", seated=True, seed=72)


def person_a(m):
    return _person(m, "person_a", m["shirt"], "denim", hat="cap", seed=73)


def person_b(m):
    return _person(m, "person_b", m["shirt"], "skirt", hair="hair", seed=74, h=0.95)


def person_c(m):
    return _person(m, "person_c", m["shirt"], "cord", hat="bobble", seed=75, h=0.9)


def person_d(m):
    return _person(m, "person_d", m["shirt"], "denim", hair="grey_hair", seed=76, h=1.05)


# --- animals (each with a head child the game turns) -------------------------------------------------

def _eyes(m, x, y, z, gap, r=0.03):
    o = []
    for s in (-1, 1):
        o.append(lblob("eye", m["eye_w"], (x + s * gap, y, z), (r, r * 0.8, r), lumps=0.0, subdiv=0, segments=8))
        o.append(lblob("pupil", m["black"], (x + s * gap, y + r * 0.7, z), (r * 0.5, r * 0.3, r * 0.55), lumps=0.0, subdiv=0, segments=6))
    return o


def sheep(m):
    rnd = clay.seeded(80)
    o = [lblob("fleece", m["wool"], (0, 0, 0.75), (0.45, 0.65, 0.4), lumps=0.06, subdiv=0, segments=14, seed=80)]
    for _ in range(10):
        o.append(lblob("curl", m["wool"], (rnd.uniform(-0.35, 0.35), rnd.uniform(-0.5, 0.5), rnd.uniform(0.85, 1.1)),
                      (0.16, 0.16, 0.12), lumps=0.0, subdiv=0, segments=7))
    for x in (-0.2, 0.2):
        for y in (-0.4, 0.4):
            o.append(lcap("leg", m["face_dark"], (x, y, 0.45), (x, y, 0.0), 0.05, subdiv=0))
    head = [lblob("face", m["face_dark"], (0, 0.8, 0.95), (0.15, 0.22, 0.16), lumps=0.0, subdiv=0, segments=10),
            lblob("topknot", m["wool"], (0, 0.72, 1.1), (0.14, 0.12, 0.08), lumps=0.03, subdiv=0, segments=8)]
    head += _eyes(m, 0, 0.92, 1.02, 0.08)
    for s in (-1, 1):
        head.append(lblob("ear", m["face_dark"], (s * 0.17, 0.72, 1.0), (0.09, 0.04, 0.04), lumps=0.0, subdiv=0, segments=6))
    return build("sheep", o, children={"head": ((0, 0.6, 0.95), head)}, seed=80, sag=0.0)


def goose(m):
    o = [lblob("body", m["goose_w"], (0, 0, 0.35), (0.2, 0.32, 0.2), lumps=0.02, subdiv=0, segments=12),
         lblob("tail", m["goose_w"], (0, -0.32, 0.42), (0.1, 0.1, 0.08), lumps=0.0, subdiv=0, segments=8)]
    for x in (-0.07, 0.07):
        o.append(lcap("leg", m["beak"], (x, 0, 0.2), (x, 0, 0.02), 0.02, subdiv=0))
        o.append(lblob("foot", m["beak"], (x, 0.05, 0.02), (0.05, 0.07, 0.015), lumps=0.0, subdiv=0, segments=6))
    head = [lcap("neck", m["goose_w"], (0, 0.22, 0.45), (0, 0.3, 0.75), 0.06, subdiv=0),
            lblob("headb", m["goose_w"], (0, 0.33, 0.78), (0.07, 0.1, 0.07), lumps=0.0, subdiv=0, segments=10),
            lblob("beak", m["beak"], (0, 0.45, 0.76), (0.035, 0.07, 0.03), lumps=0.0, subdiv=0, segments=8)]
    head += _eyes(m, 0, 0.38, 0.81, 0.05, r=0.018)
    return build("goose", o, children={"head": ((0, 0.22, 0.45), head)}, seed=81, sag=0.0)


def cow2(m):
    rnd = clay.seeded(82)
    o = [lblob("body", m["cow_w"], (0, 0, 1.15), (0.55, 1.0, 0.5), lumps=0.04, subdiv=0, segments=16, seed=82),
         lblob("udder", m["pink"], (0, -0.35, 0.68), (0.18, 0.16, 0.12), lumps=0.0, subdiv=0, segments=8),
         lcap("tail", m["cow_w"], (0, -1.0, 1.4), (0.05, -1.1, 0.7), 0.03, subdiv=0)]
    for _ in range(5):
        o.append(lblob("patch", m["cow_patch"], (rnd.choice([-0.5, 0.5]) * rnd.uniform(0.7, 1.0), rnd.uniform(-0.7, 0.7), rnd.uniform(1.0, 1.4)),
                      (0.08, 0.3, 0.22), lumps=0.02, subdiv=0, segments=8))
    for x in (-0.3, 0.3):
        for y in (-0.65, 0.65):
            o.append(lcap("leg", m["cow_w"], (x, y, 0.85), (x, y, 0.1), 0.1, subdiv=0))
            o.append(lblob("hoof", m["cow_patch"], (x, y + 0.02, 0.06), (0.1, 0.12, 0.07), lumps=0.0, subdiv=0, segments=6))
    head = [lblob("head", m["cow_w"], (0, 1.2, 1.35), (0.24, 0.35, 0.26), lumps=0.02, subdiv=0, segments=12),
            lblob("muzzle", m["pink"], (0, 1.5, 1.22), (0.2, 0.14, 0.14), lumps=0.0, subdiv=0, segments=10)]
    head += _eyes(m, 0, 1.38, 1.48, 0.14, r=0.045)
    for s in (-1, 1):
        head.append(cone("horn", m["horn"], (s * 0.2, 1.05, 1.62), 0.05, 0.015, 0.2, rot=(0, s * 0.6, 0), subdiv=0))
        head.append(lblob("ear", m["cow_w"], (s * 0.3, 1.05, 1.45), (0.13, 0.05, 0.06), lumps=0.0, subdiv=0, segments=6))
        head.append(lblob("nostril", m["cow_patch"], (s * 0.07, 1.63, 1.22), (0.025, 0.01, 0.02), lumps=0.0, subdiv=0, segments=6))
    return build("cow2", o, children={"head": ((0, 0.9, 1.35), head)}, seed=82, sag=0.0)


def horse(m):
    o = [lblob("body", m["horse"], (0, 0, 1.35), (0.42, 1.0, 0.45), lumps=0.03, subdiv=0, segments=16, seed=83),
         lcap("tail", m["mane"], (0, -1.0, 1.55), (0, -1.25, 0.8), 0.08, subdiv=0)]
    for x in (-0.22, 0.22):
        for y in (-0.7, 0.7):
            o.append(lcap("leg", m["horse"], (x, y, 1.1), (x, y, 0.1), 0.08, subdiv=0))
            o.append(lblob("hoof", m["mane"], (x, y, 0.06), (0.09, 0.1, 0.07), lumps=0.0, subdiv=0, segments=6))
    head = [lcap("neck", m["horse"], (0, 0.85, 1.6), (0, 1.15, 2.15), 0.2, subdiv=0),
            lblob("headh", m["horse"], (0, 1.35, 2.1), (0.15, 0.42, 0.18), rot=(-0.5, 0, 0), lumps=0.02, subdiv=0, segments=12),
            lblob("mane", m["mane"], (0, 0.95, 1.95), (0.06, 0.35, 0.25), rot=(-0.6, 0, 0), lumps=0.03, subdiv=0, segments=8),
            lblob("blaze", m["flag_white"], (0, 1.62, 2.02), (0.06, 0.12, 0.05), rot=(-0.5, 0, 0), lumps=0.0, subdiv=0, segments=6)]
    head += _eyes(m, 0, 1.42, 2.22, 0.13, r=0.04)
    for s in (-1, 1):
        head.append(cone("ear", m["horse"], (s * 0.08, 1.15, 2.38), 0.05, 0.01, 0.15, subdiv=0))
    return build("horse", o, children={"head": ((0, 0.85, 1.6), head)}, seed=83, sag=0.0)


def sheepdog(m):
    o = [lblob("body", m["dog_b"], (0, 0, 0.45), (0.2, 0.42, 0.2), lumps=0.03, subdiv=0, segments=12),
         lblob("chest", m["dog_w"], (0, 0.3, 0.42), (0.16, 0.12, 0.17), lumps=0.02, subdiv=0, segments=10),
         lcap("tail", m["dog_b"], (0, -0.4, 0.5), (0, -0.65, 0.35), 0.05, subdiv=0)]
    for x in (-0.1, 0.1):
        for y in (-0.28, 0.28):
            o.append(lcap("leg", m["dog_w"] if y > 0 else m["dog_b"], (x, y, 0.35), (x, y, 0.03), 0.045, subdiv=0))
    head = [lblob("headd", m["dog_b"], (0, 0.48, 0.68), (0.14, 0.16, 0.13), lumps=0.02, subdiv=0, segments=10),
            lblob("snout", m["dog_w"], (0, 0.62, 0.64), (0.07, 0.1, 0.06), lumps=0.0, subdiv=0, segments=8),
            lblob("nosetip", m["black"], (0, 0.71, 0.66), (0.03, 0.02, 0.025), lumps=0.0, subdiv=0, segments=6)]
    head += _eyes(m, 0, 0.6, 0.73, 0.06, r=0.025)
    for s in (-1, 1):
        head.append(lblob("ear", m["dog_b"], (s * 0.1, 0.44, 0.8), (0.04, 0.06, 0.08), rot=(0, s * 0.5, 0), lumps=0.0, subdiv=0, segments=6))
    return build("sheepdog", o, children={"head": ((0, 0.35, 0.6), head)}, seed=84, sag=0.0)


def bird(m):   # a small dark bird for flocks; wings flap
    o = [lblob("body", m["bird"], (0, 0, 0), (0.07, 0.14, 0.07), lumps=0.0, subdiv=0, segments=8),
         lblob("beak", m["beak"], (0, 0.15, 0), (0.02, 0.04, 0.015), lumps=0.0, subdiv=0, segments=6)]
    kids = {}
    for s, nm in ((-1, "wing_l"), (1, "wing_r")):
        kids[nm] = ((s * 0.05, 0, 0), [lblob(nm, m["bird"], (s * 0.18, -0.02, 0), (0.15, 0.07, 0.015), lumps=0.0, subdiv=0, segments=8)])
    return build("bird", o, children=kids, seed=85, sag=0.0, lumps=0.0, ao=False)


# --- plants for scatter (one mesh each, a few hundred triangles at most) ----------------------------

def _plant(name, o, seed):
    return build(name, o, seed=seed, sag=0.0, lumps=0.004, ao=False)


def flower_a(m):   # a daisy-like flower
    o = [stick("stem", m["stem"], (0, 0, 0), (0.02, 0, 0.32), 0.012),
         tiny("petals", m["fl_white"], (0.02, 0, 0.33), (0.07, 0.07, 0.015)),
         tiny("centre", m["fl_yellow"], (0.02, 0, 0.345), (0.025, 0.025, 0.015)),
         tiny("leaf", m["leaf"], (0.03, 0.02, 0.06), (0.06, 0.02, 0.02), rot=(0, 0.4, 0.3))]
    return _plant("flower_a", o, 90)


def flower_b(m):   # a red cup flower pair
    o = []
    for i, (x, h) in enumerate([(0, 0.38), (0.08, 0.3)]):
        o.append(stick("stem", m["stem"], (x, 0, 0), (x, 0.01, h), 0.012))
        o.append(cone("cup", m["fl_red"], (x, 0.01, h + 0.03), 0.025, 0.05, 0.07, subdiv=0, segments=5))
    o.append(tiny("leaf", m["leaf2"], (0.04, 0, 0.05), (0.07, 0.03, 0.02)))
    return _plant("flower_b", o, 91)


def flower_c(m):   # a tall purple spike
    o = [stick("stem", m["stem"], (0, 0, 0), (0, 0, 0.55), 0.015)]
    for i in range(5):
        o.append(pblob("bell", m["fl_purple"], (0.02 * (i % 2), 0.02, 0.3 + i * 0.06), (0.035, 0.035, 0.03), lumps=0.0, subdiv=0, segments=6))
    return _plant("flower_c", o, 92)


def clover(m):
    o = []
    for i in range(3):
        a = i * 2.1
        o.append(pblob("leaflet", m["leaf2"], (math.cos(a) * 0.04, math.sin(a) * 0.04, 0.06), (0.04, 0.04, 0.008), lumps=0.0, subdiv=0, segments=6))
    o.append(tiny("bloom", m["fl_pink"], (0.05, -0.03, 0.1), (0.025, 0.025, 0.03)))
    o.append(stick("stem", m["stem"], (0, 0, 0), (0, 0, 0.06), 0.006))
    return _plant("clover", o, 93)


def dandelion(m):
    o = [stick("stem", m["stem"], (0, 0, 0), (0.01, 0, 0.22), 0.008),
         tiny("head", m["fl_yellow"], (0.01, 0, 0.23), (0.04, 0.04, 0.025))]
    for i in range(3):
        a = i * 2.1
        o.append(pblob("leaf", m["leaf"], (math.cos(a) * 0.07, math.sin(a) * 0.07, 0.015), (0.08, 0.025, 0.008), rot=(0, 0, a),
                      lumps=0.0, subdiv=0, segments=6))
    return _plant("dandelion", o, 94)


def nettle(m):
    o = [stick("stem", m["stem"], (0, 0, 0), (0, 0, 0.6), 0.014)]
    for i in range(4):
        a = i * 1.6
        o.append(pblob("leaf", m["leaf"], (math.cos(a) * 0.07, math.sin(a) * 0.07, 0.15 + i * 0.11), (0.08, 0.035, 0.01), rot=(0, 0.3, a),
                      lumps=0.0, subdiv=0, segments=6))
    return _plant("nettle", o, 95)


def reeds(m):
    rnd = clay.seeded(96)
    o = []
    for i in range(5):
        x, y = rnd.uniform(-0.1, 0.1), rnd.uniform(-0.1, 0.1)
        h = rnd.uniform(0.9, 1.4)
        o.append(cone("blade", m["reed"], (x, y, h / 2), 0.025, 0.004, h, rot=(rnd.uniform(-0.1, 0.1), rnd.uniform(-0.1, 0.1), 0), subdiv=0))
        if i % 2 == 0:
            o.append(stick("bulrush", m["mane"], (x, y, h * 0.75), (x, y, h * 0.92), 0.022))
    return _plant("reeds", o, 96)


def corn_plant(m):
    o = [cone("stalk", m["stem"], (0, 0, 0.9), 0.03, 0.015, 1.8, subdiv=0, segments=5),
         cone("tassel", m["wheat"], (0, 0, 1.9), 0.02, 0.002, 0.25, subdiv=0, segments=5),
         stick("cob", m["corn_y"], (0.04, 0, 0.9), (0.08, 0.04, 1.15), 0.035)]
    for i in range(4):
        a = i * 1.9
        o.append(pblob("leaf", m["leaf2"], (math.cos(a) * 0.18, math.sin(a) * 0.18, 0.5 + i * 0.28), (0.22, 0.03, 0.008),
                      rot=(0, -0.4, a), lumps=0.0, subdiv=0, segments=6))
    return _plant("corn_plant", o, 97)


def cabbage(m):
    o = [tiny("heart", m["cabbage"], (0, 0, 0.14), (0.13, 0.13, 0.12))]
    for i in range(5):
        a = i * 1.26
        o.append(pblob("outer", m["leaf2"], (math.cos(a) * 0.12, math.sin(a) * 0.12, 0.09), (0.13, 0.08, 0.03), rot=(0.5, 0, a + 1.57),
                      lumps=0.0, subdiv=0, segments=6))
    return _plant("cabbage", o, 98)


def wheat_tuft(m):
    rnd = clay.seeded(99)
    o = []
    for i in range(6):
        x, y = rnd.uniform(-0.08, 0.08), rnd.uniform(-0.08, 0.08)
        h = rnd.uniform(0.6, 0.8)
        o.append(stick("stalk", m["wheat"], (x, y, 0), (x * 1.5, y * 1.5, h), 0.006))
        o.append(tiny("ear", m["wheat"], (x * 1.5, y * 1.5, h + 0.05), (0.018, 0.018, 0.06)))
    return _plant("wheat_tuft", o, 99)


def apple_tree2(m):
    rnd = clay.seeded(100)
    o = [cone("trunk", m["trunk"], (0, 0, 1.0), 0.22, 0.14, 2.0, subdiv=0)]
    for a in (0.5, 2.6, 4.4):
        o.append(capsule("branch", m["trunk"], (0, 0, 1.7), (math.cos(a) * 0.8, math.sin(a) * 0.8, 2.5), 0.08, subdiv=0))
    for _ in range(8):
        o.append(blob("leaves", m[rnd.choice(["canopy", "canopy2"])], (rnd.uniform(-1.0, 1.0), rnd.uniform(-1.0, 1.0), rnd.uniform(2.4, 3.3)),
                      (rnd.uniform(0.7, 1.0),) * 2 + (rnd.uniform(0.5, 0.7),), lumps=0.06, subdiv=0, segments=10, seed=_))
    for _ in range(10):
        a, r = rnd.uniform(0, 6.28), rnd.uniform(0.9, 1.4)
        o.append(blob("apple", m["fl_red"], (math.cos(a) * r, math.sin(a) * r, rnd.uniform(2.2, 3.2)), (0.07, 0.07, 0.07),
                      lumps=0.0, subdiv=0, segments=6))
    return build("apple_tree2", o, seed=100, sag=0.0, lumps=0.02)


def bush(m):
    rnd = clay.seeded(101)
    o = []
    for _ in range(6):
        o.append(blob("bush", m[rnd.choice(["canopy", "canopy2", "leaf"])], (rnd.uniform(-0.5, 0.5), rnd.uniform(-0.5, 0.5), rnd.uniform(0.3, 0.6)),
                      (rnd.uniform(0.4, 0.6),) * 2 + (rnd.uniform(0.35, 0.5),), lumps=0.05, subdiv=0, segments=10, seed=_))
    for _ in range(5):
        o.append(blob("berry", m["fl_white"], (rnd.uniform(-0.6, 0.6), rnd.uniform(-0.6, 0.6), rnd.uniform(0.5, 0.9)), (0.05, 0.05, 0.05),
                      lumps=0.0, subdiv=0, segments=6))
    return build("bush", o, seed=101, sag=0.0, lumps=0.02)


# --- distant scenery (seen 120 m+ away: cheap, colourful, readable) ----------------------------------

def hill_card(m):
    """A 60 x 20 m hill of patchwork fields with darker hedgerow lines, curved a little toward the track (+y)."""
    import bmesh
    nx, ny = 30, 10
    bm = bmesh.new()
    verts = []
    for j in range(ny + 1):
        row = []
        for i in range(nx + 1):
            u, v = i / nx, j / ny
            x = (u - 0.5) * 60
            y = -v * 30 + 0.012 * x * x   # bows toward +y at the middle
            z = 20 * math.sin(v * math.pi * 0.5) * (0.65 + 0.35 * math.sin(u * math.pi)) + 3 * math.sin(u * 7.0 + v * 3)
            row.append(bm.verts.new((x, y, z)))
        verts.append(row)
    slots = ["far_a", "far_b", "far_c", "far_d", "far_hedge"]
    for j in range(ny):
        for i in range(nx):
            f = bm.faces.new([verts[j][i], verts[j + 1][i], verts[j + 1][i + 1], verts[j][i + 1]])
            fi, fj = i // 4, j // 3
            hedge = i % 4 == 3 or j % 3 == 2
            f.material_index = 4 if hedge else (fi * 3 + fj * 2) % 4
    me = bpy.data.meshes.new("hill_card")
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new("hill_card", me)
    bpy.context.collection.objects.link(obj)
    for sl in slots:
        obj.data.materials.append(m[sl])
    for p in obj.data.polygons:
        p.use_smooth = True
    o = [obj]
    rnd = clay.seeded(110)
    for _ in range(14):   # a few round trees along the hedges
        i, j = rnd.randrange(0, nx // 4) * 4 + 3, rnd.randrange(1, ny)
        p = verts_pos = None
        x = (i / nx - 0.5) * 60
        v = j / ny
        y = -v * 30 + 0.012 * x * x
        z = 20 * math.sin(v * math.pi * 0.5) * (0.65 + 0.35 * math.sin(i / nx * math.pi)) + 3 * math.sin(i / nx * 7.0 + v * 3)
        o.append(blob("tree", m["far_wood"], (x, y, z + 1.6), (1.6, 1.6, 1.8), lumps=0.0, subdiv=0, segments=8))
    return build("hill_card", o, seed=110, sag=0.0, lumps=0.0, ao=False)


def village_far(m):
    rnd = clay.seeded(111)
    o = []
    for i in range(9):
        x = -18 + i * 4.3 + rnd.uniform(-0.8, 0.8)
        y = rnd.uniform(-3, 3)
        w, d, h = rnd.uniform(3, 5), rnd.uniform(3, 4), rnd.uniform(3, 5)
        o.append(slab("house", m["far_wall"], (x, y, h / 2), (w, d, h), seg=5, bevel=0.0))
        o.append(prism("roof", m[rnd.choice(["far_roof", "far_slate"])], (x, y, h), d + 0.4, w + 0.4, 2.2, rot=(0, 0, math.pi / 2)))
    for _ in range(6):
        o.append(blob("tree", m["far_wood"], (rnd.uniform(-20, 20), rnd.uniform(-6, -3), 3), (2.2, 2.2, 3), lumps=0.0, subdiv=0, segments=8))
    return build("village_far", o, seed=111, sag=0.0, lumps=0.0, ao=False)


def wood_edge(m):   # a 30 m line of woodland
    rnd = clay.seeded(112)
    o = []
    for i in range(16):
        x = -15 + i * 2 + rnd.uniform(-0.5, 0.5)
        h = rnd.uniform(6, 10)
        o.append(slab("trunk", m["trunk"], (x, 0, h * 0.25), (0.5, 0.5, h * 0.5), seg=5, bevel=0.0))
        o.append(blob("crown", m[rnd.choice(["far_wood", "far_hedge", "canopy"])], (x, rnd.uniform(-1, 1), h * 0.65),
                      (2.6, 2.6, h * 0.4), lumps=0.0, subdiv=0, segments=8))
    return build("wood_edge", o, seed=112, sag=0.0, lumps=0.0, ao=False)


def church_far(m):
    o = [slab("nave", m["far_wall"], (0, -4, 3), (6, 10, 6), seg=6, bevel=0.0),
         prism("roof", m["far_slate"], (0, -4, 6), 6.4, 10.4, 3.5),
         slab("tower", m["far_wall"], (0, 2.5, 6), (4, 4, 12), seg=6, bevel=0.0),
         cone("spire", m["far_slate"], (0, 2.5, 16), 2.8, 0.05, 8, subdiv=0)]
    o[1].rotation_euler = (0, 0, 0)
    return build("church_far", o, seed=113, sag=0.0, lumps=0.0, ao=False)


MODELS = {
    "farmhouse2": farmhouse2, "cottage_a": cottage_a, "cottage_b": cottage_b, "cottage_c": cottage_c,
    "pub": pub, "chapel": chapel, "shop": shop, "greenhouse": greenhouse, "coop": coop, "silo": silo,
    "water_tower": water_tower, "stable": stable, "outhouse": outhouse,
    "beam_set": beam_set, "hay_loft": hay_loft, "ladder": ladder, "lantern": lantern, "tool_rack": tool_rack,
    "cart_wheel": cart_wheel, "sacks": sacks, "stall2": stall2,
    "tractor2": tractor2, "farm_truck": farm_truck, "trailer": trailer, "bicycle": bicycle, "wheelbarrow": wheelbarrow,
    "milk_float": milk_float,
    "churn": churn, "bucket": bucket, "sack": sack, "crate2": crate2, "barrel": barrel, "watering_can": watering_can,
    "pitchfork": pitchfork, "oil_drum": oil_drum, "tyre": tyre, "gas_bottle": gas_bottle, "signpost": signpost,
    "letterbox": letterbox, "scarecrow": scarecrow, "gate2": gate2, "wall_stone": wall_stone, "hedge": hedge,
    "bunting": bunting, "notice_board": notice_board, "band_stand": band_stand, "hay_stand": hay_stand,
    "jetty": jetty, "rowing_boat": rowing_boat, "water_mill": water_mill, "trough": trough, "muck_heap": muck_heap,
    "farmer_fork": farmer_fork, "farmer_bucket": farmer_bucket, "farmer_driver": farmer_driver,
    "person_a": person_a, "person_b": person_b, "person_c": person_c, "person_d": person_d,
    "sheep": sheep, "goose": goose, "cow2": cow2, "horse": horse, "sheepdog": sheepdog, "bird": bird,
    "flower_a": flower_a, "flower_b": flower_b, "flower_c": flower_c, "clover": clover, "dandelion": dandelion,
    "nettle": nettle, "reeds": reeds, "corn_plant": corn_plant, "cabbage": cabbage, "wheat_tuft": wheat_tuft,
    "apple_tree2": apple_tree2, "bush": bush,
    "hill_card": hill_card, "village_far": village_far, "wood_edge": wood_edge, "church_far": church_far,
}


def tri_count(objs):
    n = 0
    for o in objs:
        if o.type == "MESH":
            n += sum(len(p.vertices) - 2 for p in o.data.polygons)
    return n


def main(only=None):
    out = []
    for name, fn in MODELS.items():
        if only and name not in only:
            continue
        clay.reset_scene()
        objs = fn(mats())
        clay.save_blend(os.path.join(clay.BLEND_DIR, "farm2", name + ".blend"))
        glb = os.path.join(clay.GODOT_ASSETS, "models", "farm2", name + ".glb")
        clay.export_glb_ao(glb, objs)
        out.append(glb)
        print("farm2", name, tri_count(objs), "tris", os.path.getsize(glb) // 1024, "KB")
    return out


if __name__ == "__main__":
    main(sys.argv[1:] or None)
