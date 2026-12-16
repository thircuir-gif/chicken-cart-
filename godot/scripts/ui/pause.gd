class_name PauseMenu
extends Control
## Pause: resume, change player 1's camera, switch language, quit to the title.

var scene: RaceScene
var _title: Label
var _resume: Button
var _camera: Button
var _lang: Button
var _quit: Button

func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	process_mode = Node.PROCESS_MODE_ALWAYS
	visible = false
	var dim := ColorRect.new()
	dim.color = Color(0.1, 0.06, 0.02, 0.5)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(dim)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(center)
	var panel := PanelContainer.new()
	center.add_child(panel)
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 14)
	panel.add_child(vb)
	_title = UiTheme.ink_label("", 48)
	_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	vb.add_child(_title)
	_resume = _button(vb, resume)
	_camera = _button(vb, func() -> void: scene._on_view(0); _refresh())
	_lang = _button(vb, func() -> void: I18n.set_lang(&"zh" if I18n.lang == &"en" else &"en"); Prefs.lang = I18n.lang; Prefs.save())
	_quit = _button(vb, quit)
	I18n.changed.connect(_refresh)
	_refresh()

func _button(parent: Node, f: Callable) -> Button:
	var b := Button.new()
	b.custom_minimum_size = Vector2(340, 0)
	b.pressed.connect(f)
	parent.add_child(b)
	return b

func _refresh() -> void:
	_title.text = I18n.t("paused")
	_resume.text = I18n.t("resume")
	var v: StringName = scene.cams[0].view if scene and not scene.cams.is_empty() else &"chase"
	_camera.text = I18n.t("camera") % I18n.t("v_" + String(v))
	_lang.text = "%s: %s" % [I18n.t("language"), I18n.t("lang_name")]
	_quit.text = I18n.t("quit")

func grab() -> void:
	_refresh()
	_resume.grab_focus()

func resume() -> void:
	scene.set_paused(false)

func quit() -> void:
	get_tree().paused = false
	Game.show_title()
