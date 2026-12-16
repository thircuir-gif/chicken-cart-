class_name BarnyardSections
extends RefCounted
## The Barnyard lap in themed sections, in lap order (the green wraps through the start line):
## green, barn, pig pen, orchard, fields, pond, village. (The duck pond lies in the back U-turn
## between the fields and home, so the pond section is there and the orchard before the jump.)

const ORDER := [
	[&"green", &"farmhouseEnd", &"barnIn"],
	[&"barn", &"barnIn", &"hayEnd"],
	[&"pigpen", &"hayEnd", &"penEnd"],
	[&"orchard", &"penEnd", &"jump"],
	[&"fields", &"jump", &"fieldEnd"],
	[&"pond", &"fieldEnd", &"home"],
	[&"village", &"home", &"farmhouseEnd"],
]

## {id, from, to} in lap order (metres along the path; `to` < `from` where a section wraps).
static func ranges(t: Barnyard) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for o in ORDER:
		out.append({id = o[0], from = float(t.marks[o[1]]), to = float(t.marks[o[2]])})
	return out

## Length of a section in metres.
static func length_of(t: Barnyard, r: Dictionary) -> float:
	return fposmod(r.to - r.from, t.path.length)

static func at(t: Barnyard, dist: float) -> StringName:
	var d := fposmod(dist, t.path.length)
	for r in ranges(t):
		var a: float = r.from
		var b: float = r.to
		if (d >= a and d < b) if a <= b else (d >= a or d < b):
			return r.id
	return &"green"

static func range_of(t: Barnyard, id: StringName) -> Dictionary:
	for r in ranges(t):
		if r.id == id:
			return r
	return {}

## A fast section lookup for any ground point: the section of the nearest road, on a 10 m grid.
static func zone_grid(t: Barnyard, cell := 10.0) -> Callable:
	var g: Array = t.terrain.get_meta(&"grid")
	var lo: Vector2 = g[0]
	var size := Vector2((int(g[2]) - 1) * float(g[1]), (int(g[3]) - 1) * float(g[1]))
	var W := int(ceil(size.x / cell)) + 1
	var D := int(ceil(size.y / cell)) + 1
	var ids: Array[StringName] = []
	ids.resize(W * D)
	for z in D:
		for x in W:
			var p := Vector3(lo.x + x * cell, 0.0, lo.y + z * cell)
			p.y = TerrainBuilder.height_at(t.terrain, p.x, p.z)
			ids[z * W + x] = at(t, t.path.project(p).dist)
	return func(p: Vector3) -> StringName:
		var x := clampi(roundi((p.x - lo.x) / cell), 0, W - 1)
		var z := clampi(roundi((p.z - lo.y) / cell), 0, D - 1)
		return ids[z * W + x]
