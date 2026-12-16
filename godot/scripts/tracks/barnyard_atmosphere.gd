class_name BarnyardAtmosphere
extends RefCounted
## The Barnyard's air and light, faked for the Compatibility renderer: a painted late-afternoon sky with
## drifting clouds and a low warm sun, depth fog from 60 m, height haze (MEDIUM up), dust specks round
## the camera (MEDIUM up), light beams through the barn boards (HIGH), and the far horizon.

const SKY := preload("res://shaders/sky.gdshader")
const BEAM := preload("res://shaders/beam.gdshader")
const FOG_COLOR := Color(0.96, 0.82, 0.66)
const SKY_COLORS := {
	&"top_color": Color(0.20, 0.40, 0.78), &"horizon_color": Color(0.98, 0.80, 0.62),
	&"ground_color": Color(0.56, 0.50, 0.40), &"cloud_color": Color(1.0, 0.94, 0.86),
	&"cloud_shade": Color(0.78, 0.66, 0.64), &"sun_color": Color(1.0, 0.86, 0.62),
}

static func build(t: Barnyard, q := -1) -> Node3D:
	var lvl := Quality.props(q)
	var root := Node3D.new()
	root.name = "Atmosphere"
	root.add_child(_environment(lvl))
	root.add_child(_sun())
	var g: Array = t.terrain.get_meta(&"grid")
	var lo: Vector2 = g[0]
	var size := Vector2((int(g[2]) - 1) * float(g[1]), (int(g[3]) - 1) * float(g[1]))
	var centre := Vector3(lo.x + size.x * 0.5, 0.0, lo.y + size.y * 0.5)
	var radius := size.length() * 0.5 + 40.0
	root.add_child(Horizon.build(centre, radius, lvl, func(x: float, z: float) -> float:
		return TerrainBuilder.height_at(t.terrain, x, z)))
	if lvl >= Quality.MEDIUM:
		var dust := Dust.new()
		dust.name = "Dust"
		root.add_child(dust)
	if Quality.beams(lvl):
		root.add_child(_beams(t))
	return root

static func _environment(lvl: int) -> WorldEnvironment:
	var env := WorldEnvironment.new()
	env.name = "Sky"
	var e := Environment.new()
	var sky := Sky.new()
	var sm := ShaderMaterial.new()
	sm.shader = SKY
	for u: StringName in SKY_COLORS:
		sm.set_shader_parameter(u, SKY_COLORS[u])
	sky.sky_material = sm
	sky.radiance_size = Sky.RADIANCE_SIZE_32
	sky.process_mode = Sky.PROCESS_MODE_INCREMENTAL
	e.background_mode = Environment.BG_SKY
	e.sky = sky
	e.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	e.ambient_light_color = Color(0.78, 0.74, 0.72)
	e.ambient_light_energy = 0.55
	e.reflected_light_source = Environment.REFLECTION_SOURCE_DISABLED
	e.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	e.tonemap_exposure = 0.95
	e.fog_enabled = true
	e.fog_mode = Environment.FOG_MODE_DEPTH
	e.fog_light_color = FOG_COLOR
	e.fog_density = 0.7
	e.fog_depth_begin = 60.0
	e.fog_depth_end = 620.0
	e.fog_depth_curve = 1.6
	e.fog_sky_affect = 0.15
	if Quality.haze(lvl):
		e.fog_height = 2.0
		e.fog_height_density = 0.035
	e.glow_enabled = true
	e.glow_intensity = 0.2
	e.glow_bloom = 0.0
	env.environment = e
	return env

static func _sun() -> DirectionalLight3D:
	var sun := DirectionalLight3D.new()
	sun.name = "Sun"
	sun.light_color = Color(1.0, 0.83, 0.62)
	sun.light_energy = 1.2
	sun.shadow_enabled = true
	sun.directional_shadow_max_distance = 140.0
	sun.shadow_blur = 1.5
	sun.sky_mode = DirectionalLight3D.SKY_MODE_LIGHT_AND_SKY
	# low in the west-ish sky: elevation 22°, the light shining along its -Z
	sun.basis = Basis.from_euler(Vector3(deg_to_rad(-22.0), deg_to_rad(215.0), 0.0))
	return sun

## Slanting shafts of light through the barn's side boards, two crossed quads each.
static func _beams(t: Barnyard) -> Node3D:
	var root := Node3D.new()
	root.name = "Beams"
	var fr := t.barn_frame()
	var lo := INF
	var hi := -INF
	var depth := 0.0
	var top := 0.0
	for b: Array in t.barn_boxes:
		lo = minf(lo, minf(b[0], b[1]))
		hi = maxf(hi, maxf(b[0], b[1]))
		depth = maxf(depth, maxf(b[4], b[5]))
		top = maxf(top, b[3])
	var mat := ShaderMaterial.new()
	mat.shader = BEAM
	var f := -fr.basis.z
	var r := fr.basis.x
	var a := 7.0
	var k := 0
	while a < depth - 4.0:
		var wall_lat := hi if k % 2 == 0 else lo
		var inward := -1.0 if k % 2 == 0 else 1.0
		var length := 15.0
		var start := fr.origin + r * wall_lat + f * a + Vector3.UP * (top - 2.0)
		var dir := (r * inward * 0.75 + Vector3.DOWN * 0.66 + f * 0.1).normalized()
		var mid := start + dir * length * 0.5
		var beam := Node3D.new()
		beam.position = mid
		root.add_child(beam)
		for twist: float in [0.0, PI * 0.5]:
			var q := MeshInstance3D.new()
			var qm := QuadMesh.new()
			qm.size = Vector2(1.6, length)
			q.mesh = qm
			q.material_override = mat
			q.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			# the quad's +Y along the beam (UV.y = 0 at the wall end), turned about it
			var y := -dir
			var x := y.cross(Vector3.UP).normalized()
			if x.length() < 0.1:
				x = Vector3.RIGHT
			var z := x.cross(y).normalized()
			q.basis = Basis(x, y, z) * Basis(Vector3.UP, twist)
			beam.add_child(q)
		a += 11.0
		k += 1
	return root

## Dust and pollen drifting in the air round the active camera.
class Dust extends Node3D:
	var particles: CPUParticles3D
	func _ready() -> void:
		particles = Fx.particles(90, 6.0, 0.06, Color(1.0, 0.93, 0.75, 0.7), Color(1.0, 0.95, 0.8, 0.0))
		particles.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
		particles.emission_box_extents = Vector3(16.0, 4.0, 16.0)
		particles.direction = Vector3(0.3, 0.2, 0.1)
		particles.spread = 60.0
		particles.initial_velocity_min = 0.1
		particles.initial_velocity_max = 0.35
		particles.gravity = Vector3(0.05, -0.02, 0.0)
		add_child(particles)
		particles.emitting = true
	func _process(_dt: float) -> void:
		var cam := get_viewport().get_camera_3d() if get_viewport() else null
		if cam != null:
			global_position = cam.global_position + (-cam.global_basis.z) * 8.0
