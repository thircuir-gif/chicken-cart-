class_name Items
extends RefCounted
## The ten items: odds by race position, and what the computer drivers do with them.

const KINDS: Array[StringName] = [&"pepper", &"triple_pepper", &"egg", &"corn", &"triple_corn", &"bees", &"muck", &"shield", &"fox", &"golden_worm"]
const TRIPLES: Array[StringName] = [&"triple_pepper", &"triple_corn"]

# weights per bucket, in KINDS order
const ODDS := {
	&"front":  [14, 0, 22, 22, 0, 0, 8, 18, 16, 0],
	&"middle": [14, 8, 12, 16, 12, 10, 12, 8, 8, 0],
	&"back":   [8, 18, 4, 6, 18, 18, 8, 2, 0, 18],
}

static func bucket(place: int, count: int) -> StringName:
	var f := float(place - 1) / maxf(1.0, count - 1.0)
	if place <= 2 or f < 0.25:
		return &"front"
	if f >= 0.75:
		return &"back"
	return &"middle"

static func roll(place: int, count: int, rng: RandomNumberGenerator) -> StringName:
	var w: Array = ODDS[bucket(place, count)].duplicate()
	if place < 4:
		w[KINDS.find(&"golden_worm")] = 0
	if place <= 2:
		w[KINDS.find(&"bees")] = 0
	var total := 0
	for x in w:
		total += x
	var pick := rng.randi_range(0, total - 1)
	for i in w.size():
		pick -= w[i]
		if pick < 0:
			return KINDS[i]
	return &"pepper"

static func uses(kind: StringName) -> int:
	return 3 if kind in TRIPLES else 1

## &"forward", &"back" or &"" (wait).
static func ai_choice(r: Racer, race: RaceManager, rng: RandomNumberGenerator) -> StringName:
	var ahead := INF
	var behind := INF
	for o in race.racers:
		if o == r:
			continue
		var gap := o.race_dist - r.race_dist
		if gap > 0.0:
			ahead = minf(ahead, gap)
		else:
			behind = minf(behind, -gap)
	match r.item:
		&"pepper", &"triple_pepper", &"golden_worm":
			return &"forward" if absf(r.kart.input.steer) < 0.4 else &""
		&"shield":
			return &"forward"
		&"bees":
			return &"forward" if r.place > 1 else &""
		&"corn", &"triple_corn", &"muck":
			if ahead < 35.0:
				return &"forward"
			if behind < 15.0:
				return &"back"
			return &"forward" if rng.randf() < 0.1 else &""
		&"egg", &"fox":
			if behind < 25.0 or rng.randf() < 0.15:
				return &"back"
			return &""
	return &""
