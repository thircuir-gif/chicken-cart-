extends SceneTree
## Renders the six chickens in their karts for a look check:
##   xvfb-run -a godot --path godot --rendering-driver opengl3 --write-movie /tmp/show.png --fixed-fps 30 --quit-after 30 -s res://scripts/dev/showroom.gd
## Optional user arg "close" frames one kart up close.

const ROSTER := [[&"henrietta", &"medium"], [&"rooster", &"heavy"], [&"fluffy", &"light"],
	[&"speckles", &"medium"], [&"fred", &"light"], [&"duchess", &"heavy"]]

func _initialize() -> void:
	var close := OS.get_cmdline_user_args().has("close")
	var root := Node3D.new()
	get_root().add_child(root)
	var env := WorldEnvironment.new()
	var e := Environment.new()
	var sky := Sky.new()
	var sm := ProceduralSkyMaterial.new()
	sm.sky_top_color = Color(0.45, 0.62, 0.85)
	sm.sky_horizon_color = Color(0.93, 0.84, 0.7)
	sm.ground_horizon_color = Color(0.7, 0.62, 0.5)
	sky.sky_material = sm
	e.background_mode = Environment.BG_SKY
	e.sky = sky
	e.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	e.ambient_light_energy = 0.45
	e.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	e.tonemap_exposure = 0.85
	env.environment = e
	root.add_child(env)
	var sun := DirectionalLight3D.new()
	sun.light_color = Color(1.0, 0.9, 0.75)
	sun.light_energy = 1.0
	sun.shadow_enabled = true
	sun.rotation_degrees = Vector3(-38, -35, 0)
	root.add_child(sun)
	var ground := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2(60, 60)
	ground.mesh = pm
	ground.material_override = ClayLook.clay_of(null)
	(ground.material_override as StandardMaterial3D).albedo_color = Color(0.55, 0.68, 0.35)
	root.add_child(ground)
	for i in ROSTER.size():
		var holder := Node3D.new()
		root.add_child(holder)
		holder.position = Vector3((i - 2.5) * 2.7, 0, -absf(i - 2.5) * 0.6)
		holder.rotation.y = PI + 0.45
		var vis := KartVisual.new()
		holder.add_child(vis)
		vis.setup(ROSTER[i][0], ROSTER[i][1])
	var cam := Camera3D.new()
	root.add_child(cam)
	if close:
		cam.position = Vector3(-5.0, 1.6, 2.6)
		cam.look_at_from_position(cam.position, Vector3(-6.4, 0.75, -0.6), Vector3.UP)
		cam.fov = 40
	else:
		cam.position = Vector3(0, 3.4, 9.5)
		cam.look_at_from_position(cam.position, Vector3(0, 0.5, -0.5), Vector3.UP)
		cam.fov = 50
	cam.current = true
