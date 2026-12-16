extends RefCounted

var stage: Node3D
var tree: SceneTree

func test_all_sounds_exist() -> void:
	var missing: Array[String] = []
	for n: String in Sfx.SOUNDS:
		if Sfx.stream(n) == null:
			missing.append(n)
	T.eq(missing, [] as Array[String], "every sound is in assets/audio")
	T.ok(Sfx.stream("engine").loop_mode == AudioStreamWAV.LOOP_FORWARD, "engine loops")
	T.ok(Sfx.stream("music_barnyard") != null, "music")

func test_engine_pitch_rises_with_speed() -> void:
	T.ok(Sfx.engine_pitch(0.0, 34.0) < Sfx.engine_pitch(15.0, 34.0), "faster: higher")
	T.ok(Sfx.engine_pitch(15.0, 34.0) < Sfx.engine_pitch(34.0, 34.0), "and higher")
	T.near(Sfx.engine_pitch(-5.0, 34.0), Sfx.engine_pitch(5.0, 34.0), 0.01, "reverse sounds like forward")
	var path := H.oval()
	H.add_road(stage, path)
	var k := H.spawn_kart(stage, path, 20.0)
	var eng := Sfx.add_engine(k)
	await H.steps(tree, 30)
	var p0 := eng.pitch_scale
	k.input.throttle = 1.0
	for i in 150:
		H.follow(k, path)
		await tree.physics_frame
	T.ok(eng.pitch_scale > p0 + 0.3, "the kart's engine pitch rises (%.2f → %.2f)" % [p0, eng.pitch_scale])

func test_audio_muted_without_context() -> void:
	Sfx.require_gesture(true)
	T.ok(AudioServer.is_bus_mute(0), "silent before the first touch or key on the web")
	Sfx.play("beep")
	Sfx.play("splash", Vector3(1, 2, 3))
	Sfx.set_rain(0.5)
	await H.steps(tree, 2)
	var ev := InputEventKey.new()
	ev.physical_keycode = KEY_ENTER
	ev.pressed = true
	Input.parse_input_event(ev)
	Input.flush_buffered_events()
	await H.steps(tree, 2)
	T.ok(not AudioServer.is_bus_mute(0), "the first key unlocks sound")
	ev.pressed = false
	Input.parse_input_event(ev)
	Sfx.set_rain(0.0)
	Sfx.require_gesture(false)

func test_race_events_make_sounds() -> void:
	var track := Track.new()
	track.init_path(H.oval(), {verge = 30.0})
	stage.add_child(track)
	var rm := RaceManager.new()
	stage.add_child(rm)
	var e: Array[Dictionary] = []
	for i in 2:
		e.append({name = "R%d" % i, char_id = &"fred", weight = &"medium", human = i == 0, player_index = 0 if i == 0 else -1})
	rm.setup(track, e)
	Sfx.attach_race(rm, stage)
	var before := Sfx.played_count
	rm.start()
	await H.steps(tree, 200)
	T.ok(Sfx.played_count >= before + 4, "countdown beeps and go (%d)" % (Sfx.played_count - before))
	T.eq(Sfx.last_played, "beep_go", "go")
	rm.element_event.emit(&"oink", Vector3.ZERO)
	T.eq(Sfx.last_played, "oink", "the pig oinks")
	rm.racers[1].kart.got_hit.emit(&"spin")
	T.eq(Sfx.last_played, "cluck_fred", "the hit chicken clucks in its own voice")
	Sfx.detach_race()
