class_name ItemSystem
extends Node3D
## Item use, thrown objects, seed boxes and corn kernels for one race.

const BOX_RESPAWN := 2.0
const KERNEL_RESPAWN := 10.0
const MAX_KERNELS := 10

class SeedBox extends Node3D:
	var active := true
	var timer := 0.0
	var mesh: MeshInstance3D
	func _ready() -> void:
		add_to_group(&"seed_box")
		mesh = MeshInstance3D.new()
		var m := BoxMesh.new()
		m.size = Vector3(1.1, 1.1, 1.1)
		mesh.mesh = m
		var mat := StandardMaterial3D.new()
		mat.albedo_color = Color(0.95, 0.85, 0.35)
		mesh.material_override = mat
		mesh.position.y = 0.9
		add_child(mesh)
	func _process(dt: float) -> void:
		mesh.rotation.y += dt * 1.5
		mesh.visible = active

class Kernel extends Node3D:
	var active := true
	var respawns := true
	var timer := 0.0
	var mesh: MeshInstance3D
	func _ready() -> void:
		mesh = MeshInstance3D.new()
		var m := SphereMesh.new()
		m.radius = 0.2
		m.height = 0.32
		mesh.mesh = m
		var mat := StandardMaterial3D.new()
		mat.albedo_color = Color(1.0, 0.82, 0.25)
		mat.emission_enabled = true
		mat.emission = Color(0.4, 0.3, 0.0)
		mesh.material_override = mat
		mesh.position.y = 0.5
		add_child(mesh)
	func _process(dt: float) -> void:
		mesh.rotation.y += dt * 3.0
		mesh.visible = active

var race: Node            # RaceManager
var rng := RandomNumberGenerator.new()
var objects: Array[ItemObject] = []
var boxes: Array = []
var kernels: Array = []
var _prev := {}           # racer id -> [item, item_back]

func setup(r: Node, seed_value := 1) -> void:
	race = r
	rng.seed = seed_value
	for rc in race.racers:
		rc.kart.got_hit.connect(_on_kart_hit.bind(rc))

func objects_of(kind: StringName) -> Array[ItemObject]:
	return objects.filter(func(o: ItemObject) -> bool: return o.kind == kind)

func add_seed_box(p: Vector3) -> SeedBox:
	var b := SeedBox.new()
	add_child(b)
	b.global_position = p
	boxes.append(b)
	return b

func add_kernel(p: Vector3, respawns := true) -> Kernel:
	var k := Kernel.new()
	k.respawns = respawns
	add_child(k)
	k.global_position = p
	kernels.append(k)
	return k

func use(r: Racer, back: bool) -> void:
	if r.item == &"":
		return
	var kind := r.item
	r.item_count -= 1
	if r.item_count <= 0:
		r.item = &""
		r.item_count = 0
	var k := r.kart
	var f := k.forward()
	match kind:
		&"pepper", &"triple_pepper":
			k.boost(1.2)
		&"shield":
			k.set_shield(8.0)
		&"golden_worm":
			k.set_invincible(6.0)
			k.boost(6.0)
		&"egg", &"fox", &"muck":
			var o := _spawn(kind, r)
			if back:
				o.global_position = k.global_position - f * 2.2 - Vector3.UP * 0.45
				o.landed = false
				o.velocity = Vector3.ZERO
			else:
				o.global_position = k.global_position + f * 1.5
				o.velocity = f * (k.speed() + 16.0) + Vector3.UP * 8.0
				o.landed = false
			if kind == &"muck":
				o.radius = 2.4
				o.life = 30.0
				for other in race.racers:
					if other.human and other.race_dist > r.race_dist and other.race_dist - r.race_dist < 60.0 and not back:
						race.muck_splat.emit(other)
			else:
				o.life = 40.0
		&"corn", &"triple_corn":
			var o := _spawn(&"corn", r)
			var dir := -f if back else f
			o.global_position = k.global_position + dir * 1.4 - Vector3.UP * 0.45
			o.velocity = dir * (30.0 if back else maxf(50.0, k.speed() + 18.0))
			o.life = 4.0
		&"bees":
			var o := _spawn(&"bees", r)
			o.global_position = k.global_position + f * 1.5
			o.velocity = f * 40.0
			o.life = 8.0
			for other in race.racers:
				if other.place == r.place - 1:
					o.target = other
	race.item_used.emit(r, kind)

func _spawn(kind: StringName, r: Racer) -> ItemObject:
	var o := ItemObject.new()
	o.kind = kind
	o.owner_racer = r
	o.system = self
	add_child(o)
	objects.append(o)
	return o

func _on_kart_hit(kind: StringName, r: Racer) -> void:
	if kind != &"spin" and kind != &"flip":
		return
	var lose := mini(3, r.kart.kernels)
	r.kart.kernels -= lose
	for i in lose:
		var a := rng.randf() * TAU
		add_kernel(r.kart.global_position + Vector3(cos(a), -0.5, sin(a)) * 2.5, false)

func _physics_process(dt: float) -> void:
	if race == null:
		return
	var racing: bool = race.state == RaceManager.State.RACING
	for r: Racer in race.racers:
		var k: Kart = r.kart
		var p: Array = _prev.get(r.id, [false, false])
		if racing and k.input.item and not p[0] and not k.is_stunned():
			use(r, false)
		elif racing and k.input.item_back and not p[1] and not k.is_stunned():
			use(r, true)
		_prev[r.id] = [k.input.item, k.input.item_back]
	# boxes
	for b in boxes:
		if not b.active:
			b.timer -= dt
			if b.timer <= 0.0:
				b.active = true
			continue
		for r: Racer in race.racers:
			if r.kart.global_position.distance_to(b.global_position + Vector3.UP * 0.4) < 1.7:
				b.active = false
				b.timer = BOX_RESPAWN
				if r.item == &"":
					r.item = Items.roll(r.place, race.racers.size(), rng)
					r.item_count = Items.uses(r.item)
					race.item_got.emit(r, r.item)
				break
	# kernels
	for kn in kernels.duplicate():
		if not kn.active:
			kn.timer -= dt
			if kn.timer <= 0.0:
				kn.active = true
			continue
		for r: Racer in race.racers:
			if r.kart.global_position.distance_to(kn.global_position + Vector3.UP * 0.2) < 1.3 and r.kart.kernels < MAX_KERNELS:
				r.kart.kernels += 1
				race.kernel_got.emit(r)
				if kn.respawns:
					kn.active = false
					kn.timer = KERNEL_RESPAWN
				else:
					kernels.erase(kn)
					kn.queue_free()
				break
	# golden worm bumps
	for r: Racer in race.racers:
		if not r.kart.is_invincible():
			continue
		for o in race.racers:
			if o != r and o.kart.global_position.distance_to(r.kart.global_position) < 1.8:
				if o.kart.hit(&"flip"):
					race.item_hit.emit(o, &"golden_worm", r)
	# objects
	for o in objects.duplicate():
		o.step(dt)
		var gone: bool = o.life <= 0.0
		if not gone:
			for r: Racer in race.racers:
				if r == o.owner_racer and o.immune > 0.0:
					continue
				var d: float = r.kart.global_position.distance_to(o.global_position + Vector3.UP * 0.4)
				if o.kind == &"muck":
					var inside: bool = d < o.radius and o.landed
					if inside and not o.inside.get(r.id, false):
						if r.kart.hit(&"spin"):
							race.item_hit.emit(r, &"muck", o.owner_racer)
					o.inside[r.id] = inside
					continue
				if d < o.radius + (0.6 if o.kind == &"bees" else 0.0):
					var kind := &"flip" if o.kind in [&"bees", &"fox"] else &"spin"
					if r.kart.hit(kind):
						race.item_hit.emit(r, o.kind, o.owner_racer)
					gone = true
					break
		if gone:
			objects.erase(o)
			o.queue_free()
