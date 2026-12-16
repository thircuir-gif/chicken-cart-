extends RefCounted

var stage: Node3D
var tree: SceneTree

func _track() -> Barnyard:
	var t := Barnyard.new()
	stage.add_child(t)
	return t

func _race(t: Track, humans := 0, easy := false) -> RaceManager:
	var rm := RaceManager.new()
	stage.add_child(rm)
	var e: Array[Dictionary] = []
	for i in 6:
		e.append({name = "R%d" % i, human = i < humans, player_index = i if i < humans else -1, difficulty = &"easy" if (easy and i == 0) else &"hard"})
	rm.setup(t, e)
	return rm

func test_layout_closes() -> void:
	var b := BarnyardLayout.builder()
	T.ok(b.closing_error() < 40.0, "raw closing error small enough to spread: %f" % b.closing_error())
	var d := b.build()
	T.ok(d.points[0].distance_to(d.points[d.points.size() - 1]) < 12.0, "loop closes")

func test_lap_length() -> void:
	var t := _track()
	T.ok(t.path.length > 1100.0 and t.path.length < 1350.0, "lap %f m" % t.path.length)
	for k in [&"barnIn", &"rampTop", &"loftDoor", &"pen", &"crossing", &"jump", &"field", &"fieldEnd", &"home", &"farmhouse"]:
		T.ok(t.marks.has(k), "mark %s" % k)

func test_loft_above_barn_floor_with_walls() -> void:
	var t := _track()
	var loft := t.path.point_at(t.marks[&"loftLane"] + 10.0)
	var floor_p := t.path.point_at(t.marks[&"barnIn"] + 10.0)
	T.ok(loft.y - floor_p.y > 6.0, "loft %f above the floor" % (loft.y - floor_p.y))
	T.ok(t.has_walls(t.marks[&"loftLane"] + 10.0), "loft lane has walls")

func test_ramp_sides_closed_to_the_floor() -> void:
	var t := _track()
	await H.steps(tree, 2)
	var floor_y := t.path.point_at(t.marks[&"barnIn"] + 10.0).y
	for off: float in [15.0, 30.0]:
		var d: float = t.marks[&"rampStart"] + off
		var c := t.path.point_at(d)
		var r := t.path.right_at(d)
		var hw := t.path.width_at(d) * 0.5
		for side: float in [-1.0, 1.0]:
			var from := Vector3(c.x, floor_y + 0.5, c.z) + r * side * (hw + 1.5)
			var to := Vector3(c.x, floor_y + 0.5, c.z)
			var q := PhysicsRayQueryParameters3D.create(from, to)
			q.collision_mask = 1
			var hit := t.get_world_3d().direct_space_state.intersect_ray(q)
			T.ok(not hit.is_empty(), "ramp side %d at +%d blocks a kart on the floor" % [side, off])

func test_three_shortcuts_shorter() -> void:
	var t := _track()
	var sc := t.shortcuts()
	T.eq(sc.size(), 3, "three shortcuts")
	for s in sc:
		var main_len := fposmod(s.to_dist - s.from_dist, t.path.length)
		var len := 0.0
		for i in s.points.size() - 1:
			len += s.points[i].distance_to(s.points[i + 1])
		T.ok(len < main_len * 0.85, "%s shortcut %f vs road %f" % [s.name, len, main_len])

func test_shortcuts_are_drivable_ground() -> void:
	var t := _track()
	await H.steps(tree, 2)
	for s in t.shortcuts():
		var mid: Vector3 = s.points[s.points.size() / 2]
		var q := PhysicsRayQueryParameters3D.create(mid + Vector3.UP * 4.0, mid + Vector3.DOWN * 4.0)
		q.collision_mask = 1
		var hit := t.get_world_3d().direct_space_state.intersect_ray(q)
		T.ok(not hit.is_empty() and absf(hit.position.y - mid.y) < 0.6, "%s has a surface" % s.name)

func test_terrain_under_road_and_around() -> void:
	var t := _track()
	await H.steps(tree, 2)
	var space := t.get_world_3d().direct_space_state
	var bad := 0
	var d := 0.0
	while d < t.path.length:
		var p := t.path.point_at(d)
		var q := PhysicsRayQueryParameters3D.create(p + Vector3.UP * 3.0, p + Vector3.DOWN * 3.0)
		q.collision_mask = 1
		var hit := space.intersect_ray(q)
		if hit.is_empty() or absf(hit.position.y - p.y) > 0.1:
			bad += 1
		if not t.has_walls(d):
			var side := p + t.path.right_at(d) * (t.path.width_at(d) * 0.5 + 3.0)
			var q2 := PhysicsRayQueryParameters3D.create(side + Vector3.UP * 6.0, side + Vector3.DOWN * 8.0)
			q2.collision_mask = 1
			var h2 := space.intersect_ray(q2)
			if h2.is_empty() or absf(h2.position.y - p.y) > 1.5:
				bad += 1
		d += 5.0
	T.eq(bad, 0, "road surface found and ground meets the road edges")

func test_gate_closed_until_lap3() -> void:
	var t := _track()
	var rm := _race(t)
	var gate := t.shortcut_open(&"gate", 1)
	T.ok(not gate, "closed on lap 1")
	T.ok(t.shortcut_open(&"gate", 3), "open on lap 3")
	t.on_leader_lap(3, rm)
	T.ok(not t.gate_blocking(), "gate swung open")

func test_rain_lap2_not_easy() -> void:
	var t := _track()
	var rm := _race(t, 2, true)
	var events := []
	rm.track_event.connect(func(n: StringName) -> void: events.append(n))
	t.on_leader_lap(2, rm)
	await H.steps(tree, 300)
	T.ok(events.has(&"rain"), "rain announced")
	T.near(rm.racers[1].kart.grip_mul, 0.8, 0.02, "hard human slips")
	T.near(rm.racers[3].kart.grip_mul, 0.8, 0.02, "computer slips")
	T.near(rm.racers[0].kart.grip_mul, 1.0, 0.001, "easy human keeps grip")

func test_stampede_lap3() -> void:
	var t := _track()
	var rm := _race(t)
	var events := []
	rm.track_event.connect(func(n: StringName) -> void: events.append(n))
	t.on_leader_lap(2, rm)
	T.ok(not events.has(&"stampede"), "no stampede on lap 2")
	t.on_leader_lap(3, rm)
	T.ok(events.has(&"stampede"), "stampede on lap 3")
	await H.steps(tree, 60)
	var cows := t.hazards().filter(func(h: Dictionary) -> bool: return h.get("name", "") == "cow")
	T.ok(cows.size() >= 5, "cows on the field: %d" % cows.size())

func test_hazards_bump_not_spin() -> void:
	var t := _track()
	var rm := _race(t)
	rm.start()
	while rm.state == RaceManager.State.COUNTDOWN:
		await tree.physics_frame
	var r := rm.racers[0]
	var got := []
	r.kart.got_hit.connect(func(k: StringName) -> void: got.append(k))
	await H.steps(tree, 100)
	var tractor := t.find_element(&"tractor")
	r.kart.respawn(Transform3D(Basis.IDENTITY, tractor.global_position + Vector3(0, 0.2, 0)))
	await H.steps(tree, 100)
	T.ok(got.has(&"bump"), "tractor bumps: %s" % str(got))
	T.ok(not got.has(&"spin") and not got.has(&"flip"), "never spins")

func test_lap_without_fall() -> void:
	var t := _track()
	var rm := _race(t)
	var falls := [0]
	var r := rm.racers[0]
	rm.respawned.connect(func(x: Racer) -> void: falls[0] += 1 if x == r else 0)
	rm.start()
	var start_lap := 0
	for i in 60 * 70:
		await tree.physics_frame
		r.kart.input.throttle = 1.0
		H.follow(r.kart, t.path, clampf(6.0 + r.kart.speed() * 0.35, 6.0, 16.0), t.racing_offset(r.track_dist + 10.0))
		if r.lap >= 2:
			break
	T.ok(r.lap >= 2, "completed a lap (race dist %f)" % r.race_dist)
	T.eq(falls[0], 0, "never needed rescuing")

func test_ai_finishes_barnyard() -> void:
	var t := _track()
	var res: Dictionary = await load("res://tests/test_ai.gd").run_ai_race(stage, tree, t, 230.0)
	T.ok(res.finished, "all finished: %s" % str(res.times))
	T.ok(res.respawns <= 10, "respawns %d at %s" % [res.respawns, str(res.where)])
	for x in res.times:
		T.ok(x > 0.0 and x < 200.0, "time %s" % str(x))

## One AI placed before a shortcut, forced to take every open shortcut; returns its closest pass to the shortcut's middle.
func _ai_through(shortcut: StringName, before: StringName, after: StringName) -> float:
	var t := _track()
	var rm := RaceManager.new()
	stage.add_child(rm)
	var e: Array[Dictionary] = [{name = "AI"}]
	rm.setup(t, e)
	var rng := RandomNumberGenerator.new()
	rng.seed = 3
	var r: Racer = rm.racers[0]
	var ai := AiDriver.new(r, t, 1.0, rng)
	ai.shortcut_prob = 1.0
	rm.add_driver(ai)
	var d0: float = t.off(before, -45.0)
	r.kart.respawn(t.xf_at(d0))
	r.track_dist = d0
	r.race_dist = d0
	r.best_dist = d0
	var mid := Vector3.ZERO
	for s in t.shortcuts():
		if s.name == shortcut:
			mid = s.points[s.points.size() / 2]
	var closest := INF
	rm.start()
	for i in 60 * 14:
		await tree.physics_frame
		closest = minf(closest, r.kart.global_position.distance_to(mid))
		if absf(wrapf(r.track_dist - t.off(after, 15.0), -t.path.length * 0.5, t.path.length * 0.5)) < 3.0 and rm.state == RaceManager.State.RACING:
			break
	return closest

func test_ai_takes_open_shortcut() -> void:
	var c := await _ai_through(&"pen", &"pen", &"penEnd")
	T.ok(c < 3.0, "AI went through the pig pen (closest %f m)" % c)

func test_ai_skips_closed_gate() -> void:
	var c := await _ai_through(&"gate", &"hayEnd", &"pen")
	T.ok(c > 5.0, "AI stayed off the closed gate shortcut on lap 1 (closest %f m)" % c)

func test_plank_has_wide_approaches() -> void:
	var t := _track()
	await H.steps(tree, 2)
	var s: Dictionary = t.shortcuts()[1]
	var pts: PackedVector3Array = s.points
	var a := pts[0]
	var b := pts[pts.size() - 1]
	var side := Vector3(-(b - a).z, 0.0, (b - a).x).normalized()
	var space := t.get_world_3d().direct_space_state
	var ground_y := func(p: Vector3) -> float:
		var q := PhysicsRayQueryParameters3D.create(p + Vector3.UP * 5.0, p + Vector3.DOWN * 8.0)
		q.collision_mask = 1
		var hit := space.intersect_ray(q)
		return hit.position.y if not hit.is_empty() else -INF
	for u: float in [0.25, 0.75]:
		var c := pts[roundi(u * (pts.size() - 1))]
		for off: float in [-3.0, 3.0]:
			var y: float = ground_y.call(c + side * off)
			T.ok(absf(y - c.y) < 0.4, "approach at u=%.2f, %+.0f m is flat ground (y %f vs %f)" % [u, off, y, c.y])
	var m := pts[pts.size() / 2]
	T.ok(absf(ground_y.call(m) - m.y) < 0.3, "the plank is there over the pond")
	T.ok(ground_y.call(m + side * 3.0) < m.y - 1.5, "beside the plank is the pond")
