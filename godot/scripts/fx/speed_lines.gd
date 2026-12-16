class_name SpeedLines
extends Control
## White streaks rushing in from the screen edges at high speed or while boosting.

const COUNT := 34

var intensity := 0.0
var _lines: Array = []   # [angle, start(0..1), speed, width]
var _rng := RandomNumberGenerator.new()

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	for i in COUNT:
		_lines.append(_new_line(true))

func _new_line(anywhere: bool) -> Array:
	return [_rng.randf() * TAU, _rng.randf() if anywhere else 0.0, _rng.randf_range(1.4, 2.6), _rng.randf_range(2.0, 5.0)]

func _process(dt: float) -> void:
	if intensity <= 0.01:
		if visible:
			visible = false
		return
	visible = true
	for l: Array in _lines:
		l[1] += dt * l[2]
		if l[1] > 1.0:
			var n := _new_line(false)
			l[0] = n[0]; l[1] = 0.0; l[2] = n[2]; l[3] = n[3]
	queue_redraw()

func _draw() -> void:
	var c := size * 0.5
	var r := size.length() * 0.5
	for l: Array in _lines:
		var dir := Vector2(cos(l[0]), sin(l[0]))
		var t: float = l[1]
		var outer := c + dir * r * (1.0 - t * 0.3)
		var inner := c + dir * r * (0.7 - t * 0.3)
		var a := intensity * 0.5 * sin(t * PI)
		draw_line(outer, inner, Color(1, 1, 1, a), l[3])
