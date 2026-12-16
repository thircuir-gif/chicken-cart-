extends Node3D
## Entry scene: opens the title, or with ?quick on the web goes straight into a one-player race.

func _ready() -> void:
	print("CHICKEN_CART_READY")
	var quick := false
	if OS.has_feature("web"):
		quick = bool(JavaScriptBridge.eval("location.search.indexOf('quick') >= 0", true))
	if quick:
		Game.start_race({players = 1, picks = [Prefs.pick(0)]})
	else:
		Game.show_title()
