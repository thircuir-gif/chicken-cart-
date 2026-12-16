extends Node
## Dev: draw calls, objects and triangles per frame in a one-player Barnyard race.
##   godot --path . --rendering-driver opengl3 -s res://scripts/dev/launch.gd -- res://scripts/dev/render_stats.gd

func _ready() -> void:
	Game.start_race({players = 1, picks = [Prefs.pick(0)]})
	for i in 240:
		await get_tree().process_frame
	var rs := RenderingServer
	for q in [Quality.LOW, Quality.HIGH]:
		Quality.apply(Game.screen, q)
		for i in 10:
			await get_tree().process_frame
		var vp: SubViewport = (Game.screen as RaceScene).viewports[0]
		var r := vp.get_viewport_rid()
		print("STATS q=%d draws=%d objects=%d prims=%d video_mem=%dMB" % [q,
			rs.viewport_get_render_info(r, RenderingServer.VIEWPORT_RENDER_INFO_TYPE_VISIBLE, RenderingServer.VIEWPORT_RENDER_INFO_DRAW_CALLS_IN_FRAME),
			rs.viewport_get_render_info(r, RenderingServer.VIEWPORT_RENDER_INFO_TYPE_VISIBLE, RenderingServer.VIEWPORT_RENDER_INFO_OBJECTS_IN_FRAME),
			rs.viewport_get_render_info(r, RenderingServer.VIEWPORT_RENDER_INFO_TYPE_VISIBLE, RenderingServer.VIEWPORT_RENDER_INFO_PRIMITIVES_IN_FRAME),
			rs.get_rendering_info(RenderingServer.RENDERING_INFO_VIDEO_MEM_USED) / 1048576])
		print("STATS shadow draws=%d prims=%d" % [
			rs.viewport_get_render_info(r, RenderingServer.VIEWPORT_RENDER_INFO_TYPE_SHADOW, RenderingServer.VIEWPORT_RENDER_INFO_DRAW_CALLS_IN_FRAME),
			rs.viewport_get_render_info(r, RenderingServer.VIEWPORT_RENDER_INFO_TYPE_SHADOW, RenderingServer.VIEWPORT_RENDER_INFO_PRIMITIVES_IN_FRAME)])
	get_tree().quit()
