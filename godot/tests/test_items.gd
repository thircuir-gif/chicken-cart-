extends RefCounted

var stage: Node3D
var tree: SceneTree

func _race(opts := {}) -> RaceManager:
	var track := Track.new()
	track.init_path(H.oval(), opts.get("road", {verge = 30.0}))
	stage.add_child(track)
	var rm := RaceManager.new()
	stage.add_child(rm)
	var e: Array[Dictionary] = []
	for i in 6:
		e.append({name = "R%d" % i})
	rm.setup(track, e)
	rm.start()
	while rm.state == RaceManager.State.COUNTDOWN:
		await tree.physics_frame
	return rm

## Parks every racer at the given distances (lateral 0 unless given) and waits out the respawn grace.
func _park(rm: RaceManager, dists: Array, lats := []) -> void:
	for i in rm.racers.size():
		var d: float = dists[i] if i < dists.size() else 600.0 + i * 15.0
		var l: float = lats[i] if i < lats.size() else 0.0
		rm.racers[i].kart.respawn(H.xf_at(rm.track.path, d, l))
	await H.steps(tree, 100)

func _give(r: Racer, kind: StringName) -> void:
	r.item = kind
	r.item_count = 3 if kind in [&"triple_pepper", &"triple_corn"] else 1

func _press(r: Racer, back := false) -> void:
	if back:
		r.kart.input.item_back = true
	else:
		r.kart.input.item = true
	await tree.physics_frame
	await tree.physics_frame
	r.kart.input.item = false
	r.kart.input.item_back = false

func _hits(r: Racer) -> Array:
	var got := []
	r.kart.got_hit.connect(func(k: StringName) -> void: got.append(k))
	return got

func test_roll_respects_place() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 3
	var front := {}
	var back := {}
	for i in 2000:
		var a := Items.roll(1, 6, rng)
		front[a] = front.get(a, 0) + 1
		var b := Items.roll(6, 6, rng)
		back[b] = back.get(b, 0) + 1
	T.ok(not front.has(&"bees") and not front.has(&"golden_worm"), "leader never gets bees or the golden worm: %s" % str(front))
	T.ok(back.has(&"golden_worm") and back.has(&"bees") and back.has(&"triple_pepper"), "last place gets strong items: %s" % str(back))
	T.ok(not back.has(&"shield") or back[&"shield"] < 100, "few shields at the back")
	for k in front.keys() + back.keys():
		T.ok(k in Items.KINDS, "known item %s" % k)
	T.eq(Items.KINDS.size(), 10, "ten items")

func test_pepper_boosts() -> void:
	var rm: RaceManager = await _race()
	var r := rm.racers[0]
	await _park(rm, [100.0])
	r.kart.input.throttle = 1.0
	await H.steps(tree, 240)
	_give(r, &"triple_pepper")
	await _press(r)
	T.eq(r.item_count, 2, "two left")
	await H.steps(tree, 30)
	T.ok(r.kart.speed() > 35.0, "boosting: %f" % r.kart.speed())

func test_egg_dropped_behind_spins() -> void:
	var rm: RaceManager = await _race()
	var a := rm.racers[0]
	var b := rm.racers[1]
	await _park(rm, [130.0, 100.0])
	var got := _hits(b)
	_give(a, &"egg")
	await _press(a, true)
	T.eq(a.item, &"", "used up")
	b.kart.input.throttle = 1.0
	await H.steps(tree, 150)
	T.ok(got.has(&"spin"), "drove into the egg: %s" % str(got))

func test_corn_hits_kart_ahead() -> void:
	var rm: RaceManager = await _race()
	var a := rm.racers[0]
	var b := rm.racers[1]
	await _park(rm, [100.0, 130.0])
	var got := _hits(b)
	_give(a, &"corn")
	await _press(a)
	await H.steps(tree, 60)
	T.ok(got.has(&"spin"), "corn cob hit: %s" % str(got))

func test_corn_bounces_off_wall() -> void:
	var rm: RaceManager = await _race()
	var a := rm.racers[0]
	await _park(rm, [100.0])
	var wall := StaticBody3D.new()
	var cs := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(20, 3, 0.5)
	cs.shape = box
	wall.add_child(cs)
	stage.add_child(wall)
	wall.global_transform = rm.track.xf_at(115.0).translated_local(Vector3(0, 1.5, 0))
	_give(a, &"corn")
	await _press(a)
	await H.steps(tree, 30)
	var cobs := rm.items.objects_of(&"corn")
	T.eq(cobs.size(), 1, "one cob flying")
	if cobs.size() == 1:
		T.ok(cobs[0].velocity.dot(a.kart.forward()) < 0.0, "bounced back off the wall")

func test_bees_home_on_next_ahead_and_flip() -> void:
	var rm: RaceManager = await _race()
	var me := rm.racers[0]
	var ahead := rm.racers[1]
	var leader := rm.racers[2]
	await _park(rm, [100.0, 160.0, 220.0], [0.0, 4.0, -4.0])
	T.eq(me.place, 3, "third")
	var got_a := _hits(ahead)
	var got_l := _hits(leader)
	_give(me, &"bees")
	await _press(me)
	await H.steps(tree, 150)
	T.ok(got_a.has(&"flip"), "the racer just ahead flipped: %s" % str(got_a))
	T.ok(got_l.is_empty(), "leader left alone")

func test_muck_puddle_spins() -> void:
	var rm: RaceManager = await _race()
	var a := rm.racers[0]
	var b := rm.racers[1]
	await _park(rm, [100.0, 60.0])
	_give(a, &"muck")
	await _press(a, true)
	var got := _hits(b)
	b.kart.input.throttle = 1.0
	await H.steps(tree, 150)
	T.ok(got.has(&"spin"), "spun in the muck: %s" % str(got))

func test_shield_blocks_one() -> void:
	var rm: RaceManager = await _race()
	var a := rm.racers[0]
	var b := rm.racers[1]
	await _park(rm, [100.0, 130.0])
	_give(b, &"shield")
	await _press(b)
	var got := _hits(b)
	_give(a, &"corn")
	await _press(a)
	await H.steps(tree, 60)
	T.eq(got, [&"shield"], "shield took the cob")

func test_fox_box_flips_toucher() -> void:
	var rm: RaceManager = await _race()
	var a := rm.racers[0]
	var b := rm.racers[1]
	await _park(rm, [100.0, 60.0])
	_give(a, &"fox")
	await _press(a, true)
	var got := _hits(b)
	b.kart.input.throttle = 1.0
	await H.steps(tree, 150)
	T.ok(got.has(&"flip"), "fake box flipped the toucher: %s" % str(got))

func test_golden_worm_flips_on_bump() -> void:
	var rm: RaceManager = await _race()
	var a := rm.racers[0]
	var b := rm.racers[1]
	await _park(rm, [100.0, 125.0])
	_give(a, &"golden_worm")
	await _press(a)
	T.ok(a.kart.is_invincible(), "invincible")
	var got := _hits(b)
	a.kart.input.throttle = 1.0
	await H.steps(tree, 90)
	T.ok(got.has(&"flip"), "bumped kart flipped: %s" % str(got))

func test_kernels_add_speed_and_drop_on_hit() -> void:
	var rm: RaceManager = await _race()
	var a := rm.racers[0]
	await _park(rm, [100.0])
	for i in 6:
		rm.items.add_kernel(rm.track.path.point_at(110.0 + i * 3.0), false)
	a.kart.input.throttle = 1.0
	await H.steps(tree, 150)
	a.kart.input.throttle = 0.0
	T.eq(a.kart.kernels, 6, "picked up six")
	var top6 := a.kart.top_speed()
	a.kart.kernels = 0
	T.ok(top6 > a.kart.top_speed() * 1.05, "kernels raise top speed")
	a.kart.kernels = 6
	await H.steps(tree, 100)
	a.kart.hit(&"spin")
	await tree.physics_frame
	T.eq(a.kart.kernels, 3, "a hit drops three")

func test_seed_box_respawns() -> void:
	var rm: RaceManager = await _race()
	var a := rm.racers[0]
	await _park(rm, [100.0])
	var box := rm.items.add_seed_box(rm.track.path.point_at(115.0))
	a.kart.input.throttle = 1.0
	await H.steps(tree, 100)
	T.ok(a.item != &"", "got an item")
	T.ok(not box.active, "box broken")
	await H.steps(tree, 130)
	T.ok(box.active, "box back after 2 s")

func test_ai_uses_items() -> void:
	var rm: RaceManager = await _race()
	var rng := RandomNumberGenerator.new()
	rng.seed = 1
	var a := rm.racers[0]
	await _park(rm, [100.0, 120.0])
	rm.add_driver(AiDriver.new(a, rm.track, 0.9, rng))
	_give(a, &"corn")
	await H.steps(tree, 180)
	T.eq(a.item, &"", "fired at the kart ahead")
