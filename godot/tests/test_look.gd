extends RefCounted
## Quality amounts, the clay shader and its detail textures.

var stage: Node3D
var tree: SceneTree

func test_quality_tables() -> void:
	for q in 3:
		T.near(Quality.grass_density(q), [0.25, 0.5, 1.0][q], 0.001, "grass density %d" % q)
		T.near(Quality.grass_range(q), [25.0, 45.0, 70.0][q], 0.001, "grass range %d" % q)
		T.eq(Quality.crowd(q), [8, 20, 40][q], "crowd %d" % q)
		T.eq(Quality.texture_size(q), [256, 512, 512][q], "texture size %d" % q)
		T.eq(Quality.haze(q), q >= 1, "haze %d" % q)
		T.eq(Quality.beams(q), q == 2, "beams %d" % q)
		T.eq(Quality.props(q), q, "props %d" % q)

func test_kind_of() -> void:
	T.eq(ClayLook.kind_of("wood_plank"), ClayLook.Kind.WOOD, "wood")
	T.eq(ClayLook.kind_of("metal_tin"), ClayLook.Kind.METAL, "metal")
	T.eq(ClayLook.kind_of("red"), ClayLook.Kind.CLAY, "plain clay")
	T.eq(ClayLook.kind_of("cloth_shirt"), ClayLook.Kind.CLOTH, "cloth")
	T.eq(ClayLook.kind_of("straw_roof.001"), ClayLook.Kind.STRAW, "straw with a suffix")

func test_clay_material_is_shader() -> void:
	var m := ClayLook.clay_of(null)
	T.ok(m is ShaderMaterial, "shader material")
	T.ok(m.get_shader_parameter("detail") != null, "has detail texture")
	var t := ClayLook.tint(m, Color.RED)
	T.ok(t != m, "tint makes a copy")
	T.eq(t.get_shader_parameter("albedo"), Color.RED, "tinted")

func test_detail_texture_size() -> void:
	T.eq(ClayLook.detail(ClayLook.Kind.WOOD, 0).get_width(), 256, "low is 256")
	T.eq(ClayLook.detail(ClayLook.Kind.WOOD, 2).get_width(), 512, "high is 512")

func test_menu_stage_builds_with_clay_shader() -> void:
	var holder := Control.new()
	tree.root.add_child(holder)
	var ms := MenuStage.new()
	holder.add_child(ms)
	await H.steps(tree, 2)
	var found := false
	for mi: MeshInstance3D in ms.find_children("*", "MeshInstance3D", true, false):
		var mat := mi.get_active_material(0)
		if mi.material_override is ShaderMaterial or mat is ShaderMaterial:
			found = true
			break
	T.ok(found, "menu stage uses the clay shader")
	holder.queue_free()
