class_name Barnyard
extends Track
## The Barnyard Run: into the barn, up to the hayloft and out of the loft door, round the pig pen,
## the tractor crossing, hills and jumps, the field (plank over the duck pond), the farmyard gate.


var _shortcuts: Array[Dictionary] = []
var terrain: Node3D
var gate: Elements.Gate
var rain: Elements.Rain
var stampede: Elements.Stampede
var spreader_patches: Array = []
var _offsets := PackedFloat32Array()
## The barn shell's boxes [lat0, lat1, y0, y1, a0, a1] in the barn frame (see barn_frame), for the scenery.
var barn_boxes: Array = []
## The entrance fences [Vector2 a, Vector2 b, height] in the barn frame (x lateral, y along).
var barn_fences: Array = []
var scenery: Node3D

func _init() -> void:
	super._init()
	name = "Barnyard"
	var layout := BarnyardLayout.builder().build()
	path = TrackPath.new(layout.points, layout.widths)
	for k in layout.marks:
		marks[k] = path.project(layout.marks[k]).dist
	var m := marks
	var walls := [[m.barnIn - 1.0, m.loftDoor + 1.0, 0]]
	var surfaces := [[m.barnIn - 2.0, m.rampStart, &"straw"], [m.rampStart, m.loftDoor, &"wood"], [m.loftDoor, m.hayEnd, &"straw"]]
	init_path(path, {verge = 0.0, walls = walls, surfaces = surfaces, wall_height = 1.4, wall_base_y = path.point_at(m.barnIn).y - 0.3})
	_build_shortcuts()
	_build_barn_shell()
	_build_terrain()
	_build_elements()
	_build_racing_line()

const PLANK_FROM := 0.3
const PLANK_TO := 0.7

func off(mark: StringName, d: float) -> float:
	return fposmod(marks[mark] + d, path.length)

# --- shortcuts -------------------------------------------------------------

func _line(a: Vector3, b: Vector3, lift := 0.0) -> PackedVector3Array:
	var out := PackedVector3Array()
	var n := maxi(2, int(a.distance_to(b) / 3.0))
	for i in n + 1:
		var u := float(i) / n
		var p := a.lerp(b, u)
		p.y += lift * sin(PI * u)
		out.append(p)
	return out

func _build_shortcuts() -> void:
	# 1. through the pig pen (straw, with a wallow in the middle)
	var a := off(&"pen", 4.0)
	var b := off(&"penEnd", -4.0)
	_shortcuts.append({name = &"pen", from_dist = a, to_dist = b, open_from_lap = 1, width = 6.0, surface = &"straw",
		points = _line(path.point_at(a), path.point_at(b))})
	# 2. the plank over the duck pond, straight across the back U-turn (narrow: fall in and the crow fishes you out)
	#    wide dirt run-ins to line up on, the narrow raised plank only over the pond
	a = off(&"fieldEnd", 8.0)
	b = off(&"home", -8.0)
	var pp := _line(path.point_at(a), path.point_at(b))
	for i in pp.size():
		var u := float(i) / (pp.size() - 1)
		if u > PLANK_FROM and u < PLANK_TO:
			pp[i].y += 0.8 * sin(PI * (u - PLANK_FROM) / (PLANK_TO - PLANK_FROM))
	_shortcuts.append({name = &"plank", from_dist = a, to_dist = b, open_from_lap = 1, width = 3.4, surface = &"wood",
		points = pp, approach_width = 7.0})
	# 3. through the farmyard gate (opens on lap 3), cutting the corner after the hay pile
	a = off(&"hayEnd", 4.0)
	b = off(&"pen", -3.0)
	_shortcuts.append({name = &"gate", from_dist = a, to_dist = b, open_from_lap = 3, width = 6.5, surface = &"road",
		points = _line(path.point_at(a), path.point_at(b))})
	var colors := {&"straw": Color(0.86, 0.72, 0.38), &"wood": Color(0.6, 0.42, 0.25), &"road": Color(0.72, 0.52, 0.32)}
	for s in _shortcuts:
		if s.has("approach_width"):
			for part in _plank_parts(s):
				var st := RoadBuilder.build_strip(part.points, part.width, part.surface, colors[part.surface])
				st.name = "Shortcut_%s_%s" % [s.name, part.surface]
				add_child(st)
			continue
		var strip := RoadBuilder.build_strip(s.points, s.width, s.surface, colors[s.surface])
		strip.name = "Shortcut_%s" % s.name
		if s.surface == &"straw":
			# outdoors straw reads as a flat sheet: draw it as a rutted track in straw colours
			for mi: MeshInstance3D in strip.find_children("*", "MeshInstance3D", true, false):
				mi.material_override = RoadBuilder.track_material(Color(0.78, 0.62, 0.32))
		add_child(strip)

## The plank shortcut in three pieces: dirt run-in, the plank itself, dirt run-out.
func _plank_parts(s: Dictionary) -> Array[Dictionary]:
	var pts: PackedVector3Array = s.points
	var n := pts.size() - 1
	var i0 := floori(n * PLANK_FROM)
	var i1 := ceili(n * PLANK_TO)
	return [
		{points = pts.slice(0, i0 + 2), width = s.approach_width, surface = &"road"},
		{points = pts.slice(i0, i1 + 1), width = s.width, surface = &"wood"},
		{points = pts.slice(i1 - 1), width = s.approach_width, surface = &"road"},
	]

func shortcuts() -> Array[Dictionary]:
	return _shortcuts

func shortcut_open(n: StringName, lap: int) -> bool:
	for s in _shortcuts:
		if s.name == n:
			return lap >= s.open_from_lap
	return false

func shortcut_is_open(s: Dictionary, lap: int) -> bool:
	if s.name == &"gate":
		return not gate_blocking()
	return super(s, lap)

func gate_blocking() -> bool:
	return gate != null and not gate.is_open

# --- the barn's outer shell (front wall with the two doors, sides and back) ----------

## Frame at the barn front: origin on the ground lane at the door, f into the barn, r to the right.
func barn_frame() -> Transform3D:
	var d: float = marks[&"barnIn"]
	var f := path.tangent_at(d)
	f.y = 0.0
	return Transform3D(Basis.looking_at(f.normalized()), path.point_at(d))

func _build_barn_shell() -> void:
	var fr := barn_frame()
	var f := -fr.basis.z
	var r := fr.basis.x
	var depth := BarnyardLayout.BARN_FLAT + BarnyardLayout.BARN_RAMP + BarnyardLayout.LANE_GAP + 5.0
	var loft_lat := -2.0 * BarnyardLayout.LANE_GAP
	var right := 6.0
	var left := loft_lat - 6.0
	var door := BarnyardLayout.BARN_WIDTH * 0.5
	var body := StaticBody3D.new()
	body.name = "BarnShell"
	body.set_meta(&"surface", &"wall")
	var add_box := func(lat0: float, lat1: float, y0: float, y1: float, a0: float, a1: float) -> void:
		barn_boxes.append([lat0, lat1, y0, y1, a0, a1])
		var cs := CollisionShape3D.new()
		var box := BoxShape3D.new()
		box.size = Vector3(absf(lat1 - lat0), y1 - y0, absf(a1 - a0))
		cs.shape = box
		var c := fr.origin + r * (lat0 + lat1) * 0.5 + f * (a0 + a1) * 0.5 + Vector3.UP * (y0 + y1) * 0.5
		cs.transform = Transform3D(fr.basis, c)
		body.add_child(cs)
	var loft_y := BarnyardLayout.LOFT_Y
	# front wall: lower part with the ground door, upper part with the loft door
	add_box.call(door, right + 0.5, -1.0, 13.0, -0.6, 0.0)
	add_box.call(left - 0.5, -door, -1.0, loft_y - 0.2, -0.6, 0.0)
	add_box.call(-door, door, 4.5, loft_y + 6.0, -0.6, 0.0)
	add_box.call(loft_lat + door, -door, loft_y - 0.2, 13.0, -0.6, 0.0)
	add_box.call(left - 0.5, loft_lat - door, loft_y - 0.2, 13.0, -0.6, 0.0)
	# angled fences in front of the ground door: they steer karts that come in off-line through it
	var seg := func(a: Vector2, b: Vector2, h: float) -> void:
		barn_fences.append([a, b, h])
		var cs := CollisionShape3D.new()
		var box := BoxShape3D.new()
		var len := a.distance_to(b)
		box.size = Vector3(0.4, h, len)
		cs.shape = box
		var mid := (a + b) * 0.5
		var c := fr.origin + r * mid.x + f * mid.y + Vector3.UP * h * 0.5
		var dir := (r * (b.x - a.x) + f * (b.y - a.y)).normalized()
		cs.transform = Transform3D(Basis.looking_at(dir), c)
		body.add_child(cs)
	# 45 degrees, mouth wide enough to catch the outside line of the bend before the door
	seg.call(Vector2(door + 0.2, -0.3), Vector2(door + 14.0, -14.0), 1.6)
	seg.call(Vector2(-door - 0.2, -0.3), Vector2(-door - 14.0, -14.0), 1.6)
	# sides and back
	add_box.call(right, right + 0.6, -1.0, 13.0, 0.0, depth)
	add_box.call(left - 0.6, left, -1.0, 13.0, 0.0, depth)
	add_box.call(left, right, -1.0, 13.0, depth, depth + 0.6)
	# invisible ceiling under the roof: keeps the high camera view inside the barn
	var ceil_cs := CollisionShape3D.new()
	var ceil_box := BoxShape3D.new()
	ceil_box.size = Vector3(right - left, 0.4, depth)
	ceil_cs.shape = ceil_box
	ceil_cs.transform = Transform3D(fr.basis, fr.origin + r * (left + right) * 0.5 + f * depth * 0.5 + Vector3.UP * 12.6)
	ceil_cs.name = "Ceiling"
	body.add_child(ceil_cs)
	add_child(body)

# --- ground ----------------------------------------------------------------

func _build_terrain() -> void:
	var pts := PackedVector3Array()
	var ws := PackedFloat32Array()
	for i in path.n:
		var d := path.s[i]
		var elevated := _between(d, marks.rampStart, marks.loftDoor)
		if not elevated:
			pts.append(path.pos[i])
			ws.append(path.wid[i])
	var sources: Array = [{points = pts, widths = ws}]
	for s in _shortcuts:
		if s.name != &"plank":
			sources.append({points = s.points, width = s.width})
		else:
			var parts := _plank_parts(s)
			for k in [0, 2]:
				sources.append({points = parts[k].points, width = parts[k].width})
	var plank: Dictionary = _shortcuts[1]
	var mid: Vector3 = plank.points[plank.points.size() / 2]
	terrain = TerrainBuilder.build(sources, {cell = 2.5, falloff = 26.0, pits = [{center = mid, radius = 16.0, depth = 3.0}]})
	TerrainBuilder.paint(terrain, ground_zones())
	add_child(terrain)
	var pond := Elements.Pond.new()
	pond.radius = 13.0
	pond.water_y = mid.y - 1.6
	add_element(pond, &"pond")
	pond.position = Vector3(mid.x, pond.water_y, mid.z)

## Painted patches of the ground: mud round the pig pen, gravel in the farmhouse yard and at the start.
func ground_zones() -> Array[Dictionary]:
	return [
		{kind = &"mud", centre = path.point_at(marks.pen), radius = 14.0},
		{kind = &"gravel", centre = path.point_at(marks.farmhouse), radius = 12.0},
		{kind = &"gravel", centre = path.point_at(0.0), radius = 10.0},
	]

## True on the raised barn lanes (ramp and loft), where there is no ground under the road.
func is_elevated(d: float) -> bool:
	return _between(fposmod(d, path.length), marks.rampStart, marks.loftDoor)

## Dresses the track: barn walls and roof, farm buildings, trees, animals, sky and sun. Optional (tests skip it).
func add_scenery(q := -1) -> Node3D:
	if scenery == null:
		scenery = BarnyardScenery.build(self, q)
	return scenery

func _between(d: float, a: float, b: float) -> bool:
	return (d >= a and d < b) if a <= b else (d >= a or d < b)

# --- elements ---------------------------------------------------------------

func _build_elements() -> void:
	for spot in [[&"home", 26.0], [&"loftDoor", -16.0], [&"jump", -24.0], [&"farmhouseEnd", 4.0], [&"hayEnd", 6.0]]:
		var bp := Elements.BoostPad.new()
		bp.dist = off(spot[0], spot[1])
		add_element(bp, StringName("boost_%s" % spot[0]))
		bp.transform = xf_at(bp.dist)
	var crates := [[&"pen", 6.0, 2.6], [&"crossing", 20.0, -2.8], [&"field", 40.0, 2.8], [&"home", 12.0, -2.8], [&"landing", 10.0, 2.8], [&"barnIn", -14.0, -2.6]]
	for i in crates.size():
		var c: Array = crates[i]
		var br := Elements.Breakable.new()
		add_element(br, StringName("crates_%d" % i))
		br.position = path.point_at(off(c[0], c[1]), c[2])
	for i in 2:
		var sw := Elements.Swinger.new()
		sw.dist = off(&"barnIn", 14.0 + 16.0 * i)
		sw.phase = PI * i
		add_element(sw, StringName("hook_%d" % i))
	var tr := Elements.Tractor.new()
	tr.dist = off(&"crossing", 0.0)
	add_element(tr, &"tractor")
	tr.position = path.point_at(tr.dist, -16.0)
	var pig := Elements.Pig.new()
	pig.dist = off(&"pen", -27.0)
	add_element(pig, &"pig")
	pig.position = path.point_at(pig.dist)
	var wallow := Elements.MudPatch.new()
	wallow.radius = 2.6
	add_element(wallow, &"wallow")
	var pen: Dictionary = _shortcuts[0]
	var pm: Vector3 = pen.points[pen.points.size() / 2]
	var side: Vector3 = (pen.points[pen.points.size() - 1] - pen.points[0]).normalized().cross(Vector3.UP)
	wallow.position = pm + side * 1.4
	gate = Elements.Gate.new()
	gate.width = 7.0
	gate.open_lap = 3
	add_element(gate, &"gate")
	var g: Dictionary = _shortcuts[2]
	var g0: Vector3 = g.points[1]
	var gdir: Vector3 = (g.points[2] - g.points[0]).normalized()
	gate.transform = Transform3D(Basis.looking_at(Vector3(gdir.x, 0, gdir.z).normalized()), g0)
	rain = Elements.Rain.new()
	add_element(rain, &"rain")
	stampede = Elements.Stampede.new()
	stampede.from_dist = off(&"field", 10.0)
	stampede.to_dist = off(&"fieldEnd", -10.0)
	add_element(stampede, &"stampede")

func on_leader_lap(lap: int, r: Node) -> void:
	if lap == 2:
		rain.begin(r)
		_spread_mud(r)
	if lap >= 3:
		if gate and not gate.is_open:
			gate.open()
			r.track_event.emit(&"gate")
		_spread_mud(r)
	if lap == 3:
		stampede.begin()
		r.track_event.emit(&"stampede")

func _spread_mud(r: Node) -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = r.leader_lap * 31 + 7
	var d := lerpf(off(&"field", 15.0), off(&"field", 15.0) + 150.0, rng.randf())
	var patch := Elements.MudPatch.new()
	patch.radius = 3.4
	add_element(patch, StringName("spread_%d" % spreader_patches.size()))
	patch.position = path.point_at(d, rng.randf_range(-2.5, 2.5))
	spreader_patches.append(patch)
	if spreader_patches.size() > 2:
		spreader_patches.pop_front().remove_from(r)
	r.element_event.emit(&"splat", patch.global_position)

# --- racing line and items ------------------------------------------------------

func _build_racing_line() -> void:
	_offsets.resize(path.n)
	for i in path.n:
		var d := path.s[i]
		var t0 := path.tangent_at(d - 12.0)
		var t1 := path.tangent_at(d + 12.0)
		var turn := wrapf(atan2(t1.x, t1.z) - atan2(t0.x, t0.z), -PI, PI)   # + = left
		var hw := path.wid[i] * 0.5 - 1.6
		_offsets[i] = clampf(-turn * 3.0, -1.0, 1.0) * hw

func racing_offset(dist: float) -> float:
	var i := int(fposmod(dist, path.length) / path.length * path.n) % path.n
	return _offsets[i]

func item_spots() -> Dictionary:
	var boxes: Array[Vector3] = []
	for spot in [[&"hump1", -10.0], [&"barnIn", 22.0], [&"hayEnd", 16.0], [&"landing", 16.0], [&"fieldEnd", 18.0]]:
		var d := off(spot[0], spot[1])
		var w := path.width_at(d)
		for k in 4:
			boxes.append(path.point_at(d, (k - 1.5) * (w / 4.5)))
	var pen: Dictionary = _shortcuts[0]
	boxes.append(pen.points[pen.points.size() / 3])
	var kernels: Array[Vector3] = []
	for spot in [[&"hump1", 8.0, 0.0], [&"loftLane", 10.0, 1.5], [&"crossing", 26.0, -1.5], [&"field", 18.0, 0.0], [&"home", 40.0, 2.0], [&"farmhouse", 6.0, 0.0]]:
		for k in 5:
			kernels.append(path.point_at(off(spot[0], spot[1] + k * 2.5), spot[2]))
	return {boxes = boxes, kernels = kernels}
