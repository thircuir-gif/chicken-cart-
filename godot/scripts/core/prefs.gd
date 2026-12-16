extends Node
## Autoload `Prefs`: remembered settings in user://prefs.cfg — language, quality, volume, and per
## player the chicken, kart weight, difficulty and camera view.

const PATH := "user://prefs.cfg"
const PLAYER_DEFAULTS := [
	{char_id = &"henrietta", weight = &"medium", difficulty = &"hard", view = &"chase"},
	{char_id = &"rooster", weight = &"medium", difficulty = &"hard", view = &"chase"},
]

var path := PATH
var lang: StringName = &""
var quality := -1
var volume := 0.8
var muted := false
var players := 1
var _player: Array[Dictionary] = [{}, {}]

func _ready() -> void:
	if path == PATH:
		load_prefs()

func player(i: int, key: StringName) -> Variant:
	return _player[i].get(key, PLAYER_DEFAULTS[i][key])

func set_player(i: int, key: StringName, value: Variant) -> void:
	_player[i][key] = value

func pick(i: int) -> Dictionary:
	var d: Dictionary = PLAYER_DEFAULTS[i].duplicate()
	d.merge(_player[i], true)
	return d

func load_prefs() -> void:
	var cf := ConfigFile.new()
	if cf.load(path) != OK:
		return
	lang = StringName(cf.get_value("game", "lang", ""))
	quality = int(cf.get_value("game", "quality", -1))
	volume = float(cf.get_value("game", "volume", 0.8))
	muted = bool(cf.get_value("game", "muted", false))
	players = int(cf.get_value("game", "players", 1))
	for i in 2:
		var sec := "player%d" % (i + 1)
		_player[i] = {}
		for key: StringName in PLAYER_DEFAULTS[i]:
			if cf.has_section_key(sec, key):
				_player[i][key] = StringName(cf.get_value(sec, key))

func save() -> void:
	var cf := ConfigFile.new()
	cf.set_value("game", "lang", String(lang))
	cf.set_value("game", "quality", quality)
	cf.set_value("game", "volume", volume)
	cf.set_value("game", "muted", muted)
	cf.set_value("game", "players", players)
	for i in 2:
		for key: StringName in _player[i]:
			cf.set_value("player%d" % (i + 1), key, String(_player[i][key]))
	cf.save(path)
