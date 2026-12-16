class_name KartVisual
extends Node3D
## A kart's looks: the Blender kart body for its weight with its chicken on the seat. Recolours the paint per
## chicken, spins the wheels, steers the front ones, and plays the chicken's actions from the kart's state.
## Lives under the kart's `Body` node (ground-aligned, origin at the contact point).

const PAINT := {
	&"henrietta": Color("7f8c8d"), &"rooster": Color("d63a2a"), &"fluffy": Color("3d7bbf"),
	&"speckles": Color("c9a46a"), &"fred": Color("3f9b5a"), &"duchess": Color("b8c4cc"),
}
const WHEELS := [&"wheel_fl", &"wheel_fr", &"wheel_rl", &"wheel_rr"]

var kart_model: Node3D
var chicken: Node3D
var seat: Node3D
var anim: AnimationPlayer
var wheels := {}           # name -> Node3D
var override_action := &""  # set by the race: celebrate / sulk at the end
var _wheel_rest := {}       # name -> Basis
var _roll := 0.0
var _paint: StandardMaterial3D
var _action := &""

func setup(char_id: StringName, weight: StringName) -> void:
	for c in get_children():
		c.queue_free()
	kart_model = (load("res://assets/models/karts/%s.glb" % weight) as PackedScene).instantiate()
	add_child(kart_model)
	ClayLook.apply(kart_model)
	_paint = null
	for m: MeshInstance3D in kart_model.find_children("*", "MeshInstance3D", true, false):
		for i in m.mesh.get_surface_count():
			var mat := m.get_surface_override_material(i) as StandardMaterial3D
			if mat != null and mat.resource_name == "Paint":
				if _paint == null:
					_paint = mat.duplicate()
					_paint.albedo_color = PAINT.get(char_id, Color("d0623a"))
				m.set_surface_override_material(i, _paint)
	seat = kart_model.find_child("Seat", true, false)
	wheels.clear()
	for w in WHEELS:
		var n := kart_model.find_child(String(w), true, false) as Node3D
		if n != null:
			wheels[w] = n
			_wheel_rest[w] = n.basis
	chicken = (load("res://assets/models/chickens/%s.glb" % char_id) as PackedScene).instantiate()
	(seat if seat != null else kart_model).add_child(chicken)
	ClayLook.apply(chicken)
	anim = chicken.find_child("AnimationPlayer", true, false)
	for a in [&"idle", &"boost", &"spin", &"steer_l", &"steer_r"]:
		if anim != null and anim.has_animation(a):
			anim.get_animation(a).loop_mode = Animation.LOOP_LINEAR
	_play(&"idle")

func paint_color() -> Color:
	return _paint.albedo_color if _paint != null else Color.BLACK

func current_action() -> StringName:
	return _action

func _play(a: StringName) -> void:
	if a == _action or anim == null or not anim.has_animation(a):
		return
	_action = a
	anim.play(a, 0.15)

func _kart() -> Kart:
	var n := get_parent()
	while n != null and not (n is Kart):
		n = n.get_parent()
	return n as Kart

func _process(dt: float) -> void:
	var k := _kart()
	if k == null or kart_model == null:
		return
	# wheels: roll with the ground speed, front ones turn with the steering
	var v := k.speed()
	for w: StringName in wheels:
		var n: Node3D = wheels[w]
		var r := maxf(n.position.y, 0.15)
		if w == WHEELS[0]:
			_roll = wrapf(_roll + v / r * dt, -PI, PI)
		var steer := -k.input.steer * 0.45 if (w == &"wheel_fl" or w == &"wheel_fr") else 0.0
		n.basis = Basis(Vector3.UP, steer) * _wheel_rest[w] * Basis(Vector3.RIGHT, -_roll)
	# the chicken
	var a := &"idle"
	if override_action != &"":
		a = override_action
	elif k.is_stunned():
		a = &"spin"
	elif k.is_boosting():
		a = &"boost"
	elif k.input.steer < -0.4:
		a = &"steer_l"
	elif k.input.steer > 0.4:
		a = &"steer_r"
	_play(a)
