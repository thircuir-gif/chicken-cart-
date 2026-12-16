class_name ItemObject
extends Node3D
## Something an item left on or fired along the track: egg, corn cob, bee swarm, muck puddle, fake box.

var kind := &"corn"
var owner_racer: Racer
var target: Racer
var velocity := Vector3.ZERO
var life := 30.0
var radius := 1.2
var immune := 0.6           # owner can't be hit for this long
var bounces := 0
var landed := true
var inside := {}            # muck: racer id -> true while inside
var system: Node

const COLORS := {&"egg": Color(0.97, 0.94, 0.85), &"corn": Color(0.98, 0.8, 0.2), &"bees": Color(0.95, 0.75, 0.1), &"muck": Color(0.36, 0.24, 0.12), &"fox": Color(0.9, 0.55, 0.15)}

const MODELS := {&"egg": ["egg", 1.4, 0.0], &"corn": ["corn_cob", 1.2, 0.15], &"fox": ["seed_box", 1.0, 0.35]}

func _ready() -> void:
	if MODELS.has(kind) and Models.exists(MODELS[kind][0]):
		var spec: Array = MODELS[kind]
		var m := Models.make(spec[0])
		m.scale = Vector3.ONE * float(spec[1])
		m.position.y = spec[2]
		add_child(m)
		if kind == &"fox":
			var mask := Models.make("fox_mask")  # a careful eye can spot the fake
			if mask != null:
				mask.scale = Vector3.ONE * 0.45
				mask.position = Vector3(0.0, 1.45, 0.0)
				add_child(mask)
		return
	if kind == &"bees" and Models.exists("bee"):
		for i in 6:
			var b := Models.make("bee")
			var a := i * TAU / 6.0
			b.position = Vector3(cos(a) * 0.5, 1.0 + 0.25 * sin(a * 2.0), sin(a) * 0.5)
			b.scale = Vector3.ONE * 1.6
			add_child(b)
		return
	var mi := MeshInstance3D.new()
	var mat := StandardMaterial3D.new()
	mat.albedo_color = COLORS.get(kind, Color.WHITE)
	match kind:
		&"egg":
			var m := SphereMesh.new()
			m.radius = 0.35
			m.height = 0.9
			mi.mesh = m
			mi.position.y = 0.45
		&"corn":
			var m := CapsuleMesh.new()
			m.radius = 0.18
			m.height = 0.8
			mi.mesh = m
			mi.rotation.x = PI / 2
			mi.position.y = 0.4
		&"bees":
			var m := SphereMesh.new()
			m.radius = 0.5
			m.height = 1.0
			mi.mesh = m
			mi.position.y = 1.0
		&"muck":
			var m := CylinderMesh.new()
			m.top_radius = radius
			m.bottom_radius = radius
			m.height = 0.06
			mi.mesh = m
			mi.position.y = 0.03
		&"fox":
			var m := BoxMesh.new()
			m.size = Vector3(1.1, 1.1, 1.1)
			mi.mesh = m
			mi.position.y = 0.9
	mi.material_override = mat
	add_child(mi)

func ground_y(p: Vector3) -> Variant:
	var q := PhysicsRayQueryParameters3D.create(p + Vector3.UP * 2.5, p + Vector3.DOWN * 6.0)
	q.collision_mask = 1
	var hit := get_world_3d().direct_space_state.intersect_ray(q)
	return null if hit.is_empty() else hit.position.y

func step(dt: float) -> void:
	life -= dt
	immune -= dt
	match kind:
		&"corn":
			_move_bouncing(dt)
		&"bees":
			_home(dt)
		&"egg", &"muck", &"fox":
			if not landed:
				velocity.y -= 22.0 * dt
				global_position += velocity * dt
				var g: Variant = ground_y(global_position)
				if g != null and global_position.y <= g and velocity.y < 0.0:
					global_position.y = g
					landed = true

func _move_bouncing(dt: float) -> void:
	var from := global_position + Vector3.UP * 0.4
	var to := from + velocity * dt * 1.5
	var q := PhysicsRayQueryParameters3D.create(from, to)
	q.collision_mask = 1
	var hit := get_world_3d().direct_space_state.intersect_ray(q)
	if not hit.is_empty() and absf(hit.normal.y) < 0.6:
		var n := Vector3(hit.normal.x, 0.0, hit.normal.z).normalized()
		velocity = velocity - 2.0 * velocity.dot(n) * n
		bounces += 1
		if bounces > 5:
			life = 0.0
	global_position += velocity * dt
	var g: Variant = ground_y(global_position)
	if g != null:
		global_position.y = lerpf(global_position.y, g, 0.5)

func _home(dt: float) -> void:
	if target != null and is_instance_valid(target.kart):
		var to := target.kart.global_position - global_position
		var want := to.normalized() * 46.0
		velocity = velocity.lerp(want, 1.0 - exp(-4.0 * dt))
	global_position += velocity * dt
	var g: Variant = ground_y(global_position)
	if g != null:
		global_position.y = maxf(global_position.y, g)
