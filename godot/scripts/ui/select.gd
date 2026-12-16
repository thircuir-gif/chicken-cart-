class_name SelectScreen
extends Control
## Pick a chicken, kart weight and difficulty — one panel per player — then race.

var players := 1
var panels: Array[PlayerPanel] = []
var _back: Button
var _go: Button
var _track: Label

func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var bg := ColorRect.new()
	bg.color = Color(0.5, 0.7, 0.4)
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(bg)
	var vb := VBoxContainer.new()
	vb.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	vb.offset_left = 20
	vb.offset_right = -20
	vb.offset_top = 14
	vb.offset_bottom = -14
	vb.add_theme_constant_override("separation", 10)
	add_child(vb)
	_track = Label.new()
	_track.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_track.add_theme_font_size_override("font_size", 28)
	_track.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	vb.add_child(_track)
	var row := HBoxContainer.new()
	row.size_flags_vertical = Control.SIZE_EXPAND_FILL
	row.add_theme_constant_override("separation", 20)
	vb.add_child(row)
	for i in players:
		var p := PlayerPanel.new()
		p.index = i
		p.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		p.screen = self
		row.add_child(p)
		panels.append(p)
	var bottom := HBoxContainer.new()
	bottom.alignment = BoxContainer.ALIGNMENT_CENTER
	bottom.add_theme_constant_override("separation", 24)
	vb.add_child(bottom)
	_back = Button.new()
	_back.pressed.connect(func() -> void: Game.show_title())
	bottom.add_child(_back)
	_go = Button.new()
	_go.add_theme_font_size_override("font_size", 38)
	_go.custom_minimum_size = Vector2(260, 0)
	_go.pressed.connect(start)
	bottom.add_child(_go)
	I18n.changed.connect(_texts)
	_texts()
	_go.grab_focus.call_deferred()
	print("CC_SCREEN select")

func _texts() -> void:
	_track.text = "%s — %s" % [I18n.t("track_barnyard"), I18n.t("track_barnyard_desc")]
	_back.text = I18n.t("back")
	_go.text = I18n.t("start")

func taken_by_other(i: int, ch: StringName) -> bool:
	for p in panels:
		if p.index != i and p.char_id == ch:
			return true
	return false

func start() -> void:
	var picks: Array = []
	for p in panels:
		var d := {char_id = p.char_id, weight = p.weight, difficulty = p.difficulty,
			view = Prefs.player(p.index, &"view")}
		for k: StringName in [&"char_id", &"weight", &"difficulty"]:
			Prefs.set_player(p.index, k, d[k])
		picks.append(d)
	Prefs.save()
	Game.start_race({players = players, picks = picks})

## One player's choices with a turning preview of their chicken in its kart.
class PlayerPanel extends PanelContainer:
	const WEIGHTS: Array[StringName] = [&"light", &"medium", &"heavy"]
	var index := 0
	var screen: SelectScreen
	var char_id: StringName
	var weight: StringName
	var difficulty: StringName
	var _stage: MenuStage
	var _head: Label
	var _name: Label
	var _bio: Label
	var _weights := {}
	var _diffs := {}
	var _bars: Array = []    # [key, ProgressBar, label]

	func _ready() -> void:
		char_id = Prefs.player(index, &"char_id")
		weight = Prefs.player(index, &"weight")
		difficulty = Prefs.player(index, &"difficulty")
		if screen.taken_by_other(index, char_id):
			_step(1)
		var vb := VBoxContainer.new()
		vb.add_theme_constant_override("separation", 8)
		add_child(vb)
		_head = UiTheme.ink_label("", 30)
		_head.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		vb.add_child(_head)
		var pick := HBoxContainer.new()
		pick.size_flags_vertical = Control.SIZE_EXPAND_FILL
		vb.add_child(pick)
		pick.add_child(_btn("<", func() -> void: _step(-1)))
		_stage = MenuStage.new()
		_stage.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		_stage.custom_minimum_size = Vector2(220, 170)
		_stage.spin = 0.6
		_stage.cam_dist = 4.2
		_stage.cam_height = 1.6
		_stage.look_height = 0.6
		pick.add_child(_stage)
		pick.add_child(_btn(">", func() -> void: _step(1)))
		_name = UiTheme.ink_label("", 32)
		_name.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		vb.add_child(_name)
		_bio = UiTheme.ink_label("", 18)
		_bio.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		_bio.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		vb.add_child(_bio)
		var wrow := HBoxContainer.new()
		wrow.alignment = BoxContainer.ALIGNMENT_CENTER
		vb.add_child(wrow)
		for w in WEIGHTS:
			_weights[w] = _btn("", func() -> void: weight = w; _refresh(true), 22, true)
			wrow.add_child(_weights[w])
		var grid := GridContainer.new()
		grid.columns = 2
		vb.add_child(grid)
		for key in ["stat_speed", "stat_accel", "stat_handling", "stat_weight"]:
			var l := UiTheme.ink_label("", 18)
			grid.add_child(l)
			var bar := ProgressBar.new()
			bar.show_percentage = false
			bar.custom_minimum_size = Vector2(160, 16)
			bar.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			bar.max_value = 1.0
			grid.add_child(bar)
			_bars.append([key, bar, l])
		var drow := HBoxContainer.new()
		drow.alignment = BoxContainer.ALIGNMENT_CENTER
		vb.add_child(drow)
		for d: StringName in [&"easy", &"hard"]:
			_diffs[d] = _btn("", func() -> void: difficulty = d; _refresh(false), 22, true)
			drow.add_child(_diffs[d])
		I18n.changed.connect(_refresh.bind(false))
		_refresh(true)

	func _btn(text: String, f: Callable, px := 30, toggle := false) -> Button:
		var b := Button.new()
		b.text = text
		b.toggle_mode = toggle
		b.add_theme_font_size_override("font_size", px)
		b.pressed.connect(f)
		return b

	func _step(d: int) -> void:
		var list := RaceScene.CHICKENS
		var i := list.find(char_id)
		for n in list.size():
			i = posmod(i + d, list.size())
			if not screen.taken_by_other(index, list[i]):
				break
		char_id = list[i]
		if _stage:
			_refresh(true)

	func _stats() -> Array[float]:
		var t := KartTuning.preset(weight)
		return [(t.top_speed - 32.0) / 4.0, (t.accel_k - 0.55) / 0.35, (t.turn_rate - 2.0) / 0.55, (t.mass - 70.0) / 85.0]

	func _refresh(model: bool) -> void:
		if model:
			for k in _stage.karts:
				k.get_parent().queue_free()
			_stage.karts.clear()
			_stage.add_kart(char_id, weight, Vector3.ZERO, 0.0)
		_head.text = I18n.t("player_n") % (index + 1)
		_name.text = I18n.t("ch_" + String(char_id))
		_bio.text = I18n.t("bio_" + String(char_id))
		for w: StringName in _weights:
			_weights[w].text = I18n.t("w_" + String(w))
			_weights[w].button_pressed = w == weight
		for d: StringName in _diffs:
			_diffs[d].text = I18n.t(String(d))
			_diffs[d].button_pressed = d == difficulty
		var s := _stats()
		for i in _bars.size():
			_bars[i][2].text = I18n.t(_bars[i][0])
			_bars[i][1].value = clampf(s[i], 0.08, 1.0)
