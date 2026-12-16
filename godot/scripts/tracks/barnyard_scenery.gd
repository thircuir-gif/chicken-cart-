class_name BarnyardScenery
extends RefCounted
## Dresses the Barnyard Run: warm late-afternoon sky and sun, the barn's walls and roof (built on the same
## boxes as its collision shell), stalls with a cow and a goat, the farmhouse, windmill, trees, fences,
## washing line, hay, and the farm life. Every solid prop is kept clear of the road and the shortcuts.

const SEED := 2026

class Ctx:
	var t: Barnyard
	var root: Node3D
	var life: Node3D
	var rng := RandomNumberGenerator.new()
	var mats := {}
	var q := Quality.HIGH          # detail level the dressing is built for
	var spots: Array[Vector4] = [] # placed props: x, y, z, radius (the dressing keeps them apart)
	var zone: Callable             # section of a ground point (BarnyardSections.zone_grid)
	func ground(x: float, z: float) -> float:
		return TerrainBuilder.height_at(t.terrain, x, z)
	func at(d: float, lateral: float) -> Vector3:
		var p := t.path.point_at(d, lateral)
		p.y = ground(p.x, p.z)
		return p
	func mat(c: Color, kind := ClayLook.Kind.CLAY) -> ShaderMaterial:
		var key := "%s/%d" % [c.to_html(), kind]
		if not mats.has(key):
			mats[key] = ClayLook.make(c, kind)
		return mats[key]

static func build(t: Barnyard, q := -1) -> Node3D:
	var c := Ctx.new()
	c.t = t
	c.q = Quality.props(q)
	c.rng.seed = SEED
	c.root = Node3D.new()
	c.root.name = "Scenery"
	t.add_child(c.root)
	c.life = Node3D.new()
	c.life.name = "Life"
	c.root.add_child(c.life)
	c.root.add_child(BarnyardAtmosphere.build(t, c.q))
	_barn(c)
	_buildings(c)
	_trees(c)
	_fences_and_hay(c)
	_pond(c)
	_animals(c)
	BarnyardDressing.dress(c)
	_batch(c)
	_life_ranges(c)
	return c.root

## The moving life is drawn only nearby: small creatures to 60 / 90 / 130 m by quality, big machines
## and crowds further.
static func _life_ranges(c: Ctx) -> void:
	var small: float = [60.0, 90.0, 130.0][c.q]
	var big: float = [150.0, 220.0, 0.0][c.q]
	for n: Node in c.life.get_children():
		for g: GeometryInstance3D in n.find_children("*", "GeometryInstance3D", true, false):
			if g.visibility_range_end > 0.0:
				continue
			var size := g.get_aabb().size * (g as Node3D).global_transform.basis.get_scale() if g.is_inside_tree() else g.get_aabb().size
			var crowd := g is MultiMeshInstance3D
			var is_big := maxf(size.x, maxf(size.y, size.z)) > 4.0
			g.visibility_range_end = big if crowd or is_big else small
			# small creatures cast no shadow (crowds keep body shadows, see FarmLife.Crowd)
			if not crowd and not is_big:
				g.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

## Merges the meshes of everything that stands still (props, fences, the barn) per area chunk:
## hundreds of draw calls become a few dozen. Animated props keep their own meshes.
static func _batch(c: Ctx) -> void:
	var still := []
	for n: Node in c.root.get_children():
		if not (n.has_meta(&"radius") or n.has_meta(&"structure") or n.name == &"Barn"):
			continue
		if n.find_children("*", "Node", true, false).any(func(k: Node) -> bool: return k is FarmLife.Spin or k is FarmLife.Graze):
			continue
		still.append(n)
	Batcher.merge(still, c.root)

# --- placement ----------------------------------------------------------------

## Keep-filter for grass and plants: off the road (min_road from its edge), off the shortcuts and their
## run-ins, out of the barn and out of the pond.
static func scatter_keep(t: Barnyard, min_road := 1.5) -> Callable:
	var extra: Array[Callable] = []
	for s in t.shortcuts():
		extra.append(Scatter.corridor(s.points, s.get("approach_width", s.width), min_road))
	var always: Array[Callable] = [func(p: Vector3) -> bool: return in_barn(t, p, 1.0)]
	# the raised lanes are not in the ground's road grid: keep everything clear beside them
	var lane := PackedVector3Array()
	var d: float = t.marks.rampStart
	while t.is_elevated(d) and lane.size() < 400:
		lane.append(t.path.point_at(d))
		d += 2.0
	if lane.size() > 1:
		always.append(Scatter.corridor(lane, t.path.width_at(t.marks.rampStart), 6.0))
	var pond := t.find_element(&"pond") as Node3D
	if pond != null:
		var pc := pond.position
		always.append(func(p: Vector3) -> bool: return Vector2(p.x - pc.x, p.z - pc.z).length() < 13.5)
	return Scatter.road_keep(t.path, extra, min_road, road_approx(t), always)

## Approximate metres from the nearest road or shortcut edge (the ground's build grid).
static func road_approx(t: Barnyard) -> Callable:
	return func(p: Vector3) -> float: return TerrainBuilder.road_edge_at(t.terrain, p.x, p.z)

## True if a prop of `radius` at `p` keeps clear of the road, the shortcuts, the barn and the pond.
static func clear(c: Ctx, p: Vector3, radius: float, inside_barn := false, water_ok := false) -> bool:
	var pr := c.t.path.project(p)
	if absf(pr.lateral) - pr.width * 0.5 - radius < 1.0 and absf(p.y - pr.y) < 4.0:
		return false
	# the elevated lanes project badly from the ground: check against the plain distance too
	for s in c.t.shortcuts():
		var pts: PackedVector3Array = s.points
		var w: float = s.get("approach_width", s.width)
		for i in pts.size() - 1:
			var q := Geometry3D.get_closest_point_to_segment(p, pts[i], pts[i + 1])
			if Vector2(q.x - p.x, q.z - p.z).length() < w * 0.5 + radius + 1.0:
				return false
	if not inside_barn and _in_barn(c, p, radius + 2.0):
		return false
	var pond := c.t.find_element(&"pond") as Node3D
	if pond != null and not water_ok and Vector2(p.x - pond.position.x, p.z - pond.position.z).length() < 15.0 + radius:
		return false
	return true

static func _barn_local(c: Ctx, p: Vector3) -> Vector2:
	return barn_local(c.t, p)

static func barn_local(t: Barnyard, p: Vector3) -> Vector2:
	var fr := t.barn_frame()
	var l := fr.affine_inverse() * p
	return Vector2(l.x, -l.z)  # (lateral, along)

static func _in_barn(c: Ctx, p: Vector3, margin: float) -> bool:
	return in_barn(c.t, p, margin)

## True inside the barn's footprint (floor, ramp and loft) grown by `margin`.
static func in_barn(t: Barnyard, p: Vector3, margin: float) -> bool:
	var l := barn_local(t, p)
	var lo := INF
	var hi := -INF
	var depth := 0.0
	for b: Array in t.barn_boxes:
		lo = minf(lo, minf(b[0], b[1]))
		hi = maxf(hi, maxf(b[0], b[1]))
		depth = maxf(depth, maxf(b[4], b[5]))
	return l.x > lo - margin and l.x < hi + margin and l.y > -margin - 16.0 and l.y < depth + margin

## Places model `n` at p (on the ground), facing `yaw`. Solid props get a trunk/box collider.
static func place(c: Ctx, n: String, p: Vector3, yaw: float, radius: float, solid := false, inside_barn := false, water_ok := false) -> Node3D:
	if not clear(c, p, radius, inside_barn, water_ok):
		return null
	var m := Models.make(n)
	if m == null:
		return null
	c.root.add_child(m)
	m.name = "%s_%d" % [n, c.root.get_child_count()]
	m.position = p
	m.rotation.y = yaw
	m.set_meta(&"radius", radius)
	m.set_meta(&"section", BarnyardSections.at(c.t, c.t.path.project(p).dist))
	c.spots.append(Vector4(p.x, p.y, p.z, radius))
	_draw_distance(m, radius)
	if not Quality.shadows(c.q):
		BlobShadow.attach(m, radius * 0.8)
	if solid:
		var body := StaticBody3D.new()
		body.set_meta(&"surface", &"wall")
		var cs := CollisionShape3D.new()
		var cyl := CylinderShape3D.new()
		cyl.radius = radius * (0.35 if n.begins_with("tree") else 0.9)
		cyl.height = 6.0
		cs.shape = cyl
		cs.position.y = 3.0
		body.add_child(cs)
		m.add_child(body)
	return m

## Small things are drawn only nearby and the smallest cast no shadow.
static func _draw_distance(m: Node3D, radius: float) -> void:
	var far := 70.0 if radius < 0.7 else (110.0 if radius < 1.5 else (200.0 if radius < 4.0 else 0.0))
	for g: GeometryInstance3D in m.find_children("*", "GeometryInstance3D", true, false):
		g.visibility_range_end = far
		if radius < 0.7:
			g.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

## True if nothing the dressing placed overlaps a circle of `radius` at `p` (`gap` m between them).
static func free_of_props(c: Ctx, p: Vector3, radius: float, gap := 0.5) -> bool:
	for s in c.spots:
		if Vector2(s.x - p.x, s.z - p.z).length() < s.w + radius + gap:
			return false
	return true

## Places a decoration without a footprint (fences, hay piles by the road): it is not checked as a prop.
## Tagged `structure` (fences, posts): not counted as dressing.
static func decorate(c: Ctx, n: String, p: Vector3, yaw: float) -> Node3D:
	var m := Models.make(n)
	if m == null:
		return null
	c.root.add_child(m)
	m.position = p
	m.rotation.y = yaw
	m.set_meta(&"structure", true)
	m.set_meta(&"section", BarnyardSections.at(c.t, c.t.path.project(p).dist))
	# long low runs of fence: drawn to 70 m on LOW, 200 m above
	_draw_distance(m, 0.6 if c.q == Quality.LOW else 2.0)
	return m

static func _yaw_facing(from: Vector3, to: Vector3) -> float:
	var d := to - from
	return atan2(-d.x, -d.z)

# --- the barn -----------------------------------------------------------------

static func _box(c: Ctx, parent: Node3D, fr: Transform3D, lat0: float, lat1: float, y0: float, y1: float, a0: float, a1: float, col: Color) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = Vector3(absf(lat1 - lat0), y1 - y0, absf(a1 - a0))
	mi.mesh = bm
	mi.material_override = c.mat(col)
	var f := -fr.basis.z
	var r := fr.basis.x
	var ctr := fr.origin + r * (lat0 + lat1) * 0.5 + f * (a0 + a1) * 0.5 + Vector3.UP * (y0 + y1) * 0.5
	mi.transform = Transform3D(fr.basis, ctr)
	parent.add_child(mi)
	return mi

static func _barn(c: Ctx) -> void:
	var t := c.t
	var fr := t.barn_frame()
	var barn := Node3D.new()
	barn.name = "Barn"
	c.root.add_child(barn)
	var red := Color(0.66, 0.2, 0.15)
	var trim := Color(0.95, 0.92, 0.85)
	var lo := INF
	var hi := -INF
	var depth := 0.0
	var top := 0.0
	for b: Array in t.barn_boxes:
		_box(c, barn, fr, b[0], b[1], b[2], b[3], b[4], b[5], red)
		lo = minf(lo, minf(b[0], b[1]))
		hi = maxf(hi, maxf(b[0], b[1]))
		depth = maxf(depth, maxf(b[4], b[5]))
		top = maxf(top, b[3])
	# white trim round the doors and the corners
	var door := BarnyardLayout.BARN_WIDTH * 0.5
	var loft_lat := -2.0 * BarnyardLayout.LANE_GAP
	var loft_y := BarnyardLayout.LOFT_Y
	for x: float in [-door, door]:
		_box(c, barn, fr, x - 0.35, x + 0.35, -0.5, 4.8, -0.9, -0.45, trim)
		_box(c, barn, fr, loft_lat + x - 0.35, loft_lat + x + 0.35, loft_y - 0.3, loft_y + 5.0, -0.9, -0.45, trim)
	_box(c, barn, fr, -door - 0.35, door + 0.35, 4.5, 5.0, -0.9, -0.45, trim)
	_box(c, barn, fr, loft_lat - door, loft_lat + door, loft_y + 5.0, top, -0.6, 0.0, red)
	_box(c, barn, fr, loft_lat - door - 0.35, loft_lat + door + 0.35, loft_y + 4.7, loft_y + 5.2, -0.9, -0.45, trim)
	for x: float in [lo, hi]:
		for a: float in [-0.3, depth - 0.3]:
			_box(c, barn, fr, x - 0.4, x + 0.4, -0.5, top, a - 0.4, a + 0.4, trim)
	# the cross brace on the big doors' upper wall
	# roof: two slabs and gable ends, ridge along the barn
	var mid := (lo + hi) * 0.5
	var half := (hi - lo) * 0.5 + 1.0
	var rise := 7.0
	var slope := sqrt(half * half + rise * rise)
	var ang := atan2(rise, half)
	var f := -fr.basis.z
	var r := fr.basis.x
	for side: float in [-1.0, 1.0]:
		var mi := MeshInstance3D.new()
		var bm := BoxMesh.new()
		bm.size = Vector3(slope + 0.6, 0.5, depth + 3.0)
		mi.mesh = bm
		mi.material_override = c.mat(Color(0.42, 0.3, 0.26))
		var ctr := fr.origin + r * (mid + side * half * 0.5) + f * (depth * 0.5) + Vector3.UP * (top + rise * 0.5)
		mi.transform = Transform3D(fr.basis * Basis(Vector3.BACK, -side * ang), ctr)
		barn.add_child(mi)
	for a: float in [-0.6, depth]:
		var st := SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		for q: Vector3 in [Vector3(lo, top, a), Vector3(hi, top, a), Vector3(mid, top + rise, a)]:
			st.add_vertex(fr.origin + r * q.x + Vector3.UP * q.y + f * q.z)
		st.generate_normals()
		var mi := MeshInstance3D.new()
		mi.mesh = st.commit()
		mi.material_override = ClayLook.two_sided(c.mat(red, ClayLook.Kind.WOOD))
		barn.add_child(mi)
	# warm lamps inside
	for a: float in [18.0, 50.0, 85.0]:
		var lamp := OmniLight3D.new()
		lamp.light_color = Color(1.0, 0.78, 0.5)
		lamp.light_energy = 1.6
		lamp.omni_range = 34.0
		lamp.position = fr.origin + r * mid + f * a + Vector3.UP * (top - 1.5)
		barn.add_child(lamp)
	# inside: stalls with a cow and a goat between the two lanes, hay stacked further in
	var floor_y := fr.origin.y
	var between := (-door + loft_lat + door) * 0.5
	for i in 2:
		var a := 12.0 + i * 13.0
		var p := fr.origin + r * between + f * a
		p.y = floor_y
		var yaw := _yaw_facing(p, fr.origin + f * a)
		place(c, "stall", p, yaw, 3.2, true, true)
		var animal := place(c, "cow" if i == 0 else "goat", p - (fr.origin + f * a - p).normalized() * 0.6, yaw, 1.3, false, true)
		if animal != null:
			animal.set_meta(&"radius", 1.3)
	for i in 6:
		var a := 48.0 + i * 5.0
		var p := fr.origin + r * (between + (i % 2) * 3.0 - 1.5) + f * a
		p.y = floor_y
		place(c, "hay_bale", p, 0.3 * i, 1.0, false, true)
	# the hay pile the loft jump lands beside
	var d := c.t.off(&"hayEnd", -14.0)
	var hw := c.t.path.width_at(d) * 0.5
	for side: float in [-1.0, 1.0]:
		decorate(c, "hay_pile", c.at(d, side * (hw + 4.5)), c.rng.randf() * TAU)

# --- buildings, trees, fences --------------------------------------------------

static func _side_spot(c: Ctx, d: float, radius: float, start_lat: float, prefer := 1.0) -> Vector3:
	for k in 24:
		for side: float in [prefer, -prefer]:
			var lat := side * (start_lat + k * 3.0)
			var p := c.at(d, lat)
			if clear(c, p, radius):
				return p
	return Vector3.INF

static func _buildings(c: Ctx) -> void:
	var t := c.t
	var d: float = (t.marks[&"farmhouse"] + t.marks[&"farmhouseEnd"]) * 0.5
	var hw := t.path.width_at(d) * 0.5
	var p := _side_spot(c, d, 10.0, hw + 14.0, -1.0)
	if p != Vector3.INF:
		var fh := place(c, "farmhouse2", p, _yaw_facing(p, t.path.point_at(d)), 9.0, true)
		# washing line and the yard hens beside it
		var to_road := (t.path.point_at(d) - p)
		to_road.y = 0.0
		to_road = to_road.normalized()
		var side := to_road.cross(Vector3.UP)
		var wp := p + side * 13.0 + to_road * 2.0
		wp.y = c.ground(wp.x, wp.z)
		if clear(c, wp, 4.5):
			var w := FarmLife.Washing.new()
			c.life.add_child(w)
			w.position = wp
			w.rotation.y = _yaw_facing(wp, wp + side)
		var hp := p + to_road * 9.0 - side * 4.0
		hp.y = c.ground(hp.x, hp.z)
		var hens := FarmLife.Hens.new()
		hens.height_at = c.ground
		c.life.add_child(hens)
		hens.position = hp
		if fh != null:
			fh.set_meta(&"building", true)
	var dw: float = t.off(&"field", 70.0)
	var wp2 := _side_spot(c, dw, 3.0, t.path.width_at(dw) * 0.5 + 38.0, 1.0)
	if wp2 != Vector3.INF:
		var wm := FarmLife.Windmill.new()
		c.life.add_child(wm)
		wm.position = wp2
		wm.rotation.y = _yaw_facing(wp2, t.path.point_at(dw)) + 0.5
		wm.set_meta(&"radius", 3.0)
		var body := StaticBody3D.new()
		var cs := CollisionShape3D.new()
		var cyl := CylinderShape3D.new()
		cyl.radius = 2.4
		cyl.height = 14.0
		cs.shape = cyl
		cs.position.y = 7.0
		body.add_child(cs)
		wm.add_child(body)

static func _trees(c: Ctx) -> void:
	var t := c.t
	var placed := 0
	var tries := 0
	while placed < 46 and tries < 400:
		tries += 1
		var d := c.rng.randf() * t.path.length
		if t.is_elevated(d):
			continue
		var side := -1.0 if c.rng.randf() < 0.5 else 1.0
		var lat := side * (t.path.width_at(d) * 0.5 + c.rng.randf_range(12.0, 70.0))
		var p := c.at(d, lat)
		var kind := "tree_oak" if c.rng.randf() < 0.7 else "tree_apple"
		var yaw := c.rng.randf() * TAU
		if placed % 3 > c.q:  # a third of the trees on LOW, two thirds on MEDIUM
			placed += 1
			continue
		var tr := place(c, kind, p, yaw, 3.0, true)
		if tr != null:
			var s := c.rng.randf_range(0.85, 1.25)
			tr.scale = Vector3(s, s, s)
			placed += 1

static func _fences_and_hay(c: Ctx) -> void:
	var t := c.t
	# rail fences along both sides of the field lane, crows on a few posts
	var crow_spots: Array[Vector3] = []
	var d0: float = t.marks[&"field"]
	var d1: float = t.marks[&"fieldEnd"]
	var d := d0
	var i := 0
	while d < d1:
		for side: float in [-1.0, 1.0]:
			var lat := side * (t.path.width_at(d) * 0.5 + 7.0)
			var p := c.at(d, lat)
			if clear(c, p, 0.3):
				var tg := t.path.tangent_at(d)
				var f := decorate(c, "fence", p, atan2(-tg.x, -tg.z) + PI * 0.5)
				if f != null:
					f.set_meta(&"radius", 0.3)
				if i % 7 == 3 and side > 0.0:
					crow_spots.append(p + Vector3.UP * 1.25)
		d += 4.2
		i += 1
	var crows := FarmLife.Crows.new()
	crows.spots = crow_spots
	c.life.add_child(crows)
	# the pig pen: rail fence down both sides of the pen shortcut
	var pen: Dictionary = t.shortcuts()[0]
	var pp: PackedVector3Array = pen.points
	for k in range(1, pp.size() - 1):
		var dir := (pp[k + 1] - pp[k - 1])
		dir.y = 0.0
		dir = dir.normalized()
		var across := Vector3(-dir.z, 0.0, dir.x)
		for side: float in [-1.0, 1.0]:
			var fp: Vector3 = pp[k] + across * side * (float(pen.width) * 0.5 + 1.2)
			var pr := t.path.project(fp)
			if absf(pr.lateral) > pr.width * 0.5 + 1.5:
				fp.y = c.ground(fp.x, fp.z)
				decorate(c, "fence", fp, atan2(-dir.x, -dir.z) + PI * 0.5)
	# white garden fence along the farmhouse straight
	d = t.off(&"farmhouse", -30.0)
	for k in 10:
		var dd := d + k * 4.2
		var p := c.at(dd, -(t.path.width_at(dd) * 0.5 + 5.0))
		if clear(c, p, 0.3):
			var tg := t.path.tangent_at(dd)
			var f := decorate(c, "fence_white", p, atan2(-tg.x, -tg.z) + PI * 0.5)
			if f != null:
				f.set_meta(&"radius", 0.3)
	# hay bales and crates on the outside of corners
	for spot in [[&"pen", -20.0], [&"crossing", 30.0], [&"landing", 20.0], [&"home", 30.0], [&"hump0", 20.0], [&"barnIn", -40.0]]:
		var dd: float = t.off(spot[0], spot[1])
		for k in 3:
			var p := _side_spot(c, dd + k * 3.0, 1.6, t.path.width_at(dd) * 0.5 + 6.0, 1.0 if k % 2 == 0 else -1.0)
			if p != Vector3.INF and k <= c.q:
				place(c, "hay_round" if k != 1 else "hay_bale", p, c.rng.randf() * TAU, 1.6, true)

static func _pond(c: Ctx) -> void:
	var pond := c.t.find_element(&"pond") as Node3D
	if pond == null:
		return
	var ducks := FarmLife.Ducks.new()
	c.life.add_child(ducks)
	ducks.position = pond.global_position + Vector3.UP * 0.02
	# posts under the plank where it crosses the water
	var s: Dictionary = c.t.shortcuts()[1]
	var pts: PackedVector3Array = s.points
	var n := pts.size() - 1
	for k in range(ceili(n * Barnyard.PLANK_FROM) + 1, floori(n * Barnyard.PLANK_TO), 3):
		var dir := (pts[k + 1] - pts[k]).normalized()
		decorate(c, "plank_post", pts[k] - Vector3.UP * 0.05, atan2(-dir.x, -dir.z) + PI * 0.5)

static func _animals(c: Ctx) -> void:
	var t := c.t
	# sheepdog running along the field fence
	var da: float = t.off(&"field", 10.0)
	var db: float = t.off(&"field", 60.0)
	var side := -1.0
	var dog := FarmLife.Dog.new()
	dog.a = c.at(da, side * (t.path.width_at(da) * 0.5 + 10.0))
	dog.b = c.at(db, side * (t.path.width_at(db) * 0.5 + 10.0))
	dog.height_at = c.ground
	c.life.add_child(dog)
	# the farmer at the tractor crossing, on the far side from the tractor
	var dc: float = t.off(&"crossing", 6.0)
	var fp := _side_spot(c, dc, 0.8, t.path.width_at(dc) * 0.5 + 5.0, 1.0)
	if fp != Vector3.INF:
		var farmer := FarmLife.Farmer.new()
		c.life.add_child(farmer)
		farmer.position = fp
		farmer.rotation.y = _yaw_facing(fp, t.path.point_at(dc))
	# a cat on a hay bale outside the barn
	var dcat: float = t.off(&"barnIn", -30.0)
	var cp := _side_spot(c, dcat, 1.6, t.path.width_at(dcat) * 0.5 + 8.0, 1.0)
	if cp != Vector3.INF:
		var bale := place(c, "hay_round", cp, 0.4, 1.6, true)
		if bale != null:
			var cat := FarmLife.Cat.new()
			c.life.add_child(cat)
			cat.position = cp + Vector3.UP * 1.75
			cat.rotation.y = _yaw_facing(cp, t.path.point_at(dcat))
	# tractor and muck spreader working a lane beside the field
	for s: float in [-1.0, 1.0]:
		var a := c.at(t.off(&"field", 15.0), s * 34.0)
		var b := c.at(t.off(&"fieldEnd", -15.0), s * 34.0)
		var ok := true
		for k in 11:
			if not clear(c, a.lerp(b, k / 10.0), 4.5):
				ok = false
				break
		if ok:
			var sp := FarmLife.Spreader.new()
			sp.a = a
			sp.b = b
			sp.height_at = c.ground
			c.life.add_child(sp)
			break
