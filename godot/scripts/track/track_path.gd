class_name TrackPath
extends RefCounted
## Centreline maths for a closed track: Catmull-Rom samples every ~0.5 m, distance along,
## lateral offset (+ = right of the driving direction), width and height.

const SAMPLE := 0.5
const CELL := 8.0

var length := 0.0
var n := 0
var pos := PackedVector3Array()   # sample positions
var tan := PackedVector3Array()   # unit tangents (3D)
var wid := PackedFloat32Array()
var s := PackedFloat32Array()     # distance at each sample; s[n] = length
var _grid := {}                   # Vector2i -> PackedInt32Array of sample indices

static func _cr(p0: Vector3, p1: Vector3, p2: Vector3, p3: Vector3, u: float) -> Vector3:
	var u2 := u * u
	var u3 := u2 * u
	return 0.5 * (2.0 * p1 + (-p0 + p2) * u + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * u2 + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * u3)

func _init(points: PackedVector3Array, widths: PackedFloat32Array) -> void:
	var m := points.size()
	for i in m:
		var p0 := points[(i - 1 + m) % m]
		var p1 := points[i]
		var p2 := points[(i + 1) % m]
		var p3 := points[(i + 2) % m]
		var k := maxi(2, ceili(p1.distance_to(p2) / SAMPLE))
		var w1 := widths[i]
		var w2 := widths[(i + 1) % m]
		for j in k:
			var u := float(j) / k
			pos.append(_cr(p0, p1, p2, p3, u))
			wid.append(lerpf(w1, w2, u))
	n = pos.size()
	s.resize(n + 1)
	s[0] = 0.0
	for i in n:
		s[i + 1] = s[i] + pos[i].distance_to(pos[(i + 1) % n])
	length = s[n]
	tan.resize(n)
	for i in n:
		tan[i] = (pos[(i + 1) % n] - pos[(i - 1 + n) % n]).normalized()
	for i in n:
		var c := _cell(pos[i])
		if not _grid.has(c):
			_grid[c] = PackedInt32Array()
		_grid[c].append(i)

func _cell(p: Vector3) -> Vector2i:
	return Vector2i(floori(p.x / CELL), floori(p.z / CELL))

func _index_at(dist: float) -> Array:
	var d := fposmod(dist, length)
	var lo := 0
	var hi := n
	while hi - lo > 1:
		var mid := (lo + hi) >> 1
		if s[mid] <= d:
			lo = mid
		else:
			hi = mid
	var seg := s[lo + 1] - s[lo]
	return [lo, (d - s[lo]) / seg if seg > 0.0 else 0.0]

func point_at(dist: float, lateral := 0.0) -> Vector3:
	var a := _index_at(dist)
	var i: int = a[0]
	var p := pos[i].lerp(pos[(i + 1) % n], a[1])
	return p + right_at(dist) * lateral

func tangent_at(dist: float) -> Vector3:
	var a := _index_at(dist)
	var i: int = a[0]
	return tan[i].lerp(tan[(i + 1) % n], a[1]).normalized()

## Horizontal unit vector to the right of the driving direction.
func right_at(dist: float) -> Vector3:
	var t := tangent_at(dist)
	return Vector3(-t.z, 0.0, t.x).normalized()

func width_at(dist: float) -> float:
	var a := _index_at(dist)
	var i: int = a[0]
	return lerpf(wid[i], wid[(i + 1) % n], a[1])

func _nearest(p: Vector3, hint_dist: float) -> int:
	var best := -1
	var bd := INF
	var c := _cell(p)
	for r in 3:
		for dx in range(-r, r + 1):
			for dz in range(-r, r + 1):
				if maxi(absi(dx), absi(dz)) != r:
					continue
				var key := Vector2i(c.x + dx, c.y + dz)
				if not _grid.has(key):
					continue
				for i in _grid[key]:
					var q := pos[i]
					var dy := p.y - q.y
					var d := (p.x - q.x) * (p.x - q.x) + (p.z - q.z) * (p.z - q.z) + dy * dy * 4.0
					if hint_dist >= 0.0:
						var ds := absf(fposmod(s[i] - hint_dist + length * 0.5, length) - length * 0.5)
						if ds > 60.0:
							d += 1e4
					if d < bd:
						bd = d
						best = i
		if best >= 0 and r >= 1:
			break
	if best < 0:
		for i in n:
			var q := pos[i]
			var dy := p.y - q.y
			var d := (p.x - q.x) * (p.x - q.x) + (p.z - q.z) * (p.z - q.z) + dy * dy * 4.0
			if d < bd:
				bd = d
				best = i
	return best

## {t: 0..1, dist: metres along, lateral: + right, on_road, width, y: road height there}
func project(p: Vector3, hint_dist := -1.0) -> Dictionary:
	var h := _nearest(p, hint_dist)
	var best := {}
	var bestd := INF
	for a in [(h - 1 + n) % n, h]:
		var b: int = (a + 1) % n
		var e := pos[b] - pos[a]
		var ex := e.x
		var ez := e.z
		var l2 := ex * ex + ez * ez
		if l2 <= 0.0:
			l2 = 1.0
		var u := clampf(((p.x - pos[a].x) * ex + (p.z - pos[a].z) * ez) / l2, 0.0, 1.0)
		var c := pos[a].lerp(pos[b], u)
		var d := Vector2(p.x - c.x, p.z - c.z).length()
		if d < bestd:
			bestd = d
			var t3 := tan[a].lerp(tan[b], u)
			var right := Vector3(-t3.z, 0.0, t3.x).normalized()
			var dist := fposmod(s[a] + (s[a + 1] - s[a]) * u, length)
			var w := lerpf(wid[a], wid[b], u)
			var lat := (p.x - c.x) * right.x + (p.z - c.z) * right.z
			best = {t = dist / length, dist = dist, lateral = lat, on_road = absf(lat) <= w * 0.5, width = w, y = c.y}
	return best
