class_name AiDriver
extends RefCounted
## Computer driver: follows the racing line, slows for tight bends, drifts long ones,
## avoids karts and hazards, takes shortcuts and uses items.

const LAT_ACCEL := 24.0   # m/s^2 the AI is willing to corner at

var racer: Racer
var track: Track
var skill := 0.8
## Easy CPUs: slower, no catch-up, fewer items, rarely throw back at a human right behind.
var easy := false
var rng: RandomNumberGenerator
var _avoid := 0.0
var _avoid_t := 0.0
var _start_press_at := 0.4
var _item_wait := 0.0
var _shortcut_choice := {}   # shortcut index -> bool for the current lap
var _choice_lap := -1
## Chance of taking each open shortcut this lap; below 0 means from skill (0.3 + 0.6 * skill).
var shortcut_prob := -1.0
var _sc: Dictionary = {}     # the shortcut being driven, empty when on the road
var _sc_i := 0               # index of the shortcut point the kart is at

func _init(r: Racer, t: Track, s: float, random: RandomNumberGenerator) -> void:
	racer = r
	track = t
	skill = clampf(s, 0.0, 1.0)
	rng = random
	_start_press_at = rng.randf_range(0.1, 0.4) if rng.randf() < skill else rng.randf_range(0.6, 1.0)

func _speed_mul(race: RaceManager) -> float:
	if easy:
		return lerpf(0.88, 0.92, skill)
	var m := lerpf(0.94, 1.0, skill)
	var humans := race.human_racers()
	if not humans.is_empty():
		var best := -INF
		for h in humans:
			best = maxf(best, h.race_dist)
		if best - racer.race_dist > 60.0:
			m += 0.03
	return m

func think(dt: float, race: RaceManager) -> void:
	var k := racer.kart
	var inp := k.input
	if race.state == RaceManager.State.COUNTDOWN:
		inp.clear()
		inp.throttle = 1.0 if race.countdown <= _start_press_at else 0.0
		return
	if racer.finished and race.state != RaceManager.State.RACING:
		pass
	k.speed_mul = _speed_mul(race)
	var path := track.path
	var v := maxf(k.speed(), 0.0)
	var d := racer.track_dist
	var look := clampf(7.0 + v * 0.38, 7.0, 20.0)

	# avoidance: karts and hazards just ahead
	_avoid_t -= dt
	if _avoid_t <= 0.0:
		_avoid = 0.0
		var my_lat: float = path.project(k.global_position, d).lateral
		var obstacles: Array = []
		for o in race.racers:
			if o != racer:
				obstacles.append({pos = o.kart.global_position, radius = 1.1})
		obstacles.append_array(track.hazards())
		for o in obstacles:
			var pr := path.project(o.pos, d)
			var ahead := wrapf(pr.dist - d, -path.length * 0.5, path.length * 0.5)
			if ahead > 1.0 and ahead < 9.0 + v * 0.3 and absf(pr.lateral - my_lat) < o.radius + 1.2:
				var w := path.width_at(d) * 0.5 - 1.0
				var go_right: bool = pr.lateral < my_lat if absf(pr.lateral - my_lat) > 0.2 else my_lat < 0.0
				_avoid = clampf((pr.lateral + (o.radius + 1.6) * (1.0 if go_right else -1.0)), -w, w)
				_avoid_t = 0.4
				break
	var lateral: float = track.racing_offset(d + look) if _avoid_t <= 0.0 else _avoid
	var target := path.point_at(d + look, lateral)
	var sc_target: Variant = _shortcut_target(d, look)
	if sc_target != null:
		target = sc_target
	var to := target - k.global_position
	var diff := wrapf(atan2(to.x, to.z) - k.heading, -PI, PI)
	inp.steer = clampf(-diff * 2.4, -1.0, 1.0)

	# speed for the bends ahead
	var bend := 0.0
	var span := clampf(v * 1.2, 15.0, 45.0)
	var t0 := path.tangent_at(d + 4.0)
	var t1 := path.tangent_at(d + 4.0 + span)
	bend = absf(wrapf(atan2(t1.x, t1.z) - atan2(t0.x, t0.z), -PI, PI))
	var radius := span / maxf(bend, 0.01)
	var vmax := sqrt(LAT_ACCEL * radius) * lerpf(0.92, 1.05, skill)
	inp.throttle = 1.0
	inp.brake = 0.0
	if v > vmax + 3.0:
		inp.throttle = 0.0
		inp.brake = clampf((v - vmax) / 8.0, 0.2, 1.0)
	elif v > vmax:
		inp.throttle = 0.3

	# drift through long bends
	var long_bend := bend > deg_to_rad(45.0) and v > 18.0 and absf(inp.steer) > 0.35
	if k.is_drifting():
		# let go as soon as the line wants us to straighten up or turn the other way
		inp.drift = bend > deg_to_rad(20.0) and v > 12.0 and inp.steer * k.drift_direction() > 0.25
	else:
		inp.drift = long_bend and rng.randf() < skill * 0.1

	if not _sc.is_empty():
		inp.drift = false
		var vin := _shortcut_entry_speed()
		if vin < 30.0:
			# not lined up yet: brake for the turn-in (in time), and hold the speed until straight
			var to0 := k.global_position.distance_to(_sc.points[0])
			if _sc_i > 0 or to0 < (v * v - vin * vin) / 30.0 + 6.0:
				inp.throttle = 0.0 if v > vin else 0.6
				inp.brake = clampf((v - vin) / 8.0, 0.2, 1.0) if v > vin + 1.0 else 0.0
		else:
			# shortcuts are straight: no bend braking, just keep it steady on the narrow ones
			inp.brake = 0.0
			inp.throttle = 0.0 if (_sc.width < 4.0 and v > 26.0) else 1.0

	# stuck against something: commit to backing off for a moment, wheels turned the other way
	if _reverse_t <= 0.0 and racer.stuck_time > 1.0:
		_reverse_t = 1.2
	if _reverse_t > 0.0:
		_reverse_t -= dt
		inp.throttle = 0.0
		inp.brake = 1.0
		inp.drift = false
		inp.steer = -signf(inp.steer) if absf(inp.steer) > 0.05 else 1.0

	_use_items(dt, race)

var _reverse_t := 0.0

func _wants(i: int) -> bool:
	if racer.lap != _choice_lap:
		_choice_lap = racer.lap
		_shortcut_choice.clear()
	if not _shortcut_choice.has(i):
		var p := shortcut_prob if shortcut_prob >= 0.0 else 0.3 + 0.6 * skill
		_shortcut_choice[i] = rng.randf() < p
	return _shortcut_choice[i]

## The point to aim at while on (or turning into) a shortcut, or null to follow the road.
## A shortcut is chosen early enough to brake for the turn-in; the road is followed until close to it.
func _shortcut_target(d: float, look: float) -> Variant:
	var path := track.path
	var pos := racer.kart.global_position
	var v := maxf(racer.kart.speed(), 0.0)
	if _sc.is_empty():
		var list := track.shortcuts()
		for i in list.size():
			var s: Dictionary = list[i]
			var ahead := wrapf(s.from_dist - d, -path.length * 0.5, path.length * 0.5)
			if ahead > 0.0 and ahead < look + v * 1.2 and track.shortcut_is_open(s, racer.lap) and _wants(i):
				_sc = s
				_sc_i = 0
				break
		if _sc.is_empty():
			return null
	var pts: PackedVector3Array = _sc.points
	if _sc_i == 0:
		var ahead0 := wrapf(_sc.from_dist - d, -path.length * 0.5, path.length * 0.5)
		if ahead0 < -8.0 or not track.shortcut_is_open(_sc, racer.lap):
			_sc = {}
			return null
		if ahead0 > look * 0.6:
			return null
	while _sc_i < pts.size() - 1 and pos.distance_to(pts[_sc_i + 1]) <= pos.distance_to(pts[_sc_i]) + 0.5:
		_sc_i += 1
	var last := pts.size() - 1
	if _sc_i >= last or pos.distance_to(pts[last]) < 4.0 or (_sc_i > 0 and pos.distance_to(pts[_sc_i]) > 12.0):
		_sc = {}
		return null
	# aim along the polyline `look` metres ahead, then onto the road beyond its end
	# start from the kart's nearest spot on the current segment, so the aim pulls it back onto the line
	var left := look
	var j := _sc_i
	var a := pts[j]
	var ab := pts[j + 1] - a
	var u := clampf((pos - a).dot(ab) / maxf(ab.length_squared(), 0.001), 0.0, 1.0)
	var p := a + ab * u
	while j < last:
		var seg := p.distance_to(pts[j + 1])
		if seg >= left:
			return p.lerp(pts[j + 1], left / maxf(seg, 0.001))
		left -= seg
		p = pts[j + 1]
		j += 1
	return path.point_at(_sc.to_dist + left)

## Speed to turn into the chosen shortcut: slower the more the kart still has to turn to line up with it.
func _shortcut_entry_speed() -> float:
	var pts: PackedVector3Array = _sc.points
	var j := mini(_sc_i, pts.size() - 2)
	var into := pts[j + 1] - pts[j]
	var h := racer.kart.heading
	var ang := rad_to_deg(Vector2(sin(h), cos(h)).angle_to(Vector2(into.x, into.z)))
	return maxf(10.0, 38.0 - absf(ang) * 0.3)

func _use_items(dt: float, race: RaceManager) -> void:
	racer.kart.input.item = false
	racer.kart.input.item_back = false
	if racer.item == &"":
		return
	_item_wait -= dt
	if _item_wait > 0.0:
		return
	_item_wait = next_item_wait()
	var want := Items.ai_choice(racer, race, rng)
	if easy and want == &"back" and _human_close_behind(race) and rng.randf() >= 0.3:
		want = &""
	if want == &"forward":
		racer.kart.input.item = true
	elif want == &"back":
		racer.kart.input.item_back = true

## Seconds to wait before considering the next item use.
func next_item_wait() -> float:
	return rng.randf_range(1.5, 3.0) if easy else rng.randf_range(0.3, 1.2)

func _human_close_behind(race: RaceManager) -> bool:
	for h in race.human_racers():
		var gap := racer.race_dist - h.race_dist
		if gap > 0.0 and gap < 15.0:
			return true
	return false
