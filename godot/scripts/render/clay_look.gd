class_name ClayLook
extends RefCounted
## Gives imported Blender models the clay finish: the shared thumbprint normal map (triplanar, as the
## shapes have no UVs) and a soft warm rim. Each source material is converted once and shared.

const NORMAL := preload("res://assets/textures/clay_normal.png")
static var _cache := {}   # source material -> clay material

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
		m.set_surface_override_material(i, clay_of(src as BaseMaterial3D, strength))

static func clay_of(src: BaseMaterial3D, strength := 1.0) -> StandardMaterial3D:
	if src != null and _cache.has(src):
		return _cache[src]
	var mat := StandardMaterial3D.new()
	if src != null:
		mat.resource_name = src.resource_name
		mat.albedo_color = src.albedo_color
		mat.roughness = maxf(src.roughness, 0.35)
	else:
		mat.albedo_color = Color(0.8, 0.6, 0.45)
		mat.roughness = 0.8
	mat.metallic = 0.0
	mat.normal_enabled = true
	mat.normal_texture = NORMAL
	mat.normal_scale = strength
	mat.uv1_triplanar = true
	mat.uv1_world_triplanar = false
	mat.uv1_scale = Vector3(3.0, 3.0, 3.0)
	mat.rim_enabled = true
	mat.rim = 0.25
	mat.rim_tint = 0.6
	mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	if src != null:
		_cache[src] = mat
	return mat
