class_name KartInput
extends RefCounted
## What a driver (human or computer) asks the kart to do this frame.

var throttle := 0.0   # 0..1
var brake := 0.0      # 0..1 (also reverses when slow)
var steer := 0.0      # -1 = left .. 1 = right
var drift := false    # held: drift / hop; in the air: trick
var item := false     # use item forward
var item_back := false # use item backwards / drop

func clear() -> void:
	throttle = 0.0
	brake = 0.0
	steer = 0.0
	drift = false
	item = false
	item_back = false
