extends RefCounted
## Easy really is easier: CPUs follow the humans' difficulty, humans start at the back, softer hits.

var stage: Node3D
var tree: SceneTree

func _race(difficulty: StringName) -> RaceManager:
	var path := H.oval()
	var t := Track.new()
	t.path = path
	stage.add_child(t)
	H.add_road(stage, path)
	var rm := RaceManager.new()
	stage.add_child(rm)
	var e: Array[Dictionary] = [
		{name = "Me", human = true, player_index = 0, difficulty = difficulty},
		{name = "Cpu", human = false, player_index = -1, difficulty = difficulty}]
	rm.setup(t, e)
	return rm

func test_cpu_difficulty_follows_humans() -> void:
	T.eq(RaceScene.cpu_difficulty([{difficulty = &"hard"}]), &"hard", "all hard")
	T.eq(RaceScene.cpu_difficulty([{difficulty = &"hard"}, {difficulty = &"easy"}]), &"easy", "any easy wins")
	T.eq(RaceScene.cpu_difficulty([]), &"hard", "no picks")

func test_humans_start_at_back() -> void:
	var humans: Array[Dictionary] = [{human = true}]
	var cpus: Array[Dictionary] = [{human = false}, {human = false}]
	var o := RaceScene.order_entrants(humans, cpus)
	T.eq(o.size(), 3, "all entrants")
	T.ok(not o[0].human, "front slot is a CPU")
	T.ok(o[2].human, "human at the back")

func test_easy_ai_slower_no_catchup() -> void:
	for diff: StringName in [&"easy", &"hard"]:
		var rm := _race(diff)
		rm.racers[0].race_dist = 500.0
		rm.racers[1].race_dist = 100.0
		var ai := AiDriver.new(rm.racers[1], rm.track, 1.0, RandomNumberGenerator.new())
		ai.easy = diff == &"easy"
		var m := ai._speed_mul(rm)
		if ai.easy:
			T.ok(m <= 0.92, "easy CPU speed %f" % m)
		else:
			T.ok(m >= 1.0, "hard CPU catches up %f" % m)
		rm.queue_free()

func test_easy_ai_item_wait() -> void:
	var rm := _race(&"easy")
	var rng := RandomNumberGenerator.new()
	rng.seed = 3
	for easy in [true, false]:
		var ai := AiDriver.new(rm.racers[1], rm.track, 0.8, rng)
		ai.easy = easy
		var lo := INF
		var hi := -INF
		for i in 100:
			var w: float = ai.next_item_wait()
			lo = minf(lo, w)
			hi = maxf(hi, w)
		if easy:
			T.ok(lo >= 1.5 and hi <= 3.0, "easy waits %f..%f" % [lo, hi])
		else:
			T.ok(lo >= 0.3 and hi <= 1.2, "hard waits %f..%f" % [lo, hi])

func test_easy_kart_softer_hits() -> void:
	var path := H.oval()
	H.add_road(stage, path)
	var easy := H.spawn_kart(stage, path, 10.0, -3.0)
	easy.easy = true
	var hard := H.spawn_kart(stage, path, 10.0, 3.0)
	await H.steps(tree, 100)   # past the respawn grace
	easy.hit(&"flip")
	hard.hit(&"flip")
	T.eq(easy.stun_kind(), &"spin", "easy flip becomes a spin")
	T.eq(hard.stun_kind(), &"flip", "hard flip stays")
	await H.steps(tree, 42)   # 0.7 s
	T.ok(not easy.is_stunned(), "easy spin over after 0.6 s")
	T.ok(hard.is_stunned(), "hard flip still going")
