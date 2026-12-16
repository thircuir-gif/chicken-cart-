class_name Racer
extends RefCounted
## One entrant's race state.

var id := 0
var name := ""
var char_id := &"rosie"
var weight := &"medium"
var human := false
var player_index := -1
var difficulty := &"hard"
var kart: Kart
var race_dist := 0.0       # metres travelled along the lap direction since the start line (can be negative)
var track_dist := 0.0      # position along the lap 0..L
var lap := 0
var place := 1
var finished := false
var finish_time := 0.0
var item := &""
var item_count := 0
var stuck_time := 0.0
var respawn_in := -1.0
var wrong_way := 0.0
var start_press := -1.0    # countdown remaining when throttle was first pressed
var best_dist := -INF       # furthest race distance reached (for the stuck rule)
var no_progress := 0.0
