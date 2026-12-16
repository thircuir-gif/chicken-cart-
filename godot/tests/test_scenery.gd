extends RefCounted
## The farm models and the Barnyard scenery around the road.

var stage: Node3D
var tree: SceneTree

const FARM := ["farmhouse", "windmill", "tree_oak", "tree_apple", "hay_round", "hay_bale", "crate", "fence", "fence_white",
	"washing_line", "plank_post", "seed_box", "kernel", "straw_arrows", "hay_hook", "garden_gate", "stall", "hay_pile", "post",
	"tractor", "muck_spreader", "pig", "cow", "goat", "dog", "crow", "cat", "duck", "hen", "farmer",
	"egg", "corn_cob", "bee", "muck_bucket", "fox_mask"]

func _dressed(q := Quality.HIGH) -> Barnyard:
	var t := Barnyard.new()
	stage.add_child(t)
	t.add_scenery(q)
	return t

func _props(t: Barnyard) -> Array:
	return t.scenery.get_children().filter(func(n: Node) -> bool: return n.has_meta(&"radius"))

func _per_section(t: Barnyard) -> Dictionary:
	var out := {}
	for o in BarnyardSections.ORDER:
		out[o[0]] = 0
	for p: Node in _props(t):
		if p.has_meta(&"structure"):
			continue
		var id: StringName = p.get_meta(&"section", &"")
		out[id] = out.get(id, 0) + 1
	return out

func test_sections_cover_lap() -> void:
	var t := Barnyard.new()
	stage.add_child(t)
	var rs := BarnyardSections.ranges(t)
	T.eq(rs.size(), 7, "seven sections")
	var total := 0.0
	for i in rs.size():
		T.near(rs[i].to, rs[(i + 1) % rs.size()].from, 0.001, "%s joins the next" % rs[i].id)
		total += BarnyardSections.length_of(t, rs[i])
	T.near(total, t.path.length, 0.5, "the sections add up to the lap")
	T.eq(BarnyardSections.at(t, t.off(&"rampTop", 0.0)), &"barn", "the ramp is in the barn")
	T.eq(BarnyardSections.at(t, 1.0), &"green", "the start is on the green")

func test_every_section_dressed() -> void:
	var t := _dressed(Quality.HIGH)
	var n := _per_section(t)
	for o in BarnyardSections.ORDER:
		T.ok(n[o[0]] >= 15, "%s has 15+ props on HIGH (%d)" % [o[0], n[o[0]]])
	var none: int = n.get(&"", 0)
	T.eq(none, 0, "every prop knows its section")

func test_low_lighter() -> void:
	var hi := _per_section(_dressed(Quality.HIGH))
	var lo := _per_section(_dressed(Quality.LOW))
	for o in BarnyardSections.ORDER:
		var id: StringName = o[0]
		T.ok(lo[id] >= 5 and lo[id] <= hi[id] * 0.5, "%s LOW %d vs HIGH %d" % [id, lo[id], hi[id]])

func test_no_empty_stretch() -> void:
	var t := _dressed(Quality.HIGH)
	var spots: Array[Vector3] = []
	for p: Node3D in _props(t):
		spots.append(p.global_position)
	var empty: Array[String] = []
	var d := 0.0
	while d < t.path.length:
		var c := t.path.point_at(d)
		var near := false
		for s in spots:
			if Vector2(s.x - c.x, s.z - c.z).length() < 25.0:
				near = true
				break
		if not near:
			empty.append("%.0f m (%s)" % [d, BarnyardSections.at(t, d)])
		d += 10.0
	T.eq(empty.size(), 0, "a prop within 25 m all round the lap: %s" % str(empty))

func test_farm_models_load() -> void:
	for n in FARM:
		T.ok(Models.exists(n), "%s.glb exists" % n)
		var m := Models.make(n)
		T.ok(m != null and m.find_children("*", "MeshInstance3D", true, false).size() > 0, "%s has meshes" % n)
		if m != null:
			m.free()
	var wm := Models.make("windmill")
	T.ok(wm.find_child("blades", true, false) != null, "windmill has turning blades")
	wm.free()
	var fm := Models.make("farmer")
	T.ok(fm.find_child("arm_r", true, false) != null, "farmer has an arm to shake")
	fm.free()

func test_scenery_not_on_road() -> void:
	var t := _dressed()
	await H.steps(tree, 2)
	var props := _props(t)
	T.ok(props.size() >= 150, "plenty of scenery: %d props" % props.size())
	var bad: Array[String] = []
	for p: Node3D in props:
		var r: float = p.get_meta(&"radius")
		var pr := t.path.project(p.global_position)
		var clear: float = absf(pr.lateral) - pr.width * 0.5 - r
		if clear < 0.5 and absf(p.global_position.y - pr.y) < 4.0:
			bad.append("%s at %.0f m lateral %.1f" % [p.name, pr.dist, pr.lateral])
		for s in t.shortcuts():
			var pts: PackedVector3Array = s.points
			for i in pts.size() - 1:
				var q := Geometry3D.get_closest_point_to_segment(p.global_position, pts[i], pts[i + 1])
				var w: float = s.get("approach_width", s.width)
				if Vector2(q.x - p.global_position.x, q.z - p.global_position.z).length() < w * 0.5 + r + 0.3:
					bad.append("%s on shortcut %s" % [p.name, s.name])
					break
	T.eq(bad.size(), 0, "no prop on the road or a shortcut: %s" % str(bad.slice(0, 6)))

func test_terrain_under_road() -> void:
	var t := _dressed()
	var bad: Array[String] = []
	var d := 0.0
	while d < t.path.length:
		if not t.is_elevated(d):
			var p := t.path.point_at(d)
			var y := TerrainBuilder.height_at(t.terrain, p.x, p.z)
			if y > p.y + 0.02:
				bad.append("%s centre +%.2f" % [load("res://tests/test_ai.gd")._near_mark(t, d), y - p.y])
			for side: float in [-1.0, 1.0]:
				var e := p + t.path.right_at(d) * side * t.path.width_at(d) * 0.5
				var ye := TerrainBuilder.height_at(t.terrain, e.x, e.z)
				if ye > p.y + 0.02 or ye < p.y - 1.5:
					bad.append("%s edge %+d %+.2f" % [load("res://tests/test_ai.gd")._near_mark(t, d), side, ye - p.y])
		d += 3.0
	T.eq(bad.size(), 0, "terrain below the road and no more than 1.5 m below its edges: %s" % str(bad))

func test_scenery_has_light_and_sky() -> void:
	var t := _dressed()
	var env := t.scenery.find_children("*", "WorldEnvironment", true, false)
	T.eq(env.size(), 1, "one sky/fog environment")
	var sun := t.scenery.find_children("*", "DirectionalLight3D", true, false)
	T.eq(sun.size(), 1, "one sun")
	if sun.size() == 1:
		var s: DirectionalLight3D = sun[0]
		T.ok(s.shadow_enabled, "long shadows")
		# the light shines along its -Z, so the sun is up its +Z
		var elev := rad_to_deg(asin(clampf(s.global_transform.basis.z.y, -1.0, 1.0)))
		T.ok(elev > 10.0 and elev < 35.0, "late-afternoon sun, low: %f°" % elev)

func test_farm_life_moves() -> void:
	var t := _dressed()
	var life := t.scenery.find_child("Life", false, false)
	T.ok(life != null and life.get_child_count() >= 6, "dog, crows, farmer, cat, hens, ducks, windmill…")
	var blades := t.scenery.find_child("blades", true, false) as Node3D
	T.ok(blades != null, "windmill blades in the scene")
	if blades != null:
		var b0 := blades.basis
		await H.steps(tree, 30)
		await tree.process_frame
		T.ok(not blades.basis.is_equal_approx(b0), "windmill turns")

## Static props, fences and the barn are merged into a few meshes per area; props keep their
## metadata and colliders, and animated ones (mill wheel, grazing animals) keep their own meshes.
func test_static_scenery_batched() -> void:
	var t := _dressed(Quality.HIGH)
	var b := t.scenery.get_node_or_null("Batched")
	T.ok(b != null and int(b.get_meta(&"batches", 0)) > 0, "a Batched node with merged meshes")
	var loose := 0
	var tris := 0
	for p: Node in _props(t):
		var animated := p.find_children("*", "Node", true, false).any(func(n: Node) -> bool: return n is FarmLife.Spin or n is FarmLife.Graze)
		if not animated:
			loose += p.find_children("*", "MeshInstance3D", true, false).filter(func(m: MeshInstance3D) -> bool: return m.get_child_count() == 0).size()
	T.eq(loose, 0, "no childless meshes left on static props")
	T.ok(_props(t).size() >= 150, "props stay as nodes")
	T.ok(_props(t).filter(func(p: Node) -> bool: return p.find_children("*", "StaticBody3D", true, false).size() > 0).size() > 10, "colliders kept")
	for mi: MeshInstance3D in b.get_children():
		tris += mi.mesh.get_faces().size() / 3
	T.ok(tris > 10000, "merged meshes carry the geometry: %d triangles" % tris)
	t.queue_free()
	await tree.process_frame
