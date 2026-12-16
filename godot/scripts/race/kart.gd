class_name Kart
extends RigidBody3D
## Arcade kart: a sphere body (r 0.5 m) on Jolt; velocity is steered by code each step.
## Heading h: forward = (sin h, 0, cos h); left turns increase h. Steer -1 = left.
## The visual `Body` node (top level) follows the ball, aligned to the ground, leaning into turns.

signal drift_level_changed(level: int)
signal boosted(kind: StringName)
signal landed(air_time: float)
signal tricked
signal got_hit(kind: StringName)
signal fell

const RADIUS := 0.5
const GRAVITY_SCALE := 2.2
const DRIFT_LEVELS := [0.6, 1.3, 2.2]
const DRIFT_BOOSTS := [0.0, 0.5, 0.9, 1.4]
const SURFACE_SPEED := {&"road": 1.0, &"wood": 1.0, &"straw": 0.85, &"grass": 0.55, &"mud": 0.4, &"none": 1.0}

var input := KartInput.new()
var tuning: KartTuning = KartTuning.preset(&"medium")
var easy := false
var grip_mul := 1.0
var speed_mul := 1.0   # computer drivers: skill and catch-up
var kernels := 0
var track_path: TrackPath = null

var heading := 0.0
var _ground_normal := Vector3.UP
var _on_ground := false
var _surface := &"none"
var _surface_over := {}   # StringName -> count (areas such as mud puddles)
var _air_time := 0.0
var _trick_ready := false
var _tricked := false
var _drift_prev := false
var _drifting := false
var _drift_dir := 0.0
var _drift_time := 0.0
var _drift_level := 0
var _boost := 0.0
var _boost_power := 1.0
var _spin := 0.0
var _flip := 0.0
var _stun_total := 1.0
var _invuln := 0.0
var _shield := 0.0
var _invincible := 0.0
var _fell := false
var _stall := 0.0
var _lean := 0.0
var _visual_up := Vector3.UP

@onready var body: Node3D = $Body

func _ready() -> void:
	mass = tuning.mass
	gravity_scale = GRAVITY_SCALE
	linear_damp_mode = RigidBody3D.DAMP_MODE_REPLACE
	linear_damp = 0.0
	lock_rotation = true
	collision_layer = 2   # karts; the world is layer 1
	collision_mask = 3
	continuous_cd = true
	can_sleep = false
	contact_monitor = true
	max_contacts_reported = 4
	var pm := PhysicsMaterial.new()
	pm.friction = 0.0
	pm.bounce = 0.15
	physics_material_override = pm
	body.top_level = true

# --- queries -------------------------------------------------------------

func forward() -> Vector3:
	return Vector3(sin(heading), 0.0, cos(heading))

func right() -> Vector3:
	return Vector3(-cos(heading), 0.0, sin(heading))

func speed() -> float:
	return linear_velocity.dot(forward())

func in_air() -> bool:
	return not _on_ground

func surface() -> StringName:
	for s in [&"mud", &"straw", &"grass"]:
		if _surface_over.get(s, 0) > 0:
			return s
	return _surface

func drift_level() -> int:
	return _drift_level

func drift_direction() -> float:
	return _drift_dir if _drifting else 0.0

func is_drifting() -> bool:
	return _drifting

func is_boosting() -> bool:
	return _boost > 0.0

func is_stunned() -> bool:
	return _spin > 0.0 or _flip > 0.0

func stun_kind() -> StringName:
	return &"flip" if _flip > 0.0 else (&"spin" if _spin > 0.0 else &"")

func stun_progress() -> float:
	return 1.0 - maxf(_spin, _flip) / _stun_total

func has_shield() -> bool:
	return _shield > 0.0

func is_invincible() -> bool:
	return _invincible > 0.0

func top_speed() -> float:
	var t: float = tuning.top_speed * speed_mul * (1.0 + 0.01 * kernels) * SURFACE_SPEED.get(surface(), 1.0)
	if _boost > 0.0:
		t = maxf(t, tuning.top_speed) * (1.0 + tuning.boost_power * _boost_power)
	if _invincible > 0.0:
		t = maxf(t, tuning.top_speed * 1.2)
	return t

# --- actions -------------------------------------------------------------

func enter_surface(s: StringName) -> void:
	_surface_over[s] = _surface_over.get(s, 0) + 1

func exit_surface(s: StringName) -> void:
	_surface_over[s] = maxi(0, _surface_over.get(s, 0) - 1)

## kind: &"spin" | &"flip" (items) or &"bump" (hazards). False if blocked.
func hit(kind: StringName) -> bool:
	if _invincible > 0.0:
		return false
	if kind != &"bump":
		if _spin > 0.0 or _flip > 0.0 or _invuln > 0.0:
			return false
		if _shield > 0.0:
			_shield = 0.0
			got_hit.emit(&"shield")
			return false
	_end_drift(false)
	if easy and kind == &"flip":
		kind = &"spin"
	match kind:
		&"spin":
			_spin = 0.6 if easy else 1.0
			_stun_total = _spin
		&"flip":
			_flip = 1.5
			_stun_total = 1.5
			linear_velocity += Vector3.UP * 6.0
		&"bump":
			linear_velocity = linear_velocity * (0.7 if easy else 0.55)
	got_hit.emit(kind)
	return true

func boost(seconds: float, power := 1.0) -> void:
	_boost = maxf(_boost, seconds)
	_boost_power = maxf(power, _boost_power if _boost > 0.0 else 0.0)
	var v := speed()
	if v < tuning.top_speed:
		linear_velocity += forward() * (tuning.top_speed - v) * 0.5
	boosted.emit(&"boost")

func set_shield(seconds: float) -> void:
	_shield = seconds

func set_invincible(seconds: float) -> void:
	_invincible = seconds
	_spin = 0.0
	_flip = 0.0

func respawn(xf: Transform3D) -> void:
	var f := -xf.basis.z
	heading = atan2(f.x, f.z)
	var p := xf.origin + Vector3.UP * (RADIUS + 0.05)
	PhysicsServer3D.body_set_state(get_rid(), PhysicsServer3D.BODY_STATE_TRANSFORM, Transform3D(Basis.IDENTITY, p))
	PhysicsServer3D.body_set_state(get_rid(), PhysicsServer3D.BODY_STATE_LINEAR_VELOCITY, Vector3.ZERO)
	global_position = p
	linear_velocity = Vector3.ZERO
	_spin = 0.0
	_flip = 0.0
	_boost = 0.0
	_end_drift(false)
	_invuln = 1.5
	_fell = false
	_air_time = 0.0
	if is_node_ready():
		_place_body(1.0)

# --- simulation ----------------------------------------------------------

func _ground_probe() -> void:
	var space := get_world_3d().direct_space_state
	var q := PhysicsRayQueryParameters3D.create(global_position, global_position + Vector3.DOWN * (RADIUS + 0.25))
	q.exclude = [get_rid()]
	q.collision_mask = 1
	var hit_r := space.intersect_ray(q)
	if hit_r.is_empty() or (hit_r.collider is Kart):
		_on_ground = false
		return
	_on_ground = true
	_ground_normal = hit_r.normal
	_surface = hit_r.collider.get_meta(&"surface", &"road") if hit_r.collider.has_meta(&"surface") else &"road"

func _end_drift(give_boost: bool) -> void:
	if _drifting and give_boost and _drift_level > 0:
		boost(DRIFT_BOOSTS[_drift_level], 0.8)
	_drifting = false
	_drift_time = 0.0
	if _drift_level != 0:
		_drift_level = 0
		drift_level_changed.emit(0)

## Engine stalls (too-early start): no throttle for `seconds`.
func stall(seconds: float) -> void:
	_stall = seconds

func _physics_process(dt: float) -> void:
	if freeze:
		linear_velocity = Vector3.ZERO
		return
	var was_ground := _on_ground
	_ground_probe()
	for t in ["_boost", "_spin", "_flip", "_invuln", "_shield", "_invincible", "_stall"]:
		set(t, maxf(0.0, get(t) - dt))
	if _spin == 0.0 and _flip == 0.0 and _stun_total > 0.0 and (get_meta(&"was_stunned", false)):
		_invuln = maxf(_invuln, 1.0)
	set_meta(&"was_stunned", _spin > 0.0 or _flip > 0.0)

	var stunned := _spin > 0.0 or _flip > 0.0
	var steer := 0.0 if stunned else clampf(input.steer, -1.0, 1.0)
	var throttle := 0.0 if (stunned or _stall > 0.0) else clampf(input.throttle, 0.0, 1.0)
	var brake := 0.0 if stunned else clampf(input.brake, 0.0, 1.0)
	var drift_pressed := input.drift and not _drift_prev
	_drift_prev = input.drift

	var v := linear_velocity
	var fwd := forward()
	var vf := v.dot(fwd)

	# landing / air
	if _on_ground:
		if not was_ground and _air_time > 0.12:
			landed.emit(_air_time)
			if _tricked:
				boost(0.7, 0.8)
		if not was_ground:
			_tricked = false
		_air_time = 0.0
	else:
		_air_time += dt
		if drift_pressed and not _tricked and _air_time > 0.08 and not stunned:
			_tricked = true
			tricked.emit()

	# steering
	var spd := absf(vf)
	var turn_scale := clampf(spd / 8.0, 0.0, 1.0) * lerpf(1.0, 0.72, clampf(spd / tuning.top_speed, 0.0, 1.0))
	var steer_eff := steer
	if _drifting:
		steer_eff = _drift_dir * (0.45 + 0.55 * (steer * _drift_dir + 1.0) * 0.5)
	var rate := tuning.turn_rate * turn_scale * (1.0 if _on_ground else 0.35)
	if easy:
		rate *= 1.05
	heading -= steer_eff * rate * dt * (1.0 if vf >= -0.5 else -1.0)
	if _spin > 0.0:
		heading += 12.0 * dt
	fwd = forward()

	# drift start / charge / release
	if _on_ground and not stunned:
		if input.drift and not _drifting and absf(steer) > 0.3 and vf > 12.0:
			_drifting = true
			_drift_dir = signf(steer)
			_drift_time = 0.0
			linear_velocity += Vector3.UP * 2.0
		elif _drifting and (not input.drift or vf < 8.0):
			_end_drift(input.drift == false)
	if _drifting:
		_drift_time += dt * (1.0 + 0.5 * maxf(0.0, steer * _drift_dir))
		var lvl := 0
		for i in DRIFT_LEVELS.size():
			if _drift_time >= DRIFT_LEVELS[i]:
				lvl = i + 1
		if lvl != _drift_level:
			_drift_level = lvl
			drift_level_changed.emit(lvl)

	# longitudinal
	var top := top_speed()
	if _on_ground:
		var n := _ground_normal
		var f_plane := (fwd - n * fwd.dot(n)).normalized()
		var r_plane := n.cross(f_plane).normalized()
		vf = v.dot(f_plane)
		var vl := v.dot(r_plane)
		var vn := v.dot(n)
		if stunned:
			vf = move_toward(vf, 0.0, 22.0 * dt)
		elif throttle > 0.0 and vf < top:
			vf += (top - vf) * tuning.accel_k * throttle * dt * (1.0 if vf >= 0.0 else 3.0)
			if _boost > 0.0:
				vf = maxf(vf, minf(top, vf + 30.0 * dt))
		elif brake > 0.0:
			if vf > 0.5:
				vf = move_toward(vf, 0.0, tuning.brake * brake * dt)
			else:
				vf = move_toward(vf, -tuning.reverse_speed, 10.0 * brake * dt)
		else:
			vf = move_toward(vf, 0.0, 4.0 * dt)
		if vf > top:
			vf = move_toward(vf, top, 12.0 * dt)
		var g := (tuning.drift_grip if _drifting else tuning.grip) * grip_mul * (1.15 if easy else 1.0)
		var vl_new := vl * exp(-g * dt)
		if not stunned and vf > 0.0:
			# most of the sideways speed lost to grip carries on forwards (keeps speed through drifts),
			# but never more than the kart had: turning must not add speed
			var keep := sqrt(maxf(vf * vf + vl * vl - vl_new * vl_new, 0.0))
			vf = minf(vf + (absf(vl) - absf(vl_new)) * (0.85 if _drifting else 0.6), minf(keep, maxf(vf, top)))
		vl = vl_new
		linear_velocity = f_plane * vf + r_plane * vl + n * vn
	_lean = lerpf(_lean, -steer_eff * clampf(spd / tuning.top_speed, 0.0, 1.0), 1.0 - exp(-8.0 * dt))

	# falling out of the world
	if track_path != null and not _fell:
		var pr := track_path.project(global_position)
		if global_position.y < pr.y - 6.0:
			_fell = true
			fell.emit()

func _process(dt: float) -> void:
	_place_body(1.0 - exp(-12.0 * dt))

func _place_body(a: float) -> void:
	var target_up := _ground_normal if _on_ground else Vector3.UP
	_visual_up = _visual_up.lerp(target_up, a).normalized()
	var f := forward()
	var fz := (f - _visual_up * f.dot(_visual_up)).normalized()
	var b := Basis.looking_at(fz, _visual_up)
	b = b * Basis(Vector3.FORWARD, _lean * 0.18)
	if _flip > 0.0:
		b = b * Basis(Vector3.RIGHT, TAU * (1.0 - _flip / 1.5))
	body.global_transform = Transform3D(b, global_position - _visual_up * RADIUS)
