class_name RoadBuilder
extends RefCounted
## Builds the drivable road from a TrackPath: road strip, grass verges, optional walls and banking,
## each with a StaticBody3D (trimesh collision, layer 1) tagged with metadata `surface`.
##
## opts:
##   verge: float (m of grass beyond each edge, default 10), verge_drop: float (m the verge falls, default 0)
##   walls: Array of [from_m, to_m, side]  side -1 = left, 1 = right, 0 = both (no verge there)
##   bank: Array of [from_m, to_m, degrees] positive lowers the right edge
##   surfaces: Array of [from_m, to_m, &"name"] road surface in that range (default &"road")
##   wall_height: float (default 1.2)
##   wall_base_y: float, walls reach down to this height where the road is above it (raised lanes)
##   colors: Dictionary surface -> Color

const DEFAULT_COLORS := {
	&"road": Color(0.72, 0.52, 0.32), &"grass": Color(0.55, 0.66, 0.3), &"wood": Color(0.62, 0.44, 0.26),
	&"straw": Color(0.86, 0.72, 0.38), &"mud": Color(0.4, 0.28, 0.16), &"wall": Color(0.55, 0.38, 0.22),
}

const ROAD_SHADER := preload("res://shaders/road.gdshader")
const SURFACE_KINDS := {&"straw": ClayLook.Kind.STRAW, &"wood": ClayLook.Kind.WOOD, &"wall": ClayLook.Kind.WOOD}
static var _road_mats := {}

## The worn-track shader for dirt road, clay looks (two-sided) for everything else.
## The rutted-track look in another colour, without puddles (a straw path across a pen).
static func track_material(color: Color) -> ShaderMaterial:
	var m: ShaderMaterial = surface_material(&"road", color).duplicate()
	m.set_shader_parameter("puddles", 0.0)
	return m

static func surface_material(surf: StringName, color: Color) -> ShaderMaterial:
	var key := "%s/%s" % [surf, color.to_html()]
	if _road_mats.has(key):
		return _road_mats[key]
	var m: ShaderMaterial
	if surf == &"road":
		m = ShaderMaterial.new()
		m.shader = ROAD_SHADER
		m.set_shader_parameter("albedo", color)
		m.set_shader_parameter("tex_dirt", ClayLook.ground_detail("dirt"))
		m.set_shader_parameter("tex_mud", ClayLook.ground_detail("mud"))
		m.set_shader_parameter("tex_gravel", ClayLook.ground_detail("gravel"))
	else:
		m = ClayLook.two_sided(ClayLook.make(color, SURFACE_KINDS.get(surf, ClayLook.Kind.CLAY)))
	_road_mats[key] = m
	return m

static func _in_ranges(ranges: Array, d: float, length: float) -> Variant:
	for r in ranges:
		var a: float = r[0]
		var b: float = r[1]
		var inside := (d >= a and d < b) if a <= b else (d >= a or d < b)
		if inside:
			return r
	return null

static func bank_at(opts: Dictionary, d: float, length: float) -> float:
	var r: Variant = _in_ranges(opts.get("bank", []), d, length)
	return 0.0 if r == null else deg_to_rad(r[2])

static func wall_side(opts: Dictionary, d: float, length: float) -> int:
	var r: Variant = _in_ranges(opts.get("walls", []), d, length)
	return 99 if r == null else int(r[2])

static func surface_at(opts: Dictionary, d: float, length: float) -> StringName:
	var r: Variant = _in_ranges(opts.get("surfaces", []), d, length)
	return &"road" if r == null else r[2]

static func build(path: TrackPath, opts: Dictionary) -> Node3D:
	var root := Node3D.new()
	root.name = "Road"
	var verge: float = opts.get("verge", 10.0)
	var drop: float = opts.get("verge_drop", 0.0)
	var wall_h: float = opts.get("wall_height", 1.2)
	var base_y: float = opts.get("wall_base_y", INF)
	var colors: Dictionary = DEFAULT_COLORS.duplicate()
	colors.merge(opts.get("colors", {}), true)
	var faces := {}  # surface -> PackedVector3Array (triangles)
	var uvs := {}    # surface -> PackedVector2Array
	var add := func(surf: StringName, a: Vector3, b: Vector3, c: Vector3, d: Vector3, ua: Vector2, ub: Vector2, uc: Vector2, ud: Vector2) -> void:
		if not faces.has(surf):
			faces[surf] = PackedVector3Array()
			uvs[surf] = PackedVector2Array()
		# quad a-b-c-d (a,b at sample i; c,d at i+1), counter-clockwise seen from above
		faces[surf].append_array([a, c, b, b, c, d])
		uvs[surf].append_array([ua, uc, ub, ub, uc, ud])
	var n := path.n
	var L := path.length
	for i in n:
		var j := (i + 1) % n
		var di := path.s[i]
		var dj := path.s[i + 1]
		var ends := []
		for k in [[i, di], [j, dj if j != 0 else L]]:
			var idx: int = k[0]
			var d: float = k[1]
			var c := path.pos[idx]
			var t := path.tan[idx]
			var r := Vector3(-t.z, 0.0, t.x).normalized()
			var bank := bank_at(opts, fposmod(d, L), L)
			var rb := (r * cos(bank) - Vector3.UP * sin(bank))
			var hw := path.wid[idx] * 0.5
			ends.append({c = c, r = r, l = c - rb * hw, rr = c + rb * hw, d = d})
		var A: Dictionary = ends[0]
		var B: Dictionary = ends[1]
		var surf := surface_at(opts, fposmod(di, L), L)
		var va: float = A.d / 4.0
		var vb: float = B.d / 4.0
		add.call(surf, A.l, A.rr, B.l, B.rr, Vector2(0, va), Vector2(1, va), Vector2(0, vb), Vector2(1, vb))
		var ws := wall_side(opts, fposmod(di, L), L)
		for side in [-1, 1]:
			var ea: Vector3 = A.l if side < 0 else A.rr
			var eb: Vector3 = B.l if side < 0 else B.rr
			if ws == side or ws == 0:
				var up := Vector3.UP * wall_h
				var ba := Vector3(ea.x, minf(ea.y, base_y), ea.z)
				var bb := Vector3(eb.x, minf(eb.y, base_y), eb.z)
				if side < 0:
					add.call(&"wall", ea + up, ba, eb + up, bb, Vector2(0, va), Vector2(1, va), Vector2(0, vb), Vector2(1, vb))
				else:
					add.call(&"wall", ba, ea + up, bb, eb + up, Vector2(0, va), Vector2(1, va), Vector2(0, vb), Vector2(1, vb))
			elif verge > 0.0:
				var oa: Vector3 = ea + A.r * side * verge + Vector3.DOWN * drop
				var ob: Vector3 = eb + B.r * side * verge + Vector3.DOWN * drop
				if side < 0:
					add.call(&"grass", oa, ea, ob, eb, Vector2(0, va), Vector2(1, va), Vector2(0, vb), Vector2(1, vb))
				else:
					add.call(&"grass", ea, oa, eb, ob, Vector2(0, va), Vector2(1, va), Vector2(0, vb), Vector2(1, vb))
	for surf in faces:
		var st := SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		var f: PackedVector3Array = faces[surf]
		var u: PackedVector2Array = uvs[surf]
		for k in f.size():
			st.set_uv(u[k])
			st.add_vertex(f[k])
		st.generate_normals()
		var mi := MeshInstance3D.new()
		mi.name = "Mesh_%s" % surf
		mi.mesh = st.commit()
		mi.material_override = surface_material(surf, colors.get(surf, Color.GRAY))
		root.add_child(mi)
		var body := StaticBody3D.new()
		body.name = "Body_%s" % surf
		body.set_meta(&"surface", surf)
		var shape := ConcavePolygonShape3D.new()
		shape.backface_collision = true
		shape.set_faces(f)
		var cs := CollisionShape3D.new()
		cs.shape = shape
		body.add_child(cs)
		root.add_child(body)
	return root


## An open strip (shortcut, plank) along `points` with constant width; collision tagged `surface`.
static func build_strip(points: PackedVector3Array, width: float, surface: StringName, color := Color(0.8, 0.65, 0.4)) -> Node3D:
	var root := Node3D.new()
	root.name = "Strip_%s" % surface
	var f := PackedVector3Array()
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var acc := 0.0
	for i in points.size() - 1:
		var a := points[i]
		var b := points[i + 1]
		var t := (b - a)
		t.y = 0.0
		t = t.normalized()
		var r := Vector3(-t.z, 0.0, t.x) * width * 0.5
		var quad := [a - r, a + r, b - r, b + r]
		var v0 := acc / 4.0
		acc += a.distance_to(b)
		var v1 := acc / 4.0
		var uv := [Vector2(0, v0), Vector2(1, v0), Vector2(0, v1), Vector2(1, v1)]
		for k in [0, 2, 1, 1, 2, 3]:
			st.set_uv(uv[k])
			st.add_vertex(quad[k])
			f.append(quad[k])
	st.generate_normals()
	var mi := MeshInstance3D.new()
	mi.mesh = st.commit()
	mi.material_override = surface_material(surface, color)
	root.add_child(mi)
	var body := StaticBody3D.new()
	body.set_meta(&"surface", surface)
	var shape := ConcavePolygonShape3D.new()
	shape.backface_collision = true
	shape.set_faces(f)
	var cs := CollisionShape3D.new()
	cs.shape = shape
	body.add_child(cs)
	root.add_child(body)
	return root
