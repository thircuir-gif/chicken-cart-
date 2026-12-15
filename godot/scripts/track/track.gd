class_name Track
extends Node3D
## A race track: the path, its road, marks, the starting grid and helpers for respawning and AI.

var path: TrackPath
var marks := {}            # name -> distance along the lap (m)
var laps := 3
var road: Node3D
var elements: Node3D

func _init() -> void:
	elements = Node3D.new()
	elements.name = "Elements"
	add_child(elements)

func init_path(p: TrackPath, road_opts := {}) -> void:
	path = p
	road = RoadBuilder.build(path, road_opts)
	add_child(road)

func init_layout(layout: Dictionary, road_opts := {}) -> void:
	init_path(TrackPath.new(layout.points, layout.widths), road_opts)
	for k in layout.marks:
		marks[k] = path.project(layout.marks[k]).dist

func xf_at(dist: float, lateral := 0.0) -> Transform3D:
	var p := path.point_at(dist, lateral)
	var t := path.tangent_at(dist)
	return Transform3D(Basis.looking_at(Vector3(t.x, 0.0, t.z).normalized()), p)

## Six slots, two per row, behind the line (distance 0).
func grid() -> Array[Transform3D]:
	var out: Array[Transform3D] = []
	var w := path.width_at(0.0)
	for i in 6:
		var row := i / 2
		var side := -1.0 if i % 2 == 0 else 1.0
		out.append(xf_at(path.length - 6.0 - row * 6.0 - (i % 2) * 2.5, side * minf(2.2, w * 0.25)))
	return out

func respawn_xf(dist: float) -> Transform3D:
	return xf_at(dist, racing_offset(dist) * 0.5)

## Lateral offset of the racing line at `dist` (tracks override).
func racing_offset(_dist: float) -> float:
	return 0.0

## Things the AI should steer around: {pos: Vector3, radius: float, moving: bool}
func hazards() -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for e in elements.get_children():
		if e.has_method("hazard_info"):
			var h: Variant = e.hazard_info()
			if h != null:
				out.append(h)
	return out

## Shortcuts: {from_dist, to_dist, open_from_lap, points: PackedVector3Array}
func shortcuts() -> Array[Dictionary]:
	return []

## Called by the race when the leader starts a lap (events, gates).
func on_leader_lap(_lap: int, _race: Node) -> void:
	pass
