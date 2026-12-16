class_name BarnyardLayout
extends RefCounted
## The Barnyard Run lap, ported from the old game's layout (cm) at x3 horizontally and x2.5 vertically.

const H := 0.03     # cm -> m, horizontal
const V := 0.025    # cm -> m, vertical
const LOFT_Y := 300.0 * V
const LANE_GAP := 450.0 * H
const BARN_FLAT := 1300.0 * H
const BARN_RAMP := 1500.0 * H
const WIDTH := 9.0
const BARN_WIDTH := 8.0

static func _s(b: LayoutBuilder, cm: float, dy_cm := 0.0) -> LayoutBuilder:
	return b.straight(cm * H, dy_cm * V)

static func builder() -> LayoutBuilder:
	var b := LayoutBuilder.new(Vector3.ZERO, 0.0)
	b.width(WIDTH)
	_s(b, 1420).mark(&"hump1")
	_s(b, 450, 80); _s(b, 450, -80); _s(b, 900)  # land before the bend into the barn
	b.right(900 * H, 90); _s(b, 500).mark(&"barnIn")
	b.rigid(true).width(BARN_WIDTH)
	b.straight(BARN_FLAT).mark(&"rampStart").straight(BARN_RAMP, LOFT_Y).mark(&"rampTop")
	b.left(LANE_GAP, 180).mark(&"loftLane").straight(BARN_FLAT + BARN_RAMP).mark(&"loftDoor")
	b.width(WIDTH)
	_s(b, 1200, -300).mark(&"hayEnd")
	b.rigid(false)
	_s(b, 600); b.right(800 * H, 90)
	_s(b, 800).mark(&"pen"); b.left(1050 * H, 180).mark(&"penEnd")
	_s(b, 900).mark(&"crossing"); _s(b, 500)
	_s(b, 500, 160).mark(&"crest2"); _s(b, 500, -160); _s(b, 200)
	_s(b, 700, 220).mark(&"jump"); _s(b, 1000, -220).mark(&"landing"); _s(b, 300)
	b.left(1600 * H, 35).mark(&"field"); _s(b, 900, 90); _s(b, 900, -90)
	b.right(1600 * H, 70); _s(b, 900, 130); _s(b, 900, -130)
	b.left(1600 * H, 35).mark(&"fieldEnd")
	b.left(900 * H, 90); _s(b, 1500)
	b.left(900 * H, 90).mark(&"home"); _s(b, 700); _s(b, 500, 100).mark(&"hump0"); _s(b, 500, -100)
	b.right(1100 * H, 35).mark(&"farmhouse"); _s(b, 400); b.left(1100 * H, 70); _s(b, 400); b.right(1100 * H, 35).mark(&"farmhouseEnd")
	_s(b, 300)
	return b
