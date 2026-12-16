class_name RaceManager
extends Node
## Runs a race: grid, countdown, start boosts, lap counting, places, respawns and the finish.

signal countdown_tick(n: int)
signal go
signal lap_started(racer: Racer, lap: int)
signal leader_lap_changed(lap: int)
signal racer_finished(racer: Racer)
signal race_over(results: Array)
signal respawned(racer: Racer)
signal item_got(racer: Racer, kind: StringName)
signal item_used(racer: Racer, kind: StringName)
signal item_hit(victim: Racer, kind: StringName, by: Racer)
signal kernel_got(racer: Racer)
signal muck_splat(racer: Racer)
signal track_event(name: StringName)            # announcements: rain, stampede, gate...
signal element_event(kind: StringName, pos: Vector3)   # sounds/effects: honk, oink, crash...

enum State { IDLE, COUNTDOWN, RACING, DONE }

const KART_SCENE := preload("res://scenes/kart.tscn")
const COUNTDOWN := 3.0
const AFTER_HUMANS := 30.0

var track: Track
var items: ItemSystem
var racers: Array[Racer] = []
var drivers: Array = []     # objects with think(delta, race)
var state := State.IDLE
var countdown := COUNTDOWN
var race_time := 0.0
var leader_lap := 0
var _last_tick := 4
var _humans_done_at := -1.0
var _finish_order := 0

func setup(t: Track, entrants: Array[Dictionary]) -> void:
	track = t
	var grid := track.grid()
	for i in entrants.size():
		var e: Dictionary = entrants[i]
		var r := Racer.new()
		r.id = i
		r.name = e.get("name", "Racer %d" % i)
		r.char_id = e.get("char_id", &"rosie")
		r.weight = e.get("weight", &"medium")
		r.human = e.get("human", false)
		r.player_index = e.get("player_index", -1)
		r.difficulty = e.get("difficulty", &"hard")
		var k: Kart = KART_SCENE.instantiate()
		k.tuning = KartTuning.preset(r.weight)
		k.easy = r.human and r.difficulty == &"easy"
		k.track_path = track.path
		k.name = "Kart%d" % i
		add_child(k)
		k.respawn(grid[i])
		k.freeze = true
		r.kart = k
		var pr := track.path.project(k.global_position)
		r.track_dist = pr.dist
		r.race_dist = pr.dist - track.path.length
		k.fell.connect(_on_fell.bind(r))
		racers.append(r)
	items = ItemSystem.new()
	items.name = "Items"
	add_child(items)
	items.setup(self, 1 + entrants.size())
	track.on_race_start(self)
	var spots := track.item_spots()
	for p in spots.get("boxes", []):
		items.add_seed_box(p)
	for p in spots.get("kernels", []):
		items.add_kernel(p, true)
	_update_places()

func add_driver(d: Object) -> void:
	drivers.append(d)

func start() -> void:
	state = State.COUNTDOWN
	countdown = COUNTDOWN
	_last_tick = 4

func results() -> Array[Racer]:
	var out := racers.duplicate()
	out.sort_custom(func(a: Racer, b: Racer) -> bool: return a.place < b.place)
	return out

func human_racers() -> Array[Racer]:
	return racers.filter(func(r: Racer) -> bool: return r.human)

func _physics_process(dt: float) -> void:
	for d in drivers:
		d.think(dt, self)
	match state:
		State.COUNTDOWN:
			_countdown(dt)
		State.RACING:
			_race(dt)
		State.DONE:
			_track_progress(dt)

func _countdown(dt: float) -> void:
	countdown -= dt
	var n := ceili(countdown)
	if n < _last_tick and n >= 1:
		_last_tick = n
		countdown_tick.emit(n)
	for r in racers:
		if r.start_press < 0.0 and r.kart.input.throttle > 0.0:
			r.start_press = maxf(countdown, 0.0)
	if countdown <= 0.0:
		state = State.RACING
		for r in racers:
			r.kart.freeze = false
			if r.start_press >= 0.0 and r.start_press <= 0.4:
				r.kart.boost(1.0)
			elif r.start_press > 1.2:
				r.kart.stall(0.7)
		go.emit()

func _race(dt: float) -> void:
	race_time += dt
	_track_progress(dt)
	_update_places()
	var leader := 0
	for r in racers:
		leader = maxi(leader, r.lap)
	if leader > leader_lap:
		leader_lap = leader
		leader_lap_changed.emit(leader_lap)
		track.on_leader_lap(leader_lap, self)
	var humans := human_racers()
	var all_done := racers.all(func(r: Racer) -> bool: return r.finished)
	if not humans.is_empty() and humans.all(func(r: Racer) -> bool: return r.finished):
		if _humans_done_at < 0.0:
			_humans_done_at = race_time
		if race_time - _humans_done_at >= AFTER_HUMANS:
			all_done = true
	if race_time > track.laps * 150.0:
		all_done = true
	if all_done:
		state = State.DONE
		race_over.emit(results())

func _track_progress(dt: float) -> void:
	var L := track.path.length
	for r in racers:
		var k := r.kart
		var pr := track.path.project(k.global_position, r.track_dist)
		var delta := wrapf(pr.dist - r.track_dist, -L * 0.5, L * 0.5)
		r.track_dist = pr.dist
		if not r.finished:
			r.race_dist += delta
			var lap := mini(floori(r.race_dist / L) + 1, track.laps)
			if lap > r.lap:
				r.lap = lap
				lap_started.emit(r, lap)
			if r.race_dist >= track.laps * L and state == State.RACING:
				r.finished = true
				r.finish_time = race_time
				_finish_order += 1
				racer_finished.emit(r)
		# wrong way: moving against the track direction
		var t := track.path.tangent_at(pr.dist)
		if k.linear_velocity.dot(t) < -3.0 and not k.is_stunned():
			r.wrong_way += dt
		else:
			r.wrong_way = 0.0
		# stuck or fallen
		if r.respawn_in >= 0.0:
			r.respawn_in -= dt
			if r.respawn_in < 0.0:
				_respawn(r)
			continue
		if state == State.RACING:
			var slow := absf(k.speed()) < 2.0
			if slow and (not pr.on_road or absf(k.global_position.y - pr.y) > 2.0):
				r.stuck_time += dt
			elif absf(k.speed()) < 0.5 and not k.is_stunned():
				r.stuck_time += dt * 0.5
			else:
				r.stuck_time = 0.0
			if r.race_dist > r.best_dist + 3.0:
				r.best_dist = r.race_dist
				r.no_progress = 0.0
			elif not k.is_stunned() and not r.finished:
				r.no_progress += dt
			if r.stuck_time > 4.0 or r.no_progress > 6.0:
				r.stuck_time = 0.0
				r.no_progress = 0.0
				_respawn(r)

func _on_fell(r: Racer) -> void:
	respawn_racer(r, 1.0)

## Puts a racer back on the road after `delay` seconds (a crow carries them).
func respawn_racer(r: Racer, delay := 0.0) -> void:
	if r.respawn_in < 0.0:
		r.respawn_in = maxf(delay, 0.001)

func _respawn(r: Racer) -> void:
	r.respawn_in = -1.0
	r.no_progress = 0.0
	r.best_dist = r.race_dist
	var d := fposmod(r.track_dist - 3.0, track.path.length)
	r.kart.respawn(track.respawn_xf(d))
	respawned.emit(r)

func _update_places() -> void:
	var order := racers.duplicate()
	order.sort_custom(func(a: Racer, b: Racer) -> bool:
		if a.finished != b.finished:
			return a.finished
		if a.finished:
			return a.finish_time < b.finish_time
		return a.race_dist > b.race_dist)
	for i in order.size():
		order[i].place = i + 1
