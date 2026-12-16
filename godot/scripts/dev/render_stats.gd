extends Node
## Dev: draw calls and triangles per frame in a Barnyard race, built at a given quality, with the
## player's kart dropped at the start and middle of every themed section; prints each and the worst.
##   godot --path . --rendering-driver opengl3 --resolution 1280x720 -s res://scripts/dev/launch.gd -- res://scripts/dev/render_stats.gd quality=2 players=1

func _ready() -> void:
	var q := Quality.HIGH
	var players := 1
	var detail := ""
	for a: String in OS.get_cmdline_user_args():
		if a.begins_with("quality="):
			q = int(a.get_slice("=", 1))
		elif a.begins_with("detail="):
			detail = a.get_slice("=", 1)
		elif a.begins_with("players="):
			players = int(a.get_slice("=", 1))
	Quality.level = q
	var picks := []
	for i in players:
		picks.append(Prefs.pick(i))
	Game.start_race({players = players, picks = picks})
	while not (Game.screen is RaceScene and (Game.screen as RaceScene).is_built()):
		await get_tree().process_frame
	var rs := Game.screen as RaceScene
	for i in 60:
		await get_tree().process_frame
	var t := rs.track as Barnyard
	if OS.get_environment("NO_SHADOW") != "":
		for l: DirectionalLight3D in rs.find_children("*", "DirectionalLight3D", true, false):
			l.shadow_enabled = false
	var worst := {draws = 0, prims = 0, shadow = 0, where = ""}
	for r in BarnyardSections.ranges(t):
		for frac: float in [0.05, 0.5]:
			var d := fposmod(float(r.from) + BarnyardSections.length_of(t, r) * frac, t.path.length)
			for k in players:
				var racer := rs.player_racer(k)
				var p := t.path.point_at(d, (k - 0.5) * 3.0 * float(players - 1)) + Vector3.UP * 0.6
				racer.kart.respawn(Transform3D(Basis.looking_at(t.path.tangent_at(d)), p))
			for i in 25:
				await get_tree().process_frame
			var s := _stats(rs)
			var where := "%s@%.0f%%" % [r.id, frac * 100.0]
			if detail == where:
				_breakdown(rs)
			print("STATS q=%d players=%d %-14s draws=%d prims=%d shadow_draws=%d" % [q, players, where, s.draws, s.prims, s.shadow])
			if s.draws > worst.draws:
				worst = {draws = s.draws, prims = maxi(worst.prims, s.prims), shadow = s.shadow, where = where}
			else:
				worst.prims = maxi(worst.prims, s.prims)
	print("WORST q=%d players=%d draws=%d (%s) prims=%d shadow_draws=%d video_mem=%dMB" % [q, players, worst.draws, worst.where,
		worst.prims, worst.shadow, RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_VIDEO_MEM_USED) / 1048576])
	get_tree().quit()

func _stats(rs: RaceScene) -> Dictionary:
	var out := {draws = 0, prims = 0, shadow = 0}
	var R := RenderingServer
	for vp in rs.viewports:
		var r := vp.get_viewport_rid()
		out.draws += R.viewport_get_render_info(r, R.VIEWPORT_RENDER_INFO_TYPE_VISIBLE, R.VIEWPORT_RENDER_INFO_DRAW_CALLS_IN_FRAME)
		out.prims += R.viewport_get_render_info(r, R.VIEWPORT_RENDER_INFO_TYPE_VISIBLE, R.VIEWPORT_RENDER_INFO_PRIMITIVES_IN_FRAME)
		out.shadow += R.viewport_get_render_info(r, R.VIEWPORT_RENDER_INFO_TYPE_SHADOW, R.VIEWPORT_RENDER_INFO_DRAW_CALLS_IN_FRAME)
	return out

## Rough split of what the first camera sees: surfaces and triangles per group of the scene tree
## (frustum and draw distance checked on each instance's box).
func _breakdown(rs: RaceScene) -> void:
	var cam := rs.viewports[0].get_camera_3d()
	var planes := cam.get_frustum()
	var groups := {}
	for g: GeometryInstance3D in rs.find_children("*", "GeometryInstance3D", true, false):
		if not g.is_visible_in_tree():
			continue
		var box := g.global_transform * g.get_aabb()
		var inside := true
		if OS.get_environment("SHADOW_BD") != "":
			planes = []
			if g.cast_shadow == GeometryInstance3D.SHADOW_CASTING_SETTING_OFF or box.get_center().distance_to(cam.global_position) > 130.0 + box.size.length() * 0.5:
				continue
		for pl in planes:
			var far := box.get_support(pl.normal)
			if pl.distance_to(far) > 0.0 and pl.distance_to(box.get_support(-pl.normal)) > 0.0:
				inside = false
				break
		if not inside:
			continue
		if g.visibility_range_end > 0.0 and box.get_center().distance_to(cam.global_position) > g.visibility_range_end:
			continue
		var surf := 0
		var tris := 0
		if g is MeshInstance3D and (g as MeshInstance3D).mesh != null:
			var m := (g as MeshInstance3D).mesh
			surf = m.get_surface_count()
			tris = _tris(m)
		elif g is MultiMeshInstance3D and (g as MultiMeshInstance3D).multimesh != null:
			var mm := (g as MultiMeshInstance3D).multimesh
			if mm.mesh != null:
				surf = mm.mesh.get_surface_count()
				tris = _tris(mm.mesh) * (mm.visible_instance_count if mm.visible_instance_count >= 0 else mm.instance_count)
		if g.get_parent().name == &"Batched" and tris > 15000:
			print("    big chunk at %s dist %.0f far %.0f tris %d %s" % [g.global_position, box.get_center().distance_to(cam.global_position), g.visibility_range_end, tris, g.get_meta(&"sources", {})])
		var n: Node = g
		var path := []
		while n != rs.track and n != rs and n != null:
			var nm := String(n.name).get_slice("_", 0)
			if nm.begins_with("@") and n.get_parent() != null and n.get_parent().name == &"Life":
				nm = "+".join(n.get_children().slice(0, 2).map(func(k: Node) -> String: return String(k.name).get_slice("_", 0).left(10)))
			path.push_front(nm)
			n = n.get_parent()
		var key := "/".join(path.slice(0, 3 if path.size() > 1 and path[1] == "Life" else 2))
		var e: Array = groups.get(key, [0, 0, 0])
		groups[key] = [e[0] + surf, e[1] + tris, e[2] + 1]
	var keys := groups.keys()
	keys.sort_custom(func(a, b) -> bool: return groups[a][0] > groups[b][0])
	for k in keys.slice(0, 25):
		print("  %-40s surfaces=%4d tris=%7d nodes=%d" % [k, groups[k][0], groups[k][1], groups[k][2]])

static var _tri_cache := {}
func _tris(m: Mesh) -> int:
	if not _tri_cache.has(m):
		_tri_cache[m] = m.get_faces().size() / 3
	return _tri_cache[m]
