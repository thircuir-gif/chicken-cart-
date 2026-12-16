class_name Track
extends Node3D
## A race track: the path, its road, marks, the starting grid and helpers for respawning and AI.

var path: TrackPath
var marks := {}            # name -> distance along the lap (m)
var laps := 3
var road: Node3D
var elements: Node3D
var race: Node = null          # RaceManager while racing
var wall_ranges: Array = []    # [from, to, side]

func _init() -> void:
	elements = Node3D.new()
	elements.name = "Elements"
	add_child(elements)

func init_path(p: TrackPath, road_opts := {}) -> void:
	path = p
	wall_ranges = road_opts.get("walls", [])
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
		if e.has_method("hazard_list"):
			out.append_array(e.hazard_list())
		if e.has_method("hazard_info"):
			var h: Variant = e.hazard_info()
			if h != null:
				out.append(h)
	return out

## Shortcuts: {from_dist, to_dist, open_from_lap, points: PackedVector3Array}
func shortcuts() -> Array[Dictionary]:
	return []

## Whether a kart on `lap` may take shortcut `s` now.
func shortcut_is_open(s: Dictionary, lap: int) -> bool:
	return lap >= int(s.get("open_from_lap", 1))

## Called by the race when the leader starts a lap (events, gates).
func on_leader_lap(_lap: int, _race: Node) -> void:
	pass

func has_walls(dist: float) -> bool:
	return RoadBuilder.wall_side({walls = wall_ranges}, fposmod(dist, path.length), path.length) != 99

func find_element(n: StringName) -> Node3D:
	for e in elements.get_children():
		if e.name == String(n):
			return e
	return null

func add_element(e: Node3D, n: StringName) -> Node3D:
	e.name = String(n)
	if "track" in e:
		e.set("track", self)
	elements.add_child(e)
	return e

## Called by RaceManager.setup.
func on_race_start(r: Node) -> void:
	race = r

## Seed boxes and kernels: {boxes: Array[Vector3], kernels: Array[Vector3]}
func item_spots() -> Dictionary:
	return {boxes = [], kernels = []}

func _physics_process(dt: float) -> void:
	if race == null:
		return
	for e in elements.get_children():
		if e.has_method("race_step"):
			e.race_step(dt, race)
