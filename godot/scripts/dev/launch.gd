extends SceneTree
## Dev launcher: loads a Node script after the autoloads exist and adds it to the tree.
##   godot --path . -s res://scripts/dev/launch.gd -- res://scripts/dev/<script>.gd [args...]
## The script's node may call get_tree().quit() when done.

func _initialize() -> void:
	var args := OS.get_cmdline_user_args()
	var node: Node = (load(args[0]) as GDScript).new()
	root.add_child.call_deferred(node)
