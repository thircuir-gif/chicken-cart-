class_name GrassMesh
extends RefCounted
## A clump of chunky clay grass blades: tapered, slightly bent, three segments each (5 triangles).
## Vertex COLOR.g runs 0 at the root to 1 at the tip (the grass shader sways and shades by it).

const SHADER := preload("res://shaders/grass.gdshader")
static var _cache := {}
static var _mat: ShaderMaterial

static func clump(blades: int, height: float, seed: int, radius := 0.14) -> ArrayMesh:
	var key := "%d/%s/%d/%s" % [blades, height, seed, radius]
	if _cache.has(key):
		return _cache[key]
	var rng := RandomNumberGenerator.new()
	rng.seed = seed
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for b in blades:
		var a := rng.randf() * TAU
		var r := sqrt(rng.randf()) * radius
		var base := Vector3(cos(a) * r, 0.0, sin(a) * r)
		var yaw := rng.randf() * TAU
		var side := Vector3(cos(yaw), 0.0, sin(yaw))
		var lean := Vector3(-side.z, 0.0, side.x) * rng.randf_range(0.1, 0.3) + Vector3(base.x, 0, base.z) * (0.8 * 0.14 / radius)
		var h := height * rng.randf_range(0.6, 1.2)
		var w := rng.randf_range(0.05, 0.08)
		var ring: Array[Vector3] = []
		var levels: Array[float] = [0.0, 0.4, 0.75, 1.0]
		for l in levels:
			var c := base + Vector3(0, h * l, 0) + lean * h * l * l
			var half := w * (1.0 - l) * 0.5 + 0.004
			if l < 1.0:
				ring.append(c - side * half)
				ring.append(c + side * half)
			else:
				ring.append(c)
		var g := func(i: int) -> float: return levels[mini(i / 2, 3)]
		# segments 0..2: quads, the last one a triangle to the tip
		var tris := [[0, 1, 2], [1, 3, 2], [2, 3, 4], [3, 5, 4], [4, 5, 6]]
		for t in tris:
			for i in t:
				st.set_color(Color(1.0, g.call(i), 0.0))
				st.set_normal(Vector3(0, 1, 0))
				st.add_vertex(ring[i])
	var m := st.commit()
	m.surface_set_material(0, material())
	_cache[key] = m
	return m

static func material() -> ShaderMaterial:
	if _mat == null:
		_mat = ShaderMaterial.new()
		_mat.shader = SHADER
	return _mat
