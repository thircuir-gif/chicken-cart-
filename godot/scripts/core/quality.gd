class_name Quality
extends RefCounted
## Graphics quality: low / medium / high. iPhone and other phones default to low.

const LOW := 0
const MEDIUM := 1
const HIGH := 2

static var level := -1

static func current() -> int:
	if level < 0:
		level = default_level()
	return level

static func default_level() -> int:
	if OS.has_feature("web_ios") or OS.has_feature("web_android") or OS.has_feature("mobile"):
		return LOW
	return HIGH

## Particle count for a quality level (low gets a quarter, medium half).
static func particles(n: int, q := -1) -> int:
	if q < 0:
		q = current()
	return maxi(1, [n / 4, n / 2, n][q])

static func shadows(q := -1) -> bool:
	if q < 0:
		q = current()
	return q >= MEDIUM

## Applies the level to the lights and environment under `root` and to the viewport.
static func apply(root: Node, q := -1) -> void:
	if q < 0:
		q = current()
	for n in root.find_children("*", "DirectionalLight3D", true, false):
		var l: DirectionalLight3D = n
		l.shadow_enabled = shadows(q)
		l.directional_shadow_max_distance = [60.0, 90.0, 120.0][q]
		l.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	for n in root.find_children("*", "OmniLight3D", true, false):
		(n as OmniLight3D).shadow_enabled = false
	for n in root.find_children("*", "WorldEnvironment", true, false):
		var env: Environment = (n as WorldEnvironment).environment
		if env:
			env.glow_enabled = q >= MEDIUM
	var vp := root.get_viewport()
	if vp:
		vp.msaa_3d = Viewport.MSAA_DISABLED if q == LOW else Viewport.MSAA_2X
		vp.scaling_3d_scale = 0.75 if q == LOW else 1.0
