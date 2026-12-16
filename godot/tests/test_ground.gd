extends RefCounted
## The painted ground (grass, dry grass, dirt, mud, gravel) and the worn road.

var stage: Node3D
var tree: SceneTree

func _barnyard() -> Barnyard:
	var t := Barnyard.new()
	stage.add_child(t)
	return t

func _ground(t: Barnyard) -> MeshInstance3D:
	return t.terrain.get_node("Ground") as MeshInstance3D

func test_paint_road_nearness() -> void:
	var t := _barnyard()
	var a := _ground(t).mesh.surface_get_arrays(0)
	var verts: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
	var cols: PackedColorArray = a[Mesh.ARRAY_COLOR]
	T.eq(cols.size(), verts.size(), "a colour per vertex")
	var near_ok := 0
	var near_n := 0
	var far_ok := 0
	var far_n := 0
	for i in range(0, verts.size(), 7):
		var pr := t.path.project(verts[i])
		var e: float = absf(pr.lateral) - pr.width * 0.5
		if e > 0.0 and e < 1.0 and near_n < 50 and not t.is_elevated(pr.dist):
			near_n += 1
			near_ok += int(cols[i].r >= 0.9)
		elif e > 20.0 and far_n < 200 and not t.is_elevated(pr.dist):
			far_n += 1
			far_ok += int(cols[i].r == 0.0)
	T.ok(near_n > 10 and near_ok == near_n, "beside the road R >= 0.9 (%d/%d)" % [near_ok, near_n])
	T.ok(far_n > 50 and far_ok >= far_n * 0.95, "20 m away R = 0 (%d/%d)" % [far_ok, far_n])

func test_mud_zone() -> void:
	var t := _barnyard()
	var zones := t.ground_zones()
	var mud: Dictionary = zones.filter(func(z: Dictionary) -> bool: return z.kind == &"mud")[0]
	var a := _ground(t).mesh.surface_get_arrays(0)
	var verts: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
	var cols: PackedColorArray = a[Mesh.ARRAY_COLOR]
	var best := 0
	var bd := INF
	for i in verts.size():
		var d := Vector2(verts[i].x - mud.centre.x, verts[i].z - mud.centre.z).length()
		if d < bd:
			bd = d
			best = i
	T.ok(cols[best].b >= 0.9, "mud at the pen centre: %f" % cols[best].b)

func test_ground_uses_shader() -> void:
	var t := _barnyard()
	var mat := _ground(t).material_override as ShaderMaterial
	T.ok(mat != null and mat.shader.resource_path == "res://shaders/ground.gdshader", "ground shader")
	var road := t.find_child("Mesh_road", true, false) as MeshInstance3D
	var rm := road.material_override as ShaderMaterial if road != null else null
	T.ok(rm != null and rm.shader.resource_path == "res://shaders/road.gdshader", "road shader")

## The straw shortcut through the pig pen is drawn like a rutted track (road shader, straw tint, no
## puddles), not a flat sheet; it still grips like straw.
func test_pen_shortcut_looks_like_track() -> void:
	var t := _barnyard()
	var pen := t.find_child("Shortcut_pen", true, false)
	var mi := pen.find_children("*", "MeshInstance3D", true, false)[0] as MeshInstance3D if pen != null else null
	if pen is MeshInstance3D:
		mi = pen
	var m := mi.material_override as ShaderMaterial if mi != null else null
	T.ok(m != null and m.shader.resource_path == "res://shaders/road.gdshader", "pen shortcut uses the road shader")
	T.near(float(m.get_shader_parameter("puddles")) if m != null else 1.0, 0.0, 0.001, "no puddles on straw")
	var body: Array[Node] = pen.find_children("*", "StaticBody3D", true, false) if pen != null else ([] as Array[Node])
	T.ok(body.size() > 0 and body[0].get_meta(&"surface") == &"straw", "grips like straw")
	t.queue_free()
	await tree.process_frame
