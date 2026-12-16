class_name ClayLook
extends RefCounted
## Gives everything the hand-made clay finish with one shader (res://shaders/clay.gdshader): big lumps,
## fine thumbprints or grain, and a per-kind surface (wood, straw, metal, cloth, stone, water) picked
## from the material name prefix ("wood_door" is wood). Each source material is converted once and shared.

enum Kind { CLAY, WOOD, STRAW, METAL, CLOTH, STONE, WATER }

const SHADER := preload("res://shaders/clay.gdshader")
const NAMES := ["clay", "wood", "straw", "metal", "cloth", "stone", "water"]
const DETAIL := "res://assets/textures/detail/%s_%d.png"
## Per kind: detail_scale, roughness, strength, pattern, rust.
const PARAMS := {
	Kind.CLAY: [2.2, 0.8, 0.9, 0.6, 0.0],
	Kind.WOOD: [1.1, 0.75, 1.0, 0.9, 0.0],
	Kind.STRAW: [2.4, 0.9, 1.0, 0.8, 0.0],
	Kind.METAL: [1.4, 0.55, 0.8, 0.6, 1.0],
	Kind.CLOTH: [3.0, 0.95, 0.8, 0.7, 0.0],
	Kind.STONE: [0.9, 0.9, 1.0, 0.9, 0.0],
	Kind.WATER: [0.6, 0.12, 0.35, 0.2, 0.0],
}

static var _cache := {}    # source material -> clay material
static var _two_sided: Shader

static func kind_of(material_name: String) -> int:
	var pre := material_name.get_slice("_", 0).to_lower()
	var i := NAMES.find(pre)
	return i if i > 0 else Kind.CLAY

## Packed detail texture (RG normal, B brightness, A mask) for `kind` at the quality's size.
static func detail(kind: int, q := -1) -> Texture2D:
	return load(DETAIL % [NAMES[kind], Quality.texture_size(q)])

static func ground_detail(name: String, q := -1) -> Texture2D:
	return load(DETAIL % ["ground_" + name, Quality.texture_size(q)])

static func apply(root: Node, strength := 1.0) -> void:
	for m: MeshInstance3D in root.find_children("*", "MeshInstance3D", true, false):
		_apply_mesh(m, strength)
	if root is MeshInstance3D:
		_apply_mesh(root, strength)

static func _apply_mesh(m: MeshInstance3D, strength: float) -> void:
	if m.mesh == null:
		return
	for i in m.mesh.get_surface_count():
		var src := m.get_surface_override_material(i)
		if src == null:
			src = m.mesh.surface_get_material(i)
		if src is ShaderMaterial:
			continue
		m.set_surface_override_material(i, clay_of(src as BaseMaterial3D, strength))

## A clay material of the right kind made from `src` (colour, roughness, name), or plain clay for null.
static func clay_of(src: BaseMaterial3D, strength := 1.0) -> ShaderMaterial:
	if src != null and _cache.has(src):
		return _cache[src]
	var kind := Kind.CLAY
	var mat := ShaderMaterial.new()
	mat.shader = SHADER
	var col := Color(0.8, 0.6, 0.45)
	if src != null:
		mat.resource_name = src.resource_name
		kind = kind_of(src.resource_name)
		col = src.albedo_color
		mat.set_shader_parameter("use_vertex_ao", src.vertex_color_use_as_albedo)
	set_kind(mat, kind, strength)
	mat.set_shader_parameter("albedo", col)
	if src != null:
		_cache[src] = mat
	return mat

static func set_kind(mat: ShaderMaterial, kind: int, strength := 1.0) -> void:
	var p: Array = PARAMS[kind]
	mat.set_shader_parameter("detail", detail(kind))
	mat.set_shader_parameter("detail_scale", p[0])
	mat.set_shader_parameter("roughness", p[1])
	mat.set_shader_parameter("strength", p[2] * strength)
	mat.set_shader_parameter("pattern", p[3])
	mat.set_shader_parameter("mask_amount", p[4])
	mat.set_meta(&"kind", kind)

## A copy of `mat` in colour `color`.
static func tint(mat: ShaderMaterial, color: Color) -> ShaderMaterial:
	var m: ShaderMaterial = mat.duplicate()
	m.set_shader_parameter("albedo", color)
	return m

## Plain clay of `kind` in `color`.
static func make(color: Color, kind := Kind.CLAY) -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = SHADER
	set_kind(m, kind)
	m.set_shader_parameter("albedo", color)
	return m

## A copy of `mat` drawn from both sides (thin pieces such as gable ends).
static func two_sided(mat: ShaderMaterial) -> ShaderMaterial:
	if _two_sided == null:
		_two_sided = Shader.new()
		_two_sided.code = SHADER.code.replace("cull_back", "cull_disabled")
	var m: ShaderMaterial = mat.duplicate()
	m.shader = _two_sided
	return m

static func color_of(mat: Material) -> Color:
	if mat is ShaderMaterial:
		return (mat as ShaderMaterial).get_shader_parameter("albedo")
	if mat is BaseMaterial3D:
		return (mat as BaseMaterial3D).albedo_color
	return Color.BLACK
