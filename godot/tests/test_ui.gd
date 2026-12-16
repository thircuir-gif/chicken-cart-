extends RefCounted

var stage: Node3D
var tree: SceneTree

const PICKS := [
	{char_id = &"henrietta", weight = &"medium", difficulty = &"hard", view = &"chase"},
	{char_id = &"rooster", weight = &"heavy", difficulty = &"easy", view = &"far"},
]

func _race(players: int) -> RaceScene:
	var setup := {players = players, picks = PICKS.slice(0, players), scenery = false}
	var rs := RaceScene.make(setup)
	var layer := CanvasLayer.new()
	stage.add_child(layer)
	layer.add_child(rs)
	await H.steps(tree, 3)
	return rs

func _key(code: Key, down: bool) -> void:
	var ev := InputEventKey.new()
	ev.physical_keycode = code
	ev.keycode = code
	ev.pressed = down
	Input.parse_input_event(ev)
	Input.flush_buffered_events()

func test_every_key_has_zh() -> void:
	var en: Dictionary = I18n.TABLES[&"en"]
	var zh: Dictionary = I18n.TABLES[&"zh"]
	var missing: Array[String] = []
	for k: String in en:
		if not zh.has(k) or String(zh[k]).is_empty():
			missing.append(k)
		elif String(en[k]).count("%") != String(zh[k]).count("%"):
			missing.append(k + " (placeholders differ)")
	T.eq(missing, [] as Array[String], "every English string has a Chinese one")
	T.eq(zh.size(), en.size(), "no Chinese-only keys")

func test_font_covers_every_string() -> void:
	var missing := {}
	for lang: StringName in I18n.LANGS:
		var font: Font = UiTheme.font_for(lang)
		for k: String in I18n.TABLES[lang]:
			var s: String = I18n.TABLES[lang][k]
			for i in s.length():
				var c := s.unicode_at(i)
				if c > 32 and c != 0x25 and not UiTheme.covers(c):
					missing[String.chr(c)] = true
	T.eq(missing.keys(), [], "the embedded fonts have every character")

func test_prefs_roundtrip() -> void:
	var path := "user://test_prefs.cfg"
	var p: Node = load("res://scripts/core/prefs.gd").new()
	p.path = path
	p.lang = &"zh"
	p.quality = Quality.LOW
	p.set_player(1, &"char_id", &"fred")
	p.set_player(1, &"view", &"high")
	p.set_player(0, &"difficulty", &"easy")
	p.save()
	var q: Node = load("res://scripts/core/prefs.gd").new()
	q.path = path
	q.load_prefs()
	T.eq(q.lang, &"zh", "language")
	T.eq(q.quality, Quality.LOW, "quality")
	T.eq(q.player(1, &"char_id"), &"fred", "player 2 chicken")
	T.eq(q.player(1, &"view"), &"high", "player 2 view")
	T.eq(q.player(0, &"difficulty"), &"easy", "player 1 difficulty")
	T.eq(q.player(0, &"weight"), &"medium", "defaults for the rest")
	p.free()
	q.free()
	DirAccess.remove_absolute(ProjectSettings.globalize_path(path))

func test_two_players_two_viewports() -> void:
	var rs: RaceScene = await _race(2)
	T.eq(rs.viewports.size(), 2, "two views")
	T.eq(rs.huds.size(), 2, "a HUD each")
	var a: SubViewport = rs.viewports[0]
	var b: SubViewport = rs.viewports[1]
	T.ok(a.find_world_3d() == b.find_world_3d(), "same world")
	T.ok(a.get_camera_3d() != null and b.get_camera_3d() != null and a.get_camera_3d() != b.get_camera_3d(), "a camera each")
	T.near(float(a.size.x), float(b.size.x), 2.0, "side by side, same width")
	T.eq(rs.cams[1].view, &"far", "player 2's remembered view")
	T.ok(rs.cams[0].target == rs.player_racer(0).kart and rs.cams[1].target == rs.player_racer(1).kart, "each follows its own kart")
	T.eq(rs.race.racers.size(), 6, "computer racers fill to six")
	T.ok(rs.player_racer(1).kart.easy, "player 2 on Easy")

func test_language_switch_in_race() -> void:
	I18n.set_lang(&"en")
	var rs: RaceScene = await _race(1)
	rs.begin()
	await H.steps(tree, 30)
	T.eq(rs.race.state, RaceManager.State.COUNTDOWN, "counting down")
	I18n.set_lang(&"zh")
	await H.steps(tree, 2)
	T.ok(rs.huds[0].lap_label.text.contains("圈"), "HUD in Chinese at once: %s" % rs.huds[0].lap_label.text)
	while rs.race.state == RaceManager.State.COUNTDOWN:
		await tree.physics_frame
	await H.steps(tree, 30)
	I18n.set_lang(&"en")
	await H.steps(tree, 2)
	T.eq(rs.race.state, RaceManager.State.RACING, "race goes on")
	T.ok(rs.huds[0].lap_label.text.begins_with("Lap"), "back in English")

func test_p2_keys_drive_p2() -> void:
	PlayerInput.setup_actions()
	var rs: RaceScene = await _race(2)
	_key(KEY_W, true)
	await H.steps(tree, 2)
	T.eq(rs.player_racer(1).kart.input.throttle, 1.0, "W: player 2 accelerates")
	T.eq(rs.player_racer(0).kart.input.throttle, 0.0, "player 1 does not")
	_key(KEY_W, false)
	_key(KEY_UP, true)
	_key(KEY_LEFT, true)
	await H.steps(tree, 2)
	T.eq(rs.player_racer(0).kart.input.throttle, 1.0, "up arrow: player 1 accelerates")
	T.eq(rs.player_racer(0).kart.input.steer, -1.0, "left arrow steers player 1 left")
	T.eq(rs.player_racer(1).kart.input.throttle, 0.0, "player 2 does not")
	_key(KEY_UP, false)
	_key(KEY_LEFT, false)

func test_solo_takes_either_keys() -> void:
	PlayerInput.setup_actions()
	var rs: RaceScene = await _race(1)
	_key(KEY_W, true)
	await H.steps(tree, 2)
	T.eq(rs.player_racer(0).kart.input.throttle, 1.0, "one player: W drives too")
	_key(KEY_W, false)

func test_pause_and_resume() -> void:
	PlayerInput.setup_actions()
	var rs: RaceScene = await _race(1)
	rs.begin()
	_key(KEY_ESCAPE, true)
	await H.steps(tree, 2)
	_key(KEY_ESCAPE, false)
	T.ok(tree.paused and rs.pause_menu.visible, "Esc pauses")
	rs.pause_menu.resume()
	await H.steps(tree, 2)
	T.ok(not tree.paused and not rs.pause_menu.visible, "resume")
	tree.paused = false

func test_view_button_changes_and_remembers() -> void:
	PlayerInput.setup_actions()
	var rs: RaceScene = await _race(1)
	var before: StringName = rs.cams[0].view
	_key(KEY_PERIOD, true)
	await H.steps(tree, 2)
	_key(KEY_PERIOD, false)
	T.ok(rs.cams[0].view != before, "view key cycles the view")
	T.eq(Prefs.player(0, &"view"), rs.cams[0].view, "and it is remembered")
	Prefs.set_player(0, &"view", &"chase")

func test_flow_title_select_race_title() -> void:
	Game.show_title()
	await H.steps(tree, 2)
	T.ok(Game.screen is TitleScreen, "title")
	Game.show_select(2)
	await H.steps(tree, 2)
	T.ok(Game.screen is SelectScreen, "select")
	T.eq((Game.screen as SelectScreen).panels.size(), 2, "a panel per player")
	Game.start_race({players = 1, picks = PICKS.slice(0, 1), scenery = false})
	await H.steps(tree, 3)
	T.ok(Game.screen is RaceScene, "race")
	Game.show_title()
	await H.steps(tree, 2)
	T.ok(Game.screen is TitleScreen, "back to the title")
	Game.clear()
	await H.steps(tree, 1)

func test_results_after_race() -> void:
	var rs: RaceScene = await _race(1)
	rs.begin()
	rs.race.race_over.emit(rs.race.results())
	await H.steps(tree, 2)
	T.ok(rs.results.visible, "results shown")
	T.eq(rs.results.rows(), 6, "a row per racer")

func test_touch_controls_layout() -> void:
	var tc := TouchControls.new()
	var layer := CanvasLayer.new()
	stage.add_child(layer)
	layer.add_child(tc)
	tc.layout(Vector2(844, 390))
	T.ok(not tc.rotate_label.visible, "landscape: no rotate message")
	for a: String in ["p1_left", "p1_right", "p1_gas", "p1_brake", "p1_drift", "p1_item", "p1_view", "pause"]:
		T.ok(tc.button_for(a) != null, "button for " + a)
	var gas := tc.button_for("p1_gas")
	var left := tc.button_for("p1_left")
	T.ok(gas.position.x > 844 * 0.5 and left.position.x < 844 * 0.5, "steer on the left, gas on the right")
	tc.layout(Vector2(390, 844))
	T.ok(tc.rotate_label.visible, "portrait: turn your phone")
