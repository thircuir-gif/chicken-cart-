class_name Models
extends RefCounted
## Loads the Blender-made farm models (res://assets/models/farm2/ first, then farm/) with the clay finish.

const DIR := "res://assets/models/farm/%s.glb"
const DIR2 := "res://assets/models/farm2/%s.glb"
static var _scenes := {}

static func exists(n: String) -> bool:
	return _path(n) != ""

## The model's file: the richer farm2 set first, then the original farm set.
static func _path(n: String) -> String:
	if ResourceLoader.exists(DIR2 % n):
		return DIR2 % n
	if ResourceLoader.exists(DIR % n):
		return DIR % n
	return ""

## A new instance of model `n` with the clay look, or null if there is no such model.
static func make(n: String) -> Node3D:
	if not _scenes.has(n):
		_scenes[n] = load(_path(n)) if exists(n) else null
	var ps: PackedScene = _scenes[n]
	if ps == null:
		return null
	var inst: Node3D = ps.instantiate()
	inst.name = n
	ClayLook.apply(inst)
	return inst

## Model `n`, or a placeholder box when it is missing (keeps the game running without the art).
static func make_or_box(n: String, size: Vector3, color: Color) -> Node3D:
	var m := make(n)
	if m != null:
		return m
	return TrackElement.box_mesh(size, color)
