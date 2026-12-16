class_name Fx
extends RefCounted
## Small helpers for CPU particles (they work in the Compatibility renderer and on the web).

static var _mats := {}

## A soft round billboard material tinted by the particle colour.
static func dot_material(additive := false) -> StandardMaterial3D:
	var key := "add" if additive else "mix"
	if _mats.has(key):
		return _mats[key]
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	m.vertex_color_use_as_albedo = true
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	if additive:
		m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	m.albedo_texture = _soft_dot()
	_mats[key] = m
	return m

static func _soft_dot() -> Texture2D:
	if _mats.has("tex"):
		return _mats["tex"]
	var img := Image.create(32, 32, false, Image.FORMAT_RGBA8)
	for y in 32:
		for x in 32:
			var d := Vector2(x - 15.5, y - 15.5).length() / 15.5
			var a := clampf(1.0 - d, 0.0, 1.0)
			img.set_pixel(x, y, Color(1, 1, 1, a * a * (3.0 - 2.0 * a)))
	var tex := ImageTexture.create_from_image(img)
	_mats["tex"] = tex
	return tex

## Builds a CPUParticles3D with a quad mesh of `size`, colours fading from `c0` to `c1`.
static func particles(amount: int, life: float, size: float, c0: Color, c1: Color, additive := false) -> CPUParticles3D:
	var p := CPUParticles3D.new()
	p.amount = Quality.particles(amount)
	p.lifetime = life
	p.emitting = false
	p.local_coords = false
	var q := QuadMesh.new()
	q.size = Vector2(size, size)
	q.material = dot_material(additive)
	p.mesh = q
	var g := Gradient.new()
	g.set_color(0, c0)
	g.set_color(1, c1)
	p.color_ramp = g
	var curve := Curve.new()
	curve.add_point(Vector2(0.0, 0.6))
	curve.add_point(Vector2(0.3, 1.0))
	curve.add_point(Vector2(1.0, 0.3))
	p.scale_amount_curve = curve
	return p

## A one-shot burst at `pos` under `parent` that frees itself.
static func burst(parent: Node, pos: Vector3, amount: int, c0: Color, c1: Color, speed := 5.0, size := 0.3, gravity := -9.0, life := 0.9) -> CPUParticles3D:
	var p := particles(amount, life, size, c0, c1)
	p.one_shot = true
	p.explosiveness = 0.95
	p.direction = Vector3.UP
	p.spread = 70.0
	p.initial_velocity_min = speed * 0.5
	p.initial_velocity_max = speed
	p.gravity = Vector3(0, gravity, 0)
	parent.add_child(p)
	p.global_position = pos
	p.emitting = true
	p.finished.connect(p.queue_free)
	return p
