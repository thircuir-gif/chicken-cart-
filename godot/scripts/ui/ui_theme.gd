class_name UiTheme
extends RefCounted
## The game's look for menus: rounded latin face (Fredoka) with a Chinese fallback (ZCOOL KuaiLe),
## cream clay buttons with a brown outline and a gold focus ring.

const INK := Color(0.25, 0.13, 0.06)
const CREAM := Color(1.0, 0.95, 0.82)
const GOLD := Color(1.0, 0.78, 0.2)
const RED := Color(0.78, 0.22, 0.16)

static var _font: FontFile
static var _theme: Theme

static func font() -> FontFile:
	if _font == null:
		_font = load("res://assets/fonts/fredoka.ttf")
		var zh: FontFile = load("res://assets/fonts/zcool_kuaile.ttf")
		_font.fallbacks = [zh]
	return _font

static func font_for(_lang: StringName) -> Font:
	return font()

## True if the font or its fallback can draw character code `c`.
static func covers(c: int) -> bool:
	var f := font()
	if f.has_char(c):
		return true
	for fb: Font in f.fallbacks:
		if fb.has_char(c):
			return true
	return false

static func _box(bg: Color, border: Color, bw := 4, radius := 22) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(bw)
	sb.set_corner_radius_all(radius)
	sb.content_margin_left = 22
	sb.content_margin_right = 22
	sb.content_margin_top = 10
	sb.content_margin_bottom = 12
	sb.shadow_color = Color(0.25, 0.13, 0.06, 0.35)
	sb.shadow_size = 0
	sb.shadow_offset = Vector2(0, 5)
	return sb

static func theme() -> Theme:
	if _theme != null:
		return _theme
	var t := Theme.new()
	t.default_font = font()
	t.default_font_size = 26
	var normal := _box(CREAM, INK)
	normal.shadow_size = 1
	var hover := _box(CREAM.lightened(0.4), INK)
	hover.shadow_size = 1
	var pressed := _box(CREAM.darkened(0.12), INK)
	var focus := _box(Color(0, 0, 0, 0), GOLD, 6)
	focus.draw_center = false
	focus.expand_margin_left = 5
	focus.expand_margin_right = 5
	focus.expand_margin_top = 5
	focus.expand_margin_bottom = 5
	var disabled := _box(CREAM.darkened(0.25), INK.lightened(0.3))
	for type in ["Button", "OptionButton"]:
		t.set_stylebox("normal", type, normal)
		t.set_stylebox("hover", type, hover)
		t.set_stylebox("pressed", type, pressed)
		t.set_stylebox("hover_pressed", type, pressed)
		t.set_stylebox("focus", type, focus)
		t.set_stylebox("disabled", type, disabled)
		for c in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color", "font_hover_pressed_color"]:
			t.set_color(c, type, INK)
		t.set_color("font_disabled_color", type, INK.lightened(0.4))
	var toggled := _box(GOLD, INK)
	toggled.shadow_size = 1
	t.set_stylebox("pressed", "Button", toggled)
	t.set_stylebox("hover_pressed", "Button", toggled)
	t.set_color("font_color", "Label", CREAM)
	t.set_color("font_outline_color", "Label", INK)
	t.set_constant("outline_size", "Label", 8)
	var panel := _box(Color(0.98, 0.9, 0.74, 0.94), INK, 5, 28)
	panel.content_margin_left = 24
	panel.content_margin_right = 24
	panel.content_margin_top = 18
	panel.content_margin_bottom = 18
	t.set_stylebox("panel", "PanelContainer", panel)
	_theme = t
	return t

## Uses the theme everywhere (also as the engine-wide default font).
static func install(root: Window) -> void:
	ThemeDB.fallback_font = font()
	root.theme = theme()

## A label with dark ink on the cream panels.
static func ink_label(text: String, px := 26) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_color_override("font_color", INK)
	l.add_theme_constant_override("outline_size", 0)
	l.add_theme_font_size_override("font_size", px)
	return l
