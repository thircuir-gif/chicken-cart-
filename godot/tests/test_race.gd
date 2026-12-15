extends RefCounted

var stage: Node3D
var tree: SceneTree

func _race(humans := 0) -> RaceManager:
	var track := Track.new()
	track.init_path(H.oval(), {verge = 30.0})
	stage.add_child(track)
	var rm := RaceManager.new()
	stage.add_child(rm)
	var e: Array[Dictionary] = []
	for i in 6:
		e.append({name = "R%d" % i, char_id = &"rosie", weight = &"medium", human = i < humans, player_index = i if i < humans else -1, difficulty = &"hard"})
	rm.setup(track, e)
	return rm

func _go(rm: RaceManager) -> void:
	rm.start()
	while rm.state == RaceManager.State.COUNTDOWN:
		await tree.physics_frame

func _put(rm: RaceManager, r: Racer, dist: float, lateral := 0.0) -> void:
	r.kart.respawn(H.xf_at(rm.track.path, dist, lateral))
	await H.steps(tree, 2)

func test_countdown_then_go() -> void:
	var rm := _race()
	var ticks: Array[int] = []
	var went := [false]
	rm.countdown_tick.connect(func(n: int) -> void: ticks.append(n))
	rm.go.connect(func() -> void: went[0] = true)
	rm.start()
	T.eq(rm.state, RaceManager.State.COUNTDOWN, "counting down")
	rm.racers[0].kart.input.throttle = 1.0
	await H.steps(tree, 120)
	T.ok(rm.racers[0].kart.speed() < 0.1, "held still during the countdown")
	await H.steps(tree, 70)
	T.eq(ticks, [3, 2, 1] as Array[int], "ticks")
	T.ok(went[0], "go")
	T.eq(rm.state, RaceManager.State.RACING, "racing")

func test_grid_is_behind_the_line_in_rows_of_two() -> void:
	var rm := _race()
	var path := rm.track.path
	for r in rm.racers:
		var pr := path.project(r.kart.global_position)
		T.ok(pr.dist > path.length - 30.0, "behind the line: %f" % pr.dist)
		T.ok(pr.on_road, "on the road")
	T.eq(rm.racers[0].lap, 0, "lap 0 before the line")

func test_lap_counts_only_forward() -> void:
	var rm := _race()
	await _go(rm)
	var r := rm.racers[0]
	var L := rm.track.path.length
	await _put(rm, r, 5.0)
	T.eq(r.lap, 1, "first crossing starts lap 1")
	for d in [L - 5.0, L - 15.0, 10.0, 100.0, 300.0, 500.0, 700.0, L - 5.0]:
		await _put(rm, r, d)
	T.eq(r.lap, 1, "still lap 1 before the line")
	await _put(rm, r, 8.0)
	T.eq(r.lap, 2, "lap 2")
	for d in [L - 5.0, 5.0, L - 5.0, 5.0]:
		await _put(rm, r, d)
	T.eq(r.lap, 2, "backing over the line does not count")

func test_places_by_distance() -> void:
	var rm := _race()
	await _go(rm)
	var dists := [50.0, 80.0, 20.0, 65.0, 10.0, 35.0]
	for i in 6:
		rm.racers[i].kart.respawn(H.xf_at(rm.track.path, dists[i], (i % 2) * 4.0 - 2.0))
	await H.steps(tree, 3)
	var places := []
	for r in rm.racers:
		places.append(r.place)
	T.eq(places, [3, 1, 5, 2, 6, 4], "places")

func test_start_boost() -> void:
	var rm := _race()
	rm.start()
	var k0 := rm.racers[0].kart
	var k1 := rm.racers[1].kart
	var k2 := rm.racers[2].kart
	while rm.countdown > 2.5:
		await tree.physics_frame
	k1.input.throttle = 1.0   # far too early: stalls
	while rm.countdown > 0.3:
		await tree.physics_frame
	k0.input.throttle = 1.0   # just right: boost
	while rm.state == RaceManager.State.COUNTDOWN:
		await tree.physics_frame
	k2.input.throttle = 1.0   # at go: normal
	await H.steps(tree, 30)
	T.ok(k0.speed() > k2.speed() + 2.0, "start boost: %f vs %f" % [k0.speed(), k2.speed()])
	T.ok(k1.speed() < k2.speed() - 2.0, "early stall: %f vs %f" % [k1.speed(), k2.speed()])

func test_finish_after_three_laps() -> void:
	var rm := _race()
	var finished := []
	rm.racer_finished.connect(func(r: Racer) -> void: finished.append(r))
	await _go(rm)
	var r := rm.racers[3]
	var L := rm.track.path.length
	var d := 0.0
	while d < 3.0 * L + 20.0:
		d += 90.0
		await _put(rm, r, fmod(d, L))
	T.eq(finished.size(), 1, "one finisher")
	T.ok(r.finished and r.place == 1, "first")
	T.eq(r.lap, 3, "lap stays 3 after the finish")
	T.ok(r.finish_time > 0.0, "has a time")

func test_race_ends_after_timeout() -> void:
	var rm := _race(1)
	var over := [false]
	rm.race_over.connect(func(_res: Array) -> void: over[0] = true)
	await _go(rm)
	var r := rm.racers[0]
	var L := rm.track.path.length
	var d := 0.0
	while not r.finished:
		d += 90.0
		await _put(rm, r, fmod(d, L))
	await H.steps(tree, 60 * 28)
	T.ok(not over[0], "not over yet")
	await H.steps(tree, 60 * 3)
	T.ok(over[0], "over 30 s after the last human finished")
	T.eq(rm.state, RaceManager.State.DONE, "done")
	var places := []
	for x in rm.results():
		places.append(x.place)
	T.eq(places, [1, 2, 3, 4, 5, 6], "results in order")

func test_stuck_kart_respawned() -> void:
	var rm := _race()
	await _go(rm)
	var r := rm.racers[0]
	await _put(rm, r, 60.0, 14.0)
	T.ok(not rm.track.path.project(r.kart.global_position).on_road, "off the road")
	await H.steps(tree, 60 * 6)
	T.ok(rm.track.path.project(r.kart.global_position).on_road, "put back on the road")

func test_fallen_kart_respawned() -> void:
	var rm := _race()
	await _go(rm)
	var r := rm.racers[0]
	r.kart.respawn(Transform3D(Basis.IDENTITY, Vector3(0, -20, 60)))
	await H.steps(tree, 60 * 3)
	var pr := rm.track.path.project(r.kart.global_position)
	T.ok(pr.on_road and absf(r.kart.global_position.y - pr.y) < 1.5, "back on the road within 3 s")
