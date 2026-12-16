class_name TrackElement
extends Node3D
## Base for things on and around the track. Subclasses override race_step / hazard_info.

var track: Track
var _cool := {}   # racer id -> seconds until it can be affected again

func race_step(_dt: float, _race: Node) -> void:
	pass

func hazard_info() -> Variant:
	return null

func cooled(r: Racer, dt: float, again := 1.0) -> bool:
	var c: float = _cool.get(r.id, 0.0) - dt
	_cool[r.id] = c
	if c > 0.0:
		return false
	_cool[r.id] = again
	return true

func tick_cool(dt: float) -> void:
	for k in _cool:
		_cool[k] -= dt

static func box_mesh(size: Vector3, color: Color, y := 0.0) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var m := BoxMesh.new()
	m.size = size
	mi.mesh = m
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mi.material_override = mat
	mi.position.y = y if y != 0.0 else size.y * 0.5
	return mi
