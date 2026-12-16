extends Node3D
## Entry scene: opens the title, or with ?quick on the web goes straight into a one-player race.

func _ready() -> void:
	print("CHICKEN_CART_READY")
	var quick := false
	if OS.has_feature("web"):
		quick = bool(JavaScriptBridge.eval("location.search.indexOf('quick') >= 0", true))
	if OS.has_feature("web"):
		var q := str(JavaScriptBridge.eval("(new URLSearchParams(location.search)).get('quality') || ''", true))
		if q in ["0", "1", "2"]:
			Quality.level = int(q)
	if quick:
		Game.start_race({players = 1, picks = [Prefs.pick(0)]})
	else:
		Game.show_title()
