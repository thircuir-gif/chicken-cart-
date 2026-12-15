extends SceneTree
## Headless test runner: godot --headless -s res://tests/runner.gd [-- filter]
## Runs every `test_*` method of every res://tests/test_*.gd file. Each test gets a fresh
## `stage` Node3D in the tree (freed afterwards) and may `await`.

func _initialize() -> void:
	_run.call_deferred()

func _run() -> void:
	var filter := ""
	var args := OS.get_cmdline_user_args()
	if args.size() > 0:
		filter = args[0]
	var files: Array[String] = []
	for f in DirAccess.get_files_at("res://tests"):
		if f.begins_with("test_") and f.ends_with(".gd"):
			files.append(f)
	files.sort()
	var passed := 0
	var failed: Array[String] = []
	for f in files:
		var script: GDScript = load("res://tests/" + f)
		if script == null or not script.can_instantiate():
			failed.append("%s: does not load" % f)
			continue
		for m in script.get_script_method_list():
			var name: String = m["name"]
			if not name.begins_with("test_"):
				continue
			var full := f.trim_suffix(".gd") + "." + name
			if filter != "" and not full.contains(filter):
				continue
			var obj: Object = script.new()
			var stage := Node3D.new()
			stage.name = "Stage"
			root.add_child(stage)
			if "stage" in obj:
				obj.set("stage", stage)
			if "tree" in obj:
				obj.set("tree", self)
			T.failures.clear()
			T.current = full
			await obj.call(name)
			stage.queue_free()
			await process_frame
			if T.failures.is_empty():
				passed += 1
			else:
				failed.append_array(T.failures)
	for msg in failed:
		print("FAIL ", msg)
	print("%d passed, %d failed" % [passed, failed.size()])
	quit(1 if failed.size() > 0 else 0)
