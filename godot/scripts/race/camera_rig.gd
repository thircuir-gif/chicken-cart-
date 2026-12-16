class_name CameraRig
extends Camera3D
## Follows one kart. Views: chase, far, high, eyes. The view widens with speed, shakes on
## landings, hits, boosts and wall slams, and never sits behind a wall or under a roof.

signal view_changed(view: StringName)

const VIEWS: Array[StringName] = [&"chase", &"far", &"high", &"eyes"]
const FOV_MIN := 70.0
const FOV_MAX := 84.0
# back, up, look-ahead, look height
const SPOTS := {
	&"chase": [6.0, 2.3, 4.0, 1.0],
	&"far": [10.0, 4.0, 4.0, 1.0],
	&"high": [8.0, 14.0, 3.0, 0.0],
}

var view: StringName = &"chase"
var target: Kart
var track: Track
var trauma := 0.0
var _yaw := 0.0
var _height := 0.0
var _prev_speed := 0.0
var _prev_pos := Vector3.ZERO
var _t := 0.0
var _snap := true

func _ready() -> void:
	fov = FOV_MIN
	near = 0.08
	far = 900.0

func follow(k: Kart, t: Track) -> void:
	target = k
	track = t
	k.landed.connect(func(air: float) -> void:
		if air > 0.35:
			add_trauma(clampf(air * 0.35, 0.15, 0.6)))
	k.got_hit.connect(func(kind: StringName) -> void:
		if kind != &"shield":
			add_trauma(0.35 if kind == &"bump" else 0.6))
	k.boosted.connect(func(_kind: StringName) -> void: add_trauma(0.2))
	_snap = true
	_update(0.0)

func set_view(v: StringName) -> void:
	if v == view or not VIEWS.has(v):
		return
	view = v
	_snap = true
	view_changed.emit(v)

func cycle_view() -> void:
	set_view(VIEWS[(VIEWS.find(view) + 1) % VIEWS.size()])

func add_trauma(a: float) -> void:
	trauma = minf(1.0, trauma + a)

## 0 when slow, 1 at full speed (used for FOV and speed lines).
func speed_ratio() -> float:
	if target == null:
		return 0.0
	return clampf((target.speed() - 8.0) / 26.0, 0.0, 1.0)

func _process(dt: float) -> void:
	_update(dt)

func _update(dt: float) -> void:
	if target == null or not is_instance_valid(target) or not target.is_inside_tree():
		return
	var kp := target.global_position
	if kp.distance_to(_prev_pos) > 15.0:
		_snap = true   # respawned
	_prev_pos = kp
	_t += dt
	# wall slams shake
	var v := target.linear_velocity.length()
	if dt > 0.0 and _prev_speed - v > 9.0:
		add_trauma(0.45)
	_prev_speed = v
	# the yaw follows the kart's heading, or its travel direction while it spins
	var want := target.heading
	if target.is_stunned():
		var hv := Vector3(target.linear_velocity.x, 0.0, target.linear_velocity.z)
		want = atan2(hv.x, hv.z) if hv.length() > 3.0 else _yaw
	var a := 1.0 if _snap else 1.0 - exp(-(9.0 if view == &"eyes" else 5.0) * dt)
	_yaw = lerp_angle(_yaw, want, a)
	var fwd := Vector3(sin(_yaw), 0.0, cos(_yaw))
	var pos: Vector3
	var look: Vector3
	if view == &"eyes":
		var f3 := -target.body.global_transform.basis.z   # the visible body follows the slope
		pos = kp + Vector3.UP * 0.95 + fwd * 0.55
		look = pos + fwd * 20.0 + Vector3.UP * (f3.y * 20.0 - 0.6)
		_height = pos.y
	else:
		var s: Array = SPOTS[view]
		var want_h: float = kp.y + s[1]
		var ha := 1.0 if _snap else 1.0 - exp(-8.0 * dt)
		_height = lerpf(_height, want_h, ha)
		pos = kp - fwd * float(s[0])
		pos.y = _height
		look = kp + fwd * float(s[2]) + Vector3.UP * float(s[3])
		pos = _keep_clear(kp + Vector3.UP * 1.2, pos)
	_snap = false
	global_position = pos
	if pos.distance_to(look) > 0.01:
		look_at(look, Vector3.UP)
	# FOV widens with speed and a bit more while boosting
	var want_fov := FOV_MIN + (FOV_MAX - FOV_MIN) * speed_ratio()
	if target.is_boosting():
		want_fov = minf(FOV_MAX, want_fov + 4.0)
	fov = want_fov if dt == 0.0 else lerpf(fov, want_fov, 1.0 - exp(-4.0 * dt))
	# shake
	trauma = maxf(0.0, trauma - 1.4 * dt)
	var s2 := trauma * trauma
	h_offset = s2 * 0.35 * sin(_t * 37.0 + 1.3) * cos(_t * 23.0)
	v_offset = s2 * 0.3 * sin(_t * 41.0) * cos(_t * 17.0 + 0.7)
	rotate_object_local(Vector3.FORWARD, s2 * 0.05 * sin(_t * 29.0))

## Pulls the camera in front of anything solid between the kart and it.
func _keep_clear(pivot: Vector3, pos: Vector3) -> Vector3:
	var space := get_world_3d().direct_space_state
	if space == null:
		return pos
	var q := PhysicsRayQueryParameters3D.create(pivot, pos, 1, [target.get_rid()])
	var hit := space.intersect_ray(q)
	if hit.is_empty():
		return pos
	var p: Vector3 = hit.position
	var n: Vector3 = hit.normal
	return p + n * 0.35 + (pivot - p).normalized() * 0.25
