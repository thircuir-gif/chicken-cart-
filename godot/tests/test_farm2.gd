extends RefCounted
## The richer Blender models (godot/assets/models/farm2).

var stage: Node3D
var tree: SceneTree

const VILLAGE := ["farmhouse2", "cottage_a", "cottage_b", "cottage_c", "pub", "chapel", "shop", "greenhouse",
	"coop", "silo", "water_tower", "stable", "outhouse"]

const BIG := ["farmhouse2", "pub"]

static func kinds_in(n: Node) -> Array[int]:
	var out: Array[int] = []
	for mi: MeshInstance3D in n.find_children("*", "MeshInstance3D", true, false):
		for i in mi.mesh.get_surface_count():
			var mat := mi.get_active_material(i)
			if mat != null and mat.has_meta(&"kind"):
				out.append(mat.get_meta(&"kind"))
	return out

static func tris(n: Node) -> int:
	var t := 0
	for mi: MeshInstance3D in n.find_children("*", "MeshInstance3D", true, false):
		for i in mi.mesh.get_surface_count():
			var a := mi.mesh.surface_get_arrays(i)
			var idx: PackedInt32Array = a[Mesh.ARRAY_INDEX]
			t += (idx.size() if idx.size() > 0 else (a[Mesh.ARRAY_VERTEX] as PackedVector3Array).size()) / 3
	return t

func test_village_models_load() -> void:
	for n in VILLAGE:
		T.ok(Models.exists(n), "%s exists" % n)
		var m := Models.make(n)
		if m == null:
			continue
		T.ok(m.find_children("*", "MeshInstance3D", true, false).size() > 0, "%s has meshes" % n)
		T.ok(kinds_in(m).any(func(k: int) -> bool: return k != ClayLook.Kind.CLAY), "%s has wood/stone/straw/metal" % n)
		var cap := 12500 if n in BIG else 6000
		T.ok(tris(m) <= cap, "%s within %d triangles: %d" % [n, cap, tris(m)])
		m.free()

func test_buildings_have_chimney_anchor() -> void:
	for n in ["cottage_a", "cottage_b", "cottage_c", "pub", "farmhouse2"]:
		var m := Models.make(n)
		T.ok(m != null and m.find_child("chimney", true, false) != null, "%s has a chimney anchor" % n)
		if m != null:
			m.free()

func test_vertex_ao_present() -> void:
	var m := Models.make("cottage_a")
	T.ok(m != null, "cottage loads")
	if m == null:
		return
	var mi: MeshInstance3D = m.find_children("*", "MeshInstance3D", true, false)[0]
	var a := mi.mesh.surface_get_arrays(0)
	T.ok(a[Mesh.ARRAY_COLOR] != null and (a[Mesh.ARRAY_COLOR] as PackedColorArray).size() > 0, "baked AO colours")
	var mat := mi.get_active_material(0) as ShaderMaterial
	T.ok(mat != null and mat.get_shader_parameter("use_vertex_ao") == true, "shader uses the AO")
	m.free()

const PROPS := ["beam_set", "hay_loft", "ladder", "lantern", "tool_rack", "cart_wheel", "sacks", "stall2",
	"tractor2", "farm_truck", "trailer", "bicycle", "wheelbarrow", "milk_float",
	"churn", "bucket", "sack", "crate2", "barrel", "watering_can", "pitchfork", "oil_drum", "tyre", "gas_bottle",
	"signpost", "letterbox", "scarecrow", "gate2", "wall_stone", "hedge", "bunting", "notice_board", "band_stand",
	"hay_stand", "jetty", "rowing_boat", "water_mill", "trough", "muck_heap"]
const VEHICLES := ["tractor2", "farm_truck", "trailer", "bicycle", "wheelbarrow", "milk_float"]
const BIG_PROPS := ["bunting", "hay_loft", "stall2", "band_stand", "hay_stand", "jetty", "water_mill", "beam_set"]

func test_props_load() -> void:
	for n in PROPS:
		T.ok(Models.exists(n), "%s exists" % n)
		var m := Models.make(n)
		if m == null:
			continue
		var cap := 6000 if n in VEHICLES or n in BIG_PROPS else 1500
		T.ok(tris(m) <= cap, "%s within %d triangles: %d" % [n, cap, tris(m)])
		m.free()
	var mill := Models.make("water_mill")
	T.ok(mill != null and mill.find_child("wheel", true, false) != null, "water mill has a turning wheel")
	var lamp := Models.make("lantern")
	T.ok(lamp != null and lamp.find_child("light", true, false) != null, "lantern has a light anchor")
	var tr := Models.make("tractor2")
	T.ok(tr != null and tr.find_children("wheels_*", "", true, false).size() >= 4, "tractor has four wheels")
	for n in [mill, lamp, tr]:
		if n != null:
			n.free()
