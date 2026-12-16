class_name PlayerInput
extends RefCounted
## Drives a human racer's kart from input actions. Player 1: arrows, Right Shift drift, Enter item,
## / throw back, . camera. Player 2: W A S D, Left Shift drift, Space item, Q throw back, E camera.
## Gamepad 1 and 2 map to players 1 and 2; touch buttons press player 1's actions. With one
## player, both keyboard sides and every gamepad drive player 1. Esc / P / Start pause.

signal view_pressed

const ACTIONS := ["gas", "brake", "left", "right", "drift", "item", "back", "view"]
const KEYS := [
	{gas = [KEY_UP], brake = [KEY_DOWN], left = [KEY_LEFT], right = [KEY_RIGHT], drift = [KEY_SHIFT],
		item = [KEY_ENTER, KEY_KP_ENTER], back = [KEY_SLASH], view = [KEY_PERIOD]},
	{gas = [KEY_W], brake = [KEY_S], left = [KEY_A], right = [KEY_D], drift = [KEY_SHIFT],
		item = [KEY_SPACE], back = [KEY_Q], view = [KEY_E]},
]
# shift: the right one for player 1, the left one for player 2
const SHIFT_SIDE := [KEY_LOCATION_RIGHT, KEY_LOCATION_LEFT]
const PAD_BUTTONS := {gas = [JOY_BUTTON_A], brake = [JOY_BUTTON_B], drift = [JOY_BUTTON_RIGHT_SHOULDER],
	item = [JOY_BUTTON_X], back = [JOY_BUTTON_LEFT_SHOULDER], view = [JOY_BUTTON_Y],
	left = [JOY_BUTTON_DPAD_LEFT], right = [JOY_BUTTON_DPAD_RIGHT]}
const PAD_AXES := {left = [JOY_AXIS_LEFT_X, -1.0], right = [JOY_AXIS_LEFT_X, 1.0],
	gas = [JOY_AXIS_TRIGGER_RIGHT, 1.0], brake = [JOY_AXIS_TRIGGER_LEFT, 1.0]}

var racer: Racer
var index := 0
var solo := true
var _view_was := false

static func action(i: int, a: String) -> StringName:
	return StringName("p%d_%s" % [i + 1, a])

## Registers the input actions once (idempotent).
static func setup_actions() -> void:
	if InputMap.has_action(&"pause"):
		return
	for i in 2:
		for a: String in ACTIONS:
			var name := action(i, a)
			InputMap.add_action(name, 0.2)
			for k: Key in KEYS[i][a]:
				var ev := InputEventKey.new()
				ev.physical_keycode = k
				if k == KEY_SHIFT:
					ev.location = SHIFT_SIDE[i]
				InputMap.action_add_event(name, ev)
			for b: JoyButton in PAD_BUTTONS.get(a, []):
				var jb := InputEventJoypadButton.new()
				jb.button_index = b
				jb.device = i
				InputMap.action_add_event(name, jb)
			if PAD_AXES.has(a):
				var ax := InputEventJoypadMotion.new()
				ax.axis = PAD_AXES[a][0]
				ax.axis_value = PAD_AXES[a][1]
				ax.device = i
				InputMap.action_add_event(name, ax)
	InputMap.add_action(&"pause")
	for k: Key in [KEY_ESCAPE, KEY_P]:
		var ev := InputEventKey.new()
		ev.physical_keycode = k
		InputMap.action_add_event(&"pause", ev)
	var st := InputEventJoypadButton.new()
	st.button_index = JOY_BUTTON_START
	st.device = -1
	InputMap.action_add_event(&"pause", st)

func _init(r: Racer, i: int, one_player: bool) -> void:
	racer = r
	index = i
	solo = one_player
	setup_actions()

func _strength(a: String) -> float:
	var v := Input.get_action_strength(action(index, a))
	if solo:
		v = maxf(v, Input.get_action_strength(action(1, a)))
	return v

func _held(a: String) -> bool:
	return _strength(a) > 0.5

func think(_dt: float, _race: Node) -> void:
	var inp := racer.kart.input
	inp.throttle = _strength("gas")
	inp.brake = _strength("brake")
	inp.steer = clampf(_strength("right") - _strength("left"), -1.0, 1.0)
	inp.drift = _held("drift")
	inp.item = _held("item")
	inp.item_back = _held("back")
	var v := _held("view")
	if v and not _view_was:
		view_pressed.emit()
	_view_was = v
