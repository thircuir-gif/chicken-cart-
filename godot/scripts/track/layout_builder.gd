class_name LayoutBuilder
extends RefCounted
## Lays out a closed track like a turtle: straights and arcs, in metres and degrees.
## Heading 0 faces +z; forward = (sin h, 0, cos h); left turns increase the heading (towards +x).
## The closing error is spread over the non-rigid points so the loop meets itself.

const STEP := 3.5

var _pts: Array[Dictionary] = []  # {p: Vector3, rigid: bool, s: float, w: float}
var _pos: Vector3
var _h: float
var _s := 0.0
var _rigid := false
var _w := 8.0
var _marks: Dictionary = {}  # name -> point index

func _init(start: Vector3, heading_deg: float) -> void:
	_pos = start
	_h = deg_to_rad(heading_deg)
	_push()

func _push() -> void:
	_pts.append({p = _pos, rigid = _rigid, s = _s, w = _w})

func mark(name: StringName) -> LayoutBuilder:
	_marks[name] = _pts.size() - 1
	return self

func rigid(on: bool) -> LayoutBuilder:
	_rigid = on
	return self

func width(w: float) -> LayoutBuilder:
	_w = w
	_pts[_pts.size() - 1].w = w
	return self

func heading() -> float:
	return _h

func position() -> Vector3:
	return _pos

func straight(len: float, dy := 0.0) -> LayoutBuilder:
	var n := maxi(1, roundi(len / STEP))
	for i in n:
		_pos += Vector3(sin(_h), 0.0, cos(_h)) * (len / n) + Vector3(0.0, dy / n, 0.0)
		_s += len / n
		_push()
	return self

## Arc turning by `deg` degrees (positive = left).
func arc(radius: float, deg: float, dy := 0.0) -> LayoutBuilder:
	var total := deg_to_rad(deg)
	var len := absf(total) * radius
	var n := maxi(2, roundi(len / STEP))
	for i in n:
		var dh := total / n
		var chord := 2.0 * radius * sin(absf(dh) / 2.0)
		var mid := _h + dh / 2.0
		_pos += Vector3(sin(mid) * chord, dy / n, cos(mid) * chord)
		_h += dh
		_s += len / n
		_push()
	return self

func left(radius: float, deg: float, dy := 0.0) -> LayoutBuilder:
	return arc(radius, absf(deg), dy)

func right(radius: float, deg: float, dy := 0.0) -> LayoutBuilder:
	return arc(radius, -absf(deg), dy)

func closing_error() -> float:
	return _pts[0].p.distance_to(_pts[_pts.size() - 1].p)

## The points as laid, without closing (for tests and open pieces such as shortcuts).
func build_open() -> Dictionary:
	var pts := PackedVector3Array()
	var ws := PackedFloat32Array()
	for q in _pts:
		pts.append(q.p)
		ws.append(q.w)
	var marks := {}
	for k in _marks:
		marks[k] = pts[_marks[k]]
	return {points = pts, widths = ws, marks = marks}

## Closed loop: {points, widths, marks: name -> Vector3}. The last point (== first) is dropped.
func build() -> Dictionary:
	var err: Vector3 = _pts[0].p - _pts[_pts.size() - 1].p
	var flex: Array[float] = []
	var total := 0.0
	for i in _pts.size():
		var f: float = 0.0 if (i == 0 or _pts[i].rigid) else _pts[i].s - _pts[i - 1].s
		flex.append(f)
		total += f
	if total <= 0.0:
		total = 1.0
	var pts := PackedVector3Array()
	var ws := PackedFloat32Array()
	var acc := 0.0
	for i in _pts.size():
		acc += flex[i]
		pts.append(_pts[i].p + err * (acc / total))
		ws.append(_pts[i].w)
	var marks := {}
	for k in _marks:
		marks[k] = pts[_marks[k]]
	pts.resize(pts.size() - 1)
	ws.resize(ws.size() - 1)
	return {points = pts, widths = ws, marks = marks}
