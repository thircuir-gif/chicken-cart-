class_name ResultsPanel
extends Control
## Finishing order with times, then race again or go to the main menu.

var scene: RaceScene
var _panel: PanelContainer
var _list: GridContainer
var _title: Label
var _again: Button
var _menu: Button
var _results: Array = []

func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	process_mode = Node.PROCESS_MODE_ALWAYS
	visible = false
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(center)
	_panel = PanelContainer.new()
	center.add_child(_panel)
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 12)
	_panel.add_child(vb)
	_title = UiTheme.ink_label("", 44)
	_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	vb.add_child(_title)
	_list = GridContainer.new()
	_list.columns = 3
	_list.add_theme_constant_override("h_separation", 28)
	vb.add_child(_list)
	var hb := HBoxContainer.new()
	hb.alignment = BoxContainer.ALIGNMENT_CENTER
	hb.add_theme_constant_override("separation", 16)
	vb.add_child(hb)
	_again = Button.new()
	_again.pressed.connect(func() -> void: Game.start_race(Game.last_setup))
	hb.add_child(_again)
	_menu = Button.new()
	_menu.pressed.connect(func() -> void: Game.show_title())
	hb.add_child(_menu)
	I18n.changed.connect(_refresh)

func show_results(res: Array) -> void:
	_results = res
	visible = true
	_refresh()
	_again.grab_focus()

func rows() -> int:
	return _list.get_child_count() / _list.columns

static func time_text(t: float) -> String:
	return "%d:%05.2f" % [int(t) / 60, fmod(t, 60.0)]

func _name(r: Racer) -> String:
	var n := I18n.t("ch_" + String(r.char_id))
	if r.human:
		return "%s (%s)" % [n, I18n.t("player_n") % (r.player_index + 1)]
	return n

func _refresh() -> void:
	if not visible:
		return
	for c in _list.get_children():
		_list.remove_child(c)
		c.queue_free()
	_title.text = I18n.t("results")
	for r: Racer in _results:
		var px := 30 if r.human else 26
		_list.add_child(UiTheme.ink_label(I18n.place(r.place), px))
		_list.add_child(UiTheme.ink_label(_name(r), px))
		_list.add_child(UiTheme.ink_label(time_text(r.finish_time) if r.finished else I18n.t("dnf"), px))
	_again.text = I18n.t("race_again")
	_menu.text = I18n.t("main_menu")
