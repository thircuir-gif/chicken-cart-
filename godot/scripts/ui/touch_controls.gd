class_name TouchControls
extends Control
## On-screen buttons for phones (landscape): steer left/right on the left, gas, brake, drift and
## item on the right, camera and pause at the top. Each is a multi-touch TouchScreenButton that
## presses player 1's input action, so two fingers can steer and accelerate together.
## In portrait it asks the player to turn the phone.

const BUTTONS := [
	# action, label key (or arrow), size (relative to the base radius)
	["p1_left", "<", 1.15], ["p1_right", ">", 1.15],
	["p1_gas", "t_gas", 1.25], ["p1_brake", "t_brake", 0.85],
	["p1_drift", "t_drift", 0.95], ["p1_item", "t_item", 0.95],
	["p1_view", "t_view", 0.6], ["pause", "II", 0.6],
]

var rotate_label: Label
var _buttons := {}   # action -> TouchScreenButton
var _labels := {}    # action -> Label
var _tex := {}       # radius -> [normal, pressed]
var _last := Vector2.ZERO

static func wanted() -> bool:
	if OS.has_feature("web") and JavaScriptBridge.eval("location.search.indexOf('touch=1') >= 0", true):
		return true
	return DisplayServer.is_touchscreen_available()

func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	process_mode = Node.PROCESS_MODE_ALWAYS
	for b: Array in BUTTONS:
		var tb := TouchScreenButton.new()
		tb.action = b[0]
		tb.passby_press = b[0] in ["p1_left", "p1_right", "p1_gas", "p1_brake"]
		add_child(tb)
		_buttons[b[0]] = tb
		var l := Label.new()
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		l.add_theme_color_override("font_color", UiTheme.INK)
		l.add_theme_constant_override("outline_size", 0)
		l.mouse_filter = Control.MOUSE_FILTER_IGNORE
		tb.add_child(l)
		_labels[b[0]] = l
	rotate_label = Label.new()
	rotate_label.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	rotate_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	rotate_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	rotate_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	rotate_label.visible = false
	var bg := StyleBoxFlat.new()
	bg.bg_color = Color(0.35, 0.55, 0.3, 0.97)
	rotate_label.add_theme_stylebox_override("normal", bg)
	add_child(rotate_label)
	I18n.changed.connect(_texts)
	_texts()

func _texts() -> void:
	for b: Array in BUTTONS:
		var key: String = b[1]
		_labels[b[0]].text = I18n.t(key) if key.begins_with("t_") else key
	rotate_label.text = I18n.t("rotate")

func button_for(action: String) -> TouchScreenButton:
	return _buttons.get(action)

func _process(_dt: float) -> void:
	var s := get_viewport_rect().size
	if s != _last:
		layout(s)

func layout(s: Vector2) -> void:
	_last = s
	var portrait := s.y > s.x
	rotate_label.visible = portrait
	rotate_label.add_theme_font_size_override("font_size", int(s.x * 0.07))
	for tb: TouchScreenButton in _buttons.values():
		tb.visible = not portrait
	if portrait:
		return
	var r := s.y * 0.1
	var bottom := s.y - r * 1.45
	var spots := {
		"p1_left": Vector2(r * 1.55, bottom), "p1_right": Vector2(r * 4.2, bottom),
		"p1_gas": Vector2(s.x - r * 1.6, bottom), "p1_brake": Vector2(s.x - r * 4.1, bottom + r * 0.35),
		"p1_drift": Vector2(s.x - r * 1.6, bottom - r * 2.7), "p1_item": Vector2(s.x - r * 4.05, bottom - r * 2.2),
		"p1_view": Vector2(s.x * 0.64, r * 0.85), "pause": Vector2(s.x * 0.5, r * 0.85),
	}
	for b: Array in BUTTONS:
		var rad: float = r * float(b[2])
		var tb: TouchScreenButton = _buttons[b[0]]
		var tex: Array = _textures(roundi(rad))
		tb.texture_normal = tex[0]
		tb.texture_pressed = tex[1]
		var shape := CircleShape2D.new()
		shape.radius = rad
		tb.shape = shape
		tb.shape_centered = true
		tb.position = spots[b[0]] - Vector2(rad, rad)
		var l: Label = _labels[b[0]]
		l.position = Vector2.ZERO
		l.size = Vector2(rad * 2.0, rad * 2.0)
		l.add_theme_font_size_override("font_size", int(rad * (0.9 if String(b[1]).length() <= 2 else 0.5)))

func _textures(rad: int) -> Array:
	if _tex.has(rad):
		return _tex[rad]
	var out := []
	for pressed in [false, true]:
		var d := rad * 2
		var img := Image.create(d, d, false, Image.FORMAT_RGBA8)
		var fill := Color(1.0, 0.95, 0.82, 0.55) if not pressed else Color(1.0, 0.8, 0.3, 0.85)
		var ring := Color(0.25, 0.13, 0.06, 0.8)
		for y in d:
			for x in d:
				var dist := Vector2(x + 0.5 - rad, y + 0.5 - rad).length()
				if dist <= rad - 0.5:
					img.set_pixel(x, y, ring if dist > rad - maxf(3.0, rad * 0.08) else fill)
		out.append(ImageTexture.create_from_image(img))
	_tex[rad] = out
	return out
