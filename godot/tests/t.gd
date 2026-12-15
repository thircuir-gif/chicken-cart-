class_name T
extends RefCounted
## Tiny assertion helpers for the headless test runner.

static var failures: Array[String] = []
static var current := ""

static func fail(msg: String) -> void:
	failures.append("%s: %s" % [current, msg])

static func ok(cond: bool, msg := "expected true") -> void:
	if not cond:
		fail(msg)

static func eq(a: Variant, b: Variant, msg := "") -> void:
	var num := func(v): return v is int or v is float
	var same: bool = (a == b) if (num.call(a) and num.call(b)) else (typeof(a) == typeof(b) and a == b)
	if not same:
		fail("%s expected %s, got %s" % [msg, str(b), str(a)])

static func near(a: float, b: float, eps: float, msg := "") -> void:
	if absf(a - b) > eps:
		fail("%s expected %s ± %s, got %s" % [msg, b, eps, a])
