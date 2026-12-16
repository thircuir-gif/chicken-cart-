class_name Elements
extends RefCounted
## The track elements. Each is a TrackElement subclass placed by a track.

## Straw arrows on the road: boost when driven over.
class BoostPad extends TrackElement:
	var dist := 0.0
	var lateral := 0.0
	var length := 5.0
	var width := 3.2
	func _ready() -> void:
		var arrows := Models.make("straw_arrows")
		if arrows != null:
			arrows.scale = Vector3(width / 2.6, 1.0, length / 3.8)
			add_child(arrows)
		else:
			var mi := TrackElement.box_mesh(Vector3(width, 0.04, length), Color(1.0, 0.6, 0.15), 0.03)
			add_child(mi)
	func race_step(dt: float, race: Node) -> void:
		tick_cool(dt)
		for r: Racer in race.racers:
			var pr := track.path.project(r.kart.global_position, dist)
			var along := wrapf(pr.dist - dist, -track.path.length * 0.5, track.path.length * 0.5)
			if absf(along) < length * 0.5 and absf(pr.lateral - lateral) < width * 0.5 and not r.kart.in_air():
				if _cool.get(r.id, 0.0) <= 0.0:
					_cool[r.id] = 1.0
					r.kart.boost(1.0)
					race.element_event.emit(&"boost_pad", global_position)

## A stack of crates or hay: bursts when hit, slows a little and spits out corn kernels.
class Breakable extends TrackElement:
	var radius := 1.6
	var broken := 0.0
	var mesh: Node3D
	func _ready() -> void:
		mesh = Models.make_or_box("crate", Vector3(1.6, 1.6, 1.6), Color(0.7, 0.5, 0.28))
		mesh.rotation.y = randf() * TAU
		add_child(mesh)
	func race_step(dt: float, race: Node) -> void:
		if broken > 0.0:
			broken -= dt
			mesh.visible = broken <= 0.0
			return
		for r: Racer in race.racers:
			if r.kart.global_position.distance_to(global_position + Vector3.UP * 0.5) < radius:
				broken = 8.0
				mesh.visible = false
				r.kart.linear_velocity *= 0.85
				for i in 2:
					race.items.add_kernel(global_position + Vector3(randf_range(-2, 2), 0.0, randf_range(-2, 2)), false)
				race.element_event.emit(&"crash", global_position)
				return
	func hazard_info() -> Variant:
		return null if broken > 0.0 else {pos = global_position, radius = radius, moving = false, name = "crates"}

## Something that moves and bumps karts (slows them; never spins them).
class Mover extends TrackElement:
	var radius := 1.2
	var hazard_name := "mover"
	func hit_check(dt: float, race: Node, center: Vector3) -> void:
		tick_cool(dt)
		for r: Racer in race.racers:
			var d := r.kart.global_position - center
			d.y *= 0.5
			if d.length() < radius + 0.6 and _cool.get(r.id, 0.0) <= 0.0:
				_cool[r.id] = 1.2
				if r.kart.hit(&"bump"):
					var push := Vector3(d.x, 0.0, d.z).normalized() * 6.0
					r.kart.linear_velocity += push
					race.element_event.emit(&"thunk", center)
	func hazard_info() -> Variant:
		return {pos = global_position, radius = radius, moving = true, name = hazard_name}

## Hay hook swinging across a lane.
class Swinger extends Mover:
	var dist := 0.0
	var amplitude := 3.2
	var period := 2.6
	var phase := 0.0
	var t := 0.0
	var hook: Node3D
	func _ready() -> void:
		hazard_name = "hook"
		radius = 0.9
		hook = Node3D.new()
		add_child(hook)
		var m := Models.make_or_box("hay_hook", Vector3(0.9, 0.9, 0.9), Color(0.85, 0.75, 0.4))
		m.position.y = 0.4  # the hay bundle hangs at kart height
		hook.add_child(m)
		var rope := MeshInstance3D.new()
		var cyl := CylinderMesh.new()
		cyl.top_radius = 0.04
		cyl.bottom_radius = 0.04
		cyl.height = 10.0
		rope.mesh = cyl
		rope.material_override = ClayLook.clay_of(null)
		rope.position.y = 1.4 + 5.0
		hook.add_child(rope)
	func race_step(dt: float, race: Node) -> void:
		t += dt
		var lat := sin(TAU * (t / period) + phase) * amplitude
		var p := track.path.point_at(dist, lat)
		hook.global_position = p + Vector3.UP * 0.6
		hit_check(dt, race, hook.global_position)
	func hazard_info() -> Variant:
		return {pos = hook.global_position if hook else global_position, radius = radius + 1.0, moving = true, name = hazard_name}

## The tractor crossing the farm lane: waits, honks, crosses, waits, crosses back.
class Tractor extends Mover:
	var dist := 0.0
	var reach := 16.0
	var period := 13.0
	var cross_time := 4.0
	var t := 0.0
	var body: AnimatableBody3D
	var last_phase := -1
	func _ready() -> void:
		hazard_name = "tractor"
		radius = 2.3
		body = AnimatableBody3D.new()
		body.sync_to_physics = false
		var cs := CollisionShape3D.new()
		var box := BoxShape3D.new()
		box.size = Vector3(2.6, 2.4, 4.2)
		cs.shape = box
		cs.position.y = 1.2
		body.add_child(cs)
		body.add_child(Models.make_or_box("tractor", Vector3(2.6, 2.4, 4.2), Color(0.85, 0.2, 0.12)))
		add_child(body)
	## lateral position across the road at time t: -reach .. reach
	func lateral_at(tt: float) -> float:
		var half := period * 0.5
		var u := fposmod(tt, period)
		var dir := 1.0 if u < half else -1.0
		var v := fposmod(u, half)
		var wait := half - cross_time
		var k := clampf((v - wait) / cross_time, 0.0, 1.0)
		k = k * k * (3.0 - 2.0 * k)
		return -reach * dir + 2.0 * reach * dir * k
	func blocking() -> bool:
		return absf(lateral_at(t)) < track.path.width_at(dist) * 0.5 + 2.0
	func race_step(dt: float, race: Node) -> void:
		t += dt
		var phase := int(fposmod(t, period * 0.5) > period * 0.5 - cross_time)
		if phase == 1 and last_phase == 0:
			race.element_event.emit(&"honk", global_position)
		last_phase = phase
		var lat := lateral_at(t)
		var p := track.path.point_at(dist, lat)
		var r := track.path.right_at(dist)
		body.global_transform = Transform3D(Basis.looking_at(r if lateral_at(t + 0.1) > lat else -r), p)
		global_position = p
		hit_check(dt, race, p + Vector3.UP * 0.8)

## The pig: ambles across the road and back.
class Pig extends Mover:
	var dist := 0.0
	var reach := 9.0
	var period := 11.0
	var t := 0.0
	var mesh: Node3D
	var oink := 0.0
	func _ready() -> void:
		hazard_name = "pig"
		radius = 0.9
		mesh = Models.make_or_box("pig", Vector3(0.9, 0.8, 1.4), Color(0.96, 0.66, 0.7))
		add_child(mesh)
	func race_step(dt: float, race: Node) -> void:
		t += dt
		oink -= dt
		var u := fposmod(t, period) / period
		var lat := -reach + 2.0 * reach * (smoothstep(0.1, 0.45, u) - smoothstep(0.6, 0.95, u))
		var p := track.path.point_at(dist, lat)
		global_position = p
		for r: Racer in race.racers:
			if oink <= 0.0 and r.kart.global_position.distance_to(p) < 14.0:
				oink = 4.0
				race.element_event.emit(&"oink", p)
		hit_check(dt, race, p + Vector3.UP * 0.5)

## A patch of mud on the road: karts inside drive slower.
class MudPatch extends TrackElement:
	var radius := 3.0
	var inside := {}
	func _ready() -> void:
		var mi := MeshInstance3D.new()
		var m := CylinderMesh.new()
		m.top_radius = radius
		m.bottom_radius = radius
		m.height = 0.04
		mi.mesh = m
		var mat := StandardMaterial3D.new()
		mat.albedo_color = Color(0.36, 0.25, 0.14)
		mi.material_override = mat
		mi.position.y = 0.04
		add_child(mi)
	func race_step(_dt: float, race: Node) -> void:
		for r: Racer in race.racers:
			var d := r.kart.global_position - global_position
			var now := Vector2(d.x, d.z).length() < radius and absf(d.y) < 1.5
			var was: bool = inside.get(r.id, false)
			if now and not was:
				r.kart.enter_surface(&"mud")
				race.element_event.emit(&"splash", r.kart.global_position)
			elif was and not now:
				r.kart.exit_surface(&"mud")
			inside[r.id] = now
	func remove_from(race: Node) -> void:
		for r: Racer in race.racers:
			if inside.get(r.id, false):
				r.kart.exit_surface(&"mud")
		queue_free()

## Water under the plank: fall in and the crow fishes you out.
class Pond extends TrackElement:
	var radius := 10.0
	var water_y := 0.0
	func _ready() -> void:
		var mi := MeshInstance3D.new()
		var m := CylinderMesh.new()
		m.top_radius = radius
		m.bottom_radius = radius
		m.height = 0.05
		mi.mesh = m
		var mat := StandardMaterial3D.new()
		mat.albedo_color = Color(0.3, 0.5, 0.6, 0.85)
		mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mi.material_override = mat
		add_child(mi)
	func race_step(_dt: float, race: Node) -> void:
		for r: Racer in race.racers:
			var d := r.kart.global_position - global_position
			if Vector2(d.x, d.z).length() < radius and r.kart.global_position.y < water_y + 0.5:
				if r.respawn_in < 0.0:
					race.element_event.emit(&"splash", r.kart.global_position)
				race.respawn_racer(r, 0.8)

## A gate across a shortcut, open from a given lap.
class Gate extends TrackElement:
	var open_lap := 3
	var is_open := false
	var body: StaticBody3D
	var width := 7.0
	func _ready() -> void:
		body = StaticBody3D.new()
		body.set_meta(&"surface", &"wall")
		var cs := CollisionShape3D.new()
		var box := BoxShape3D.new()
		box.size = Vector3(width, 1.6, 0.3)
		cs.shape = box
		cs.position.y = 0.8
		body.add_child(cs)
		var g := Models.make_or_box("garden_gate", Vector3(width, 1.6, 0.3), Color(0.9, 0.9, 0.85))
		if g.name == "garden_gate":
			g.scale.x = width / 6.4
		body.add_child(g)
		add_child(body)
	func open() -> void:
		if is_open:
			return
		is_open = true
		body.process_mode = Node.PROCESS_MODE_DISABLED
		body.get_child(0).disabled = true
		body.rotation.y = PI * 0.5
		body.position.x = width * 0.5

## Six cows running across the field lane, from the leader's lap 3.
class Stampede extends Mover:
	var from_dist := 0.0
	var to_dist := 0.0
	var cows: Array[Node3D] = []
	var starts: Array[float] = []
	var t := -1.0
	func _ready() -> void:
		hazard_name = "cow"
		radius = 1.3
	func begin() -> void:
		t = 0.0
		for i in 6:
			var c := Models.make_or_box("cow", Vector3(1.2, 1.5, 2.2), Color(0.95, 0.95, 0.92))
			add_child(c)
			cows.append(c)
			starts.append(i * 1.4)
	func cow_xf(i: int) -> Transform3D:
		var d := lerpf(from_dist, to_dist, (i + 0.5) / 6.0)
		var k := clampf((t - starts[i]) / 9.0, 0.0, 1.0)
		var lat := lerpf(-30.0, 30.0, k) * (1.0 if i % 2 == 0 else -1.0)
		return Transform3D(Basis.IDENTITY, track.path.point_at(d, lat))
	func race_step(dt: float, race: Node) -> void:
		if t < 0.0:
			return
		t += dt
		tick_cool(dt)
		for i in cows.size():
			cows[i].global_transform = cow_xf(i)
			for r: Racer in race.racers:
				var d := r.kart.global_position - cows[i].global_position
				if Vector2(d.x, d.z).length() < radius + 0.7 and _cool.get(r.id, 0.0) <= 0.0:
					_cool[r.id] = 1.2
					if r.kart.hit(&"bump"):
						race.element_event.emit(&"moo", cows[i].global_position)
		if t > 6 * 1.4 + 10.0:
			for c in cows:
				c.queue_free()
			cows.clear()
			t = -1.0
	func hazard_list() -> Array[Dictionary]:
		var out: Array[Dictionary] = []
		for c in cows:
			out.append({pos = c.global_position, radius = radius + 0.8, moving = true, name = "cow"})
		return out
	func hazard_info() -> Variant:
		return null

## A rain shower: everyone but Easy players loses some grip for a while.
class Rain extends TrackElement:
	var duration := 25.0
	var t := -1.0
	var level := 0.0
	func begin(race: Node) -> void:
		t = 0.0
		race.track_event.emit(&"rain")
	func race_step(dt: float, race: Node) -> void:
		if t < 0.0:
			return
		t += dt
		level = clampf(t / 3.0, 0.0, 1.0) * clampf((duration - t) / 3.0, 0.0, 1.0)
		for r: Racer in race.racers:
			r.kart.grip_mul = 1.0 if (r.human and r.difficulty == &"easy") else 1.0 - 0.2 * level
		if t >= duration:
			t = -1.0
			level = 0.0
			for r: Racer in race.racers:
				r.kart.grip_mul = 1.0
			race.track_event.emit(&"rain_end")
