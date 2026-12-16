extends RefCounted

var stage: Node3D
var tree: SceneTree

static func run_ai_race(stage: Node3D, tree: SceneTree, track: Track, max_s: float) -> Dictionary:
	var rm := RaceManager.new()
	stage.add_child(rm)
	var e: Array[Dictionary] = []
	for i in 5:
		e.append({name = "AI%d" % i, weight = [&"light", &"medium", &"heavy"][i % 3]})
	rm.setup(track, e)
	var rng := RandomNumberGenerator.new()
	rng.seed = 7
	for r in rm.racers:
		rm.add_driver(AiDriver.new(r, track, 0.75 + 0.05 * r.id, rng))
	var respawns := [0]
	var where: Array[String] = []
	rm.respawned.connect(func(r: Racer) -> void:
		respawns[0] += 1
		where.append(_near_mark(track, r.track_dist)))
	rm.start()
	var t := 0.0
	while rm.state != RaceManager.State.DONE and t < max_s:
		await tree.physics_frame
		t += 1.0 / 60.0
	var times := []
	for r in rm.racers:
		times.append(snappedf(r.finish_time, 0.1) if r.finished else -1.0)
	return {rm = rm, respawns = respawns[0], where = where, times = times, finished = rm.racers.all(func(r: Racer) -> bool: return r.finished)}

## "mark+metres" for the mark just behind distance d (or metres when the track has no marks).
static func _near_mark(track: Track, d: float) -> String:
	var best := "%.0f" % d
	var bd := INF
	for k: StringName in track.marks:
		var x := fposmod(d - float(track.marks[k]), track.path.length)
		if x < bd:
			bd = x
			best = "%s+%.0f" % [k, x]
	return best

func test_ai_laps_oval() -> void:
	var track := Track.new()
	track.init_path(H.oval(), {verge = 30.0})
	stage.add_child(track)
	var res: Dictionary = await run_ai_race(stage, tree, track, 130.0)
	T.ok(res.finished, "all finished: %s" % str(res.times))
	T.eq(res.respawns, 0, "no respawns")
	for t in res.times:
		T.ok(t > 0.0 and t < 120.0, "time %s" % str(t))
