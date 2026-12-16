extends Node
## Autoload `Sfx`: sound effects (2D or placed in the world), an engine per kart whose pitch follows
## its speed, the rain loop and the music. On the web the browser only allows sound after a key,
## click or touch, so everything stays muted until then (and never blocks the game).

const SOUNDS: Array[String] = [
	"engine", "drift", "drift_spark", "boost", "bump", "item_roll", "item_get", "kernel",
	"use_pepper", "use_egg", "use_corn", "use_bees", "use_muck", "use_shield", "use_fox", "use_worm",
	"hit_spin", "hit_flip", "shield_block", "splash", "crash", "splat", "thunk", "boost_pad",
	"honk", "oink", "moo", "bark", "caw", "rain", "beep", "beep_go", "fanfare", "ui_click",
	"cluck_henrietta", "cluck_rooster", "cluck_fluffy", "cluck_speckles", "cluck_fred", "cluck_duchess",
	"music_barnyard",
]
const LOOPS := ["engine", "drift", "rain"]
const ITEM_SOUND := {&"pepper": "use_pepper", &"triple_pepper": "use_pepper", &"egg": "use_egg",
	&"corn": "use_corn", &"triple_corn": "use_corn", &"bees": "use_bees", &"muck": "use_muck",
	&"shield": "use_shield", &"fox": "use_fox", &"golden_worm": "use_worm"}
const ELEMENT_SOUND := {&"splash": "splash", &"crash": "crash", &"splat": "splat", &"thunk": "thunk",
	&"boost_pad": "boost_pad", &"honk": "honk", &"oink": "oink", &"moo": "moo"}

var played_count := 0
var last_played := ""
var _streams := {}
var _pool2d: Array[AudioStreamPlayer] = []
var _pool3d: Array[AudioStreamPlayer3D] = []
var _world: Node3D           # where 3D sounds go during a race
var _race: RaceManager
var _rain: AudioStreamPlayer
var _music: AudioStreamPlayer
var _locked := false
var _links: Array = []       # [signal, callable] to disconnect

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	for b in ["Music", "Sfx"]:
		if AudioServer.get_bus_index(b) < 0:
			AudioServer.add_bus()
			var i := AudioServer.bus_count - 1
			AudioServer.set_bus_name(i, b)
			AudioServer.set_bus_send(i, "Master")
	AudioServer.set_bus_volume_db(AudioServer.get_bus_index("Music"), -6.0)
	for i in 10:
		var p := AudioStreamPlayer.new()
		p.bus = "Sfx"
		add_child(p)
		_pool2d.append(p)
	_rain = AudioStreamPlayer.new()
	_rain.bus = "Sfx"
	_rain.stream = stream("rain")
	_rain.volume_db = -80.0
	add_child(_rain)
	_music = AudioStreamPlayer.new()
	_music.bus = "Music"
	_music.stream = stream("music_barnyard")
	add_child(_music)
	require_gesture(OS.has_feature("web"))
	apply_volume()

## Muted until the first key, click or touch when `on` (web browsers need a gesture).
func require_gesture(on: bool) -> void:
	_locked = on
	AudioServer.set_bus_mute(0, on or _prefs_muted())

func _prefs_muted() -> bool:
	return Prefs.muted if Prefs else false

func apply_volume() -> void:
	AudioServer.set_bus_volume_db(0, linear_to_db(maxf(Prefs.volume, 0.0001)))
	AudioServer.set_bus_mute(0, _locked or Prefs.muted)

func _input(ev: InputEvent) -> void:
	if _locked and (ev is InputEventKey or ev is InputEventMouseButton or ev is InputEventScreenTouch or ev is InputEventJoypadButton) and ev.is_pressed():
		_locked = false
		AudioServer.set_bus_mute(0, Prefs.muted)

func stream(n: String) -> AudioStream:
	if _streams.has(n):
		return _streams[n]
	var path := "res://assets/audio/%s.%s" % [n, "ogg" if n.begins_with("music") else "wav"]
	if not ResourceLoader.exists(path):
		return null
	var s: AudioStream = load(path)
	if s is AudioStreamWAV and n in LOOPS:
		var w: AudioStreamWAV = s
		w.loop_mode = AudioStreamWAV.LOOP_FORWARD
		w.loop_begin = 0
		w.loop_end = int(w.get_length() * w.mix_rate)
	elif s is AudioStreamOggVorbis:
		(s as AudioStreamOggVorbis).loop = true
	_streams[n] = s
	return s

static func engine_pitch(speed: float, top: float) -> float:
	var r := clampf(absf(speed) / maxf(top, 1.0), 0.0, 1.4)
	return 0.55 + 1.25 * r - 0.25 * r * r

## Plays `n`: in the world at `pos` when a race world is attached, else flat. Returns the player.
func play(n: String, pos: Variant = null, volume_db := 0.0, pitch := 1.0) -> Node:
	var s := stream(n)
	played_count += 1
	last_played = n
	if s == null:
		return null
	if pos is Vector3 and _world != null and is_instance_valid(_world) and _world.is_inside_tree():
		var p3 := _free3d()
		p3.stream = s
		p3.volume_db = volume_db
		p3.pitch_scale = pitch
		p3.global_position = pos
		p3.play()
		return p3
	var p := _free2d()
	p.stream = s
	p.volume_db = volume_db
	p.pitch_scale = pitch
	p.play()
	return p

func _free2d() -> AudioStreamPlayer:
	for p in _pool2d:
		if not p.playing:
			return p
	return _pool2d[played_count % _pool2d.size()]

func _free3d() -> AudioStreamPlayer3D:
	for p in _pool3d:
		if not p.playing:
			return p
	if _pool3d.size() < 16:
		var p := AudioStreamPlayer3D.new()
		p.bus = "Sfx"
		p.unit_size = 12.0
		p.max_distance = 120.0
		_world.add_child(p)
		_pool3d.append(p)
		return p
	return _pool3d[played_count % _pool3d.size()]

## A looping engine on the kart; its pitch follows the kart's speed.
func add_engine(k: Kart, quiet := false) -> AudioStreamPlayer3D:
	var e := EngineSound.new()
	e.kart = k
	e.stream = stream("engine")
	e.bus = "Sfx"
	e.unit_size = 6.0
	e.max_distance = 80.0
	e.volume_db = -10.0 if quiet else -4.0
	k.add_child(e)
	e.play()
	return e

func set_rain(level: float) -> void:
	if level > 0.01:
		_rain.volume_db = linear_to_db(level) - 4.0
		if not _rain.playing:
			_rain.play()
	elif _rain.playing:
		_rain.stop()

func music(on: bool) -> void:
	if on and not _music.playing:
		_music.play()
	elif not on:
		_music.stop()

## Hooks a race's events up to sounds. `world` holds the 3D sound players.
func attach_race(r: RaceManager, world: Node3D) -> void:
	detach_race()
	_race = r
	_world = world
	_link(r.countdown_tick, func(_n: int) -> void: play("beep"))
	_link(r.go, func() -> void: play("beep_go"))
	_link(r.item_got, func(who: Racer, _k: StringName) -> void:
		if who.human:
			play("item_roll", null, -6.0))
	_link(r.item_used, func(who: Racer, k: StringName) -> void: play(ITEM_SOUND.get(k, "use_egg"), who.kart.global_position))
	_link(r.kernel_got, func(who: Racer) -> void:
		if who.human:
			play("kernel", null, -4.0))
	_link(r.element_event, func(kind: StringName, pos: Vector3) -> void:
		if ELEMENT_SOUND.has(kind):
			play(ELEMENT_SOUND[kind], pos))
	_link(r.respawned, func(who: Racer) -> void: play("caw", who.kart.global_position))
	_link(r.racer_finished, func(who: Racer) -> void:
		if who.human:
			play("fanfare"))
	_link(r.track_event, func(ev: StringName) -> void:
		if ev == &"stampede":
			play("moo", null, -2.0))
	for rc in r.racers:
		var k := rc.kart
		var voice := "cluck_" + String(rc.char_id)
		_link(k.got_hit, func(kind: StringName) -> void:
			if kind == &"shield":
				play("shield_block", k.global_position)
			else:
				play("hit_flip" if kind == &"flip" else ("bump" if kind == &"bump" else "hit_spin"), k.global_position)
				play(voice, k.global_position, 0.0, randf_range(0.95, 1.08)))
		_link(k.boosted, func(_kind: StringName) -> void: play("boost", k.global_position, -3.0))
		_link(k.drift_level_changed, func(level: int) -> void:
			if level > 0:
				play("drift_spark", k.global_position, -6.0, 0.9 + 0.15 * level))

func _link(sig: Signal, f: Callable) -> void:
	sig.connect(f)
	_links.append([sig, f])

func detach_race() -> void:
	for l: Array in _links:
		var sig: Signal = l[0]
		if not sig.is_null() and sig.is_connected(l[1]):
			sig.disconnect(l[1])
	_links.clear()
	for p in _pool3d:
		if is_instance_valid(p):
			p.queue_free()
	_pool3d.clear()
	_race = null
	_world = null
	set_rain(0.0)

func _process(_dt: float) -> void:
	if _race != null and is_instance_valid(_race) and _race.track != null:
		var rain: Variant = _race.track.get("rain")
		set_rain(rain.level if rain != null else 0.0)

## Engine loop riding on a kart; also squeals while drifting.
class EngineSound extends AudioStreamPlayer3D:
	var kart: Kart
	var _drift: AudioStreamPlayer3D

	func _ready() -> void:
		_drift = AudioStreamPlayer3D.new()
		_drift.stream = Sfx.stream("drift")
		_drift.bus = "Sfx"
		_drift.unit_size = 5.0
		_drift.volume_db = -14.0
		add_child(_drift)

	func _process(dt: float) -> void:
		if kart == null or not is_instance_valid(kart):
			return
		var want := Sfx.engine_pitch(kart.speed(), kart.tuning.top_speed)
		if kart.in_air():
			want += 0.15
		pitch_scale = lerpf(pitch_scale, want, 1.0 - exp(-10.0 * dt))
		var d := kart.is_drifting() and not kart.in_air()
		if d and not _drift.playing:
			_drift.play()
		elif not d and _drift.playing:
			_drift.stop()

func _exit_tree() -> void:
	for p in _pool2d:
		p.stop()
		p.stream = null
	_rain.stop()
	_music.stop()
	_rain.stream = null
	_music.stream = null
	detach_race()
	_streams.clear()
