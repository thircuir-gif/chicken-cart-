extends RefCounted

var stage: Node3D
var tree: SceneTree

func _oval_race(humans := 1) -> RaceManager:
	var track := Track.new()
	track.init_path(H.oval(), {verge = 30.0})
	stage.add_child(track)
	var rm := RaceManager.new()
	stage.add_child(rm)
	var e: Array[Dictionary] = []
	for i in 6:
		e.append({name = "R%d" % i, char_id = &"henrietta", weight = &"medium", human = i < humans, player_index = i if i < humans else -1, difficulty = &"hard"})
	rm.setup(track, e)
	return rm

func _go(rm: RaceManager) -> void:
	rm.start()
	while rm.state == RaceManager.State.COUNTDOWN:
		await tree.physics_frame

func _cam(k: Kart, track: Track) -> CameraRig:
	var cam := CameraRig.new()
	stage.add_child(cam)
	cam.follow(k, track)
	return cam

func test_view_cycle() -> void:
	var path := H.oval()
	H.add_road(stage, path)
	var k := H.spawn_kart(stage, path, 20.0)
	var cam := _cam(k, null)
	var seen: Array[StringName] = [cam.view]
	for i in 4:
		cam.cycle_view()
		seen.append(cam.view)
	T.eq(seen, [&"chase", &"far", &"high", &"eyes", &"chase"] as Array[StringName], "views cycle in order")
	cam.set_view(&"high")
	await H.steps(tree, 30)
	T.ok(cam.global_position.y > k.global_position.y + 6.0, "high view is above the kart")
	cam.set_view(&"eyes")
	await H.steps(tree, 30)
	T.ok(cam.global_position.distance_to(k.global_position) < 2.0, "eyes view sits on the kart")

func test_fov_widens_with_speed() -> void:
	var path := H.oval()
	H.add_road(stage, path)
	var k := H.spawn_kart(stage, path, 20.0)
	var cam := _cam(k, null)
	await H.steps(tree, 20)
	T.near(cam.fov, CameraRig.FOV_MIN, 1.0, "standing still: narrow")
	k.input.throttle = 1.0
	for i in 240:
		H.follow(k, path)
		await tree.physics_frame
	T.ok(cam.fov > CameraRig.FOV_MIN + 8.0, "at speed the view widens (fov %.1f)" % cam.fov)
	T.ok(cam.fov <= CameraRig.FOV_MAX + 0.01, "but not past the maximum")

func test_shake_on_hit() -> void:
	var path := H.oval()
	H.add_road(stage, path)
	var k := H.spawn_kart(stage, path, 20.0)
	var cam := _cam(k, null)
	await H.steps(tree, 100)
	T.near(cam.trauma, 0.0, 0.01, "calm")
	k.hit(&"spin")
	await H.steps(tree, 2)
	T.ok(cam.trauma > 0.3, "a hit shakes the camera")
	await H.steps(tree, 120)
	T.ok(cam.trauma < 0.05, "and it settles")

func test_camera_inside_barn_walls() -> void:
	var b := Barnyard.new()
	stage.add_child(b)
	await H.steps(tree, 2)
	var d: float = b.off(&"barnIn", 8.0)
	var t := b.path.tangent_at(d)
	t.y = 0.0
	# turned 60 degrees left near the right wall: the camera's spot behind is outside the barn
	var fwd := t.normalized().rotated(Vector3.UP, deg_to_rad(60.0))
	var k: Kart = load("res://scenes/kart.tscn").instantiate()
	stage.add_child(k)
	k.respawn(Transform3D(Basis.looking_at(fwd), b.path.point_at(d, 3.5)))
	var cam := _cam(k, b)
	for v: StringName in [&"chase", &"far", &"high"]:
		cam.set_view(v)
		await H.steps(tree, 40)
		var q := PhysicsRayQueryParameters3D.create(k.global_position + Vector3.UP, cam.global_position, 1)
		var hit := k.get_world_3d().direct_space_state.intersect_ray(q)
		T.ok(hit.is_empty(), "%s view: no wall between the kart and the camera (%s)" % [v, hit.get("position", "")])

func test_hud_shows_place_and_lap() -> void:
	I18n.set_lang(&"en")
	var rm := _oval_race()
	var hud := Hud.make()
	stage.add_child(hud)
	hud.setup(rm, rm.racers[0])
	await _go(rm)
	await H.steps(tree, 5)
	var me := rm.racers[0]
	T.eq(hud.place_label.text, I18n.place(me.place), "place shown")
	T.eq(hud.lap_label.text, I18n.t("lap") % [1, rm.track.laps], "lap shown")
	T.ok(hud.lap_label.text.contains("1/3"), "lap 1 of 3: %s" % hud.lap_label.text)
	I18n.set_lang(&"zh")
	await H.steps(tree, 2)
	T.ok(hud.lap_label.text.contains("圈"), "switches to Chinese: %s" % hud.lap_label.text)
	I18n.set_lang(&"en")

func test_hud_countdown_and_banners() -> void:
	I18n.set_lang(&"en")
	var rm := _oval_race()
	var hud := Hud.make()
	stage.add_child(hud)
	hud.setup(rm, rm.racers[0])
	rm.start()
	await H.steps(tree, 10)
	T.eq(hud.countdown_label.text, "3", "countdown shows 3")
	await _go(rm)
	await H.steps(tree, 2)
	T.eq(hud.countdown_label.text, I18n.t("go"), "then GO")
	rm.track_event.emit(&"stampede")
	await H.steps(tree, 2)
	T.ok(hud.banner_label.visible and hud.banner_label.text == I18n.t("ev_stampede"), "stampede banner")
	rm.racers[0].item = &"egg"
	rm.racers[0].item_count = 1
	rm.item_got.emit(rm.racers[0], &"egg")
	await H.steps(tree, 3)
	T.ok(hud.item_rolling(), "item slot rolls first")
	await H.steps(tree, 90)
	T.eq(hud.item_label.text, I18n.t("item_egg"), "then lands on the item")

func test_wrong_way_after_2s_backwards() -> void:
	I18n.set_lang(&"en")
	var rm := _oval_race()
	var hud := Hud.make()
	stage.add_child(hud)
	var me := rm.racers[0]
	hud.setup(rm, me)
	await _go(rm)
	# turn round and drive back along the straight
	var path := rm.track.path
	var t := path.tangent_at(40.0)
	me.kart.respawn(Transform3D(Basis.looking_at(-Vector3(t.x, 0, t.z).normalized()), path.point_at(40.0)))
	me.kart.input.throttle = 1.0
	await H.steps(tree, 60)
	T.ok(not hud.wrong_way_label.visible, "not straight away")
	await H.steps(tree, 120)
	T.ok(hud.wrong_way_label.visible, "after 2 s backwards: WRONG WAY")
	T.eq(hud.wrong_way_label.text, I18n.t("wrong_way"), "text")

func test_quality_levels() -> void:
	T.eq(Quality.particles(100, Quality.LOW), 25, "low: a quarter of the particles")
	T.eq(Quality.particles(100, Quality.HIGH), 100, "high: all of them")
	T.ok(not Quality.shadows(Quality.LOW), "no shadows on low")
	T.ok(Quality.shadows(Quality.HIGH), "shadows on high")

func test_kart_fx_reacts() -> void:
	var path := H.oval()
	H.add_road(stage, path)
	var k := H.spawn_kart(stage, path, 20.0)
	var fx := KartFx.attach(k)
	await H.steps(tree, 100)
	T.ok(not fx.flames.emitting, "no flames before a boost")
	k.boost(1.0)
	await H.steps(tree, 3)
	T.ok(fx.flames.emitting, "boost flames")
	k.hit(&"spin")
	await H.steps(tree, 2)
	T.ok(fx.feathers.emitting, "feathers fly on a hit")

func test_speed_lines_when_boosting() -> void:
	var rm := _oval_race()
	var me := rm.racers[0]
	var cam := _cam(me.kart, rm.track)
	var layer := CanvasLayer.new()
	stage.add_child(layer)
	var hud := Hud.make()
	layer.add_child(hud)
	hud.setup(rm, me, cam)
	await _go(rm)
	await H.steps(tree, 100)
	T.ok(not hud.speed_lines.visible, "no lines when slow")
	me.kart.boost(2.0)
	await H.steps(tree, 3)
	T.ok(hud.speed_lines.visible and hud.speed_lines.intensity > 0.5, "lines while boosting (%.2f)" % hud.speed_lines.intensity)
	T.eq(hud.speed_lines.size, hud.size, "lines cover the player's screen")

func test_item_icons() -> void:
	for k in Items.KINDS:
		var tex := Hud.icon_for(k)
		T.ok(tex != null and tex.get_width() == 128, "%s has a 128 px picture" % k)
	var rm := _oval_race()
	var hud := Hud.make()
	stage.add_child(hud)
	hud.setup(rm, rm.racers[0])
	await _go(rm)
	rm.racers[0].item = &"corn"
	rm.racers[0].item_count = 1
	rm.item_got.emit(rm.racers[0], &"corn")
	await H.steps(tree, 3)
	T.ok(hud.item_icon.texture != null, "pictures roll by")
	await H.steps(tree, 90)
	T.eq(hud.item_icon.texture, Hud.icon_for(&"corn"), "lands on the corn picture")
