extends SceneTree
## Renders views of the dressed Barnyard for a look check (each view held for 8 frames):
##   xvfb-run -a godot --path godot --rendering-driver opengl3 --write-movie /tmp/shot.png --fixed-fps 30 \
##     --quit-after 64 -s res://scripts/dev/track_shots.gd
## Frame 8k+7 is view k (see SHOTS).

## [mark, metres after it, camera lateral, camera height, camera metres back, look-ahead metres]
const SHOTS := [
	[&"barnIn", -22.0, 3.0, 3.0, 0.0, 30.0],
	[&"barnIn", 18.0, -1.5, 2.4, 0.0, 25.0],
	[&"loftDoor", -10.0, 0.0, 2.2, 0.0, 30.0],
	[&"pen", -10.0, 2.0, 4.0, 0.0, 35.0],
	[&"crossing", -25.0, 1.0, 2.6, 0.0, 30.0],
	[&"field", 5.0, 2.0, 3.5, 0.0, 40.0],
	[&"farmhouse", -20.0, 2.0, 3.0, 0.0, 40.0],
	[&"fieldEnd", 4.0, 0.0, 5.0, 0.0, 45.0],
]
const ROSTER := [[&"henrietta", &"medium"], [&"rooster", &"heavy"], [&"fluffy", &"light"]]

var t: Barnyard
var cam: Camera3D
var frame := 0

func _initialize() -> void:
	pass

func _setup() -> void:
	t = Barnyard.new()
	get_root().add_child(t)
	t.add_scenery()
	cam = Camera3D.new()
	cam.fov = 62.0
	cam.far = 900.0
	get_root().add_child(cam)
	cam.current = true
	for k in SHOTS.size():
		var s: Array = SHOTS[k]
		var d: float = t.off(s[0], s[1])
		for i in 3:
			var vis := KartVisual.new()
			get_root().add_child(vis)
			vis.setup(ROSTER[i][0], ROSTER[i][1])
			var dd := d + 9.0 + i * 4.0
			vis.global_transform = t.xf_at(dd)
			vis.global_position = t.path.point_at(dd, (i - 1) * 2.6)
	_aim(0)

func _aim(k: int) -> void:
	var s: Array = SHOTS[k]
	var d: float = t.off(s[0], s[1])
	var p := t.path.point_at(d, s[2]) + Vector3.UP * float(s[3])
	var look := t.path.point_at(d + float(s[5]), 0.0) + Vector3.UP * 1.0
	cam.look_at_from_position(p, look, Vector3.UP)

func _process(_dt: float) -> bool:
	if t == null:
		_setup()
		return false
	frame += 1
	var k := frame / 8
	if k < SHOTS.size() and frame % 8 == 0:
		_aim(k)
	return false
