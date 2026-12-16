class_name MenuStage
extends SubViewportContainer
## A little 3D world for menus in its own viewport: warm sky, sun, a clay grass patch and chickens
## in karts. `orbit` turns the camera slowly round them; `spin` turns the karts instead.

var viewport: SubViewport
var root: Node3D
var cam: Camera3D
var karts: Array[KartVisual] = []
var orbit := 0.0     # rad/s camera orbit
var sway := 0.0      # rad: the camera swings gently either side instead
var _t := 0.0
var spin := 0.0      # rad/s kart turntable
var cam_dist := 9.0
var cam_height := 3.0
var look_height := 0.8
var _a := 0.0

func _init() -> void:
	stretch = true
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	viewport = SubViewport.new()
	viewport.own_world_3d = true
	viewport.transparent_bg = false
	add_child(viewport)
	root = Node3D.new()
	viewport.add_child(root)
	var env := Environment.new()
	var sky := Sky.new()
	var sm := ProceduralSkyMaterial.new()
	sm.sky_top_color = Color(0.3, 0.52, 0.85)
	sm.sky_horizon_color = Color(0.98, 0.82, 0.6)
	sm.ground_bottom_color = Color(0.35, 0.45, 0.25)
	sm.ground_horizon_color = Color(0.9, 0.8, 0.6)
	sky.sky_material = sm
	env.sky = sky
	env.background_mode = Environment.BG_SKY
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_energy = 0.5
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	var we := WorldEnvironment.new()
	we.environment = env
	root.add_child(we)
	var sun := DirectionalLight3D.new()
	sun.rotation = Vector3(deg_to_rad(-35), deg_to_rad(215), 0)
	sun.light_color = Color(1.0, 0.9, 0.75)
	sun.light_energy = 1.2
	sun.shadow_enabled = true
	root.add_child(sun)
	var ground := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.top_radius = 14.0
	cyl.bottom_radius = 14.5
	cyl.height = 0.6
	ground.mesh = cyl
	var gm := StandardMaterial3D.new()
	gm.albedo_color = Color(0.36, 0.55, 0.24)
	ground.material_override = ClayLook.clay_of(gm)
	ground.position.y = -0.3
	root.add_child(ground)
	cam = Camera3D.new()
	cam.fov = 45.0
	cam.current = true
	root.add_child(cam)

## Adds a chicken in its kart at `pos`, facing `yaw`.
func add_kart(char_id: StringName, weight: StringName, pos: Vector3, yaw: float) -> KartVisual:
	var holder := Node3D.new()
	root.add_child(holder)
	holder.position = pos
	holder.rotation.y = yaw
	var vis := KartVisual.new()
	holder.add_child(vis)
	vis.setup(char_id, weight)
	vis.override_action = &"idle"
	karts.append(vis)
	return vis

func add_prop(model: String, pos: Vector3, yaw := 0.0, scl := 1.0) -> Node3D:
	var n := Models.make(model)
	root.add_child(n)
	n.position = pos
	n.rotation.y = yaw
	n.scale = Vector3.ONE * scl
	return n

func _process(dt: float) -> void:
	_a += orbit * dt
	_t += dt
	var a := _a if sway == 0.0 else sway * sin(_t * 0.2)
	cam.position = Vector3(sin(a) * cam_dist, cam_height, cos(a) * cam_dist)
	cam.look_at(Vector3(0, look_height, 0), Vector3.UP)
	if spin != 0.0:
		for k in karts:
			k.get_parent().rotation.y += spin * dt
