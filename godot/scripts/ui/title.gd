class_name TitleScreen
extends Control
## Title: the six chickens on the grass, the name, 1 or 2 players, language and quality.

var stage: MenuStage
var _title: Label
var _tag: Label
var _one: Button
var _two: Button
var _lang: Button
var _quality: Button
var _help: Label

func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	stage = MenuStage.new()
	stage.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	stage.sway = 0.35
	stage.cam_dist = 13.5
	stage.cam_height = 3.0
	stage.look_height = 1.6
	add_child(stage)
	for i in RaceScene.CHICKENS.size():
		var ch := RaceScene.CHICKENS[i]
		var x := (i - 2.5) * 2.7
		stage.add_kart(ch, RaceScene.CPU_WEIGHT[ch], Vector3(x, 0, -absf(x) * 0.25), PI + x * 0.06)
	stage.add_prop("hay_round", Vector3(-9.5, 0, -3.0), 0.4)
	stage.add_prop("hay_bale", Vector3(9.5, 0, -3.0), -0.3)
	stage.add_prop("fence", Vector3(0, 0, -8.0))
	stage.add_prop("tree_oak", Vector3(-11.0, 0, -10.0), 0.0, 1.2)
	var vb := VBoxContainer.new()
	vb.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	vb.add_theme_constant_override("separation", 12)
	vb.alignment = BoxContainer.ALIGNMENT_BEGIN
	add_child(vb)
	var top := Control.new()
	top.custom_minimum_size = Vector2(0, 24)
	vb.add_child(top)
	_title = Label.new()
	_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_title.add_theme_font_size_override("font_size", 104)
	_title.add_theme_constant_override("outline_size", 22)
	vb.add_child(_title)
	_tag = Label.new()
	_tag.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_tag.add_theme_font_size_override("font_size", 30)
	vb.add_child(_tag)
	var spacer := Control.new()
	spacer.size_flags_vertical = Control.SIZE_EXPAND_FILL
	vb.add_child(spacer)
	var row := HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_theme_constant_override("separation", 24)
	vb.add_child(row)
	_one = _button(row, func() -> void: Game.show_select(1), 40)
	_two = _button(row, func() -> void: Game.show_select(2), 40)
	var row2 := HBoxContainer.new()
	row2.alignment = BoxContainer.ALIGNMENT_CENTER
	row2.add_theme_constant_override("separation", 18)
	vb.add_child(row2)
	_lang = _button(row2, _toggle_lang, 24)
	_quality = _button(row2, _cycle_quality, 24)
	_help = Label.new()
	_help.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_help.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_help.add_theme_font_size_override("font_size", 20)
	_help.add_theme_constant_override("outline_size", 6)
	vb.add_child(_help)
	var bottom := Control.new()
	bottom.custom_minimum_size = Vector2(0, 14)
	vb.add_child(bottom)
	I18n.changed.connect(_texts)
	_texts()
	_one.grab_focus.call_deferred()
	Sfx.music(true)
	print("CC_SCREEN title")

func _button(parent: Node, f: Callable, px: int) -> Button:
	var b := Button.new()
	b.add_theme_font_size_override("font_size", px)
	b.custom_minimum_size = Vector2(px * 6.5, 0)
	b.pressed.connect(f)
	parent.add_child(b)
	return b

func _toggle_lang() -> void:
	I18n.set_lang(&"zh" if I18n.lang == &"en" else &"en")
	Prefs.lang = I18n.lang
	Prefs.save()

func _cycle_quality() -> void:
	Quality.level = (Quality.current() + 1) % 3
	Prefs.quality = Quality.level
	Prefs.save()
	_texts()

func _texts() -> void:
	_title.text = I18n.t("title")
	_tag.text = I18n.t("tagline")
	_one.text = I18n.t("one_player")
	_two.text = I18n.t("two_players")
	_lang.text = "%s: %s" % [I18n.t("language"), I18n.t("lang_name")]
	_quality.text = "%s: %s" % [I18n.t("quality"), I18n.t(["q_low", "q_medium", "q_high"][Quality.current()])]
	_help.text = I18n.t("controls_solo")
