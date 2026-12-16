class_name TerrainBuilder
extends RefCounted
## Rolling ground around a track that rises to meet the roads (embankments, hills) and has a
## heightmap collision tagged `grass`. Roads in `exclude` ranges (bridges, lofts) are ignored.

## sources: Array of {points: PackedVector3Array, widths: PackedFloat32Array (or width: float)}
## opts: cell (m), margin (m), falloff (m), pits: Array of {center: Vector3, radius, depth}
const SHOULDER := 3.0

static func build(sources: Array, opts := {}) -> Node3D:
	var cell: float = opts.get("cell", 2.5)
	var margin: float = opts.get("margin", 80.0)
	var falloff: float = opts.get("falloff", 28.0)
	var lo := Vector2(INF, INF)
	var hi := Vector2(-INF, -INF)
	for s in sources:
		for p in s.points:
			lo = Vector2(minf(lo.x, p.x), minf(lo.y, p.z))
			hi = Vector2(maxf(hi.x, p.x), maxf(hi.y, p.z))
	lo -= Vector2(margin, margin)
	hi += Vector2(margin, margin)
	var W := int(ceil((hi.x - lo.x) / cell)) + 1
	var D := int(ceil((hi.y - lo.y) / cell)) + 1
	var best_d := PackedFloat32Array()
	best_d.resize(W * D)
	best_d.fill(INF)
	var road_h := PackedFloat32Array()
	road_h.resize(W * D)
	var edge := PackedFloat32Array()   # half width of the nearest road
	edge.resize(W * D)
	var cap := PackedFloat32Array()    # no higher than any road whose edge or shoulder this point is on
	cap.resize(W * D)
	cap.fill(INF)
	for s in sources:
		var pts: PackedVector3Array = s.points
		var widths: PackedFloat32Array = s.get("widths", PackedFloat32Array())
		var step := maxi(1, int(1.5 / 0.5))
		for i in range(0, pts.size(), step):
			var p := pts[i]
			var nx := pts[mini(i + 1, pts.size() - 1)] - pts[maxi(i - 1, 0)]
			var tl := Vector2(nx.x, nx.z).length()
			var tx := nx.x / tl if tl > 0.0 else 0.0
			var tz := nx.z / tl if tl > 0.0 else 0.0
			var hw: float = (widths[i] if widths.size() > i else s.get("width", 8.0)) * 0.5
			var reach := hw + falloff
			var cx0 := int(floor((p.x - reach - lo.x) / cell))
			var cx1 := int(ceil((p.x + reach - lo.x) / cell))
			var cz0 := int(floor((p.z - reach - lo.y) / cell))
			var cz1 := int(ceil((p.z + reach - lo.y) / cell))
			for cz in range(maxi(cz0, 0), mini(cz1, D - 1) + 1):
				for cx in range(maxi(cx0, 0), mini(cx1, W - 1) + 1):
					var wx := lo.x + cx * cell
					var wz := lo.y + cz * cell
					var d := Vector2(wx - p.x, wz - p.z).length()
					var k := cz * W + cx
					var e0 := d - hw
					# only samples straight across from this point (not further up or down the same road)
					if e0 < SHOULDER and absf((wx - p.x) * tx + (wz - p.z) * tz) < 1.0:
						cap[k] = minf(cap[k], p.y - (0.3 if e0 <= 0.0 else 0.12))
					if d < best_d[k]:
						best_d[k] = d
						road_h[k] = p.y
						edge[k] = hw
	var heights := PackedFloat32Array()
	heights.resize(W * D)
	var noise := FastNoiseLite.new()
	noise.seed = int(opts.get("seed", 5))
	noise.frequency = 0.004
	var hill: float = opts.get("hills", 9.0)
	for cz in D:
		for cx in W:
			var k := cz * W + cx
			var wx := lo.x + cx * cell
			var wz := lo.y + cz * cell
			var d := best_d[k]
			var far := clampf((d - edge[k] - falloff) / 90.0, 0.0, 1.0) if d < INF else 1.0
			var base := maxf(0.0, noise.get_noise_2d(wx, wz)) * hill * far
			var h := base
			if d < INF:
				var e := d - edge[k]
				if e <= 0.0:
					h = road_h[k] - 0.3
				elif e < SHOULDER:
					# a flat shoulder a grid cell wide, so the blend never pokes up through the road edge
					h = road_h[k] - 0.12
				else:
					var f := smoothstep(0.0, falloff, e - SHOULDER)
					h = lerpf(road_h[k] - 0.12, base, f)
			for pit in opts.get("pits", []):
				var pd := Vector2(wx - pit.center.x, wz - pit.center.z).length()
				if pd < pit.radius:
					h = minf(h, pit.center.y - pit.depth * (1.0 - smoothstep(pit.radius * 0.6, pit.radius, pd)))
			heights[k] = minf(h, cap[k])
	# mesh
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var col_a: Color = opts.get("color", Color(0.56, 0.66, 0.3))
	var col_b: Color = col_a.darkened(0.12)
	var vnoise := FastNoiseLite.new()
	vnoise.frequency = 0.02
	for cz in D:
		for cx in W:
			var k := cz * W + cx
			var wx := lo.x + cx * cell
			var wz := lo.y + cz * cell
			st.set_color(col_a.lerp(col_b, clampf(vnoise.get_noise_2d(wx, wz) * 0.5 + 0.5, 0.0, 1.0)))
			st.set_uv(Vector2(wx, wz) / 6.0)
			st.add_vertex(Vector3(wx, heights[k], wz))
	for cz in D - 1:
		for cx in W - 1:
			var a := cz * W + cx
			var b := a + 1
			var c := a + W
			var d := c + 1
			st.add_index(a); st.add_index(b); st.add_index(c)
			st.add_index(b); st.add_index(d); st.add_index(c)
	st.generate_normals()
	var root := Node3D.new()
	root.name = "Terrain"
	var mi := MeshInstance3D.new()
	mi.name = "Ground"
	mi.mesh = st.commit()
	var mat := StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo = true
	mat.roughness = 1.0
	mi.material_override = mat
	root.add_child(mi)
	var body := StaticBody3D.new()
	body.name = "Body_grass"
	body.set_meta(&"surface", &"grass")
	var hm := HeightMapShape3D.new()
	hm.map_width = W
	hm.map_depth = D
	hm.map_data = heights
	var cs := CollisionShape3D.new()
	cs.shape = hm
	# heightmap is centred on its origin with 1 m spacing
	cs.transform = Transform3D(Basis.from_scale(Vector3(cell, 1.0, cell)), Vector3(lo.x + (W - 1) * cell * 0.5, 0.0, lo.y + (D - 1) * cell * 0.5))
	body.add_child(cs)
	root.add_child(body)
	root.set_meta(&"heights", heights)
	root.set_meta(&"grid", [lo, cell, W, D])
	var road_e := PackedFloat32Array()
	road_e.resize(W * D)
	for k in W * D:
		road_e[k] = best_d[k] - edge[k] if best_d[k] < INF else FAR
	root.set_meta(&"road_e", road_e)
	return root

const FAR := 1000.0

## Metres from the nearest road or shortcut edge at (x, z), from the build grid (about 2 m accuracy;
## FAR beyond the ground's falloff). Raised lanes (not sources) do not count.
static func road_edge_at(terrain: Node3D, x: float, z: float) -> float:
	var g: Array = terrain.get_meta(&"grid")
	var lo: Vector2 = g[0]
	var cell: float = g[1]
	var W: int = g[2]
	var D: int = g[3]
	var e: PackedFloat32Array = terrain.get_meta(&"road_e")
	var fx := clampf((x - lo.x) / cell, 0.0, W - 1.001)
	var fz := clampf((z - lo.y) / cell, 0.0, D - 1.001)
	var ix := int(fx)
	var iz := int(fz)
	# the smallest corner (never overestimates by more than a cell diagonal)
	return minf(minf(e[iz * W + ix], e[iz * W + ix + 1]), minf(e[(iz + 1) * W + ix], e[(iz + 1) * W + ix + 1]))

const GROUND_SHADER := preload("res://shaders/ground.gdshader")
const ROAD_FADE := 12.0

## Paints the ground's vertex colours for the ground shader and gives it that shader:
## R road nearness (1 within 1 m of a road edge, 0 at 12 m), G slope (0 flat, 1 at 35 degrees or more),
## B mud and A gravel from `zones` ({kind = &"mud"/&"gravel", centre: Vector3, radius}); a zone is full
## strength out to 70% of its radius and fades over the rest.
static func paint(terrain: Node3D, zones: Array) -> void:
	var mi := terrain.get_node("Ground") as MeshInstance3D
	var g: Array = terrain.get_meta(&"grid")
	var lo: Vector2 = g[0]
	var cell: float = g[1]
	var W: int = g[2]
	var D: int = g[3]
	var h: PackedFloat32Array = terrain.get_meta(&"heights")
	var road_e: PackedFloat32Array = terrain.get_meta(&"road_e")
	var arrays := mi.mesh.surface_get_arrays(0)
	var cols := PackedColorArray()
	cols.resize(W * D)
	var steep := tan(deg_to_rad(35.0))
	for cz in D:
		for cx in W:
			var k := cz * W + cx
			var wx := lo.x + cx * cell
			var wz := lo.y + cz * cell
			var r := 1.0 - smoothstep(1.0, ROAD_FADE, road_e[k])
			var dx := (h[cz * W + mini(cx + 1, W - 1)] - h[cz * W + maxi(cx - 1, 0)]) / (2.0 * cell)
			var dz := (h[mini(cz + 1, D - 1) * W + cx] - h[maxi(cz - 1, 0) * W + cx]) / (2.0 * cell)
			var gs := clampf(Vector2(dx, dz).length() / steep, 0.0, 1.0)
			var mud := 0.0
			var gravel := 0.0
			for z in zones:
				var c: Vector3 = z.centre
				var rad: float = z.radius
				var w := 1.0 - smoothstep(rad * 0.7, rad, Vector2(wx - c.x, wz - c.z).length())
				if z.kind == &"mud":
					mud = maxf(mud, w)
				else:
					gravel = maxf(gravel, w)
			cols[k] = Color(r, gs, mud, gravel)
	arrays[Mesh.ARRAY_COLOR] = cols
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	mi.mesh = mesh
	mi.material_override = ground_material()

static var _ground_mat: ShaderMaterial

static func ground_material() -> ShaderMaterial:
	if _ground_mat == null:
		_ground_mat = ShaderMaterial.new()
		_ground_mat.shader = GROUND_SHADER
		for n in ["grass", "dry", "dirt", "mud", "gravel"]:
			_ground_mat.set_shader_parameter("tex_" + n, ClayLook.ground_detail(n))
	return _ground_mat

## Height of a built terrain at (x, z) by bilinear interpolation.
static func height_at(terrain: Node3D, x: float, z: float) -> float:
	var g: Array = terrain.get_meta(&"grid")
	var lo: Vector2 = g[0]
	var cell: float = g[1]
	var W: int = g[2]
	var D: int = g[3]
	var h: PackedFloat32Array = terrain.get_meta(&"heights")
	var fx := clampf((x - lo.x) / cell, 0.0, W - 1.001)
	var fz := clampf((z - lo.y) / cell, 0.0, D - 1.001)
	var ix := int(fx)
	var iz := int(fz)
	var tx := fx - ix
	var tz := fz - iz
	var a := lerpf(h[iz * W + ix], h[iz * W + ix + 1], tx)
	var b := lerpf(h[(iz + 1) * W + ix], h[(iz + 1) * W + ix + 1], tx)
	return lerpf(a, b, tz)
