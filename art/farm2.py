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
        black=k("clay", "black", 0x1F1A17), sign=k("wood", "sign", 0x2F4A3A), gold=k("clay", "gold", 0xE5B53A),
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


MODELS = {
    "farmhouse2": farmhouse2, "cottage_a": cottage_a, "cottage_b": cottage_b, "cottage_c": cottage_c,
    "pub": pub, "chapel": chapel, "shop": shop, "greenhouse": greenhouse, "coop": coop, "silo": silo,
    "water_tower": water_tower, "stable": stable, "outhouse": outhouse,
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
