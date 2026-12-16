extends RefCounted
## The Blender-made chickens and karts load with the nodes and animations the game uses.

var stage: Node3D
var tree: SceneTree

const CHICKENS := [&"henrietta", &"rooster", &"fluffy", &"speckles", &"fred", &"duchess"]
const ACTIONS := [&"idle", &"boost", &"spin", &"celebrate", &"sulk", &"steer_l", &"steer_r"]
const KARTS := [&"light", &"medium", &"heavy"]

func _find(root: Node, n: String) -> Node:
	if root.name == n:
		return root
	return root.find_child(n, true, false)

func test_all_chickens_load_with_actions() -> void:
	for id in CHICKENS:
		var path := "res://assets/models/chickens/%s.glb" % id
		T.ok(ResourceLoader.exists(path), "%s exists" % path)
		if not ResourceLoader.exists(path):
			continue
		var scene: PackedScene = load(path)
		var inst := scene.instantiate()
		stage.add_child(inst)
		T.ok(_find(inst, "Chicken") != null, "%s has a Chicken node" % id)
		var ap := inst.find_child("AnimationPlayer", true, false) as AnimationPlayer
		T.ok(ap != null, "%s has an AnimationPlayer" % id)
		if ap != null:
			for a in ACTIONS:
				T.ok(ap.has_animation(a), "%s has action %s" % [id, a])
		var meshes := inst.find_children("*", "MeshInstance3D", true, false)
		T.ok(meshes.size() > 0, "%s has meshes" % id)
		var aabb := AABB()
		for m: MeshInstance3D in meshes:
			aabb = aabb.merge(m.global_transform * m.get_aabb()) if aabb.size != Vector3.ZERO else m.global_transform * m.get_aabb()
		T.ok(aabb.size.y > 0.6 and aabb.size.y < 1.6, "%s about a metre tall: %s" % [id, aabb.size])
		inst.queue_free()

func test_karts_have_wheels_and_seat() -> void:
	for kind in KARTS:
		var path := "res://assets/models/karts/%s.glb" % kind
		T.ok(ResourceLoader.exists(path), "%s exists" % path)
		if not ResourceLoader.exists(path):
			continue
		var inst: Node3D = (load(path) as PackedScene).instantiate()
		stage.add_child(inst)
		for w in ["wheel_fl", "wheel_fr", "wheel_rl", "wheel_rr"]:
			var n := _find(inst, w) as Node3D
			T.ok(n != null, "%s has %s" % [kind, w])
			if n != null:
				T.ok(n.global_position.y > 0.15 and n.global_position.y < 0.6, "%s %s at axle height %f" % [kind, w, n.global_position.y])
		var seat := _find(inst, "Seat") as Node3D
		T.ok(seat != null, "%s has a Seat" % kind)
		var fl := _find(inst, "wheel_fl") as Node3D
		var rl := _find(inst, "wheel_rl") as Node3D
		if fl != null and rl != null:
			T.ok(fl.global_position.z < rl.global_position.z, "%s front wheels toward -Z" % kind)
		T.ok(_find(inst, "Paint") != null or _has_paint_material(inst), "%s has a Paint material to recolour" % kind)
		inst.queue_free()

func _has_paint_material(root: Node) -> bool:
	for m: MeshInstance3D in root.find_children("*", "MeshInstance3D", true, false):
		for i in m.mesh.get_surface_count():
			var mat := m.mesh.surface_get_material(i)
			if mat != null and mat.resource_name == "Paint":
				return true
	return false

func test_kart_visual_recolours_spins_and_animates() -> void:
	var path := H.oval()
	H.add_road(stage, path)
	var k := H.spawn_kart(stage, path, 0.0)
	var vis := KartVisual.new()
	k.body.add_child(vis)
	vis.setup(&"rooster", &"heavy")
	T.ok(vis.chicken != null and vis.kart_model != null, "kart and chicken built")
	T.ok(vis.paint_color().is_equal_approx(KartVisual.PAINT[&"rooster"]), "paint recoloured: %s" % vis.paint_color())
	T.ok(vis.chicken.global_position.distance_to(vis.seat.global_position) < 0.05, "chicken sits on the seat")
	var fl: Node3D = vis.wheels[&"wheel_fl"]
	var b0 := fl.basis
	k.input.throttle = 1.0
	await H.steps(tree, 40)
	T.ok(not fl.basis.is_equal_approx(b0), "wheels turn when driving")
	T.eq(vis.current_action(), &"idle", "idle while driving straight")
	k.input.steer = -1.0
	await H.steps(tree, 10)
	T.eq(vis.current_action(), &"steer_l", "leans left when steering left")
	k.input.steer = 0.0
	k.boost(1.0)
	await H.steps(tree, 3)
	T.eq(vis.current_action(), &"boost", "flaps when boosting")
	await H.steps(tree, 60)  # past the spawn grace
	T.ok(k.hit(&"spin"), "spin hit lands")
	await H.steps(tree, 3)
	T.eq(vis.current_action(), &"spin", "panics when spun out")
	vis.override_action = &"celebrate"
	await H.steps(tree, 2)
	T.eq(vis.current_action(), &"celebrate", "race can make it celebrate")
	for m: MeshInstance3D in vis.find_children("*", "MeshInstance3D", true, false):
		var mat := m.get_active_material(0) as StandardMaterial3D
		T.ok(mat != null and mat.normal_enabled and mat.uv1_triplanar, "%s has the clay normal map" % m.name)
		break
