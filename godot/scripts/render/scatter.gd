class_name Scatter
extends RefCounted
## Scatters small plants (grass clumps, flowers, crops) with MultiMesh: the area is cut into 20 m cells,
## one MultiMeshInstance3D per cell and rule, drawn out to Quality.grass_range and never casting shadows.
## Nothing here has collision.
##
## rule: {mesh: Mesh or String (a Models name), per_m2: float, scale: Vector2 (min, max),
##        min_road: float (m from the road edge, default 1.5), max_height: float (m, 0 = no limit),
##        near_road_max_height: float (m, default 0.6, applies within 6 m of the road edge),
##        zones: Array[StringName] (empty = anywhere)}
## opts: edge: Callable(p: Vector3) -> float, metres from the road edge (needed for min_road and the
##       height rule); zone_of: Callable(p: Vector3) -> StringName (needed when a rule has zones); seed: int

const CELL := 40.0
const PLANT := preload("res://shaders/plant.gdshader")
const NEAR_ROAD := 6.0
const APPROX_MARGIN := 3.0
static var _meshes := {}

static func build(area: AABB, rules: Array[Dictionary], keep: Callable, ground: Callable, q := -1, opts := {}) -> Node3D:
	var root := Node3D.new()
	root.name = "Scatter"
	var rng := RandomNumberGenerator.new()
	rng.seed = int(opts.get("seed", 77))
	var edge: Callable = opts.get("edge", Callable())
	var zone_of: Callable = opts.get("zone_of", Callable())
	var density := Quality.grass_density(q)
	var range_end := Quality.grass_range(q)
	var total := 0
	var nx := maxi(1, int(ceil(area.size.x / CELL)))
	var nz := maxi(1, int(ceil(area.size.z / CELL)))
	for ri in rules.size():
		var rule: Dictionary = rules[ri]
		var mesh := mesh_of(rule.mesh)
		if mesh == null:
			continue
		var h0 := mesh.get_aabb().end.y
		var sc: Vector2 = rule.get("scale", Vector2.ONE)
		var min_road: float = rule.get("min_road", 1.5)
		var max_h: float = rule.get("max_height", 0.0)
		var near_h: float = rule.get("near_road_max_height", 0.6)
		var zones: Array = rule.get("zones", [])
		for cz in nz:
			for cx in nx:
				var x0 := area.position.x + cx * CELL
				var z0 := area.position.z + cz * CELL
				var w := minf(CELL, area.end.x - x0)
				var d := minf(CELL, area.end.z - z0)
				var want: float = rule.per_m2 * w * d * density
				var n := int(want) + int(rng.randf() < want - int(want))
				var xfs: Array[Transform3D] = []
				for i in n:
					var p := Vector3(x0 + rng.randf() * w, 0.0, z0 + rng.randf() * d)
					p.y = ground.call(p.x, p.z)
					var s := rng.randf_range(sc.x, sc.y)
					var yaw := rng.randf() * TAU
					if not keep.call(p):
						continue
					var h := h0 * s
					if max_h > 0.0 and h > max_h:
						continue
					if edge.is_valid():
						var e: float = edge.call(p)
						if e < min_road or (e < NEAR_ROAD and h > near_h):
							continue
					if not zones.is_empty() and zone_of.is_valid() and not zones.has(zone_of.call(p)):
						continue
					p.y -= 0.03 * s
					xfs.append(Transform3D(Basis(Vector3.UP, yaw).scaled(Vector3(s, s, s)), p))
				if xfs.is_empty():
					continue
				root.add_child(_cell_node(mesh, xfs, q, "S%d_%d_%d" % [ri, cx, cz]))
				total += xfs.size()
	root.set_meta(&"count", total)
	return root

## Instances at given transforms (crop rows and the like), binned into 20 m cells like build(); keeps
## each with probability Quality.grass_density(q).
static func from_transforms(xfs: Array[Transform3D], mesh: Mesh, q := -1, name := "Rows") -> Node3D:
	var root := Node3D.new()
	root.name = name
	var keep := Quality.grass_density(q)
	var rng := RandomNumberGenerator.new()
	rng.seed = 31
	var cells := {}
	for xf in xfs:
		if keep < 1.0 and rng.randf() >= keep:
			continue
		var k := Vector2i(floori(xf.origin.x / CELL), floori(xf.origin.z / CELL))
		if not cells.has(k):
			cells[k] = [] as Array[Transform3D]
		(cells[k] as Array[Transform3D]).append(xf)
	var total := 0
	for k: Vector2i in cells:
		var list: Array[Transform3D] = cells[k]
		root.add_child(_cell_node(mesh, list, q, "%s_%d_%d" % [name, k.x, k.y]))
		total += list.size()
	root.set_meta(&"count", total)
	return root

static func _cell_node(mesh: Mesh, xfs: Array[Transform3D], q: int, n: String) -> MultiMeshInstance3D:
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = mesh
	mm.instance_count = xfs.size()
	for i in xfs.size():
		mm.set_instance_transform(i, xfs[i])
	var mmi := MultiMeshInstance3D.new()
	mmi.name = n
	mmi.multimesh = mm
	mmi.set_meta(&"xforms", xfs)
	mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mmi.visibility_range_end = Quality.grass_range(q)
	mmi.visibility_range_end_margin = 4.0
	return mmi

## Every instance under a built scatter as [transform, mesh] (transforms are also kept as meta, since
## the headless renderer does not store MultiMesh buffers).
static func instances(root: Node) -> Array:
	var out := []
	for mmi: MultiMeshInstance3D in root.find_children("*", "MultiMeshInstance3D", true, false):
		for xf: Transform3D in mmi.get_meta(&"xforms", []):
			out.append([mmi.global_transform * xf, mmi.multimesh.mesh])
	return out

## A single mesh for MultiMesh: a Mesh as is, or a model's parts merged with their clay materials
## baked into the surfaces. Cached by name.
static func mesh_of(src: Variant) -> Mesh:
	if src is Mesh:
		return src
	var n := str(src)
	if _meshes.has(n):
		return _meshes[n]
	var model := Models.make(n)
	var out: ArrayMesh = null
	if model != null:
		var parts := ArrayMesh.new()
		_merge(model, Transform3D.IDENTITY, parts)
		model.free()
		out = _baked(parts)
	_meshes[n] = out
	return out

## One surface with the clay colours (times the baked AO) in the vertex colours, drawn with the
## swaying plant shader: one draw call per plant kind and cell instead of one per material.
static func _baked(parts: ArrayMesh) -> ArrayMesh:
	var vs := PackedVector3Array()
	var ns := PackedVector3Array()
	var cs := PackedColorArray()
	var idx := PackedInt32Array()
	for s in parts.get_surface_count():
		var a := parts.surface_get_arrays(s)
		var col := ClayLook.color_of(parts.surface_get_material(s))
		var v: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
		var nr: PackedVector3Array = a[Mesh.ARRAY_NORMAL] if a[Mesh.ARRAY_NORMAL] != null else PackedVector3Array()
		var vc: PackedColorArray = a[Mesh.ARRAY_COLOR] if a[Mesh.ARRAY_COLOR] != null else PackedColorArray()
		var base := vs.size()
		for i in v.size():
			vs.append(v[i])
			ns.append(nr[i] if i < nr.size() else Vector3.UP)
			var ao := vc[i].r if i < vc.size() else 1.0
			var c := col * lerpf(0.55, 1.0, ao)
			c.a = 1.0
			cs.append(c)
		if a[Mesh.ARRAY_INDEX] != null:
			for i: int in a[Mesh.ARRAY_INDEX]:
				idx.append(base + i)
		else:
			for i in v.size():
				idx.append(base + i)
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = vs
	arrays[Mesh.ARRAY_NORMAL] = ns
	arrays[Mesh.ARRAY_COLOR] = cs
	arrays[Mesh.ARRAY_INDEX] = idx
	var out := ArrayMesh.new()
	out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	var mat := ShaderMaterial.new()
	mat.shader = PLANT
	mat.set_shader_parameter("height", maxf(0.2, parts.get_aabb().end.y))
	mat.set_shader_parameter("sway", clampf(parts.get_aabb().end.y * 0.05, 0.02, 0.1))
	out.surface_set_material(0, mat)
	return out

static func _merge(node: Node, xf: Transform3D, out: ArrayMesh) -> void:
	var here := xf
	if node is Node3D:
		here = xf * (node as Node3D).transform
	if node is MeshInstance3D:
		var mi := node as MeshInstance3D
		for s in mi.mesh.get_surface_count():
			var arrays := mi.mesh.surface_get_arrays(s)
			var v: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
			for i in v.size():
				v[i] = here * v[i]
			arrays[Mesh.ARRAY_VERTEX] = v
			if arrays[Mesh.ARRAY_NORMAL] != null:
				var nr: PackedVector3Array = arrays[Mesh.ARRAY_NORMAL]
				var b := here.basis.inverse().transposed()
				for i in nr.size():
					nr[i] = (b * nr[i]).normalized()
				arrays[Mesh.ARRAY_NORMAL] = nr
			arrays[Mesh.ARRAY_TANGENT] = null
			out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
			out.surface_set_material(out.get_surface_count() - 1, mi.get_active_material(s))
	for c in node.get_children():
		_merge(c, here, out)

## Keep-filter for scattering beside a track: false within `min_road` of the road edge or inside any of
## the `extra_clear` areas (each a Callable(p: Vector3) -> bool, true = keep clear). `approx`
## (Callable(p) -> float, metres from the nearest road or shortcut edge, accurate to about 2 m) lets far
## points skip the exact checks: past min_road + 3 m only the extra areas flagged `always` are tested.
static func road_keep(path: TrackPath, extra_clear: Array[Callable], min_road: float, approx := Callable(), always: Array[Callable] = []) -> Callable:
	return func(p: Vector3) -> bool:
		if approx.is_valid() and float(approx.call(p)) > min_road + APPROX_MARGIN:
			for f in always:
				if f.call(p):
					return false
			return true
		var pr := path.project(p)
		if absf(pr.lateral) - pr.width * 0.5 < min_road:
			return false
		for f in extra_clear:
			if f.call(p):
				return false
		for f in always:
			if f.call(p):
				return false
		return true

## Metres from the road's edge (negative on the road); with `approx`, far points use that instead.
static func road_edge(path: TrackPath, approx := Callable()) -> Callable:
	return func(p: Vector3) -> float:
		if approx.is_valid():
			var a: float = approx.call(p)
			if a > NEAR_ROAD + APPROX_MARGIN:
				return a
		var pr := path.project(p)
		return absf(pr.lateral) - pr.width * 0.5

## A clear-area test for a strip along `points`, `width` wide plus `margin` each side.
static func corridor(points: PackedVector3Array, width: float, margin: float) -> Callable:
	var lo := Vector2(INF, INF)
	var hi := Vector2(-INF, -INF)
	for p in points:
		lo = Vector2(minf(lo.x, p.x), minf(lo.y, p.z))
		hi = Vector2(maxf(hi.x, p.x), maxf(hi.y, p.z))
	var r := width * 0.5 + margin
	return func(p: Vector3) -> bool:
		if p.x < lo.x - r or p.x > hi.x + r or p.z < lo.y - r or p.z > hi.y + r:
			return false
		for i in points.size() - 1:
			var q := Geometry3D.get_closest_point_to_segment(p, points[i], points[i + 1])
			if Vector2(q.x - p.x, q.z - p.z).length() < r:
				return true
		return false
