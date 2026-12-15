extends RefCounted

var stage: Node3D
var tree: SceneTree

func _square() -> LayoutBuilder:
	var b := LayoutBuilder.new(Vector3.ZERO, 0.0)
	b.width(6.0)
	for i in 4:
		b.straight(20.0)
		if i == 1:
			b.mark(&"half")
		b.right(10.0, 90.0)
	return b

func test_square_closes() -> void:
	var b := _square()
	T.ok(b.closing_error() < 0.01, "closing error %f" % b.closing_error())
	var d := b.build()
	T.ok(d.points.size() > 8, "has points")
	T.eq(d.points.size(), d.widths.size(), "one width per point")

func test_marks_distances() -> void:
	var d := _square().build()
	var path := TrackPath.new(d.points, d.widths)
	var quarter := 20.0 + PI * 10.0 / 2.0
	T.near(path.length, 4.0 * quarter, 0.6, "lap length")
	T.near(path.project(d.marks[&"half"]).dist, 20.0 + quarter, 0.6, "mark distance")

func test_project_centre_and_lateral() -> void:
	var d := _square().build()
	var path := TrackPath.new(d.points, d.widths)
	var c := path.point_at(10.0)
	var r := path.right_at(10.0)
	var pr := path.project(c + r * 2.0)
	T.near(pr.lateral, 2.0, 0.05, "lateral to the right")
	T.ok(pr.on_road, "2 m from centre is on a 6 m road")
	T.ok(not path.project(c - r * 3.5).on_road, "3.5 m left is off the road")
	T.near(pr.dist, 10.0, 0.1, "distance along")
	T.near(path.project(c - r * 2.0).lateral, -2.0, 0.05, "left is negative")

func test_left_turn_goes_left() -> void:
	var b := LayoutBuilder.new(Vector3.ZERO, 0.0)
	b.straight(10.0).left(10.0, 90.0)
	var d := b.build_open()
	var last: Vector3 = d.points[d.points.size() - 1]
	# heading 0 faces +z; left of that is +x
	T.ok(last.x > 9.0, "turned towards +x: %s" % last)

func test_project_picks_level_by_height() -> void:
	var pts := PackedVector3Array([Vector3(-20, 0, 0), Vector3(20, 0, 0), Vector3(32, 2, 18), Vector3(0, 4, 22), Vector3(0, 4, -22), Vector3(-26, 2, -16)])
	var w := PackedFloat32Array([6, 6, 6, 6, 6, 6])
	var path := TrackPath.new(pts, w)
	T.ok(path.project(Vector3(0, 4, 0)).y > 3.0, "upper lane found from above")
	T.ok(path.project(Vector3(0, 0.3, 0)).y < 1.0, "lower lane found from below")

func test_road_has_collision() -> void:
	var d := _square().build()
	var path := TrackPath.new(d.points, d.widths)
	var road := RoadBuilder.build(path, {})
	stage.add_child(road)
	await tree.physics_frame
	await tree.physics_frame
	var p := path.point_at(20.0)
	var q := PhysicsRayQueryParameters3D.create(p + Vector3.UP * 5.0, p + Vector3.DOWN * 5.0)
	var hit := stage.get_world_3d().direct_space_state.intersect_ray(q)
	T.ok(not hit.is_empty(), "ray hits the road")
	if not hit.is_empty():
		T.near(hit.position.y, p.y, 0.05, "road height")
		T.eq(hit.collider.get_meta(&"surface"), &"road", "surface")
	var side := p + path.right_at(20.0) * 6.0
	var hit2 := stage.get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(side + Vector3.UP * 5.0, side + Vector3.DOWN * 5.0))
	T.ok(not hit2.is_empty() and hit2.collider.get_meta(&"surface") == &"grass", "verge is grass")
