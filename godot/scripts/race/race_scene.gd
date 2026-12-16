class_name RaceScene
extends Control
## A race on screen: the track, six racers (humans first, computer racers fill to six), one view
## per human player side by side, a HUD each, effects, touch buttons, pause and results.
## setup: {players: 1|2, picks: [{char_id, weight, difficulty, view}], scenery := true,
##         autostart := false, touch := auto}

const CHICKENS: Array[StringName] = [&"henrietta", &"rooster", &"fluffy", &"speckles", &"fred", &"duchess"]
const CPU_WEIGHT := {&"henrietta": &"light", &"rooster": &"heavy", &"fluffy": &"light",
	&"speckles": &"medium", &"fred": &"medium", &"duchess": &"heavy"}

signal built

var setup: Dictionary = {}
var track: Track
var race: RaceManager
var viewports: Array[SubViewport] = []
var containers: Array[SubViewportContainer] = []
var cams: Array[CameraRig] = []
var huds: Array[Hud] = []
var inputs: Array[PlayerInput] = []
var visuals: Array[KartVisual] = []
var world_fx: WorldFx
var pause_menu: PauseMenu
var results: ResultsPanel
var touch: TouchControls
var _loading: Label
var _is_built := false
var crowds := {}                  # id -> FarmLife.Crowd (Barnyard scenery)
var _last_dist := PackedFloat32Array()   # 1 once a racer has been cheered over the jump this pass

static func make(s: Dictionary) -> RaceScene:
	var rs: RaceScene = (load("res://scenes/race.tscn") as PackedScene).instantiate()
	rs.setup = s
	return rs

func players() -> int:
	return int(setup.get("players", 1))

func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	process_mode = Node.PROCESS_MODE_ALWAYS
	if setup.get("scenery", true):
		_loading = Label.new()
		_loading.text = I18n.t("loading")
		_loading.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		_loading.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		_loading.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		_loading.add_theme_font_size_override("font_size", 48)
		var bg := ColorRect.new()
		bg.color = Color(0.55, 0.75, 0.45)
		bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		add_child(bg)
		bg.add_child(_loading)
		await get_tree().process_frame
		await get_tree().process_frame
		_build()
		bg.queue_free()
	else:
		_build()
	if setup.get("autostart", false):
		begin()

func _build() -> void:
	var n := players()
	for i in n:
		var c := SubViewportContainer.new()
		c.name = "View%d" % i
		c.stretch = true
		c.anchor_left = float(i) / n
		c.anchor_right = float(i + 1) / n
		c.anchor_bottom = 1.0
		c.process_mode = Node.PROCESS_MODE_PAUSABLE
		c.mouse_filter = Control.MOUSE_FILTER_IGNORE
		add_child(c)
		var vp := SubViewport.new()
		vp.name = "Viewport"
		vp.audio_listener_enable_3d = i == 0
		c.add_child(vp)
		containers.append(c)
		viewports.append(vp)
	# the world lives in the first view; the second shares its World3D
	var world := viewports[0]
	track = Barnyard.new()
	world.add_child(track)
	if setup.get("scenery", true):
		track.add_scenery()
	race = RaceManager.new()
	race.name = "Race"
	world.add_child(race)
	for i in range(1, n):
		viewports[i].world_3d = viewports[0].find_world_3d()
	var picks: Array = setup.get("picks", [])
	var humans: Array[Dictionary] = []
	var used: Array[StringName] = []
	for i in n:
		var p: Dictionary = picks[i] if i < picks.size() else Prefs.pick(i)
		humans.append({name = String(p.char_id), char_id = p.char_id, weight = p.get("weight", &"medium"), human = true,
			player_index = i, difficulty = p.get("difficulty", &"hard")})
		used.append(p.char_id)
	var cpu_diff := cpu_difficulty(humans)
	var cpus: Array[Dictionary] = []
	for ch in CHICKENS:
		if humans.size() + cpus.size() >= 6:
			break
		if ch in used:
			continue
		cpus.append({name = String(ch), char_id = ch, weight = CPU_WEIGHT[ch], human = false, player_index = -1, difficulty = cpu_diff})
	var entrants := order_entrants(humans, cpus)
	race.setup(track, entrants)
	var rng := RandomNumberGenerator.new()
	rng.randomize()
	world_fx = WorldFx.new()
	world.add_child(world_fx)
	world_fx.setup(race)
	for r in race.racers:
		var vis := KartVisual.new()
		r.kart.body.add_child(vis)
		vis.setup(r.char_id, r.weight)
		visuals.append(vis)
		var ph := r.kart.get_node_or_null("Body/Placeholder")
		if ph:
			ph.visible = false
		var fx := KartFx.attach(r.kart)
		fx.set_feather_color((KartVisual.PAINT.get(r.char_id, Color.WHITE) as Color).lightened(0.5))
		if not Quality.shadows():
			BlobShadow.attach(r.kart, 1.1)
		if r.human:
			var pi := PlayerInput.new(r, r.player_index, n == 1)
			pi.view_pressed.connect(_on_view.bind(r.player_index))
			inputs.append(pi)
			race.add_driver(pi)
		else:
			var ai := AiDriver.new(r, track, rng.randf_range(0.78, 0.92), rng)
			ai.easy = r.difficulty == &"easy"
			race.add_driver(ai)
	var want_touch: bool = n == 1 and setup.get("touch", TouchControls.wanted())
	for i in n:
		var r := player_racer(i)
		var cam := CameraRig.new()
		cam.name = "Camera"
		viewports[i].add_child(cam)
		cam.current = true
		cam.follow(r.kart, track)
		var p: Dictionary = picks[i] if i < picks.size() else Prefs.pick(i)
		cam.set_view(p.get("view", &"chase"))
		cams.append(cam)
		world_fx.add_rain(cam)
		var hud := Hud.make()
		hud.anchor_left = containers[i].anchor_left
		hud.anchor_right = containers[i].anchor_right
		hud.anchor_bottom = 1.0
		hud.process_mode = Node.PROCESS_MODE_PAUSABLE
		hud.touch_mode = want_touch
		add_child(hud)
		hud.setup(race, r, cam)
		huds.append(hud)
	if n == 2:
		var line := ColorRect.new()
		line.color = UiTheme.INK
		line.anchor_left = 0.5
		line.anchor_right = 0.5
		line.anchor_bottom = 1.0
		line.offset_left = -3
		line.offset_right = 3
		line.mouse_filter = Control.MOUSE_FILTER_IGNORE
		add_child(line)
	if want_touch:
		touch = TouchControls.new()
		add_child(touch)
	pause_menu = PauseMenu.new()
	pause_menu.scene = self
	add_child(pause_menu)
	results = ResultsPanel.new()
	results.scene = self
	add_child(results)
	Sfx.attach_race(race, track)
	for r in race.racers:
		Sfx.add_engine(r.kart, not r.human)
	race.go.connect(func() -> void: Sfx.music(true))
	race.racer_finished.connect(_on_finished)
	race.race_over.connect(_on_race_over)
	_wire_crowds()
	Quality.apply(self)
	_is_built = true
	built.emit()

## The green crowd cheers at GO, on each human lap and finish; the jump crowd when a kart flies past.
func _wire_crowds() -> void:
	var karts: Array[Node3D] = []
	for r in race.racers:
		karts.append(r.kart)
		_last_dist.append(0.0)
	for n: Node in track.find_children("*", "Node3D", true, false):
		if n is FarmLife.Crowd:
			var c := n as FarmLife.Crowd
			crowds[c.id] = c
			c.karts = karts
	if crowds.is_empty():
		return
	race.go.connect(func() -> void: _cheer(&"green"))
	race.lap_started.connect(func(r: Racer, lap: int) -> void:
		if r.human and lap > 1:
			_cheer(&"green"))
	race.racer_finished.connect(func(r: Racer) -> void:
		if r.human:
			_cheer(&"green"))

func _cheer(id: StringName, strength := 1.0) -> void:
	var c: FarmLife.Crowd = crowds.get(id)
	if c != null:
		c.cheer(strength)

func _watch_jump() -> void:
	if not crowds.has(&"jump") or not track is Barnyard:
		return
	var m: float = (track as Barnyard).marks[&"jump"]
	for r in race.racers:
		var d := r.track_dist - m
		if d >= 0.0 and d < 30.0:
			if r.kart.in_air() and _last_dist[r.id] == 0.0:
				_last_dist[r.id] = 1.0
				_cheer(&"jump")
		else:
			_last_dist[r.id] = 0.0

func is_built() -> bool:
	return _is_built

func begin() -> void:
	if not _is_built:
		await built
	race.start()

func _on_view(i: int) -> void:
	cams[i].cycle_view()
	Prefs.set_player(i, &"view", cams[i].view)
	Prefs.save()

func _on_finished(r: Racer) -> void:
	if r.human:
		# a computer driver brings the kart home after the line
		var i := race.drivers.find(inputs[r.player_index])
		var ai := AiDriver.new(r, track, 0.8, RandomNumberGenerator.new())
		if i >= 0:
			race.drivers[i] = ai
		r.kart.input.clear()
	var vis := visuals[r.id]
	vis.override_action = &"celebrate" if r.place <= 3 else &"sulk"

func _on_race_over(res: Array) -> void:
	results.show_results(res)

func set_paused(p: bool) -> void:
	if results.visible:
		return
	get_tree().paused = p
	pause_menu.visible = p
	if p:
		pause_menu.grab()

func _process(_dt: float) -> void:
	if not _is_built:
		return
	_watch_jump()
	if Input.is_action_just_pressed(&"pause"):
		set_paused(not get_tree().paused)

func _exit_tree() -> void:
	Sfx.detach_race()
	if get_tree():
		get_tree().paused = false

## CPUs race on Easy when any human picked Easy.
static func cpu_difficulty(picks: Array) -> StringName:
	for p: Dictionary in picks:
		if p.get("difficulty", &"hard") == &"easy":
			return &"easy"
	return &"hard"

## Grid order: CPUs fill the front, humans start at the back.
static func order_entrants(humans: Array[Dictionary], cpus: Array[Dictionary]) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	out.append_array(cpus)
	out.append_array(humans)
	return out

## The racer driven by player `i` (0 or 1).
func player_racer(i: int) -> Racer:
	for r in race.racers:
		if r.human and r.player_index == i:
			return r
	return null
