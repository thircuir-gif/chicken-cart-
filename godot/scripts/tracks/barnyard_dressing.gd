class_name BarnyardDressing
extends RefCounted
## Dresses each section of the Barnyard lap with its own props (BarnyardScenery.place: same clearance
## rules) and plants (Scatter). Every placement has a minimum detail level: key props 0, most 1, extra
## clutter 2, so LOW keeps the story and HIGH fills it in.
##
## kit entry: {n: model, r: footprint radius, q: min level, solid: collider, along: lie along the road,
##             face: face the road (default true)}

static func dress(c: BarnyardScenery.Ctx) -> void:
	c.zone = BarnyardSections.zone_grid(c.t)
	_green(c)
	_barn(c)
	_pigpen(c)
	_pond(c)
	_fields(c)
	_orchard(c)
	_village(c)
	_plants(c)

# --- helpers ------------------------------------------------------------------------

## Puts the kit's props along section `id`, one every `step` m (cycling the kit, alternating sides
## unless `side` is ±1), `near`..`far` m beyond the road edge.
static func _line_up(c: BarnyardScenery.Ctx, id: StringName, kit: Array, step: float, near: float, far: float, side := 0.0, start := 2.0) -> int:
	var r := BarnyardSections.range_of(c.t, id)
	var L := BarnyardSections.length_of(c.t, r)
	var x := start
	var i := 0
	var n := 0
	while x < L - 2.0:
		var e: Dictionary = kit[i % kit.size()]
		if int(e.get("q", 1)) <= c.q:
			var d := fposmod(float(r.from) + x, c.t.path.length)
			if not c.t.is_elevated(d):
				var s := side if side != 0.0 else (1.0 if i % 2 == 0 else -1.0)
				if _put(c, e, d, s, near, far) != null:
					n += 1
		x += step
		i += 1
	return n

## One kit entry beside the road at `d`: a few tries further out, then the other side.
static func _put(c: BarnyardScenery.Ctx, e: Dictionary, d: float, side: float, near: float, far: float) -> Node3D:
	var hw := c.t.path.width_at(d) * 0.5
	var rad: float = e.r
	for k in 6:
		var s := side if k < 3 else -side
		var lat := hw + rad + near + c.rng.randf() * (far - near) + (k % 3) * 2.5
		var p := c.at(d, s * lat)
		if not BarnyardScenery.free_of_props(c, p, rad):
			continue
		var yaw := c.rng.randf() * TAU
		if e.get("along", false):
			var tg := c.t.path.tangent_at(d)
			yaw = atan2(-tg.x, -tg.z) + PI * 0.5
		elif e.get("face", true):
			yaw = BarnyardScenery._yaw_facing(p, c.t.path.point_at(d)) + c.rng.randf_range(-0.25, 0.25)
		var m := BarnyardScenery.place(c, e.n, p, yaw, rad, e.get("solid", false))
		if m != null:
			return m
	return null

static func _put_at(c: BarnyardScenery.Ctx, e: Dictionary, p: Vector3, yaw: float, inside_barn := false, water_ok := false) -> Node3D:
	if int(e.get("q", 1)) > c.q or not BarnyardScenery.free_of_props(c, p, e.r):
		return null
	return BarnyardScenery.place(c, e.n, p, yaw, e.r, e.get("solid", false), inside_barn, water_ok)

# --- sections -----------------------------------------------------------------------

## Start/finish: the village green with bunting, hay-bale grandstands and a band stand.
static func _green(c: BarnyardScenery.Ctx) -> void:
	_line_up(c, &"green", [
		{n = "hay_stand", r = 4.3, q = 0, solid = true},
		{n = "bunting", r = 1.0, q = 1, along = true},
		{n = "band_stand", r = 4.0, q = 0, solid = true},
		{n = "churn", r = 0.4, q = 2},
		{n = "bunting", r = 1.0, q = 1, along = true},
		{n = "hedge", r = 2.2, q = 1, solid = true, along = true},
		{n = "bicycle", r = 1.0, q = 2},
		{n = "notice_board", r = 1.0, q = 0},
		{n = "barrel", r = 0.5, q = 2},
		{n = "hay_stand", r = 4.3, q = 1, solid = true},
		{n = "crate2", r = 0.6, q = 2},
		{n = "signpost", r = 1.0, q = 0},
	], 6.5, 1.5, 4.0)

## The barn: a cluttered floor between the lanes and along the walls, roof beams and lanterns, and
## the yard beyond the loft door.
static func _barn(c: BarnyardScenery.Ctx) -> void:
	var fr := c.t.barn_frame()
	var f := -fr.basis.z
	var rt := fr.basis.x
	var lo := INF
	var hi := -INF
	var depth := 0.0
	var top := 0.0
	for b: Array in c.t.barn_boxes:
		lo = minf(lo, minf(b[0], b[1]))
		hi = maxf(hi, maxf(b[0], b[1]))
		depth = maxf(depth, maxf(b[4], b[5]))
		top = maxf(top, b[3])
	var kit := [
		{n = "sacks", r = 0.9, q = 0}, {n = "cart_wheel", r = 0.7, q = 1}, {n = "hay_loft", r = 3.0, q = 1, solid = true},
		{n = "tool_rack", r = 1.3, q = 0}, {n = "barrel", r = 0.5, q = 2}, {n = "stall2", r = 2.0, q = 1, solid = true},
		{n = "ladder", r = 0.5, q = 2}, {n = "crate2", r = 0.6, q = 2}, {n = "wheelbarrow", r = 1.0, q = 1},
		{n = "churn", r = 0.4, q = 2}, {n = "pitchfork", r = 0.4, q = 2}, {n = "sack", r = 0.5, q = 1},
	]
	var i := 0
	var a := 5.0
	while a < depth - 4.0:
		var lat := lo + 2.0
		while lat < hi - 1.5:
			var e: Dictionary = kit[i % kit.size()]
			i += 1
			var p := fr.origin + rt * (lat + c.rng.randf_range(-1.0, 1.0)) + f * (a + c.rng.randf_range(-1.5, 1.5))
			p.y = fr.origin.y
			_put_at(c, e, p, BarnyardScenery._yaw_facing(p, fr.origin + f * a) + c.rng.randf_range(-0.4, 0.4), true)
			lat += 5.5
		a += 8.0
	# roof beams and hanging lanterns (structure, drawn from MEDIUM up)
	if c.q >= Quality.MEDIUM:
		var ab := 6.0
		while ab < depth:
			for lat: float in [lo + 7.0, (lo + hi) * 0.5, hi - 7.0]:
				var p := fr.origin + rt * lat + f * ab + Vector3.UP * (top - 0.4)
				var bm := BarnyardScenery.decorate(c, "beam_set", p, atan2(-f.x, -f.z))
				if bm != null:
					bm.scale = Vector3(0.9, 1.0, 0.9)
			ab += 13.0
	var al := 9.0
	while al < depth:
		for lat: float in [-1.5, (lo + hi) * 0.5]:
			BarnyardScenery.decorate(c, "lantern", fr.origin + rt * lat + f * al + Vector3.UP * (top - 3.0), 0.0)
		al += 16.0
	# the yard after the loft jump
	_line_up(c, &"barn", [
		{n = "wheelbarrow", r = 1.0, q = 0}, {n = "oil_drum", r = 0.5, q = 1}, {n = "trailer", r = 2.3, q = 1, solid = true},
		{n = "tyre", r = 0.6, q = 2}, {n = "gas_bottle", r = 0.3, q = 2}, {n = "sacks", r = 0.9, q = 1},
	], 6.0, 1.5, 5.0)

## Pig pen: troughs, a muck heap, the coop, clutter in the mud.
static func _pigpen(c: BarnyardScenery.Ctx) -> void:
	_line_up(c, &"pigpen", [
		{n = "trough", r = 1.1, q = 0}, {n = "pig", r = 0.9, q = 1}, {n = "bucket", r = 0.3, q = 2},
		{n = "muck_heap", r = 1.8, q = 0}, {n = "gate2", r = 2.0, q = 1, along = true}, {n = "sack", r = 0.5, q = 2},
		{n = "coop", r = 2.2, q = 0, solid = true}, {n = "wheelbarrow", r = 1.0, q = 1}, {n = "oil_drum", r = 0.5, q = 2},
		{n = "pig", r = 0.9, q = 1}, {n = "tyre", r = 0.6, q = 2}, {n = "trough", r = 1.1, q = 1},
		{n = "pitchfork", r = 0.4, q = 2}, {n = "crate2", r = 0.6, q = 1}, {n = "muck_heap", r = 1.8, q = 2},
	], 5.5, 1.5, 6.0)

## Pond: the water mill and jetty on the shore, a boat, geese, bushes and hedges.
static func _pond(c: BarnyardScenery.Ctx) -> void:
	var pond := c.t.find_element(&"pond") as Node3D
	if pond != null:
		var pc := pond.global_position
		var shore := 13.0
		var mill_done := false
		var jetty_done := false
		for k in 16:
			var ang := k * TAU / 16.0
			var dir := Vector3(cos(ang), 0.0, sin(ang))
			if not mill_done:
				var mp := pc + dir * (shore + 3.5)
				mp.y = c.ground(mp.x, mp.z)
				if _put_at(c, {n = "water_mill", r = 3.8, q = 0, solid = true}, mp, BarnyardScenery._yaw_facing(mp, pc) + PI * 0.5) != null:
					mill_done = true
					continue
			if not jetty_done:
				var jp := pc + dir * (shore - 1.5)
				jp.y = pond.global_position.y + 0.1
				if _put_at(c, {n = "jetty", r = 1.6, q = 0}, jp, BarnyardScenery._yaw_facing(jp, pc), false, true) != null:
					jetty_done = true
					var bp := pc + dir * (shore - 5.0) + dir.cross(Vector3.UP) * 2.5
					bp.y = pond.global_position.y - 0.05
					_put_at(c, {n = "rowing_boat", r = 1.6, q = 1}, bp, BarnyardScenery._yaw_facing(bp, pc) + 0.4, false, true)
	_line_up(c, &"pond", [
		{n = "bush", r = 1.0, q = 0}, {n = "goose", r = 0.5, q = 1}, {n = "hedge", r = 2.2, q = 1, solid = true, along = true},
		{n = "bucket", r = 0.3, q = 2}, {n = "goose", r = 0.5, q = 2}, {n = "signpost", r = 1.0, q = 0},
		{n = "bush", r = 1.0, q = 1}, {n = "crate2", r = 0.6, q = 2}, {n = "churn", r = 0.4, q = 2},
		{n = "bush", r = 1.0, q = 0}, {n = "watering_can", r = 0.3, q = 2},
	], 5.0, 1.5, 6.0)

## Fields: crop rows beyond the fences, a walled sheep pasture, a scarecrow, tractor, trailer, hay.
static func _fields(c: BarnyardScenery.Ctx) -> void:
	_line_up(c, &"fields", [
		{n = "scarecrow", r = 1.0, q = 0}, {n = "hay_round", r = 1.6, q = 1, solid = true}, {n = "signpost", r = 1.0, q = 2},
		{n = "tractor2", r = 2.3, q = 0, solid = true}, {n = "hay_bale", r = 1.0, q = 2}, {n = "trailer", r = 2.3, q = 1, solid = true},
		{n = "churn", r = 0.4, q = 2}, {n = "hay_round", r = 1.6, q = 0, solid = true}, {n = "farmer_fork", r = 0.7, q = 1},
		{n = "wall_stone", r = 2.0, q = 2, along = true}, {n = "hay_bale", r = 1.0, q = 1}, {n = "oil_drum", r = 0.5, q = 2},
	], 6.0, 9.0, 13.0)
	var r := BarnyardSections.range_of(c.t, &"fields")
	var L := BarnyardSections.length_of(c.t, r)
	# the walled pasture on the left, 40 m long, with sheep and a gate
	var p0: float = r.from + L * 0.35
	var walls := 0
	var along := 0.0
	while along <= 40.0:
		for lat: float in [16.0, 32.0]:
			var d := fposmod(p0 + along, c.t.path.length)
			var p := c.at(d, -(c.t.path.width_at(d) * 0.5 + lat))
			if BarnyardScenery.clear(c, p, 0.4):
				var tg := c.t.path.tangent_at(d)
				var w := BarnyardScenery.decorate(c, "wall_stone", p, atan2(-tg.x, -tg.z) + PI * 0.5)
				if w != null:
					walls += 1
		along += 4.0
	for k in 4:
		var lat := 16.0 + 2.0 + k * 4.0
		for end: float in [0.0, 40.0]:
			var d := fposmod(p0 + end, c.t.path.length)
			var p := c.at(d, -(c.t.path.width_at(d) * 0.5 + lat))
			if BarnyardScenery.clear(c, p, 0.4):
				var tg := c.t.path.tangent_at(d)
				BarnyardScenery.decorate(c, "wall_stone", p, atan2(-tg.x, -tg.z))
	for k in 6:
		var d := fposmod(p0 + 5.0 + k * 6.0, c.t.path.length)
		var p := c.at(d, -(c.t.path.width_at(d) * 0.5 + c.rng.randf_range(19.0, 29.0)))
		_put_at(c, {n = "sheep", r = 1.0, q = k % 3}, p, c.rng.randf() * TAU)
	# crops in rows: corn, wheat and cabbages in 60 m blocks, right side all along, left side past the pasture
	var crops := {"corn_plant": [], "wheat_tuft": [], "cabbage": []}
	var block := ["corn_plant", "wheat_tuft", "cabbage"]
	var keep := BarnyardScenery.scatter_keep(c.t, 3.0)
	for side: float in [1.0, -1.0]:
		var x := 4.0
		while x < L - 4.0:
			if side < 0.0 and x > L * 0.3 and x < L * 0.35 + 46.0:
				x += 1.0
				continue
			var kind: String = block[int(x / 60.0 + (0 if side > 0 else 1)) % 3]
			var gap := 1.3 if kind == "corn_plant" else 0.9
			var d := fposmod(r.from + x, c.t.path.length)
			var hw := c.t.path.width_at(d) * 0.5
			var tg := c.t.path.tangent_at(d)
			var row_yaw := atan2(-tg.x, -tg.z)
			for j in 9:
				var p := c.at(d, side * (hw + 15.0 + j * 1.5 + c.rng.randf_range(-0.15, 0.15)))
				if keep.call(p):
					var s := c.rng.randf_range(0.85, 1.15)
					(crops[kind] as Array).append(Transform3D(Basis(Vector3.UP, row_yaw + c.rng.randf_range(-0.4, 0.4)).scaled(Vector3(s, s, s)), p - Vector3.UP * 0.03))
			x += gap
	for kind: String in crops:
		var xfs: Array[Transform3D] = []
		xfs.assign(crops[kind])
		var node := Scatter.from_transforms(xfs, Scatter.mesh_of(kind), c.q, "Crops_" + kind)
		node.set_meta(&"section", &"fields")
		c.root.add_child(node)

## Orchard: rows of apple trees, a greenhouse and an allotment.
static func _orchard(c: BarnyardScenery.Ctx) -> void:
	var r := BarnyardSections.range_of(c.t, &"orchard")
	var L := BarnyardSections.length_of(c.t, r)
	var x := 6.0
	while x < L - 4.0:
		var d := fposmod(r.from + x, c.t.path.length)
		var hw := c.t.path.width_at(d) * 0.5
		for side: float in [-1.0, 1.0]:
			for k in 3:
				var p := c.at(d, side * (hw + 8.0 + k * 7.0 + c.rng.randf_range(-0.8, 0.8)))
				var tr := _put_at(c, {n = "apple_tree2", r = 1.8, q = k, solid = true}, p, c.rng.randf() * TAU)
				if tr != null:
					var s := c.rng.randf_range(0.9, 1.25)
					tr.scale = Vector3(s, s, s)
		x += 9.0
	_line_up(c, &"orchard", [
		{n = "greenhouse", r = 3.3, q = 0, solid = true}, {n = "wheelbarrow", r = 1.0, q = 1}, {n = "watering_can", r = 0.3, q = 2},
		{n = "bush", r = 1.0, q = 1}, {n = "crate2", r = 0.6, q = 2}, {n = "sack", r = 0.5, q = 2},
		{n = "bush", r = 1.0, q = 0}, {n = "bucket", r = 0.3, q = 2},
	], 7.0, 1.0, 3.5)

## Village edge: cottages, the pub, chapel, shop and their clutter; the farmhouse sits here too.
static func _village(c: BarnyardScenery.Ctx) -> void:
	_line_up(c, &"village", [
		{n = "cottage_a", r = 5.2, q = 0, solid = true}, {n = "pub", r = 6.5, q = 0, solid = true},
		{n = "cottage_b", r = 4.2, q = 1, solid = true}, {n = "chapel", r = 7.5, q = 0, solid = true},
		{n = "shop", r = 4.3, q = 1, solid = true}, {n = "cottage_c", r = 5.2, q = 1, solid = true},
		{n = "stable", r = 5.8, q = 2, solid = true}, {n = "water_tower", r = 2.7, q = 2, solid = true},
		{n = "silo", r = 2.4, q = 1, solid = true}, {n = "outhouse", r = 1.0, q = 2},
	], 13.0, 4.0, 8.0, 0.0, 4.0)
	_line_up(c, &"village", [
		{n = "letterbox", r = 0.4, q = 0}, {n = "bicycle", r = 1.0, q = 1}, {n = "milk_float", r = 2.0, q = 1, solid = true},
		{n = "notice_board", r = 1.0, q = 0}, {n = "barrel", r = 0.5, q = 2}, {n = "farm_truck", r = 2.4, q = 1, solid = true},
		{n = "churn", r = 0.4, q = 2}, {n = "crate2", r = 0.6, q = 2}, {n = "gas_bottle", r = 0.3, q = 2},
		{n = "signpost", r = 1.0, q = 1},
	], 5.0, 0.8, 2.5, 0.0, 3.0)

# --- plants ---------------------------------------------------------------------------

## Grass everywhere off the road; flowers on the green, in the village and orchard; nettles by the pen;
## clover and dandelions anywhere; reeds round the pond.
static func _plants(c: BarnyardScenery.Ctx) -> void:
	var t := c.t
	var g: Array = t.terrain.get_meta(&"grid")
	var lo: Vector2 = g[0]
	var area := AABB(Vector3(lo.x, -10.0, lo.y), Vector3((int(g[2]) - 1) * g[1], 40.0, (int(g[3]) - 1) * g[1]))
	var flowery: Array[StringName] = [&"green", &"village", &"orchard"]
	var rules: Array[Dictionary] = [
		{mesh = GrassMesh.clump(16, 0.3, 1, 0.45), per_m2 = 0.45, scale = Vector2(0.8, 1.3)},
		{mesh = GrassMesh.clump(9, 0.42, 2, 0.3), per_m2 = 0.25, scale = Vector2(0.8, 1.2)},
		{mesh = "flower_a", per_m2 = 0.12, scale = Vector2(0.9, 1.3), zones = flowery},
		{mesh = "flower_b", per_m2 = 0.12, scale = Vector2(0.9, 1.3), zones = flowery},
		{mesh = "flower_c", per_m2 = 0.08, scale = Vector2(0.9, 1.2), zones = flowery},
		{mesh = "nettle", per_m2 = 0.08, scale = Vector2(0.8, 1.1), zones = [&"pigpen", &"barn"] as Array[StringName]},
		{mesh = "clover", per_m2 = 0.05, scale = Vector2(1.5, 2.5)},
		{mesh = "dandelion", per_m2 = 0.04, scale = Vector2(1.0, 1.4)},
	]
	var s := Scatter.build(area, rules, BarnyardScenery.scatter_keep(t), c.ground, c.q,
		{edge = Scatter.road_edge(t.path, BarnyardScenery.road_approx(t)), zone_of = c.zone})
	s.name = "Plants"
	c.root.add_child(s)
	var pond := t.find_element(&"pond") as Node3D
	if pond != null:
		var pc := pond.global_position
		var ring := AABB(pc - Vector3(19, 5, 19), Vector3(38, 10, 38))
		var road_keep := BarnyardScenery.scatter_keep(t)
		var lanes: Array[Callable] = []
		for sc in t.shortcuts():
			lanes.append(Scatter.corridor(sc.points, sc.get("approach_width", sc.width), 1.5))
		# reeds stand on the shore and in the shallows (inside the pond's keep-out ring), never on the plank
		var shore := func(p: Vector3) -> bool:
			var dd := Vector2(p.x - pc.x, p.z - pc.z).length()
			if dd < 12.0 or dd > 17.0:
				return false
			if dd > 13.5:
				return road_keep.call(p)
			for f in lanes:
				if f.call(p):
					return false
			var pr := t.path.project(p)
			return absf(pr.lateral) - pr.width * 0.5 >= 1.5
		var reeds: Array[Dictionary] = [{mesh = "reeds", per_m2 = 1.2, scale = Vector2(0.8, 1.3), near_road_max_height = 9.0}]
		var rs := Scatter.build(ring, reeds, shore, func(x: float, z: float) -> float:
			return maxf(c.ground(x, z), pond.global_position.y - 0.2), c.q, {seed = 9})
		rs.name = "Reeds"
		c.root.add_child(rs)
