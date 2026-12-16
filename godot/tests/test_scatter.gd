extends RefCounted
## Clay grass, flowers and crops scattered with MultiMesh: amounts follow Quality, never on the road,
## the shortcuts or in the barn, nothing tall right beside the road, and nothing solid.

var stage: Node3D
var tree: SceneTree

static var _t: Barnyard

func _barnyard() -> Barnyard:
	if _t == null or not is_instance_valid(_t):
		_t = Barnyard.new()
	if _t.get_parent() == null:
		stage.add_child(_t)
	return _t

func _rules() -> Array[Dictionary]:
	return [
		{mesh = GrassMesh.clump(5, 0.35, 1), per_m2 = 0.05, scale = Vector2(0.8, 1.3), min_road = 1.5},
		{mesh = "corn_plant", per_m2 = 0.02, scale = Vector2(1.6, 2.2), min_road = 1.5},
	]

func _whole(t: Barnyard) -> AABB:
	var g: Array = t.terrain.get_meta(&"grid")
	var lo: Vector2 = g[0]
	var cell: float = g[1]
	return AABB(Vector3(lo.x, -10.0, lo.y), Vector3((int(g[2]) - 1) * cell, 40.0, (int(g[3]) - 1) * cell))

func _build(t: Barnyard, q := Quality.HIGH) -> Node3D:
	var s := Scatter.build(_whole(t), _rules(), BarnyardScenery.scatter_keep(t), func(x: float, z: float) -> float:
		return TerrainBuilder.height_at(t.terrain, x, z), q, {edge = Scatter.road_edge(t.path, BarnyardScenery.road_approx(t))})
	stage.add_child(s)
	return s

## Every instance as [origin, height].
func _instances(s: Node3D) -> Array:
	var out := []
	for it in Scatter.instances(s):
		var xf: Transform3D = it[0]
		out.append([xf.origin, (it[1] as Mesh).get_aabb().end.y * xf.basis.get_scale().y])
	return out

func test_density_scales() -> void:
	var area := AABB(Vector3(-500, -10, -500), Vector3(40, 20, 40))
	var keep := func(_p: Vector3) -> bool: return true
	var flat := func(_x: float, _z: float) -> float: return 0.0
	var rules: Array[Dictionary] = [{mesh = GrassMesh.clump(5, 0.35, 1), per_m2 = 1.0, scale = Vector2.ONE}]
	var hi: int = Scatter.build(area, rules, keep, flat, Quality.HIGH).get_meta(&"count")
	var lo: int = Scatter.build(area, rules, keep, flat, Quality.LOW).get_meta(&"count")
	T.near(float(lo) / hi, 0.25, 0.25 * 0.15, "LOW about a quarter of HIGH (%d / %d)" % [lo, hi])

func test_scatter_not_on_road() -> void:
	var t := _barnyard()
	var s := _build(t)
	var bad := 0
	var all := _instances(s)
	for it in all:
		var pr := t.path.project(it[0])
		if absf(pr.lateral) < pr.width * 0.5 + 1.5:
			bad += 1
	T.ok(all.size() > 500, "plenty scattered (%d)" % all.size())
	T.eq(bad, 0, "none on the road or within 1.5 m of it")

func test_scatter_avoids_shortcuts_and_barn() -> void:
	var t := _barnyard()
	var s := _build(t)
	var in_short := 0
	var in_barn := 0
	for it in _instances(s):
		var p: Vector3 = it[0]
		for sc in t.shortcuts():
			var pts: PackedVector3Array = sc.points
			var w: float = sc.get("approach_width", sc.width)
			for i in pts.size() - 1:
				var q := Geometry3D.get_closest_point_to_segment(p, pts[i], pts[i + 1])
				if Vector2(q.x - p.x, q.z - p.z).length() < w * 0.5:
					in_short += 1
		if BarnyardScenery.in_barn(t, p, 0.0):
			in_barn += 1
	T.eq(in_short, 0, "none on the shortcuts")
	T.eq(in_barn, 0, "none in the barn")

func test_tall_scatter_kept_back() -> void:
	var t := _barnyard()
	var s := _build(t)
	var bad := 0
	var tall := 0
	for it in _instances(s):
		if it[1] <= 0.6:
			continue
		tall += 1
		var pr := t.path.project(it[0])
		if absf(pr.lateral) - pr.width * 0.5 < 6.0:
			bad += 1
	T.ok(tall > 50, "some tall crops (%d)" % tall)
	T.eq(bad, 0, "nothing over 0.6 m within 6 m of the road edge")

func test_scatter_has_no_collision() -> void:
	var t := _barnyard()
	var s := _build(t, Quality.LOW)
	T.eq(s.find_children("*", "CollisionObject3D", true, false).size(), 0, "no colliders")

func test_visibility_range() -> void:
	var t := _barnyard()
	for q in [Quality.LOW, Quality.HIGH]:
		var s := _build(t, q)
		var mmis := s.find_children("*", "MultiMeshInstance3D", true, false)
		var ok := mmis.size() > 0
		for m: MultiMeshInstance3D in mmis:
			ok = ok and m.visibility_range_end == Quality.grass_range(q) and m.cast_shadow == GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		T.ok(ok, "draw distance %d m, no shadows (q %d)" % [Quality.grass_range(q), q])
