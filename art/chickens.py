"""The six racing chickens, in clay, rigged and animated.

Each chicken: one mesh bound to a small skeleton (root, body, head, wing_l, wing_r, tail) and the actions
idle, boost, spin, celebrate, sulk, steer_l, steer_r. Saved to art/blend/chickens/<id>.blend and exported
to godot/assets/models/chickens/<id>.glb. The origin is where the chicken sits on the kart seat.
"""
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

import clay  # noqa: E402

# Same six chickens as the first game, each with an accessory.
CHICKENS = {
    "henrietta": dict(body=0xB5652F, comb=0xD8322B, accent=0xE6C15A, look={}, hat="sunhat"),
    "rooster": dict(body=0xE8A23A, comb=0xE02A20, accent=0x1F6F4A, look={"big": True, "tail": True}, hat="neckerchief"),
    "fluffy": dict(body=0xF7F3EA, comb=0x6B3A5A, accent=0xF2C84B, look={"fluffy": True}, hat="bow"),
    "speckles": dict(body=0x4A4A4A, comb=0xD8322B, accent=0xF2EFE6, look={"speckled": True}, hat="goggles"),
    "fred": dict(body=0xF0B9A0, comb=0xD8322B, accent=0xFFFFFF, look={"bald": True}, hat="sweatband"),
    "duchess": dict(body=0xFFFFFF, comb=0xE0405A, accent=0x2B59C3, look={"tail": True}, hat="rosette"),
}

FPS = 24
BONES = {
    # name: (head, tail, parent)
    "root": ((0, 0, 0.0), (0, 0, 0.2), None),
    "body": ((0, 0, 0.2), (0, 0, 0.55), "root"),
    "head": ((0, 0.2, 0.7), (0, 0.22, 1.0), "body"),
    "wing_l": ((-0.28, 0.0, 0.48), (-0.5, 0.0, 0.48), "body"),
    "wing_r": ((0.28, 0.0, 0.48), (0.5, 0.0, 0.48), "body"),
    "tail": ((0, -0.3, 0.45), (0, -0.45, 0.7), "body"),
}


def build_chicken(cid, spec):
    clay.reset_scene()
    look = spec["look"]
    big = 1.12 if look.get("big") else 1.0
    body_m = clay.clay("Feathers", clay.hex_rgb(spec["body"]))
    comb_m = clay.clay("Comb", clay.hex_rgb(spec["comb"]), rough=0.7)
    beak_m = clay.clay("Beak", clay.hex_rgb(0xF2A93B), rough=0.6)
    white_m = clay.clay("EyeWhite", clay.hex_rgb(0xFBFAF4), rough=0.35, bump=0.15)
    black_m = clay.clay("Pupil", clay.hex_rgb(0x15110E), rough=0.25, bump=0.05)
    acc_m = clay.clay("Accent", clay.hex_rgb(spec["accent"]))
    skin_m = clay.clay("Skin", clay.hex_rgb(0xF4B6A6)) if look.get("bald") else body_m
    parts = {k: [] for k in BONES}  # bone -> objects
    s = 7 + sum(map(ord, cid))  # per-chicken lumps

    def add(bone, obj):
        parts[bone].append(obj)
        return obj

    # body and chest
    add("body", clay.blob("body", body_m, (0, 0, 0.36 * big), (0.33 * big, 0.37 * big, 0.31 * big), lumps=0.02, seed=s))
    add("body", clay.blob("chest", body_m, (0, 0.15 * big, 0.42 * big), (0.25 * big, 0.21 * big, 0.25 * big), lumps=0.015, seed=s + 1))
    # neck and head
    add("head", clay.capsule("neck", skin_m, (0, 0.1, 0.56 * big), (0, 0.2, 0.78), 0.115 * big, seed=s + 2))
    add("head", clay.blob("head", skin_m, (0, 0.22, 0.88), (0.19, 0.2, 0.19), lumps=0.012, seed=s + 3))
    add("head", clay.cone("beak", beak_m, (0, 0.43, 0.86), 0.075, 0.004, 0.16, rot=(-math.pi / 2, 0, 0)))
    add("head", clay.blob("beak_low", beak_m, (0, 0.39, 0.815), (0.05, 0.06, 0.025), lumps=0.0))
    add("head", clay.blob("wattle", comb_m, (0, 0.37, 0.75), (0.04, 0.035, 0.065), lumps=0.004, seed=s + 4))
    if not look.get("bald"):
        for i, (y, z, r) in enumerate([(0.31, 1.05, 0.05), (0.22, 1.1, 0.065), (0.12, 1.07, 0.055)]):
            add("head", clay.blob("comb%d" % i, comb_m, (0, y, z), (0.03, r, r), lumps=0.004, seed=s + 5 + i))
    for side in (-1, 1):
        add("head", clay.blob("eye", white_m, (side * 0.095, 0.37, 0.92), (0.06, 0.045, 0.065), lumps=0.0))
        add("head", clay.blob("pupil", black_m, (side * 0.1, 0.41, 0.925), (0.03, 0.018, 0.034), lumps=0.0, subdiv=1))
        add("head", clay.blob("brow", skin_m if look.get("bald") else body_m, (side * 0.095, 0.37, 0.995), (0.06, 0.03, 0.018), lumps=0.0))
    # wings
    add("wing_l", clay.blob("wing_l", body_m, (-0.29 * big, -0.03, 0.4 * big), (0.1, 0.26 * big, 0.18 * big), rot=(0.25, 0.05, 0.12), lumps=0.012, seed=s + 9))
    add("wing_r", clay.blob("wing_r", body_m, (0.29 * big, -0.03, 0.4 * big), (0.1, 0.26 * big, 0.18 * big), rot=(0.25, -0.05, -0.12), lumps=0.012, seed=s + 10))
    # tail feathers
    n_tail = 5 if look.get("tail") else 3
    for i in range(n_tail):
        a = (i - (n_tail - 1) / 2) * 0.28
        length = 0.24 if look.get("tail") else 0.15
        col = acc_m if (look.get("tail") and i % 2 == 1 and cid == "rooster") else body_m
        add("tail", clay.blob("tail%d" % i, col, (math.sin(a) * 0.12, -0.36 - length * 0.4, 0.55 + length * 0.6),
                              (0.05, 0.09, length), rot=(-0.6, math.sin(a) * 0.5, 0), lumps=0.008, seed=s + 11 + i))
    # looks
    if look.get("fluffy"):
        for i in range(14):
            a = i * 2.39996
            z = 0.25 + (i % 5) * 0.07
            add("body", clay.blob("puff%d" % i, body_m, (math.cos(a) * 0.3, math.sin(a) * 0.3, z), (0.11, 0.11, 0.1), lumps=0.01, seed=s + 20 + i))
        for i in range(5):
            a = i * 1.25
            add("head", clay.blob("crest%d" % i, body_m, (math.cos(a) * 0.07, 0.2 + math.sin(a) * 0.07, 1.06), (0.08, 0.08, 0.07), lumps=0.008, seed=s + 40 + i))
    if look.get("speckled"):
        for i in range(26):
            u = (i * 0.618034) % 1.0
            v = (i * 0.414213) % 1.0
            th = u * 2 * math.pi
            ph = 0.25 + v * 0.55
            p = Vector((math.cos(th) * math.sin(ph * math.pi) * 0.33, math.sin(th) * math.sin(ph * math.pi) * 0.37,
                        0.36 + math.cos(ph * math.pi) * 0.31))
            add("body", clay.blob("speck%d" % i, acc_m, tuple(p), (0.035, 0.035, 0.03), lumps=0.0, subdiv=1))
    # accessories
    hat = spec["hat"]
    if hat == "sunhat":
        straw = clay.clay("Straw", clay.hex_rgb(0xE6C15A), rough=0.9, bump=1.0)
        add("head", clay.cylinder("brim", straw, (0, 0.2, 1.06), 0.3, 0.03, axis="Z", lumps=0.01, seed=s))
        add("head", clay.blob("crown", straw, (0, 0.2, 1.12), (0.15, 0.15, 0.1), lumps=0.006))
        add("head", clay.cylinder("band", comb_m, (0, 0.2, 1.1), 0.155, 0.03, axis="Z"))
    elif hat == "neckerchief":
        add("head", clay.blob("scarf", acc_m, (0, 0.14, 0.62), (0.17, 0.15, 0.06), rot=(0.3, 0, 0), lumps=0.008))
        add("body", clay.blob("knot", acc_m, (0, 0.28, 0.55), (0.06, 0.05, 0.06), lumps=0.004))
        add("body", clay.blob("tip", acc_m, (0, 0.32, 0.47), (0.05, 0.03, 0.09), rot=(0.3, 0, 0), lumps=0.004))
    elif hat == "bow":
        for side in (-1, 1):
            add("head", clay.blob("bow", acc_m, (side * 0.08, 0.13, 1.1), (0.08, 0.03, 0.055), rot=(0, side * 0.4, 0), lumps=0.004))
        add("head", clay.blob("bowknot", acc_m, (0, 0.13, 1.1), (0.035, 0.035, 0.035), lumps=0.0))
    elif hat == "goggles":
        add("head", clay.cylinder("strap", clay.clay("Leather", clay.hex_rgb(0x6B4423)), (0, 0.2, 0.99), 0.2, 0.05, axis="Z"))
        glass = clay.clay("Glass", clay.hex_rgb(0x9ED3E6), rough=0.15, bump=0.05)
        for side in (-1, 1):
            add("head", clay.cylinder("rim", acc_m, (side * 0.075, 0.37, 1.02), 0.06, 0.05, axis="Y"))
            add("head", clay.cylinder("lens", glass, (side * 0.075, 0.395, 1.02), 0.045, 0.02, axis="Y"))
    elif hat == "sweatband":
        add("head", clay.cylinder("band", acc_m, (0, 0.22, 0.98), 0.19, 0.06, axis="Z", lumps=0.004))
        add("head", clay.blob("stripe", comb_m, (0, 0.41, 0.98), (0.05, 0.012, 0.025)))
    elif hat == "rosette":
        add("body", clay.cylinder("rosette", acc_m, (0, 0.36, 0.5), 0.085, 0.03, axis="Y", lumps=0.006))
        add("body", clay.cylinder("rosette_mid", clay.clay("Gold", clay.hex_rgb(0xF2C84B), rough=0.4), (0, 0.375, 0.5), 0.04, 0.03, axis="Y"))
        for side in (-1, 1):
            add("body", clay.blob("ribbon", acc_m, (side * 0.04, 0.35, 0.38), (0.025, 0.012, 0.08), rot=(0, side * 0.3, 0)))
        add("head", clay.cylinder("pillbox", acc_m, (0, 0.17, 1.08), 0.09, 0.06, axis="Z"))

    # skeleton
    arm_data = bpy.data.armatures.new("ChickenRig")
    arm = bpy.data.objects.new("Chicken", arm_data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    for name, (h, t, parent) in BONES.items():
        b = arm_data.edit_bones.new(name)
        b.head = Vector(h) * (big if name != "root" else 1.0)
        b.tail = Vector(t) * (big if name != "root" else 1.0)
        b.roll = 0.0
        if parent:
            b.parent = arm_data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")

    # one mesh, every part rigidly bound to its bone
    objs = []
    for bone, lst in parts.items():
        for o in lst:
            bpy.context.view_layer.objects.active = o
            o.select_set(True)
            for m in list(o.modifiers):
                bpy.ops.object.modifier_apply(modifier=m.name)
            if len(o.data.vertices) > LIGHTER_ABOVE:   # keep the download small: thin out the big parts only
                dec = o.modifiers.new("Lighter", "DECIMATE")
                dec.ratio = LIGHTER_RATIO
                bpy.ops.object.modifier_apply(modifier=dec.name)
            o.select_set(False)
            vg = o.vertex_groups.new(name=bone)
            vg.add(list(range(len(o.data.vertices))), 1.0, "REPLACE")
            objs.append(o)
    mesh = clay.join("ChickenMesh", objs)
    mesh.parent = arm
    mod = mesh.modifiers.new("Rig", "ARMATURE")
    mod.object = arm
    _animate(arm, big)
    return arm, mesh


def _key(arm, frame, poses):
    """poses: bone -> dict(rot=(x,y,z) radians, loc=(x,y,z))"""
    for name in BONES:
        pb = arm.pose.bones[name]
        p = poses.get(name, {})
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = p.get("rot", (0, 0, 0))
        pb.location = p.get("loc", (0, 0, 0))
        pb.keyframe_insert("rotation_euler", frame=frame)
        pb.keyframe_insert("location", frame=frame)


def _action(arm, name, keys):
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    arm.animation_data.action = act
    for frame, poses in keys:
        _key(arm, frame, poses)
    act.frame_range = (keys[0][0], keys[-1][0])
    act.use_frame_range = True
    return act


def _animate(arm, big):
    """Bone axes: a bone's local Y runs along it. For the wings (pointing out sideways) rotating about local X
    flaps them up and down; for body and head local X nods, local Z turns left/right."""
    arm.animation_data_create()
    flap = 1.0
    _action(arm, "idle", [
        (1, {}),
        (12, {"body": {"loc": (0, 0.025, 0)}, "head": {"rot": (0.08, 0, 0.05)}, "tail": {"rot": (0.1, 0, 0)}}),
        (24, {"body": {"loc": (0, 0.0, 0)}, "head": {"rot": (0, 0, -0.04)}}),
        (25, {}),
    ])
    _action(arm, "boost", [
        (1, {"wing_l": {"rot": (flap, 0, 0)}, "wing_r": {"rot": (flap, 0, 0)}, "head": {"rot": (-0.25, 0, 0)}, "body": {"rot": (-0.15, 0, 0)}}),
        (3, {"wing_l": {"rot": (-0.4, 0, 0)}, "wing_r": {"rot": (-0.4, 0, 0)}, "head": {"rot": (-0.3, 0, 0)}, "body": {"rot": (-0.15, 0, 0)}}),
        (5, {"wing_l": {"rot": (flap, 0, 0)}, "wing_r": {"rot": (flap, 0, 0)}, "head": {"rot": (-0.25, 0, 0)}, "body": {"rot": (-0.15, 0, 0)}}),
    ])
    _action(arm, "spin", [
        (1, {"head": {"rot": (0, 0, 0.6)}, "wing_l": {"rot": (1.3, 0, 0.3)}, "wing_r": {"rot": (1.3, 0, -0.3)}, "body": {"rot": (0, 0.15, 0)}}),
        (4, {"head": {"rot": (0.3, 0, -0.6)}, "wing_l": {"rot": (0.4, 0, 0)}, "wing_r": {"rot": (1.5, 0, 0)}, "body": {"rot": (0, -0.15, 0)}}),
        (7, {"head": {"rot": (0, 0, 0.6)}, "wing_l": {"rot": (1.3, 0, 0.3)}, "wing_r": {"rot": (1.3, 0, -0.3)}, "body": {"rot": (0, 0.15, 0)}}),
    ])
    _action(arm, "celebrate", [
        (1, {}),
        (6, {"root": {"loc": (0, 0.18, 0)}, "wing_l": {"rot": (1.6, 0, 0)}, "wing_r": {"rot": (1.6, 0, 0)}, "head": {"rot": (-0.35, 0, 0)}, "tail": {"rot": (0.5, 0, 0)}}),
        (9, {"root": {"loc": (0, 0.2, 0)}, "wing_l": {"rot": (1.1, 0, 0)}, "wing_r": {"rot": (1.1, 0, 0)}, "head": {"rot": (-0.35, 0, 0.2)}, "tail": {"rot": (0.5, 0, 0)}}),
        (14, {"wing_l": {"rot": (0.8, 0, 0)}, "wing_r": {"rot": (0.8, 0, 0)}, "head": {"rot": (-0.1, 0, -0.2)}}),
        (20, {}),
    ])
    _action(arm, "sulk", [
        (1, {"head": {"rot": (0.55, 0, 0.1)}, "body": {"rot": (0.2, 0, 0), "loc": (0, -0.04, 0)}, "wing_l": {"rot": (-0.5, 0, 0)}, "wing_r": {"rot": (-0.5, 0, 0)}, "tail": {"rot": (-0.4, 0, 0)}}),
        (24, {"head": {"rot": (0.6, 0, -0.1)}, "body": {"rot": (0.22, 0, 0), "loc": (0, -0.05, 0)}, "wing_l": {"rot": (-0.5, 0, 0)}, "wing_r": {"rot": (-0.5, 0, 0)}, "tail": {"rot": (-0.4, 0, 0)}}),
    ])
    # turning: lean the body into the turn and look where it goes (left = +z rotation, the chicken's left)
    for name, sgn in (("steer_l", 1.0), ("steer_r", -1.0)):
        pose = {"body": {"rot": (0, -0.22 * sgn, 0.12 * sgn)}, "head": {"rot": (0, 0, 0.45 * sgn)},
                "wing_l" if sgn > 0 else "wing_r": {"rot": (0.5, 0, 0)}}
        _action(arm, name, [(1, pose), (12, pose)])
    arm.animation_data.action = bpy.data.actions["idle"]


LIGHTER_ABOVE = 250
LIGHTER_RATIO = 0.33


def main(only=None):
    out = []
    for cid, spec in CHICKENS.items():
        if only and cid not in only:
            continue
        arm, mesh = build_chicken(cid, spec)
        clay.save_blend(os.path.join(clay.BLEND_DIR, "chickens", cid + ".blend"))
        glb = os.path.join(clay.GODOT_ASSETS, "models", "chickens", cid + ".glb")
        clay.export_glb(glb, [arm, mesh], animations=True)
        out.append(glb)
        print("chicken", cid, "->", glb)
    return out


if __name__ == "__main__":
    main(sys.argv[1:] or None)
