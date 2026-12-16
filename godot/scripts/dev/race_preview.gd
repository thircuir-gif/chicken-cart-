extends Node
## Dev: a Barnyard race with AI in every seat, the camera rig and HUD on racer 0, effects on,
## saving screenshots at set frames. Run under xvfb with --fixed-fps 30:
##   godot --path . --rendering-driver opengl3 --fixed-fps 30 -s res://scripts/dev/launch.gd -- res://scripts/dev/race_preview.gd <outdir>

const ROSTER := [[&"henrietta", &"medium"], [&"rooster", &"light"], [&"fluffy", &"heavy"],
	[&"speckles", &"medium"], [&"fred", &"light"], [&"duchess", &"heavy"]]
# frame -> [view, action]
const PLAN := {
	50: [&"chase", ""], 100: [&"chase", "go"], 190: [&"chase", ""], 260: [&"far", ""],
	330: [&"high", ""], 400: [&"eyes", ""], 450: [&"chase", "rain"], 560: [&"chase", ""],
	640: [&"chase", "hit"], 660: [&"chase", ""], 760: [&"chase", "zh"],
}

var t: Barnyard
var rm: RaceManager
var cam: CameraRig
var hud: Hud
var frame := 0
var out := "/tmp"
var last := 780

func _setup() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() > 1:
		out = args[1]
	if args.size() > 2:
		last = int(args[2])
	t = Barnyard.new()
	get_tree().root.add_child(t)
	t.add_scenery()
	rm = RaceManager.new()
	get_tree().root.add_child(rm)
	var e: Array[Dictionary] = []
	for i in 6:
		e.append({name = String(ROSTER[i][0]), char_id = ROSTER[i][0], weight = ROSTER[i][1], human = i == 0, player_index = 0 if i == 0 else -1, difficulty = &"hard"})
	rm.setup(t, e)
	var rng := RandomNumberGenerator.new()
	rng.seed = 7
	for r in rm.racers:
		rm.add_driver(AiDriver.new(r, t, 0.8 + 0.04 * r.id, rng))
		var vis := KartVisual.new()
		r.kart.body.add_child(vis)
		vis.setup(r.char_id, r.weight)
		var fx := KartFx.attach(r.kart)
		fx.set_feather_color(KartVisual.PAINT[r.char_id].lightened(0.5))
		r.kart.get_node("Body/Placeholder").visible = false
	var wfx := WorldFx.new()
	get_tree().root.add_child(wfx)
	wfx.setup(rm)
	cam = CameraRig.new()
	get_tree().root.add_child(cam)
	cam.current = true
	cam.follow(rm.racers[0].kart, t)
	wfx.add_rain(cam)
	var layer := CanvasLayer.new()
	get_tree().root.add_child(layer)
	hud = Hud.make()
	layer.add_child(hud)
	hud.setup(rm, rm.racers[0], cam)
	Quality.apply(get_tree().root, Quality.HIGH)
	rm.start()

func _ready() -> void:
	_setup()

func _process(_dt: float) -> void:
	frame += 1
	if PLAN.has(frame):
		var p: Array = PLAN[frame]
		cam.set_view(p[0])
		match p[1]:
			"rain":
				t.rain.begin(rm)
			"hit":
				rm.racers[0].kart.hit(&"spin")
			"zh":
				I18n.set_lang(&"zh")
	if PLAN.has(frame - 12):
		get_tree().root.get_texture().get_image().save_png("%s/rp_%04d.png" % [out, frame])
	if frame > last:
		get_tree().quit()
