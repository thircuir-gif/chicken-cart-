class_name RainFx
extends Node3D
## Rain around one camera while the track's rain event runs; darkens the sun and sky with it.

var track: Track
var cam: Node3D
var drops: CPUParticles3D
var level := 0.0
var _sun: DirectionalLight3D
var _env: Environment
var _sun_energy := 1.0
var _ambient := 1.0
var _fog := 0.0
var _sky_top := Color()
var _sky_horizon := Color()
var _fog_color := Color()

func _ready() -> void:
	drops = CPUParticles3D.new()
	drops.amount = Quality.particles(600)
	drops.lifetime = 0.9
	drops.emitting = false
	drops.local_coords = false
	drops.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	drops.emission_box_extents = Vector3(18, 0.5, 18)
	drops.direction = Vector3.DOWN
	drops.spread = 3.0
	drops.initial_velocity_min = 22.0
	drops.initial_velocity_max = 26.0
	drops.gravity = Vector3.ZERO
	var q := QuadMesh.new()
	q.size = Vector2(0.035, 0.7)
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.billboard_mode = BaseMaterial3D.BILLBOARD_FIXED_Y
	m.billboard_keep_scale = true
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = Color(0.8, 0.85, 0.95, 0.45)
	q.material = m
	drops.mesh = q
	add_child(drops)

func _find_lights() -> void:
	if _sun != null or _env != null:
		return
	var root := get_tree().current_scene if get_tree().current_scene else get_tree().root
	for n in root.find_children("*", "DirectionalLight3D", true, false):
		_sun = n
		if not _sun.has_meta(&"base_energy"):
			_sun.set_meta(&"base_energy", _sun.light_energy)
		_sun_energy = _sun.get_meta(&"base_energy")
		break
	for n in root.find_children("*", "WorldEnvironment", true, false):
		_env = (n as WorldEnvironment).environment
		if _env:
			if not _env.has_meta(&"base"):
				_env.set_meta(&"base", [_env.ambient_light_energy, _env.fog_density, _sky_get(&"top_color"), _sky_get(&"horizon_color"), _env.fog_light_color])
			var base: Array = _env.get_meta(&"base")
			_ambient = base[0]
			_fog = base[1]
			_sky_top = base[2]
			_sky_horizon = base[3]
			_fog_color = base[4]
		break

func _process(_dt: float) -> void:
	var rain: Variant = track.get("rain") if track else null
	var want: float = rain.level if rain != null else 0.0
	level = want
	drops.emitting = want > 0.05
	if cam:
		global_position = cam.global_position + Vector3.UP * 12.0 + (-cam.global_transform.basis.z) * 6.0
	if want > 0.0 or _sun != null:
		_find_lights()
		if _sun:
			_sun.light_energy = _sun_energy * (1.0 - 0.55 * want)
		if _env:
			_env.ambient_light_energy = _ambient * (1.0 - 0.3 * want)
			_env.fog_density = _fog + (0.004 if _env.fog_mode == Environment.FOG_MODE_EXPONENTIAL else 0.12) * want
			_env.fog_light_color = _fog_color.lerp(Color(0.6, 0.63, 0.68), want * 0.7)
			_sky_set(&"top_color", _sky_top.lerp(Color(0.45, 0.5, 0.58), want * 0.8))
			_sky_set(&"horizon_color", _sky_horizon.lerp(Color(0.66, 0.68, 0.72), want * 0.8))

## The sky's colours: the painted sky shader's uniforms, or a procedural sky's (top only).
func _sky_get(n: StringName) -> Color:
	var m: Material = _env.sky.sky_material if _env and _env.sky else null
	if m is ShaderMaterial:
		return (m as ShaderMaterial).get_shader_parameter(n)
	if m is ProceduralSkyMaterial:
		return (m as ProceduralSkyMaterial).sky_top_color if n == &"top_color" else (m as ProceduralSkyMaterial).sky_horizon_color
	return Color()

func _sky_set(n: StringName, c: Color) -> void:
	var m: Material = _env.sky.sky_material if _env and _env.sky else null
	if m is ShaderMaterial:
		(m as ShaderMaterial).set_shader_parameter(n, c)
	elif m is ProceduralSkyMaterial:
		if n == &"top_color":
			(m as ProceduralSkyMaterial).sky_top_color = c
		else:
			(m as ProceduralSkyMaterial).sky_horizon_color = c
