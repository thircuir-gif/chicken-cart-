class_name KartFx
extends Node3D
## Effects that ride on one kart: boost flames, drift sparks by level, dust or grass from the
## wheels, and feathers when hit. Lives under the kart's visible body (−Z is forward).

const SPARK_COLORS := [Color(0.5, 0.8, 1.0), Color(1.0, 0.62, 0.15), Color(1.0, 0.35, 0.85)]
const DUST := {
	&"road": Color(0.78, 0.62, 0.45, 0.55),
	&"grass": Color(0.45, 0.7, 0.3, 0.7),
	&"straw": Color(0.92, 0.8, 0.42, 0.7),
	&"mud": Color(0.38, 0.26, 0.15, 0.8),
	&"wood": Color(0.7, 0.55, 0.35, 0.4),
}

var kart: Kart
var flames: CPUParticles3D
var sparks: Array[CPUParticles3D] = []
var dust: Array[CPUParticles3D] = []
var feathers: CPUParticles3D
var feather_color := Color(1.0, 0.97, 0.9)

static func attach(k: Kart) -> KartFx:
	var fx := KartFx.new()
	fx.name = "Fx"
	fx.kart = k
	k.body.add_child(fx)
	return fx

func _ready() -> void:
	flames = Fx.particles(28, 0.22, 0.32, Color(1.0, 0.9, 0.4, 0.95), Color(1.0, 0.3, 0.05, 0.0), true)
	flames.position = Vector3(0, 0.45, 1.0)
	flames.direction = Vector3.BACK
	flames.spread = 12.0
	flames.initial_velocity_min = 4.0
	flames.initial_velocity_max = 7.0
	flames.gravity = Vector3.ZERO
	flames.local_coords = true
	add_child(flames)
	for side: float in [-1.0, 1.0]:
		var s := Fx.particles(16, 0.3, 0.16, Color.WHITE, Color(1, 1, 1, 0), true)
		s.position = Vector3(side * 0.6, 0.1, 0.75)
		s.direction = Vector3(side * 0.6, 1.0, 1.0)
		s.spread = 35.0
		s.initial_velocity_min = 3.0
		s.initial_velocity_max = 6.0
		s.gravity = Vector3(0, -12, 0)
		add_child(s)
		sparks.append(s)
		var d := Fx.particles(14, 0.7, 0.55, Color(1, 1, 1, 1), Color(1, 1, 1, 0))
		d.position = Vector3(side * 0.6, 0.15, 0.8)
		d.direction = Vector3(side * 0.3, 0.8, 1.0)
		d.spread = 25.0
		d.initial_velocity_min = 1.0
		d.initial_velocity_max = 3.0
		d.gravity = Vector3(0, 0.5, 0)
		add_child(d)
		dust.append(d)
	feathers = Fx.particles(18, 1.4, 0.22, feather_color, Color(feather_color, 0.0))
	feathers.position = Vector3(0, 1.0, 0)
	feathers.one_shot = true
	feathers.explosiveness = 0.9
	feathers.direction = Vector3.UP
	feathers.spread = 80.0
	feathers.initial_velocity_min = 2.0
	feathers.initial_velocity_max = 5.0
	feathers.gravity = Vector3(0, -2.0, 0)
	feathers.damping_min = 2.0
	feathers.damping_max = 3.0
	add_child(feathers)
	kart.got_hit.connect(_on_hit)

func set_feather_color(c: Color) -> void:
	feather_color = c
	if feathers:
		var g := Gradient.new()
		g.set_color(0, c)
		g.set_color(1, Color(c, 0.0))
		feathers.color_ramp = g

func _on_hit(kind: StringName) -> void:
	if kind == &"spin" or kind == &"flip":
		feathers.restart()
		feathers.emitting = true

func _process(_dt: float) -> void:
	if kart == null or not is_instance_valid(kart):
		return
	flames.emitting = kart.is_boosting()
	var lvl := kart.drift_level() if kart.is_drifting() else 0
	for s in sparks:
		s.emitting = lvl >= 1
		if lvl >= 1:
			s.color = SPARK_COLORS[lvl - 1]
	var surf := kart.surface()
	var fast := absf(kart.speed()) > 9.0
	var kick := not kart.in_air() and ((fast and surf != &"road" and surf != &"wood") or kart.is_drifting())
	var c: Color = DUST.get(surf, DUST[&"road"])
	for d in dust:
		d.emitting = kick
		if kick:
			d.color = c
