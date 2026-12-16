class_name Hud
extends Control
## One player's race display: place, lap, item slot (rolls before it lands), kernels, minimap,
## countdown, WRONG WAY, final lap and event banners, and speed lines. All text via I18n and
## re-read every frame, so a language switch shows at once.

const INK := Color(0.25, 0.13, 0.06)
const CREAM := Color(1.0, 0.96, 0.86)
const ROLL_TIME := 1.0

var race: RaceManager
var racer: Racer
var cam: CameraRig
var touch_mode := false   # touch buttons fill the bottom corners: minimap moves up

var place_label: Label
var lap_label: Label
var item_panel: PanelContainer
var item_label: Label          # the item's name (hidden: the picture says it)
var item_icon: TextureRect
var item_count_label: Label
var kernel_label: Label
var countdown_label: Label
var banner_label: Label
var wrong_way_label: Label
var minimap: Minimap
var kernel_icon: KernelIcon
var speed_lines: SpeedLines

var _roll_t := 0.0
var _roll_flip := 0.0
var _roll_text := ""
var _roll_icon: Texture2D
static var _icons := {}

## The item's picture (128 px, from tools/make_item_icons.py).
static func icon_for(item: StringName) -> Texture2D:
	if not _icons.has(item):
		var path := "res://assets/textures/items/%s.png" % item
		_icons[item] = load(path) if ResourceLoader.exists(path) else null
	return _icons[item]
var _go_t := 0.0
var _banner_key := ""
var _banner_t := 0.0
var _ui := -1.0
var _t := 0.0

static func make() -> Hud:
	return (load("res://scenes/ui/hud.tscn") as PackedScene).instantiate()

func _ready() -> void:
	# anchors come from hud.tscn (full screen) or from the race scene (one half each)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	speed_lines = SpeedLines.new()
	add_child(speed_lines)
	place_label = _label(CREAM, HORIZONTAL_ALIGNMENT_LEFT)
	lap_label = _label(CREAM, HORIZONTAL_ALIGNMENT_LEFT)
	kernel_label = _label(Color(1.0, 0.85, 0.3), HORIZONTAL_ALIGNMENT_RIGHT)
	countdown_label = _label(Color(1.0, 0.85, 0.25), HORIZONTAL_ALIGNMENT_CENTER)
	banner_label = _label(CREAM, HORIZONTAL_ALIGNMENT_CENTER)
	wrong_way_label = _label(Color(1.0, 0.3, 0.2), HORIZONTAL_ALIGNMENT_CENTER)
	item_panel = PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(1.0, 0.95, 0.8, 0.85)
	sb.border_color = INK
	sb.set_border_width_all(4)
	sb.set_corner_radius_all(18)
	item_panel.add_theme_stylebox_override("panel", sb)
	item_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(item_panel)
	var vb := VBoxContainer.new()
	vb.alignment = BoxContainer.ALIGNMENT_CENTER
	item_panel.add_child(vb)
	item_icon = TextureRect.new()
	item_icon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	item_icon.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	item_icon.size_flags_vertical = Control.SIZE_EXPAND_FILL
	item_icon.mouse_filter = Control.MOUSE_FILTER_IGNORE
	vb.add_child(item_icon)
	item_label = Label.new()
	item_label.visible = false
	item_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	item_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	item_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	item_label.add_theme_color_override("font_color", INK)
	vb.add_child(item_label)
	item_count_label = Label.new()
	item_count_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	item_count_label.add_theme_color_override("font_color", INK)
	vb.add_child(item_count_label)
	minimap = Minimap.new()
	add_child(minimap)
	kernel_icon = KernelIcon.new()
	add_child(kernel_icon)
	countdown_label.visible = false
	banner_label.visible = false
	wrong_way_label.visible = false

func _label(c: Color, align: HorizontalAlignment) -> Label:
	var l := Label.new()
	l.horizontal_alignment = align
	l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	l.add_theme_color_override("font_color", c)
	l.add_theme_color_override("font_outline_color", INK)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(l)
	return l

func setup(r: RaceManager, me: Racer, camera: CameraRig = null) -> void:
	race = r
	racer = me
	cam = camera
	minimap.race = r
	minimap.me = me
	r.go.connect(func() -> void: _go_t = 1.0)
	r.item_got.connect(func(who: Racer, _kind: StringName) -> void:
		if who == racer:
			_roll_t = ROLL_TIME)
	r.track_event.connect(func(ev: StringName) -> void:
		var key := "ev_" + String(ev)
		if I18n.t(key) != key:
			_banner(key, 2.5))
	r.lap_started.connect(func(who: Racer, lap: int) -> void:
		if who == racer and lap == race.track.laps and lap > 1:
			_banner("final_lap", 2.5))
	r.racer_finished.connect(func(who: Racer) -> void:
		if who == racer:
			_banner("finished", 9999.0))

func _banner(key: String, secs: float) -> void:
	_banner_key = key
	_banner_t = secs

func item_rolling() -> bool:
	return _roll_t > 0.0

func _layout() -> void:
	speed_lines.position = Vector2.ZERO
	speed_lines.size = size
	var ui := clampf(size.y / 720.0, 0.45, 2.0)
	if is_equal_approx(ui, _ui):
		return
	_ui = ui
	var m := 18.0 * ui
	_font(place_label, 72, 10)
	_font(lap_label, 30, 7)
	_font(kernel_label, 28, 6)
	_font(countdown_label, 150, 14)
	_font(banner_label, 56, 10)
	_font(wrong_way_label, 64, 10)
	item_label.add_theme_font_size_override("font_size", int(22 * ui))
	item_count_label.add_theme_font_size_override("font_size", int(20 * ui))
	place_label.position = Vector2(m, m * 0.5)
	place_label.size = Vector2(260 * ui, 90 * ui)
	lap_label.position = Vector2(m, m * 0.5 + 88 * ui)
	lap_label.size = Vector2(260 * ui, 40 * ui)
	var slot := 112.0 * ui
	item_panel.position = Vector2(size.x - slot - m, m)
	item_panel.custom_minimum_size = Vector2(slot, slot)
	item_panel.size = Vector2(slot, slot)
	kernel_label.position = Vector2(size.x - 220 * ui - m, m + slot + 6 * ui)
	kernel_label.size = Vector2(220 * ui, 36 * ui)
	countdown_label.position = Vector2(0, size.y * 0.25)
	countdown_label.size = Vector2(size.x, size.y * 0.3)
	banner_label.position = Vector2(0, size.y * 0.16)
	banner_label.size = Vector2(size.x, 80 * ui)
	wrong_way_label.position = Vector2(0, size.y * 0.42)
	wrong_way_label.size = Vector2(size.x, 90 * ui)
	var mm := 190.0 * ui
	minimap.position = Vector2(size.x - mm - m, size.y - mm - m)
	if touch_mode:
		mm = 150.0 * ui
		minimap.position = Vector2(m, m * 0.5 + 140 * ui)
	minimap.size = Vector2(mm, mm)

func _font(l: Label, px: int, outline: int) -> void:
	l.add_theme_font_size_override("font_size", int(px * _ui))
	l.add_theme_constant_override("outline_size", int(outline * _ui))

func _process(dt: float) -> void:
	_layout()
	if race == null or racer == null:
		return
	_t += dt
	var laps := race.track.laps
	place_label.text = I18n.place(racer.place)
	lap_label.text = I18n.t("lap") % [clampi(racer.lap, 1, laps), laps]
	kernel_label.text = "× %d" % racer.kart.kernels
	kernel_icon.position = kernel_label.position + Vector2(kernel_label.size.x - kernel_label.get_minimum_size().x - kernel_label.size.y * 0.9, 0)
	kernel_icon.size = Vector2(kernel_label.size.y, kernel_label.size.y)
	# countdown, then GO
	if race.state == RaceManager.State.COUNTDOWN:
		countdown_label.visible = true
		countdown_label.text = str(maxi(1, ceili(race.countdown)))
	elif _go_t > 0.0:
		_go_t -= dt
		countdown_label.visible = true
		countdown_label.text = I18n.t("go")
		countdown_label.modulate.a = clampf(_go_t * 2.0, 0.0, 1.0)
	else:
		countdown_label.visible = false
		countdown_label.modulate.a = 1.0
	# item slot: rolls through the items, then lands on the one you got
	if _roll_t > 0.0:
		_roll_t -= dt
		_roll_flip -= dt
		if _roll_flip <= 0.0:
			_roll_flip = 0.07 + 0.1 * (1.0 - _roll_t / ROLL_TIME)
			var k: StringName = Items.KINDS[randi() % Items.KINDS.size()]
			_roll_text = I18n.t("item_" + String(k))
			_roll_icon = icon_for(k)
		item_label.text = _roll_text
		item_icon.texture = _roll_icon
		item_count_label.text = ""
		item_panel.scale = Vector2.ONE * (1.0 + 0.06 * sin(_t * 40.0))
	else:
		item_panel.scale = Vector2.ONE
		item_label.text = I18n.t("item_" + String(racer.item)) if racer.item != &"" else ""
		item_icon.texture = icon_for(racer.item) if racer.item != &"" else null
		item_count_label.text = "×%d" % racer.item_count if racer.item_count > 1 else ""
	item_panel.pivot_offset = item_panel.size * 0.5
	item_panel.modulate.a = 1.0 if (racer.item != &"" or _roll_t > 0.0) else 0.55
	# banners
	if _banner_t > 0.0:
		_banner_t -= dt
		banner_label.visible = true
		banner_label.text = I18n.t(_banner_key)
	else:
		banner_label.visible = false
	# wrong way (blinks)
	var wrong := racer.wrong_way > 2.0 and race.state == RaceManager.State.RACING and not racer.finished
	wrong_way_label.visible = wrong
	if wrong:
		wrong_way_label.text = I18n.t("wrong_way")
		wrong_way_label.modulate.a = 0.55 + 0.45 * absf(sin(_t * 5.0))
	# speed lines
	var sp := 0.0
	if cam:
		sp = clampf((cam.speed_ratio() - 0.7) / 0.3, 0.0, 1.0)
	if racer.kart.is_boosting():
		sp = maxf(sp, 0.8)
	speed_lines.intensity = sp
	minimap.queue_redraw()

## Top-down map of the lap with a dot per racer (yours bigger, with a ring).
class Minimap extends Control:
	var race: RaceManager
	var me: Racer
	var _pts := PackedVector2Array()
	var _min := Vector2.ZERO
	var _span := 1.0

	func _ready() -> void:
		mouse_filter = Control.MOUSE_FILTER_IGNORE

	func _prepare() -> void:
		var path := race.track.path
		var n := 160
		var lo := Vector2(INF, INF)
		var hi := Vector2(-INF, -INF)
		_pts.clear()
		for i in n + 1:
			var p := path.point_at(path.length * i / n)
			var q := Vector2(p.x, p.z)
			_pts.append(q)
			lo = lo.min(q)
			hi = hi.max(q)
		_min = lo
		_span = maxf(hi.x - lo.x, hi.y - lo.y)
		var pad := (Vector2(_span, _span) - (hi - lo)) * 0.5
		_min -= pad

	func _map(p: Vector3) -> Vector2:
		var inset := size.x * 0.08
		return Vector2(p.x - _min.x, p.z - _min.y) / _span * (size.x - inset * 2.0) + Vector2(inset, inset)

	func _draw() -> void:
		if race == null:
			return
		if _pts.is_empty():
			_prepare()
		draw_circle(size * 0.5, size.x * 0.52, Color(0.25, 0.13, 0.06, 0.35))
		var line := PackedVector2Array()
		for q in _pts:
			line.append(_map(Vector3(q.x, 0.0, q.y)))
		var w := maxf(2.0, size.x / 40.0)
		draw_polyline(line, Color(0.25, 0.13, 0.06, 0.9), w * 1.8, true)
		draw_polyline(line, Color(1.0, 0.92, 0.72), w, true)
		for r: Racer in race.racers:
			if r == me:
				continue
			var c: Color = KartVisual.PAINT.get(r.char_id, Color.WHITE)
			draw_circle(_map(r.kart.global_position), w * 1.1, c)
		var mp := _map(me.kart.global_position)
		draw_circle(mp, w * 2.0, Color(0.25, 0.13, 0.06))
		draw_circle(mp, w * 1.5, KartVisual.PAINT.get(me.char_id, Color.WHITE))

## A little corn kernel drawn next to the kernel count.
class KernelIcon extends Control:
	func _ready() -> void:
		mouse_filter = Control.MOUSE_FILTER_IGNORE
	func _draw() -> void:
		var c := size * 0.5
		var r := size.y * 0.3
		var pts := PackedVector2Array([c + Vector2(0, -r * 1.2), c + Vector2(r, -r * 0.2), c + Vector2(r * 0.7, r), c + Vector2(-r * 0.7, r), c + Vector2(-r, -r * 0.2)])
		draw_colored_polygon(pts, Color(1.0, 0.82, 0.25))
		pts.append(pts[0])
		draw_polyline(pts, INK, maxf(1.5, r * 0.25), true)
		draw_circle(c + Vector2(-r * 0.25, -r * 0.35), r * 0.22, Color(1, 1, 0.85, 0.9))
