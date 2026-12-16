extends RefCounted

var stage: Node3D
var tree: SceneTree

func _setup() -> Dictionary:
	var path := H.oval()
	H.add_road(stage, path)
	return {path = path}

func test_reaches_top_speed() -> void:
	var path: TrackPath = _setup().path
	var k := H.spawn_kart(stage, path, 0.0)
	k.input.throttle = 1.0
	await H.steps(tree, 180)
	T.ok(k.speed() > 26.0 and k.speed() < 31.5, "about 30 m/s after 3 s: %f" % k.speed())
	await H.steps(tree, 180)
	T.near(k.speed(), 34.0, 1.7, "top speed after 6 s")
	T.ok(path.project(k.global_position).on_road, "still on the road")

func test_steer_left() -> void:
	var path: TrackPath = _setup().path
	var k := H.spawn_kart(stage, path, 0.0)
	k.input.throttle = 1.0
	await H.steps(tree, 90)
	var h0 := H.heading_deg(k)
	k.input.steer = -1.0
	await H.steps(tree, 60)
	var turned := wrapf(H.heading_deg(k) - h0, -180.0, 180.0)
	T.ok(turned > 30.0, "turned left (heading increases) by %f" % turned)

func test_turning_never_adds_speed() -> void:
	var path: TrackPath = _setup().path
	var k := H.spawn_kart(stage, path, 0.0)
	k.input.throttle = 1.0
	await H.steps(tree, 50)
	k.input.throttle = 0.0
	var v0 := k.speed()
	var vmax := 0.0
	k.input.steer = -1.0
	for i in 60:
		await tree.physics_frame
		vmax = maxf(vmax, k.speed())
	T.ok(v0 > 15.0 and v0 < 28.0, "coasting from %f m/s" % v0)
	T.ok(vmax <= v0 + 0.2, "full lock with no throttle never speeds up: %f -> %f" % [v0, vmax])

func test_offroad_slower() -> void:
	var path: TrackPath = _setup().path
	var k := H.spawn_kart(stage, path, 0.0, 15.0)
	T.eq(k.surface(), &"none", "not landed yet")
	k.input.throttle = 1.0
	await H.steps(tree, 360)
	T.eq(k.surface(), &"grass", "on the verge")
	T.ok(k.speed() < 34.0 * 0.6, "grass is slow: %f" % k.speed())

func test_drift_charges_and_boosts() -> void:
	var path: TrackPath = _setup().path
	var k := H.spawn_kart(stage, path, 250.0, 0.0)
	var levels: Array[int] = []
	k.drift_level_changed.connect(func(l: int) -> void: levels.append(l))
	k.input.throttle = 1.0
	for i in 600:
		await tree.physics_frame
		H.follow(k, path, 14.0, -2.0)  # from the outside of the (right) bend
		var d: float = path.project(k.global_position).dist
		if d > 305.0 and d < 380.0 and k.input.steer > 0.3:
			k.input.drift = true
		if levels.has(3):
			break
	T.ok(levels.has(3), "reached level 3: %s" % str(levels))
	T.ok(path.project(k.global_position).on_road, "still on the road while drifting")
	k.input.drift = false
	var top := 0.0
	for i in 40:
		await tree.physics_frame
		H.follow(k, path)
		top = maxf(top, k.speed())
	T.ok(top > 34.0, "mini boost above top speed: %f" % top)

func test_spin_slows_and_recovers() -> void:
	var path: TrackPath = _setup().path
	var k := H.spawn_kart(stage, path, 0.0)
	k.input.throttle = 1.0
	await H.steps(tree, 240)
	var v0 := k.speed()
	T.ok(k.hit(&"spin"), "hit lands")
	await H.steps(tree, 45)
	T.ok(k.speed() < v0 * 0.5, "spin slows: %f" % k.speed())
	T.ok(not k.hit(&"spin"), "no double hit while spinning")
	await H.steps(tree, 180)
	T.ok(k.speed() > 15.0, "drives again: %f" % k.speed())

func test_shield_blocks_hit() -> void:
	var path: TrackPath = _setup().path
	var k := H.spawn_kart(stage, path, 0.0)
	await H.steps(tree, 100)  # past the respawn grace period
	k.set_shield(8.0)
	T.ok(not k.hit(&"flip"), "shield takes the hit")
	T.ok(k.hit(&"flip"), "second hit lands")

func test_ramp_jump_and_trick() -> void:
	var path: TrackPath = _setup().path
	var ramp := StaticBody3D.new()
	ramp.set_meta(&"surface", &"wood")
	var cs := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(8, 0.3, 10)
	cs.shape = box
	ramp.add_child(cs)
	stage.add_child(ramp)
	# rises along +z at 15 degrees, lower edge at road level near dist 120
	var p := path.point_at(125.0)
	ramp.global_transform = Transform3D(Basis(Vector3.RIGHT, deg_to_rad(-15.0)), p + Vector3(0, 10 * 0.5 * sin(deg_to_rad(15.0)) - 0.15, 0))
	var k := H.spawn_kart(stage, path, 0.0)
	var air := [0.0]
	var tricks := [0]
	k.landed.connect(func(t: float) -> void: air[0] = maxf(air[0], t))
	k.tricked.connect(func() -> void: tricks[0] += 1)
	k.input.throttle = 1.0
	for i in 400:
		await tree.physics_frame
		k.input.drift = k.in_air() and (i % 10) < 5
		if air[0] > 0.0:
			break
	T.ok(air[0] > 0.4, "airborne off the ramp: %f s" % air[0])
	T.eq(tricks[0], 1, "one trick")
	await H.steps(tree, 20)
	T.ok(k.speed() > 34.0, "trick boost on landing: %f" % k.speed())

func test_heavy_pushes_light() -> void:
	var path: TrackPath = _setup().path
	var heavy := H.spawn_kart(stage, path, 50.0, -0.6, &"heavy")
	var light := H.spawn_kart(stage, path, 50.0, 0.6, &"light")
	await H.steps(tree, 20)
	var r := path.right_at(50.0)
	var mid0 := (heavy.global_position + light.global_position).dot(r) * 0.5
	heavy.linear_velocity = r * 6.0
	light.linear_velocity = -r * 6.0
	await H.steps(tree, 40)
	var mid1 := (heavy.global_position + light.global_position).dot(r) * 0.5
	T.ok(mid1 - mid0 > 0.1, "pair moved towards the light kart's side: %f" % (mid1 - mid0))

func test_respawn_after_fall() -> void:
	var b := LayoutBuilder.new(Vector3.ZERO, 0.0)
	b.width(10.0).straight(40.0).right(10.0, 180.0).straight(40.0).right(10.0, 180.0)
	var d := b.build()
	var path := TrackPath.new(d.points, d.widths)
	H.add_road(stage, path, {verge = 0.0})
	var k := H.spawn_kart(stage, path, 5.0)
	k.track_path = path
	var fell := [false]
	k.fell.connect(func() -> void: fell[0] = true)
	k.input.throttle = 1.0
	for i in 300:
		await tree.physics_frame
		if fell[0]:
			break
	T.ok(fell[0], "fell off the end of the world")
	k.respawn(H.xf_at(path, 5.0))
	await H.steps(tree, 30)
	T.ok(path.project(k.global_position).on_road and absf(k.global_position.y - path.point_at(5.0).y) < 1.0, "back on the road")
