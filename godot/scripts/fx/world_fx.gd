class_name WorldFx
extends Node3D
## Effects in the world for a race: splashes, crate bursts, muck splats, straw from boost pads,
## the crow that carries a fallen racer back to the road, and rain with darker light.

const BURSTS := {
	&"splash": [Color(0.75, 0.88, 1.0, 0.9), Color(0.6, 0.8, 1.0, 0.0), 7.0, 0.35, 40],
	&"crash": [Color(0.72, 0.5, 0.28), Color(0.6, 0.42, 0.25, 0.0), 6.0, 0.3, 30],
	&"splat": [Color(0.36, 0.25, 0.14), Color(0.3, 0.2, 0.1, 0.0), 5.0, 0.4, 30],
	&"thunk": [Color(0.8, 0.7, 0.5, 0.6), Color(0.8, 0.7, 0.5, 0.0), 3.0, 0.8, 16],
	&"boost_pad": [Color(1.0, 0.88, 0.45), Color(1.0, 0.8, 0.3, 0.0), 4.0, 0.2, 14],
}

var race: RaceManager
var rain: RainFx

func setup(r: RaceManager) -> void:
	race = r
	r.element_event.connect(_on_event)
	r.respawned.connect(_on_respawned)
	r.item_hit.connect(func(victim: Racer, _kind: StringName, _by: Racer) -> void:
		Fx.burst(self, victim.kart.global_position + Vector3.UP, 10, Color(1, 0.95, 0.6, 0.9), Color(1, 0.9, 0.5, 0.0), 6.0, 0.35))

## Rain that follows `cam` (one per camera).
func add_rain(cam: Node3D) -> RainFx:
	var rfx := RainFx.new()
	rfx.track = race.track if race else null
	rfx.cam = cam
	add_child(rfx)
	return rfx

func _on_event(kind: StringName, pos: Vector3) -> void:
	if not BURSTS.has(kind):
		return
	var b: Array = BURSTS[kind]
	Fx.burst(self, pos + Vector3.UP * 0.5, b[4], b[0], b[1], b[2], b[3])

func _on_respawned(r: Racer) -> void:
	var crow := Models.make("crow")
	add_child(crow)
	crow.scale = Vector3.ONE * 2.0
	var p := r.kart.global_position + Vector3.UP * 1.6
	crow.global_position = p
	crow.rotation.y = r.kart.heading
	var away := p + Vector3(sin(r.kart.heading), 0.0, cos(r.kart.heading)) * 14.0 + Vector3.UP * 12.0
	var tw := create_tween()
	tw.tween_property(crow, "global_position", away, 1.6).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	tw.tween_callback(crow.queue_free)
	var wings: Array[Node3D] = []
	for w in ["wing_l", "wing_r"]:
		var n := crow.find_child(w, true, false) as Node3D
		if n:
			wings.append(n)
	var flap := create_tween().set_loops(8)
	for n in wings:
		flap.parallel().tween_property(n, "rotation:z", 0.9 if n.name == "wing_l" else -0.9, 0.1)
	for n in wings:
		flap.chain().tween_property(n, "rotation:z", 0.0, 0.1)
	tw.finished.connect(flap.kill)
	Fx.burst(self, p, 12, Color(0.15, 0.15, 0.18), Color(0.1, 0.1, 0.12, 0.0), 3.0, 0.25, -3.0, 1.2)
