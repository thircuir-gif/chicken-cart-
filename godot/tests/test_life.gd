extends RefCounted
## Crowds that cheer, farmers at work, chimney smoke and birds.

var stage: Node3D
var tree: SceneTree

func _dressed(q: int) -> Barnyard:
	var t := Barnyard.new()
	stage.add_child(t)
	t.add_scenery(q)
	return t

func _crowds(root: Node) -> Array:
	return root.find_children("*", "Node3D", true, false).filter(func(n: Node) -> bool: return n is FarmLife.Crowd)

func test_crowd_counts() -> void:
	for q in [Quality.LOW, Quality.MEDIUM, Quality.HIGH]:
		var t := _dressed(q)
		var total := 0
		var ids: Array[StringName] = []
		for c: FarmLife.Crowd in _crowds(t.scenery):
			total += c.count
			ids.append(c.id)
		T.eq(total, Quality.crowd(q), "crowd on level %d" % q)
		T.ok(&"green" in ids and &"jump" in ids and &"pub" in ids, "green, jump and pub crowds (%s)" % str(ids))
		t.queue_free()
		await tree.process_frame

func test_cheer_raises_excitement() -> void:
	var c := FarmLife.Crowd.new()
	stage.add_child(c)
	c.setup(Transform3D.IDENTITY, 10, 8.0)
	c.cheer()
	await tree.process_frame
	T.ok(c.excitement > 0.9, "cheering: %f" % c.excitement)
	await H.steps(tree, 200)
	T.ok(c.excitement < 0.2, "calms down after 3 s: %f" % c.excitement)

func test_chimneys_smoke() -> void:
	var t := _dressed(Quality.HIGH)
	var anchors := t.scenery.find_children("chimney", "Node3D", true, false)
	T.ok(anchors.size() >= 3, "some chimneys (%d)" % anchors.size())
	var bare := 0
	for a: Node in anchors:
		if a.get_children().filter(func(n: Node) -> bool: return n is FarmLife.Smoke).is_empty():
			bare += 1
	T.eq(bare, 0, "every chimney smokes")

func test_birds_by_quality() -> void:
	for q in [Quality.LOW, Quality.HIGH]:
		var t := _dressed(q)
		var flocks := t.scenery.find_children("*", "Node3D", true, false).filter(func(n: Node) -> bool: return n is FarmLife.BirdFlock)
		T.eq(flocks.size(), [1, 2, 3][q], "bird flocks on level %d" % q)
		t.queue_free()
		await tree.process_frame

func test_race_go_cheers() -> void:
	var rs := RaceScene.make({players = 1, picks = [{char_id = &"henrietta", weight = &"medium", difficulty = &"hard", view = &"chase"}], scenery = true, touch = false})
	var layer := CanvasLayer.new()
	stage.add_child(layer)
	layer.add_child(rs)
	if not rs.is_built():
		await rs.built
	var green: FarmLife.Crowd = null
	for c: FarmLife.Crowd in _crowds(rs.track):
		if c.id == &"green":
			green = c
	T.ok(green != null, "a green crowd")
	rs.begin()
	await rs.race.go
	await H.steps(tree, 20)
	T.ok(green != null and green.excitement > 0.5, "the green cheers at GO: %f" % (green.excitement if green else -1.0))
	layer.queue_free()
