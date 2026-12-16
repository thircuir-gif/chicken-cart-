class_name Horizon
extends RefCounted
## The far horizon round a track, in three rings facing the centre: near patchwork hills (ring0), big
## far hills (ring1), and silhouettes of woods, a village and a church (ring2). Unshaded and tinted
## towards the fog colour, further rings more so; no shadows, no collision.

const FOG := Color(0.96, 0.82, 0.66)
static var _mats := {}

static func build(centre: Vector3, radius: float, q := -1, ground := Callable()) -> Node3D:
	var root := Node3D.new()
	root.name = "Horizon"
	var lvl := Quality.props(q)
	var rings := [
		{models = ["hill_card"], r = radius * 0.8, n = [8, 10, 12][lvl], scale = 1.0, fog = 0.25, sink = 2.0},
		{models = ["hill_card"], r = radius, n = [8, 9, 10][lvl], scale = 1.9, fog = 0.45, sink = 4.0},
		{models = ["wood_edge", "village_far", "wood_edge", "church_far", "wood_edge", "hill_card"], r = radius * 1.25, n = [8, 10, 12][lvl], scale = 1.6, fog = 0.6, sink = 1.0},
	]
	var rng := RandomNumberGenerator.new()
	rng.seed = 404
	for i in rings.size():
		var ring: Dictionary = rings[i]
		var node := Node3D.new()
		node.name = "ring%d" % i
		root.add_child(node)
		var n: int = ring.n
		for k in n:
			var ang := (k + rng.randf_range(-0.2, 0.2) + i * 0.33) * TAU / n
			var p := centre + Vector3(cos(ang), 0.0, sin(ang)) * float(ring.r) * rng.randf_range(0.95, 1.05)
			var models: Array = ring.models
			var m := Models.make(models[k % models.size()])
			if m == null:
				continue
			var y := centre.y
			if ground.is_valid():
				y = ground.call(p.x, p.z)
			p.y = y - float(ring.sink)
			m.position = p
			m.rotation.y = atan2(centre.x - p.x, centre.z - p.z) + PI + rng.randf_range(-0.15, 0.15)
			var s: float = ring.scale * rng.randf_range(0.85, 1.2)
			m.scale = Vector3(s, s * rng.randf_range(0.8, 1.15), s)
			_flatten(m, ring.fog)
			node.add_child(m)
	return root

## Unshaded copies of the clay colours, mixed towards the fog.
static func _flatten(m: Node, fog: float) -> void:
	for mi: MeshInstance3D in m.find_children("*", "MeshInstance3D", true, false):
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		for s in mi.mesh.get_surface_count():
			var col := ClayLook.color_of(mi.get_active_material(s))
			var key := "%s/%s" % [col.to_html(), fog]
			if not _mats.has(key):
				var mat := StandardMaterial3D.new()
				mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
				mat.albedo_color = col.lerp(FOG, fog)
				mat.vertex_color_use_as_albedo = false
				_mats[key] = mat
			mi.set_surface_override_material(s, _mats[key])
