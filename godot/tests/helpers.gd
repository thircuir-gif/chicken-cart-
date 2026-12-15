class_name H
extends RefCounted
## Shared fixtures for tests.

## A long oval: 300 m straights, 40 m radius ends, 14 m wide, 30 m grass verges.
static func oval() -> TrackPath:
	var b := LayoutBuilder.new(Vector3.ZERO, 0.0)
	b.width(14.0).straight(300.0).right(40.0, 180.0).straight(300.0).right(40.0, 180.0)
	var d := b.build()
	return TrackPath.new(d.points, d.widths)

static func add_road(stage: Node3D, path: TrackPath, opts := {}) -> Node3D:
	var o := {verge = 30.0}
	o.merge(opts, true)
	var road := RoadBuilder.build(path, o)
	stage.add_child(road)
	return road

static func spawn_kart(stage: Node3D, path: TrackPath, dist: float, lateral := 0.0, weight := &"medium") -> Kart:
	var k: Kart = load("res://scenes/kart.tscn").instantiate()
	k.tuning = KartTuning.preset(weight)
	stage.add_child(k)
	k.respawn(H.xf_at(path, dist, lateral))
	return k

static func xf_at(path: TrackPath, dist: float, lateral := 0.0) -> Transform3D:
	var p := path.point_at(dist, lateral)
	var t := path.tangent_at(dist)
	return Transform3D(Basis.looking_at(Vector3(t.x, 0, t.z).normalized()), p)

static func steps(tree: SceneTree, n: int) -> void:
	for i in n:
		await tree.physics_frame

static func heading_deg(k: Kart) -> float:
	var f := k.forward()
	return rad_to_deg(atan2(f.x, f.z))

## Simple line follower for tests: steers at the centreline point `ahead` metres on (+ lateral offset).
static func follow(k: Kart, path: TrackPath, ahead := 12.0, lateral := 0.0) -> void:
	var pr := path.project(k.global_position)
	var target := path.point_at(pr.dist + ahead, lateral)
	var to := target - k.global_position
	var diff := wrapf(atan2(to.x, to.z) - k.heading, -PI, PI)
	k.input.steer = clampf(-diff * 2.5, -1.0, 1.0)
