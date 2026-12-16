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

## Transform of `node` relative to its ancestor `top` (works outside the tree).
static func rel(top: Node, node: Node) -> Transform3D:
	var xf := Transform3D.IDENTITY
	var n := node
	while n != null and n != top:
		if n is Node3D:
			xf = (n as Node3D).transform * xf
		n = n.get_parent()
	return xf

## A crowd of clay people in rows, facing -Z (the road). Drawn as one MultiMesh per figure variant and
## part (body, head, arms), so a crowd costs the same few draw calls however big it is. Idle: a light
## bob and heads turning to the nearest kart within 30 m. cheer(): arms up and jumping, fading over 2.5 s.
class Crowd extends Node3D:
	const SHIRTS := [Color(0.78, 0.27, 0.23), Color(0.26, 0.45, 0.72), Color(0.95, 0.76, 0.28), Color(0.36, 0.6, 0.36)]
	const PARTS := ["body", "head", "arm_l", "arm_r"]
	const FADE := 2.5
	var id := &""
	var count := 0
	var excitement := 0.0
	var karts: Array[Node3D] = []
	var _base: Array[Transform3D] = []
	var _variant := PackedInt32Array()
	var _slot := PackedInt32Array()      # index of the person within its variant's MultiMeshes
	var _phase := PackedFloat32Array()
	var _head := PackedFloat32Array()
	var _mms := {}                        # "v/part" -> MultiMesh
	var _pivot := {}                      # "v/part" -> Transform3D of the part in the figure
	var _t := 0.0

	func setup(spot: Transform3D, n: int, length: float) -> void:
		transform = spot
		count = n
		var rng := RandomNumberGenerator.new()
		rng.seed = n * 7 + 3
		var per_row := maxi(1, int(length / 0.95))
		var in_row := mini(per_row, n)
		var per_v := [0, 0, 0, 0]
		for i in n:
			var v := (i + i / 4) % 4
			var row := i / per_row
			var col := i % per_row
			var x := (col - (in_row - 1) * 0.5) * 0.95 + rng.randf_range(-0.15, 0.15)
			var z := row * 1.05 + rng.randf_range(-0.12, 0.12)
			_base.append(Transform3D(Basis(Vector3.UP, rng.randf_range(-0.3, 0.3)), Vector3(x, 0.0, z)))
			_variant.append(v)
			_slot.append(per_v[v])
			per_v[v] += 1
			_phase.append(rng.randf() * TAU)
			_head.append(0.0)
		for v in 4:
			if per_v[v] > 0:
				_build_variant(v, per_v[v])
		_update(0.0)

	func _build_variant(v: int, n: int) -> void:
		var model := Models.make("person_" + "abcd"[v])
		if model == null:
			return
		var parts := {}
		for p in PARTS:
			parts[p] = ArrayMesh.new()
			var node: Node = model if p == "body" else model.find_child(p, true, false)
			_pivot["%d/%s" % [v, p]] = FarmLife.rel(model, node) if node != null else Transform3D.IDENTITY
		for mi: MeshInstance3D in model.find_children("*", "MeshInstance3D", true, false):
			var part := "body"
			var up: Node = mi
			while up != null and up != model:
				if String(up.name) in PARTS:
					part = String(up.name)
					break
				up = up.get_parent()
			var owner_node: Node = model if part == "body" else up
			var xf := FarmLife.rel(owner_node, mi)
			var out: ArrayMesh = parts[part]
			for s in mi.mesh.get_surface_count():
				var arrays := mi.mesh.surface_get_arrays(s)
				var vs: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
				for k in vs.size():
					vs[k] = xf * vs[k]
				arrays[Mesh.ARRAY_VERTEX] = vs
				if arrays[Mesh.ARRAY_NORMAL] != null:
					var ns: PackedVector3Array = arrays[Mesh.ARRAY_NORMAL]
					for k in ns.size():
						ns[k] = (xf.basis * ns[k]).normalized()
					arrays[Mesh.ARRAY_NORMAL] = ns
				arrays[Mesh.ARRAY_TANGENT] = null
				out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
				var mat := mi.get_active_material(s)
				if mat is ShaderMaterial and mat.resource_name == "cloth_shirt":
					mat = ClayLook.tint(mat, SHIRTS[v])
				out.surface_set_material(out.get_surface_count() - 1, mat)
		model.free()
		for p in PARTS:
			var mesh: ArrayMesh = parts[p]
			if mesh.get_surface_count() == 0:
				continue
			var mm := MultiMesh.new()
			mm.transform_format = MultiMesh.TRANSFORM_3D
			mm.mesh = mesh
			mm.instance_count = n
			var mmi := MultiMeshInstance3D.new()
			mmi.name = "P%d_%s" % [v, p]
			mmi.multimesh = mm
			mmi.visibility_range_end = 140.0
			if p != "body":
				mmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			add_child(mmi)
			_mms["%d/%s" % [v, p]] = mm

	func cheer(strength := 1.0) -> void:
		excitement = maxf(excitement, clampf(strength, 0.0, 1.0))

	func _physics_process(dt: float) -> void:
		excitement = maxf(0.0, excitement - dt / FADE)

	func _process(dt: float) -> void:
		_t += dt
		if is_visible_in_tree():
			_update(dt)

	func _nearest_kart(p: Vector3) -> Vector3:
		var best := Vector3.INF
		var bd := 30.0 * 30.0
		for k in karts:
			if is_instance_valid(k):
				var d := k.global_position.distance_squared_to(p)
				if d < bd:
					bd = d
					best = k.global_position
		return best

	func _update(dt: float) -> void:
		var e := excitement
		var look := Vector3.INF
		if is_inside_tree() and not karts.is_empty():
			look = _nearest_kart(global_position)
		var local_look := to_local(look) if look != Vector3.INF and is_inside_tree() else Vector3.INF
		for i in _base.size():
			var ph := _phase[i]
			var base := _base[i]
			var hop := absf(sin(_t * 8.0 + ph)) * 0.32 * e
			var bob := sin(_t * 1.7 + ph) * 0.015
			var xf := base * Transform3D(Basis(Vector3.UP, sin(_t * 6.0 + ph) * 0.15 * e), Vector3(0.0, hop + bob, 0.0))
			var want := sin(_t * 0.4 + ph) * 0.5
			if local_look != Vector3.INF:
				var d := base.affine_inverse() * local_look
				want = clampf(atan2(-d.x, -d.z), -1.1, 1.1)
			_head[i] = lerpf(_head[i], want, clampf(dt * 3.0, 0.0, 1.0))
			var raise := -lerpf(0.05, 2.7, e) + sin(_t * 11.0 + ph) * 0.35 * e
			var v := _variant[i]
			var s := _slot[i]
			for p in PARTS:
				var mm: MultiMesh = _mms.get("%d/%s" % [v, p])
				if mm == null:
					continue
				var pv: Transform3D = _pivot["%d/%s" % [v, p]]
				var rot := Basis.IDENTITY
				match p:
					"head":
						rot = Basis(Vector3.UP, _head[i])
					"arm_l", "arm_r":
						rot = Basis(Vector3.RIGHT, raise) * Basis(Vector3.BACK, (0.25 if p == "arm_l" else -0.25) * e)
				mm.set_instance_transform(s, xf * pv * Transform3D(rot, Vector3.ZERO))

## A farmer at work: pitching hay, carrying a bucket back and forth, or driving a tractor along a path.
class FarmerJob extends Node3D:
	var job := &"fork"          # fork, bucket, drive
	var a := Vector3.ZERO       # bucket and drive: the two ends of the walk or drive
	var b := Vector3.ZERO
	var height_at: Callable
	var _man: Node3D
	var _arms: Array[Node3D] = []
	var _tractor: Node3D
	var _u := 0.0
	var _dir := 1.0
	var _t := 0.0
	func _ready() -> void:
		if job == &"drive":
			_tractor = Models.make("tractor2")
			add_child(_tractor)
			_man = Models.make("farmer_driver")
			if _tractor != null:
				_tractor.add_child(_man)
				_man.position = Vector3(0.0, 0.75, 0.55)
		else:
			_man = Models.make("farmer_fork" if job == &"fork" else "farmer_bucket")
			add_child(_man)
		if _man != null:
			for n in ["arm_l", "arm_r"]:
				var arm := _man.find_child(n, true, false) as Node3D
				if arm != null:
					_arms.append(arm)
	func _process(dt: float) -> void:
		_t += dt
		match job:
			&"fork":
				for k in _arms.size():
					_arms[k].rotation.x = -0.6 - 0.6 * maxf(0.0, sin(_t * 2.4)) + k * 0.1
				if _man != null:
					_man.rotation.x = -0.25 * maxf(0.0, sin(_t * 2.4))
			&"bucket", &"drive":
				var speed := 1.2 if job == &"bucket" else 3.5
				var length := maxf(a.distance_to(b), 1.0)
				_u += _dir * speed * dt / length
				if _u > 1.0 or _u < 0.0:
					_u = clampf(_u, 0.0, 1.0)
					_dir = -_dir
				var p := a.lerp(b, _u)
				if height_at.is_valid():
					p.y = height_at.call(p.x, p.z)
				var f := (b - a) * _dir
				f.y = 0.0
				if f.length() > 0.01:
					basis = basis.slerp(Basis.looking_at(f.normalized()), clampf(dt * 3.0, 0.0, 1.0))
				position = p + (Vector3.UP * absf(sin(_t * 6.0)) * 0.05 if job == &"bucket" else Vector3.ZERO)
				for k in _arms.size():
					_arms[k].rotation.x = sin(_t * (6.0 if job == &"bucket" else 2.0) + k * PI) * (0.25 if job == &"bucket" else 0.08)

## Chimney smoke: slow grey puffs drifting up and away (fewer on lower quality).
class Smoke extends Node3D:
	var particles: CPUParticles3D
	func _ready() -> void:
		particles = Fx.particles(28, 4.5, 0.9, Color(0.86, 0.84, 0.8, 0.5), Color(0.92, 0.92, 0.92, 0.0))
		particles.direction = Vector3.UP
		particles.spread = 12.0
		particles.initial_velocity_min = 0.4
		particles.initial_velocity_max = 0.8
		particles.gravity = Vector3(0.25, 0.35, 0.1)
		particles.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
		particles.emission_sphere_radius = 0.15
		add_child(particles)
		particles.emitting = true

## A flock of birds circling high up, wings flapping.
class BirdFlock extends Node3D:
	var size := 6
	var radius := 18.0
	var _birds: Array[Node3D] = []
	var _wings: Array = []
	var _off := PackedFloat32Array()
	var _t := 0.0
	func _ready() -> void:
		var rng := RandomNumberGenerator.new()
		rng.seed = int(position.x * 13.0 + position.z)
		for i in size:
			var bird := Models.make("bird")
			if bird == null:
				continue
			bird.scale = Vector3.ONE * 1.6
			add_child(bird)
			_birds.append(bird)
			_wings.append([bird.find_child("wing_l", true, false), bird.find_child("wing_r", true, false)])
			_off.append(rng.randf() * TAU)
	func _process(dt: float) -> void:
		_t += dt
		for i in _birds.size():
			var ang := _t * 0.35 + _off[i] * 0.3 + i * 0.5
			var r := radius + sin(_off[i]) * 4.0
			var p := Vector3(cos(ang) * r, sin(_t * 0.7 + _off[i]) * 1.5 + i * 0.4, sin(ang) * r)
			_birds[i].position = p
			_birds[i].basis = Basis.looking_at(Vector3(-sin(ang), 0.0, cos(ang)))
			var flap := sin(_t * 14.0 + _off[i]) * 0.7
			var w: Array = _wings[i]
			if w[0] != null:
				(w[0] as Node3D).rotation.z = flap
			if w[1] != null:
				(w[1] as Node3D).rotation.z = -flap

## Turns a named part (the water mill's wheel) about its local axis.
class Spin extends Node:
	var target: Node3D
	var axis := Vector3.RIGHT
	var speed := 0.8
	func _process(dt: float) -> void:
		if target != null:
			target.rotate_object_local(axis, speed * dt)

## A grazing animal: head down to the grass, then up to look about.
class Graze extends Node:
	var head: Node3D
	var _t := 0.0
	var _off := 0.0
	var _rest := Vector3.ZERO
	func _ready() -> void:
		_off = randf() * 10.0
		if head != null:
			_rest = head.rotation
	func _process(dt: float) -> void:
		_t += dt
		if head == null:
			return
		var c := fposmod(_t + _off, 9.0)
		var down := smoothstep(0.0, 0.8, c) * (1.0 - smoothstep(5.5, 6.3, c))
		head.rotation = _rest + Vector3(0.55 * down + sin(_t * 5.0) * 0.04 * down, sin(_t * 0.6 + _off) * 0.35 * (1.0 - down), 0.0)
