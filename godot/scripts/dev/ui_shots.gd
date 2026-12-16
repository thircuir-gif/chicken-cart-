extends Node
## Dev: screenshots of the title, select, a 2-player race, pause and Chinese title.
##   godot --path . --rendering-driver opengl3 --fixed-fps 30 -s res://scripts/dev/launch.gd -- res://scripts/dev/ui_shots.gd <outdir>

var out := "/tmp"

func _shot(n: String) -> void:
	await RenderingServer.frame_post_draw
	get_tree().root.get_texture().get_image().save_png("%s/ui_%s.png" % [out, n])

func _wait(n: int) -> void:
	for i in n:
		await get_tree().process_frame

func _ready() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() > 1:
		out = args[1]
	Game.show_title()
	await _wait(40)
	await _shot("1_title")
	Game.show_select(2)
	await _wait(30)
	await _shot("2_select")
	Game.start_race({players = 2, picks = [Prefs.pick(0), Prefs.pick(1)]})
	await _wait(200)
	await _shot("3_race2p")
	(Game.screen as RaceScene).set_paused(true)
	await _wait(5)
	await _shot("4_pause")
	I18n.set_lang(&"zh")
	Game.start_race({players = 1, picks = [Prefs.pick(0)], touch = true})
	await _wait(260)
	await _shot("5_race_touch_zh")
	(Game.screen as RaceScene).results.show_results((Game.screen as RaceScene).race.results())
	await _wait(5)
	await _shot("6_results_zh")
	Game.show_title()
	await _wait(20)
	await _shot("7_title_zh")
	get_tree().quit()
