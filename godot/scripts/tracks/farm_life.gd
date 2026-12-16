class_name FarmLife
extends RefCounted
## Life around the track: small animated scenery (no physics, no effect on the race).
## Each class takes a model from Models and moves it, or a named part of it, every frame.

## Turns the windmill's blades.
class Windmill extends Node3D:
	var blades: Node3D
	var speed := 0.6
	func _ready() -> void:
		var m := Models.make("windmill")
		add_child(m)
		blades = m.find_child("blades", true, false)
	func _process(dt: float) -> void:
		if blades != null:
			blades.rotate_object_local(Vector3.BACK, speed * dt)

## Runs back and forth between two points, tail wagging; barks (signal) at each turn.
class Dog extends Node3D:
	signal barked(pos: Vector3)
	var a := Vector3.ZERO
	var b := Vector3.ZERO
	var height_at: Callable
	var _u := 0.0
	var _dir := 1.0
	var _tail: Node3D
	var _model: Node3D
	var _t := 0.0
	func _ready() -> void:
		_model = Models.make("dog")
		add_child(_model)
		_tail = _model.find_child("tail", true, false)
	func _process(dt: float) -> void:
		_t += dt
		var length := maxf(a.distance_to(b), 1.0)
		_u += _dir * 7.0 * dt / length
		if _u > 1.0 or _u < 0.0:
			_u = clampf(_u, 0.0, 1.0)
			_dir = -_dir
			barked.emit(global_position)
		var p := a.lerp(b, _u)
		if height_at.is_valid():
			p.y = height_at.call(p.x, p.z)
		position = p + Vector3.UP * absf(sin(_t * 14.0)) * 0.12
		var f := (b - a) * _dir
		f.y = 0.0
		if f.length() > 0.01:
			basis = Basis.looking_at(f.normalized())
		if _tail != null:
			_tail.rotation.y = sin(_t * 20.0) * 0.6

## A few crows on fence posts that flap and hop now and then.
class Crows extends Node3D:
	var spots: Array[Vector3] = []
	var _birds: Array[Node3D] = []
	var _phase: Array[float] = []
	var _t := 0.0
	func _ready() -> void:
		for i in spots.size():
			var c := Models.make("crow")
			add_child(c)
			c.position = spots[i]
			c.rotation.y = i * 1.7
			_birds.append(c)
			_phase.append(i * 1.3)
	func _process(dt: float) -> void:
		_t += dt
		for i in _birds.size():
			var c := _birds[i]
			var k := fposmod(_t + _phase[i], 5.0)
			var flap := k < 0.6
			c.position.y = spots[i].y + (sin(k / 0.6 * PI) * 0.4 if flap else 0.0)
			for w in ["wing_l", "wing_r"]:
				var n := c.find_child(w, true, false) as Node3D
				if n != null:
					n.rotation.z = (sin(_t * 30.0) * 0.8 if flap else 0.0) * (1.0 if w == "wing_l" else -1.0)
			if k > 4.9:
				c.rotation.y += dt * 4.0

## The farmer, shaking a fist at the racers.
class Farmer extends Node3D:
	var _arm: Node3D
	var _t := 0.0
	func _ready() -> void:
		var m := Models.make("farmer")
		add_child(m)
		_arm = m.find_child("arm_r", true, false)
	func _process(dt: float) -> void:
		_t += dt
		if _arm != null:
			_arm.rotation.x = sin(_t * 9.0) * 0.35 if fposmod(_t, 3.0) < 1.6 else 0.0

## A cat sitting still, tail swishing.
class Cat extends Node3D:
	var _tail: Node3D
	var _t := 0.0
	func _ready() -> void:
		var m := Models.make("cat")
		add_child(m)
		_tail = m.find_child("tail", true, false)
	func _process(dt: float) -> void:
		_t += dt
		if _tail != null:
			_tail.rotation.y = sin(_t * 2.0) * 0.5

## Hens wandering and pecking around a spot in the yard.
class Hens extends Node3D:
	var count := 5
	var radius := 6.0
	var height_at: Callable
	var _hens: Array[Node3D] = []
	var _goal: Array[Vector3] = []
	var _peck: Array[float] = []
	var _rng := RandomNumberGenerator.new()
	func _ready() -> void:
		_rng.seed = 11
		for i in count:
			var h := Models.make("hen")
			add_child(h)
			h.position = _rand()
			_hens.append(h)
			_goal.append(_rand())
			_peck.append(0.0)
	func _rand() -> Vector3:
		var a := _rng.randf() * TAU
		var r := sqrt(_rng.randf()) * radius
		return Vector3(cos(a) * r, 0.0, sin(a) * r)
	func _process(dt: float) -> void:
		for i in _hens.size():
			var h := _hens[i]
			if _peck[i] > 0.0:
				_peck[i] -= dt
				h.rotation.x = -0.5 * absf(sin(_peck[i] * 12.0))
				continue
			h.rotation.x = 0.0
			var to := _goal[i] - h.position
			to.y = 0.0
			if to.length() < 0.2:
				_goal[i] = _rand()
				_peck[i] = _rng.randf_range(0.5, 1.5)
				continue
			h.position += to.normalized() * 1.2 * dt
			h.basis = Basis.looking_at(to.normalized())
			if height_at.is_valid():
				var g := global_position + h.position
				h.position.y = height_at.call(g.x, g.z) - global_position.y

## Ducks paddling round the pond.
class Ducks extends Node3D:
	var radius := 8.0
	var count := 4
	var _ducks: Array[Node3D] = []
	var _t := 0.0
	func _ready() -> void:
		for i in count:
			var d := Models.make("duck")
			add_child(d)
			_ducks.append(d)
	func _process(dt: float) -> void:
		_t += dt
		for i in _ducks.size():
			var a := _t * 0.25 + i * TAU / _ducks.size()
			var r := radius * (0.7 + 0.15 * sin(a * 3.0 + i))
			_ducks[i].position = Vector3(cos(a) * r, sin(_t * 3.0 + i) * 0.03, sin(a) * r)
			_ducks[i].basis = Basis.looking_at(Vector3(-sin(a), 0, cos(a)))

## Washing on the line, swaying in the wind.
class Washing extends Node3D:
	var _cloths: Array[Node3D] = []
	var _t := 0.0
	func _ready() -> void:
		var m := Models.make("washing_line")
		add_child(m)
		for c in m.find_children("cloth*", "", true, false):
			_cloths.append(c as Node3D)
	func _process(dt: float) -> void:
		_t += dt
		for i in _cloths.size():
			_cloths[i].rotation.x = sin(_t * 2.2 + i * 0.9) * 0.3 + 0.15

## The tractor and muck spreader driving up and down a lane beside the field.
class Spreader extends Node3D:
	var a := Vector3.ZERO
	var b := Vector3.ZERO
	var height_at: Callable
	var _u := 0.0
	var _dir := 1.0
	var _tractor: Node3D
	var _spreader: Node3D
	func _ready() -> void:
		_tractor = Models.make("tractor")
		add_child(_tractor)
		_spreader = Models.make("muck_spreader")
		add_child(_spreader)
	func _process(dt: float) -> void:
		var length := maxf(a.distance_to(b), 1.0)
		_u += _dir * 4.0 * dt / length
		if _u > 1.0 or _u < 0.0:
			_u = clampf(_u, 0.0, 1.0)
			_dir = -_dir
		var f := (b - a).normalized() * _dir
		f.y = 0.0
		var p := a.lerp(b, _u)
		var p2 := p - f * 5.2
		for pair in [[_tractor, p], [_spreader, p2]]:
			var n: Node3D = pair[0]
			var q: Vector3 = pair[1]
			if height_at.is_valid():
				q.y = height_at.call(q.x, q.z)
			n.position = q
			n.basis = Basis.looking_at(f)
