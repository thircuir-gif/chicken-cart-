extends RefCounted
## Painted sky, depth fog and haze by quality, barn light beams, the far horizon, blob shadows on LOW,
## and rain dimming the sky.

var stage: Node3D
var tree: SceneTree

func _bare() -> Barnyard:
	var t := Barnyard.new()
	stage.add_child(t)
	return t

func _env(root: Node) -> Environment:
	var we := root.find_children("*", "WorldEnvironment", true, false)
	return (we[0] as WorldEnvironment).environment if we.size() > 0 else null

func test_fog_levels() -> void:
	var t := _bare()
	for q in [Quality.LOW, Quality.MEDIUM, Quality.HIGH]:
		var a := BarnyardAtmosphere.build(t, q)
		t.add_child(a)
		var env := _env(a)
		T.ok(env != null and env.fog_enabled, "fog on level %d" % q)
		T.ok(env != null and env.fog_depth_begin >= 60.0, "fog starts out at 60 m")
		T.eq(env != null and env.fog_height_density > 0.0, q >= Quality.MEDIUM, "height haze on level %d" % q)
		T.eq(a.find_child("Beams", true, false) != null, q == Quality.HIGH, "barn beams on level %d" % q)
		T.eq(a.find_child("Dust", true, false) != null, q >= Quality.MEDIUM, "dust on level %d" % q)
		var sky := env.sky.sky_material as ShaderMaterial if env != null and env.sky != null else null
		T.ok(sky != null and sky.shader.resource_path == "res://shaders/sky.gdshader", "painted sky shader")
		a.free()

func test_horizon_rings() -> void:
	var centre := Vector3(10, 0, -20)
	var h := Horizon.build(centre, 300.0, Quality.HIGH)
	stage.add_child(h)
	for i in 3:
		var ring := h.get_node_or_null("ring%d" % i) as Node3D
		T.ok(ring != null, "ring%d" % i)
		if ring == null:
			continue
		T.ok(int(ring.get_meta(&"pieces", 0)) >= 8, "ring%d has %d pieces" % [i, ring.get_meta(&"pieces", 0)])
		var meshes := ring.find_children("*", "MeshInstance3D", true, false)
		var draws := 0
		for mi: MeshInstance3D in meshes:
			draws += mi.mesh.get_surface_count()
		T.ok(draws > 0 and draws <= 2, "ring%d drawn in one or two calls: %d" % [i, draws])
		var near := 0
		for mi: MeshInstance3D in meshes:
			for v in mi.mesh.get_faces():
				var w := mi.global_transform * v
				if Vector2(w.x - centre.x, w.z - centre.z).length() <= 120.0:
					near += 1
		T.eq(near, 0, "ring%d stays beyond 120 m" % i)

func test_blob_shadows_on_low() -> void:
	for q in [Quality.LOW, Quality.HIGH]:
		var t := _bare()
		t.add_scenery(q)
		var props := t.scenery.get_children().filter(func(n: Node) -> bool: return n.has_meta(&"radius") and not n.has_meta(&"structure"))
		var with := props.filter(func(n: Node) -> bool: return n.has_meta(&"blob_shadow")).size()
		if q == Quality.LOW:
			T.eq(with, props.size(), "every prop has a blob shadow on LOW")
		else:
			T.eq(with, 0, "no blob shadows when real shadows are on")
		t.queue_free()
		await tree.process_frame

func test_rain_dims_sky() -> void:
	var t := _bare()
	var a := BarnyardAtmosphere.build(t, Quality.HIGH)
	t.add_child(a)
	var sky := _env(a).sky.sky_material as ShaderMaterial
	var base: Color = sky.get_shader_parameter("top_color")
	var rfx := RainFx.new()
	rfx.track = t
	stage.add_child(rfx)
	t.rain.level = 1.0
	await tree.process_frame
	await tree.process_frame
	var now: Color = sky.get_shader_parameter("top_color")
	T.ok(now.v < base.v, "rain dims the sky top (%f < %f)" % [now.v, base.v])
	var fog_now := _env(a).fog_light_color
	T.ok(fog_now.v < Color(0.96, 0.82, 0.66).v, "and the fog colour")
