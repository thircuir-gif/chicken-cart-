extends Node
## Autoload `Game`: the screen flow title → select → race (results show over the race).
## Screens are children of this node; only one at a time.

var screen: Node
var holder: Control   # full-screen, themed parent of the screens
var last_setup: Dictionary = {}
var _state_t := 0.0

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	PlayerInput.setup_actions()
	UiTheme.install(get_tree().root)
	var layer := CanvasLayer.new()
	add_child(layer)
	holder = Control.new()
	holder.name = "Screens"
	holder.theme = UiTheme.theme()
	holder.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(holder)
	holder.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	if Prefs.lang != &"":
		I18n.set_lang(Prefs.lang)
	elif OS.get_locale_language() == "zh":
		I18n.set_lang(&"zh")
	if Prefs.quality >= 0:
		Quality.level = Prefs.quality

func _set_screen(n: Node) -> void:
	get_tree().paused = false
	if screen != null and is_instance_valid(screen):
		screen.queue_free()
	screen = n
	holder.add_child(n)

func clear() -> void:
	get_tree().paused = false
	if screen != null and is_instance_valid(screen):
		screen.queue_free()
	screen = null

func show_title() -> void:
	_set_screen(TitleScreen.new())

func show_select(players: int) -> void:
	Prefs.players = players
	var s := SelectScreen.new()
	s.players = players
	_set_screen(s)

## setup: see RaceScene. Remembered for "race again".
func start_race(setup: Dictionary) -> void:
	last_setup = setup.duplicate(true)
	var s := setup.duplicate(true)
	s.merge({autostart = true})
	_set_screen(RaceScene.make(s))

func scene_name() -> String:
	if screen is TitleScreen:
		return "title"
	if screen is SelectScreen:
		return "select"
	if screen is RaceScene:
		return "race"
	return ""

## On the web, publishes a little state object for browser tests (window.ccState).
func _process(dt: float) -> void:
	if not OS.has_feature("web"):
		return
	_state_t -= dt
	if _state_t > 0.0:
		return
	_state_t = 0.25
	var st := {scene = scene_name(), paused = get_tree().paused, lang = String(I18n.lang), fps = Engine.get_frames_per_second(), quality = Quality.current()}
	if screen is RaceScene and (screen as RaceScene).is_built():
		var rs: RaceScene = screen
		var k := rs.player_racer(0).kart
		st.merge({state = int(rs.race.state), speed = snappedf(k.speed(), 0.01), steer = k.input.steer,
			throttle = k.input.throttle, heading = snappedf(k.heading, 0.001), touch = rs.touch != null,
			rotate = rs.touch != null and rs.touch.rotate_label.visible, results = rs.results.visible})
	JavaScriptBridge.eval("window.ccState = %s;" % JSON.stringify(st), true)
