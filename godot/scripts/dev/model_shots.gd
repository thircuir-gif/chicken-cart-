extends SceneTree
## Look check for farm models: one warm late-afternoon three-quarter shot per model.
##   xvfb-run -a godot --path godot --rendering-driver opengl3 --resolution 960x640 -s res://scripts/dev/model_shots.gd -- <outdir> name1 name2 ...

func _initialize() -> void:
	var args := OS.get_cmdline_user_args()
	var out := args[0]
	var names := args.slice(1)
	var root := Node3D.new()
	get_root().add_child(root)
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.72, 0.8, 0.86)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.62, 0.62, 0.68)
	env.ambient_light_energy = 0.8
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	var we := WorldEnvironment.new()
	we.environment = env
	root.add_child(we)
	var sun := DirectionalLight3D.new()
	sun.light_color = Color(1.0, 0.88, 0.72)
	sun.light_energy = 1.3
	sun.shadow_enabled = true
	sun.rotation_degrees = Vector3(-38, -35, 0)
	root.add_child(sun)
	var ground := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2(80, 80)
	ground.mesh = pm
	ground.material_override = ClayLook.make(Color(0.5, 0.64, 0.33))
	root.add_child(ground)
	var cam := Camera3D.new()
	cam.fov = 40
	root.add_child(cam)
	await process_frame
	for n: String in names:
		var m := Models.make(n)
		if m == null:
			print("missing ", n)
			continue
		root.add_child(m)
		await process_frame
		var box := AABB()
		var first := true
		for mi: MeshInstance3D in m.find_children("*", "MeshInstance3D", true, false):
			var b := mi.global_transform * mi.get_aabb()
			box = b if first else box.merge(b)
			first = false
		var r := box.size.length() * 0.5
		var c := box.get_center()
		var dir := Vector3(-0.75, 0.42, -1.0).normalized()   # models face -Z in Godot
		cam.position = c + dir * r / tan(deg_to_rad(cam.fov * 0.5)) * 1.05
		cam.look_at(c)
		for i in 4:
			await process_frame
		get_root().get_texture().get_image().save_png("%s/%s.png" % [out, n])
		m.queue_free()
		await process_frame
	quit()
