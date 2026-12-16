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
			node.add_child(m)
		# the whole ring is one mesh with its colours in the vertices: one draw call
		var pieces := node.get_children()
		node.set_meta(&"pieces", pieces.size())
		node.add_child(_baked(pieces, node, float(ring.fog)))
		for pc: Node in pieces:
			pc.free()
	return root

## The pieces' meshes in one surface, each vertex carrying its clay colour mixed towards the fog.
static func _baked(pieces: Array, top: Node, fog: float) -> MeshInstance3D:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for pc: Node in pieces:
		for mi: MeshInstance3D in pc.find_children("*", "MeshInstance3D", true, false):
			var xf := FarmLife.rel(top, mi)
			for s in mi.mesh.get_surface_count():
				var col := ClayLook.color_of(mi.get_active_material(s)).lerp(FOG, fog)
				var a := mi.mesh.surface_get_arrays(s)
				var vs: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
				var idx: PackedInt32Array = a[Mesh.ARRAY_INDEX] if a[Mesh.ARRAY_INDEX] != null else PackedInt32Array(range(vs.size()))
				for i in idx:
					st.set_color(col)
					st.add_vertex(xf * vs[i])
	var out := MeshInstance3D.new()
	out.name = "Baked"
	out.mesh = st.commit()
	out.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	out.material_override = _material()
	return out

static func _material() -> StandardMaterial3D:
	if not _mats.has("baked"):
		var mat := StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.vertex_color_use_as_albedo = true
		mat.vertex_color_is_srgb = true
		mat.cull_mode = BaseMaterial3D.CULL_DISABLED
		_mats["baked"] = mat
	return _mats["baked"]
