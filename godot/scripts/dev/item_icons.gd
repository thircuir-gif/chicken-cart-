extends SceneTree
## Renders the item pictures from the clay models on a transparent background (used by
## tools/make_item_icons.py, which draws the rest and scales them to 128 px):
##   xvfb-run -a godot --path godot --rendering-driver opengl3 --resolution 256x256 -s res://scripts/dev/item_icons.gd -- <outdir>

# item -> [model, copies, yaw]
const SHOTS := {
	"egg": ["egg", 1, 0.4], "corn": ["corn_cob", 1, 0.9], "triple_corn": ["corn_cob", 3, 0.9],
	"bees": ["bee", 3, 0.6], "muck": ["muck_bucket", 1, 0.5], "fox": ["fox_mask", 1, 0.0],
}

func _initialize() -> void:
	var out: String = OS.get_cmdline_user_args()[0]
	get_root().transparent_bg = true
	var root := Node3D.new()
	get_root().add_child(root)
	var env := Environment.new()
	env.background_mode = Environment.BG_CLEAR_COLOR
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.7, 0.68, 0.7)
	env.ambient_light_energy = 0.9
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	var we := WorldEnvironment.new()
	we.environment = env
	root.add_child(we)
	RenderingServer.set_default_clear_color(Color(0, 0, 0, 0))
	var sun := DirectionalLight3D.new()
	sun.light_color = Color(1.0, 0.9, 0.76)
	sun.light_energy = 1.4
	sun.rotation_degrees = Vector3(-40, -30, 0)
	root.add_child(sun)
	var cam := Camera3D.new()
	cam.fov = 30
	root.add_child(cam)
	await process_frame
	for item: String in SHOTS:
		var spec: Array = SHOTS[item]
		var group := Node3D.new()
		root.add_child(group)
		var n: int = spec[1]
		var models: Array[Node3D] = []
		for k in n:
			var m := Models.make(spec[0])
			if m != null:
				group.add_child(m)
				m.rotation.y = spec[2]
				models.append(m)
		await process_frame
		if models.size() > 1:
			var size := _size(models[0])
			for k in models.size():
				var ang := (k - (models.size() - 1) * 0.5) * 0.5
				models[k].rotation.z = ang
				models[k].position = Vector3(ang * 0.9, -absf(ang) * 0.5, k * 0.05) * size
			await process_frame
		var box := AABB()
		var first := true
		for mi: MeshInstance3D in group.find_children("*", "MeshInstance3D", true, false):
			var b := mi.global_transform * mi.get_aabb()
			box = b if first else box.merge(b)
			first = false
		var r := box.size.length() * 0.5
		var c := box.get_center()
		cam.position = c + Vector3(0.0, 0.35, 1.0).normalized() * r / tan(deg_to_rad(cam.fov * 0.5)) * 1.02
		cam.look_at(c)
		for i in 4:
			await process_frame
		get_root().get_texture().get_image().save_png("%s/%s.png" % [out, item])
		group.queue_free()
		await process_frame
	quit()

## The model's size on screen (its meshes' bounds with their transforms).
func _size(m: Node3D) -> float:
	var box := AABB()
	var first := true
	for mi: MeshInstance3D in m.find_children("*", "MeshInstance3D", true, false):
		var b := mi.global_transform * mi.get_aabb()
		box = b if first else box.merge(b)
		first = false
	return box.size.length()
