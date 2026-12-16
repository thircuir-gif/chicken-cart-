class_name BlobShadow
extends RefCounted
## A soft dark disc on the ground under a prop or kart, standing in for real shadows on LOW.

static var _mat: StandardMaterial3D

static func attach(node: Node3D, radius: float) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.name = "BlobShadow"
	var pm := PlaneMesh.new()
	pm.size = Vector2(radius, radius) * 2.2
	mi.mesh = pm
	mi.material_override = material()
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.position = Vector3(0.0, 0.04, 0.0)
	mi.visibility_range_end = 60.0
	node.add_child(mi)
	node.set_meta(&"blob_shadow", true)
	return mi

static func material() -> StandardMaterial3D:
	if _mat == null:
		var g := Gradient.new()
		g.set_color(0, Color(0, 0, 0, 0.5))
		g.set_color(1, Color(0, 0, 0, 0.0))
		var tex := GradientTexture2D.new()
		tex.gradient = g
		tex.fill = GradientTexture2D.FILL_RADIAL
		tex.fill_from = Vector2(0.5, 0.5)
		tex.fill_to = Vector2(1.0, 0.5)
		tex.width = 64
		tex.height = 64
		_mat = StandardMaterial3D.new()
		_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		_mat.albedo_texture = tex
		_mat.albedo_color = Color(0.2, 0.16, 0.1, 1.0)
		_mat.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	return _mat
