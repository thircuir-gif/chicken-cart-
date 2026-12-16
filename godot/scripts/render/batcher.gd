class_name Batcher
extends RefCounted
## Fewer draw calls for static scenery: the meshes under the given nodes are merged per area chunk,
## material, mesh format, shadow setting and draw distance into one MeshInstance3D each, and the
## originals are freed. The nodes themselves stay (with their metadata, colliders and anchors).

const CELL := 60.0

static func merge(nodes: Array, parent: Node3D, name := "Batched", cell := CELL) -> Node3D:
	var root := Node3D.new()
	root.name = name
	var buckets := {}   # key -> {st, mat, far, shadow}
	var inv := parent.global_transform.affine_inverse() if parent.is_inside_tree() else Transform3D.IDENTITY
	for n: Node in nodes:
		if not is_instance_valid(n):
			continue
		for mi: MeshInstance3D in _meshes(n):
			if mi.mesh == null or not mi.visible or mi.get_child_count() > 0:
				continue
			var xf := inv * mi.global_transform if mi.is_inside_tree() else _rel(parent, mi)
			# short draw distances get small chunks, so the chunk's centre (from which the distance
			# is measured) stays close to every piece in it
			var far := mi.visibility_range_end
			var size := cell if far <= 0.0 else minf(cell, far * 0.3)
			var c := Vector2i(floori(xf.origin.x / size), floori(xf.origin.z / size))
			for s in mi.mesh.get_surface_count():
				var am := mi.mesh as ArrayMesh
				if am != null and am.surface_get_primitive_type(s) != Mesh.PRIMITIVE_TRIANGLES:
					continue
				var mat := mi.get_active_material(s)
				var src: Mesh = mi.mesh
				var surf := s
				if _is_clay(mat):
					# clay of one kind shares a material: the colour goes into the vertices
					src = _baked(mi.mesh, s, mat)
					surf = 0
					mat = _shared(mat)
				var fmt := _format(src, surf)
				var key := "%d,%d|%d|%d|%d|%d" % [c.x, c.y, mat.get_instance_id() if mat else 0, fmt, mi.cast_shadow, int(mi.visibility_range_end)]
				if not buckets.has(key):
					var st := SurfaceTool.new()
					st.begin(Mesh.PRIMITIVE_TRIANGLES)
					var at := Vector3((c.x + 0.5) * size, xf.origin.y, (c.y + 0.5) * size)
					buckets[key] = {st = st, mat = mat, far = far, shadow = mi.cast_shadow, n = 0, at = at}
				var b: Dictionary = buckets[key]
				(b.st as SurfaceTool).append_from(src, surf, Transform3D(Basis(), -(b.at as Vector3)) * xf)
				b.n += 1
				var src_name := String(n.name).get_slice("_", 0)
				b["src"] = b.get("src", {})
				b.src[src_name] = int(b.src.get(src_name, 0)) + 1
			mi.queue_free()
			mi.get_parent().remove_child(mi)
	for key: String in buckets:
		var b: Dictionary = buckets[key]
		var out := MeshInstance3D.new()
		out.mesh = _with_lods((b.st as SurfaceTool).commit())
		out.position = b.at
		out.set_meta(&"sources", b.get("src", {}))
		if b.mat != null:
			out.material_override = b.mat
		out.cast_shadow = b.shadow
		out.visibility_range_end = b.far
		root.add_child(out)
	parent.add_child(root)
	root.set_meta(&"batches", buckets.size())
	return root

## The merged mesh with distance detail levels again (the imported models had them; merging drops them).
static func _with_lods(m: ArrayMesh) -> ArrayMesh:
	if m.get_surface_count() == 0 or m.get_faces().size() < 3 * 600:
		return m
	var im := ImporterMesh.new()
	im.add_surface(Mesh.PRIMITIVE_TRIANGLES, m.surface_get_arrays(0), [], {}, m.surface_get_material(0))
	im.generate_lods(60.0, 25.0, [])
	return im.get_mesh()

static var _bake_cache := {}
static var _shared_cache := {}

static func _is_clay(mat: Material) -> bool:
	return mat is ShaderMaterial and (mat as ShaderMaterial).shader != null \
		and (mat as ShaderMaterial).shader.code.contains("vertex_albedo")

## One surface of `m` with the material's colour (sRGB) in COLOR.rgb and the AO factor in COLOR.a.
static func _baked(m: Mesh, s: int, mat: ShaderMaterial) -> ArrayMesh:
	var key := "%d/%d/%d" % [m.get_instance_id(), s, mat.get_instance_id()]
	if _bake_cache.has(key):
		return _bake_cache[key]
	var a := m.surface_get_arrays(s)
	var vs: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
	var col: Color = mat.get_shader_parameter("albedo")
	var ao: bool = mat.get_shader_parameter("use_vertex_ao") == true
	var src: PackedColorArray = a[Mesh.ARRAY_COLOR] if a[Mesh.ARRAY_COLOR] != null else PackedColorArray()
	var cs := PackedColorArray()
	cs.resize(vs.size())
	if ao and src.size() == vs.size():
		for i in vs.size():
			cs[i] = Color(col.r, col.g, col.b, lerpf(0.55, 1.0, src[i].r))
	else:
		cs.fill(Color(col.r, col.g, col.b, 1.0))
	var out := []
	out.resize(Mesh.ARRAY_MAX)
	out[Mesh.ARRAY_VERTEX] = vs
	out[Mesh.ARRAY_NORMAL] = a[Mesh.ARRAY_NORMAL]
	out[Mesh.ARRAY_COLOR] = cs
	out[Mesh.ARRAY_INDEX] = a[Mesh.ARRAY_INDEX]
	var am := ArrayMesh.new()
	am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, out)
	_bake_cache[key] = am
	return am

## The vertex-coloured twin of a clay material: one per shader, kind and settings, not per colour.
static func _shared(mat: ShaderMaterial) -> ShaderMaterial:
	var key := "%d" % mat.shader.get_instance_id()
	for p in ["detail_scale", "roughness", "strength", "pattern", "mask_amount", "world_space", "lump_scale", "rim_amount"]:
		key += "/%s" % str(mat.get_shader_parameter(p))
	var d: Texture2D = mat.get_shader_parameter("detail")
	key += "/%d" % (d.get_instance_id() if d else 0)
	if not _shared_cache.has(key):
		var m: ShaderMaterial = mat.duplicate()
		m.set_shader_parameter("vertex_albedo", true)
		_shared_cache[key] = m
	return _shared_cache[key]

## Which of normal / colour / uv / index the surface has: surfaces are only merged with their like.
static func _format(m: Mesh, s: int) -> int:
	if m is ArrayMesh:
		return (m as ArrayMesh).surface_get_format(s) & (Mesh.ARRAY_FORMAT_NORMAL | Mesh.ARRAY_FORMAT_COLOR | Mesh.ARRAY_FORMAT_TEX_UV | Mesh.ARRAY_FORMAT_INDEX)
	var a := m.surface_get_arrays(s)
	var f := 0
	if a[Mesh.ARRAY_NORMAL] != null: f |= Mesh.ARRAY_FORMAT_NORMAL
	if a[Mesh.ARRAY_COLOR] != null: f |= Mesh.ARRAY_FORMAT_COLOR
	if a[Mesh.ARRAY_TEX_UV] != null: f |= Mesh.ARRAY_FORMAT_TEX_UV
	if a[Mesh.ARRAY_INDEX] != null: f |= Mesh.ARRAY_FORMAT_INDEX
	return f

static func _meshes(n: Node) -> Array:
	var out := []
	if n is MeshInstance3D:
		out.append(n)
	out.append_array(n.find_children("*", "MeshInstance3D", true, false))
	return out

static func _rel(top: Node, node: Node) -> Transform3D:
	var xf := Transform3D.IDENTITY
	var n := node
	while n != null and n != top:
		if n is Node3D:
			xf = (n as Node3D).transform * xf
		n = n.get_parent()
	return xf
