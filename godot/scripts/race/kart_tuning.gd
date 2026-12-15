class_name KartTuning
extends Resource
## Handling numbers per weight class.

@export var weight := &"medium"
@export var mass := 110.0
@export var top_speed := 34.0      # m/s on road
@export var accel_k := 0.72        # 1/s; v(t) = top (1 - e^(-k t))
@export var brake := 30.0          # m/s^2
@export var reverse_speed := 8.0
@export var turn_rate := 2.3       # rad/s at mid speed
@export var grip := 12.0           # 1/s lateral velocity decay
@export var drift_grip := 4.0
@export var boost_power := 0.35    # +35% top speed while boosting

static func preset(w: StringName) -> KartTuning:
	var t := KartTuning.new()
	t.weight = w
	match w:
		&"light":
			t.mass = 85.0
			t.top_speed = 34.0 * 0.97
			t.accel_k = 0.72 * 1.12
			t.turn_rate = 2.45
		&"heavy":
			t.mass = 145.0
			t.top_speed = 34.0 * 1.04
			t.accel_k = 0.72 * 0.88
			t.turn_rate = 2.15
	return t
