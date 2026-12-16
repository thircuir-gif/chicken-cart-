extends Node
## Autoload `I18n`: every player-facing string goes through t(key). Tables: en, zh (Simplified).

signal changed

const LANGS: Array[StringName] = [&"en", &"zh"]

const TABLES := {
	&"en": {
		"lap": "Lap %d/%d",
		"go": "GO!",
		"wrong_way": "WRONG WAY!",
		"final_lap": "FINAL LAP!",
		"finished": "FINISHED!",
		"ev_rain": "Rain!",
		"ev_stampede": "Stampede!",
		"ev_gate": "The pen gate is open!",
		"item_pepper": "Pepper",
		"item_triple_pepper": "3 Peppers",
		"item_egg": "Egg",
		"item_corn": "Corn",
		"item_triple_corn": "3 Corn",
		"item_bees": "Bees",
		"item_muck": "Muck",
		"item_shield": "Shield",
		"item_fox": "Fox",
		"item_golden_worm": "Golden Worm",
	},
	&"zh": {
		"lap": "第%d/%d圈",
		"go": "出发!",
		"wrong_way": "方向错了!",
		"final_lap": "最后一圈!",
		"finished": "完成!",
		"ev_rain": "下雨了!",
		"ev_stampede": "牛群来了!",
		"ev_gate": "猪圈门开了!",
		"item_pepper": "辣椒",
		"item_triple_pepper": "三个辣椒",
		"item_egg": "鸡蛋",
		"item_corn": "玉米",
		"item_triple_corn": "三个玉米",
		"item_bees": "蜜蜂",
		"item_muck": "粪肥",
		"item_shield": "护盾",
		"item_fox": "狐狸",
		"item_golden_worm": "金虫子",
	},
}

var lang: StringName = &"en"

func set_lang(code: StringName) -> void:
	if code == lang or not TABLES.has(code):
		return
	lang = code
	changed.emit()

func t(key: String) -> String:
	var table: Dictionary = TABLES[lang]
	if table.has(key):
		return table[key]
	return TABLES[&"en"].get(key, key)

## Race place: 1st, 2nd... / 第1名
func place(n: int) -> String:
	if lang == &"zh":
		return "第%d名" % n
	var suffix := "th"
	if n % 100 < 11 or n % 100 > 13:
		match n % 10:
			1: suffix = "st"
			2: suffix = "nd"
			3: suffix = "rd"
	return "%d%s" % [n, suffix]
