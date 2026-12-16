"""Shared helpers for the clay look: materials, soft lumpy shapes, saving .blend and exporting .glb.

Blender axes: z up, models face +y (glTF export turns that into Godot's -Z forward), origin on the ground.
Run everything through `python3 art/build_all.py` (needs the `bpy` module) or from Blender's Scripting tab.
"""
import math
import os
import random

import bpy  # noqa: I001  (bpy first: it makes bmesh and mathutils importable)
import bmesh
import numpy as np
from mathutils import Vector, noise

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BLEND_DIR = os.path.join(ROOT, "art", "blend")
GODOT_ASSETS = os.path.join(ROOT, "godot", "assets")
NORMAL_PNG = os.path.join(GODOT_ASSETS, "textures", "clay_normal.png")


# --- scene -----------------------------------------------------------------

def reset_scene():
    global _normal_image
    _normal_image = None
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.objects, bpy.data.armatures, bpy.data.actions, bpy.data.images):
        for item in list(coll):
            coll.remove(item)


def save_blend(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=path, check_existing=False, compress=True)


def export_glb(path, objects=None, animations=False):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if objects is not None:
        bpy.ops.object.select_all(action="DESELECT")
        for o in objects:
            o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=objects is not None,
        export_apply=True,
        export_animations=animations,
        export_animation_mode="ACTIONS",
        export_force_sampling=True,
        export_frame_range=False,
        export_def_bones=False,
        export_image_format="NONE",
        export_yup=True,
    )


# --- the clay normal texture (thumbprints and small lumps), tileable ---------

def make_clay_normal(path=NORMAL_PNG, size=512, seed=4):
    """Writes a tileable normal map: soft lumps plus a few fingerprint ridges."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:size, 0:size].astype(np.float32) / size
    h = np.zeros((size, size), np.float32)
    # soft lumps (periodic gaussians)
    for _ in range(90):
        cx, cy, r, a = rng.random(), rng.random(), rng.uniform(0.02, 0.08), rng.uniform(-1, 1)
        dx = np.minimum(np.abs(x - cx), 1 - np.abs(x - cx))
        dy = np.minimum(np.abs(y - cy), 1 - np.abs(y - cy))
        h += a * np.exp(-(dx * dx + dy * dy) / (2 * r * r))
    # thumbprints: rings of ridges fading out
    for _ in range(10):
        cx, cy, r = rng.random(), rng.random(), rng.uniform(0.06, 0.12)
        dx = np.minimum(np.abs(x - cx), 1 - np.abs(x - cx))
        dy = np.minimum(np.abs(y - cy), 1 - np.abs(y - cy)) * 1.3
        d = np.sqrt(dx * dx + dy * dy)
        h += 0.25 * np.sin(d * 2 * math.pi / 0.008) * np.clip(1 - d / r, 0, 1) ** 2
    h -= h.min()
    h /= max(h.max(), 1e-6)
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 2.5
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 2.5
    n = np.dstack([-gx, gy, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    rgb = ((n * 0.5 + 0.5) * 255).astype(np.uint8)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    from PIL import Image
    Image.fromarray(rgb, "RGB").save(path)
    return path


# --- materials ---------------------------------------------------------------

_normal_image = None


def _normal():
    global _normal_image
    if _normal_image is None:
        if not os.path.exists(NORMAL_PNG):
            make_clay_normal()
        _normal_image = bpy.data.images.load(NORMAL_PNG, check_existing=True)
        _normal_image.colorspace_settings.name = "Non-Color"
    return _normal_image


def clay(name, rgb, rough=0.82, bump=0.6):
    """A matte clay material with the shared thumbprint normal map."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    r, g, b = rgb
    bsdf.inputs["Base Color"].default_value = (r, g, b, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = _normal()
    nm = nt.nodes.new("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = bump
    nt.links.new(tex.outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def hex_rgb(h):
    """0xRRGGBB (sRGB) to linear floats for Blender."""
    def lin(c):
        c /= 255.0
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (lin((h >> 16) & 255), lin((h >> 8) & 255), lin(h & 255))


# --- shapes ------------------------------------------------------------------

def _finish(obj, mat, name, subdiv=2, lumps=0.0, seed=0):
    obj.name = name
    obj.data.name = name
    obj.data.materials.append(mat)
    if lumps > 0.0:
        lumpify(obj, lumps, seed)
    if subdiv > 0:
        mod = obj.modifiers.new("Subdiv", "SUBSURF")
        mod.levels = subdiv
        mod.render_levels = subdiv
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def blob(name, mat, loc, scale, rot=(0, 0, 0), lumps=0.015, seed=0, subdiv=1, segments=16, rings=None):
    """A soft ellipsoid of clay (tiny ones get fewer segments)."""
    if max(abs(c) for c in scale) < 0.06:
        segments = min(segments, 10)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings or max(8, segments // 2), radius=1.0)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.scale = scale
    obj.rotation_euler = rot
    return _finish(obj, mat, name, subdiv, lumps, seed)


def capsule(name, mat, a, b, radius, lumps=0.01, seed=0, subdiv=1, segments=14, rings=10):
    """A rounded rod of clay from point a to point b."""
    a, b = Vector(a), Vector(b)
    d = b - a
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=1.0)
    half = d.length * 0.5
    for v in bm.verts:
        v.co.x *= radius
        v.co.y *= radius
        v.co.z = v.co.z * radius + (half if v.co.z > 0 else -half)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.location = (a + b) * 0.5
    obj.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    return _finish(obj, mat, name, subdiv, lumps, seed)


def rounded_box(name, mat, loc, size, bevel=0.3, lumps=0.01, seed=0, subdiv=1):
    """A box with soft clay edges (bevel is a fraction of the smallest side)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]
        v.co.y *= size[1]
        v.co.z *= size[2]
    w = min(size) * bevel
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=w, segments=3, affect="EDGES", profile=0.5)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    return _finish(obj, mat, name, subdiv, lumps, seed)


def cylinder(name, mat, loc, radius, depth, axis="X", lumps=0.0, seed=0, subdiv=1, segments=20, bevel=0.25):
    """A soft-edged disc/cylinder (wheels, tins), axis along X, Y or Z."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segments, radius1=radius, radius2=radius, depth=depth)
    bmesh.ops.bevel(bm, geom=[e for e in bm.edges if len(e.link_faces) == 2 and abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-6],
                    offset=min(radius, depth) * bevel, segments=2, affect="EDGES", profile=0.5)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    if axis == "X":
        obj.rotation_euler = (0, math.pi / 2, 0)
    elif axis == "Y":
        obj.rotation_euler = (math.pi / 2, 0, 0)
    return _finish(obj, mat, name, subdiv, lumps, seed)


def cone(name, mat, loc, r1, r2, depth, rot=(0, 0, 0), lumps=0.0, seed=0, subdiv=1, segments=14):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segments, radius1=r1, radius2=r2, depth=depth)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    return _finish(obj, mat, name, subdiv, lumps, seed)


def lumpify(obj, amount, seed=0):
    """Pushes vertices in and out a little along their normals: hand-pressed clay, not CAD."""
    me = obj.data
    me.update()
    off = Vector((seed * 13.1, seed * 7.7, seed * 3.3))
    sx, sy, sz = obj.scale
    s = max(sx, sy, sz, 1e-6)
    for v in me.vertices:
        p = Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz)) * 3.0 + off
        n = noise.noise(p) * 0.7 + noise.noise(p * 2.3) * 0.3
        v.co += v.normal * (amount * n / s)


def join(name, objs):
    """Applies modifiers and joins objects into one mesh (keeps one material slot per material)."""
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        for m in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = name
    obj.data.name = name
    return obj


def empty(name, loc, parent=None):
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = 0.1
    bpy.context.collection.objects.link(e)
    e.location = loc
    if parent is not None:
        e.parent = parent
    return e


def seeded(seed):
    random.seed(seed)
    return random


# --- farm2: kind-named materials, hand-made wobble, baked AO ---------------------

def kind_mat(kind, name, hexcol, rough=0.82):
    """A plain material named "<kind>_<name>" (the game's clay shader reads the kind from the prefix).
    kind: clay, wood, straw, metal, cloth, stone or water."""
    full = f"{kind}_{name}"
    if full in bpy.data.materials:
        return bpy.data.materials[full]
    m = bpy.data.materials.new(full)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    r, g, b = hex_rgb(hexcol)
    bsdf.inputs["Base Color"].default_value = (r, g, b, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    return m


def slab(name, mat, loc, size, seg=0.8, bevel=0.06, rot=(0, 0, 0)):
    """A box cut into a grid about `seg` metres apart, so hand_made() can bend it. Bevel in metres."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]
        v.co.y *= size[1]
        v.co.z *= size[2]
    for axis in range(3):
        cuts = max(0, int(math.ceil(size[axis] / seg)) - 1)
        if cuts == 0:
            continue
        edges = [e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co)[axis]) > 1e-6]
        bmesh.ops.subdivide_edges(bm, edges=edges, cuts=cuts, use_grid_fill=True)
    if bevel > 0:
        outer = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > 0.5]
        bmesh.ops.bevel(bm, geom=outer, offset=min(bevel, min(size) * 0.45), segments=1 if max(size) < 1.6 else 2,
                        affect="EDGES", profile=0.5)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def prism(name, mat, loc, w, d, h, rot=(0, 0, 0)):
    """A triangular gable end: base w along x, depth d along y, apex height h."""
    bm = bmesh.new()
    pts = [(-w / 2, 0), (w / 2, 0), (0, h)]
    front = [bm.verts.new((x, d / 2, z)) for x, z in pts]
    back = [bm.verts.new((x, -d / 2, z)) for x, z in pts]
    bm.faces.new(front)
    bm.faces.new(list(reversed(back)))
    for i in range(3):
        j = (i + 1) % 3
        bm.faces.new([front[j], front[i], back[i], back[j]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.subdivide_edges(bm, edges=list(bm.edges), cuts=2, use_grid_fill=True)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    return obj


def hand_made(obj, lumps=0.02, sag=0.01, seed=0):
    """No machine-straight edges: a slow wobble (sag, as a fraction of the object's size) plus small lumps."""
    me = obj.data
    me.update()
    size = max(obj.dimensions) or 1.0
    off = Vector((seed * 5.3, seed * 2.9, seed * 8.1))
    for v in me.vertices:
        p = v.co * 0.35 + off
        w = noise.noise_vector(p)
        v.co += Vector((w.x, w.y, w.z * 0.5)) * (sag * size)
        q = v.co * 2.5 + off
        v.co += v.normal * lumps * (noise.noise(q) * 0.7 + noise.noise(q * 2.2) * 0.3)
    me.update()


def bake_ao(obj, strength=0.8, rays=14, reach=2.0, ground=True):
    """Ambient occlusion into a vertex colour attribute "Col" (exported as COLOR_0): rays from each
    vertex over its hemisphere against the object itself and the ground plane z=0."""
    from mathutils.bvhtree import BVHTree
    me = obj.data
    me.update()
    bvh = BVHTree.FromObject(obj, bpy.context.evaluated_depsgraph_get())
    rng = np.random.default_rng(7)
    dirs = rng.normal(size=(rays, 3))
    dirs /= np.linalg.norm(dirs, axis=1, keepdims=True)
    mw = obj.matrix_world
    ao = np.ones(len(me.vertices), np.float32)
    for i, v in enumerate(me.vertices):
        n = v.normal
        o = v.co + n * 0.01
        wz = (mw @ v.co).z
        hit = 0
        for d in dirs:
            dv = Vector(d)
            if dv.dot(n) < 0:
                dv = -dv
            if bvh.ray_cast(o, dv, reach)[0] is not None:
                hit += 1
            elif ground and dv.z < -0.05 and wz / -dv.z < reach:
                hit += 1
        ao[i] = 1.0 - strength * hit / rays
    attr = me.color_attributes.get("Col") or me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    for i, a in enumerate(ao):
        attr.data[i].color = (a, a, a, 1.0)
    me.color_attributes.active_color = attr


def export_glb_ao(path, objects):
    """export_glb, keeping the baked AO colours."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True, export_apply=True,
        export_animations=False, export_image_format="NONE", export_yup=True,
        export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_normals=True,
        export_texcoords=False)
