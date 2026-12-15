# Chicken Cart in Godot — Phase 1 (Barnyard) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Godot 4.8 version of Chicken Cart with the Barnyard Run rebuilt in full (fast physics karts, 10 items, shortcuts, events, Blender-modelled clay chickens), playable on the web at `/chicken-cart-/next/` with 1–2 players, English/Chinese, touch controls and sound.

**Architecture:** A new Godot project in `godot/` next to the old web game. Game logic is GDScript in small scripts (track maths, kart physics on a Jolt sphere body, race manager, items, AI) with a headless GDScript test runner. Models come from Blender Python scripts in `art/` (saved as .blend, exported as .glb into the project); sounds from Python scripts in `tools/`. CI exports the web build into `dist/next/` beside the old game.

**Tech Stack:** Godot 4.8 stable (GDScript, Jolt Physics, Compatibility renderer, web export without threads), Blender 5.3 via the `bpy` Python module, Python 3 + numpy for sounds, Playwright for web screenshots and e2e, GitHub Actions + Pages.

**Spec:** `docs/superpowers/specs/2026-12-15-godot-rebuild-design.md`

## Global Constraints

- Godot `4.8.stable`; renderer `gl_compatibility` on all platforms; `physics/3d/physics_engine="Jolt Physics"`; `textures/vram_compression/import_etc2_astc=true`; web export `variant/thread_support=false`.
- Units are metres, y up, a kart drives along −Z of its own basis.
- Old game untouched at the site root; the new one at `/chicken-cart-/next/`.
- Everything original: no names, characters or looks from existing games or films.
- Hits from items: spin-out (≈1 s) or flip (≈1.5 s). Hazards: slow down only (bump, no spin).
- Top speed ≈ 30% above the old game (old medium kart ≈ 26 m/s ⇒ new ≈ 34 m/s; light/heavy scale as before).
- All player-facing text goes through `I18n.t(key)` with both `en` and `zh` entries.
- Every model is produced by a script in `art/` that also saves its `.blend` under `art/blend/`.
- Commit messages end with the session's two attribution lines; no model names in commits.
- Tests: `godot/tests/run.sh` runs all headless tests and exits non-zero on any failure.

## Review Focus

1. A kart at top speed hitting a wall, a ramp lip or another kart must not tunnel through the road or fall out of the world; if it does fall, it is respawned on the road within 3 s. (Task 3 test `test_respawn_after_fall`, Task 7 test `test_lap_without_fall` on the real layout.)
2. A race must always end: karts stuck behind the tractor, in the stampede or in the pond get respawned, and the race ends 30 s after the first human finishes. (Task 4 `test_race_ends_after_timeout`, Task 5 `test_ai_finishes_barnyard`.)
3. iPhone: touch steering and gas held at the same time with two fingers; portrait shows "turn your phone". (Task 11 Playwright touch spec.)
4. Web audio may only start after a user gesture; the game must not stall or error when sound is blocked. (Task 12 `test_audio_muted_without_context` + e2e checks console errors.)
5. Switching language or view during the countdown or a race updates the HUD without breaking the race. (Task 11 `test_language_switch_in_race`.)

---

### Task 1: Project scaffold, test runner, web export and deploy

**Files:**
- Create: `godot/project.godot`, `godot/export_presets.cfg`, `godot/icon.svg`, `godot/main.tscn`, `godot/scripts/main.gd`
- Create: `godot/tests/runner.gd`, `godot/tests/run.sh`, `godot/tests/test_smoke.gd`
- Create: `tools/godot-setup.sh` (downloads Godot 4.8 + web templates into `$HOME/godot` if missing), `tools/godot-export.sh` (imports and exports web into `dist/next/`)
- Modify: `.github/workflows/deploy.yml` (after `npm run build`: run `tools/godot-setup.sh`, `godot/tests/run.sh`, `tools/godot-export.sh`), `.gitignore` (`godot/.godot/`, `art/__pycache__/`)

**Interfaces:**
- Produces: test files are `godot/tests/test_*.gd` extending `RefCounted`; every method named `test_*` runs; a method may `await` (gets `runner.tree` as `tree` property set before the call); assertions via `T.eq(a, b, msg)`, `T.ok(cond, msg)`, `T.near(a, b, eps, msg)` from `godot/tests/t.gd` (static, record failures).
- Produces: `GODOT` env var or `$HOME/godot/godot` binary path used by all scripts.

- [ ] Step 1: write `test_smoke.gd` with `test_truth` (`T.ok(true)`) and `test_fails_on_purpose` (`T.eq(1, 2)`); write the runner and `run.sh`.
- [ ] Step 2: run `godot/tests/run.sh` — Expected: exit 1, report names `test_fails_on_purpose`.
- [ ] Step 3: delete the purposeful failure; run again — Expected: exit 0, "1 passed".
- [ ] Step 4: `tools/godot-export.sh` — Expected: `dist/next/index.html`, `index.wasm`, `index.pck` exist; Playwright loads it with no page errors and the console shows the main scene's ready line.
- [ ] Step 5: commit.

### Task 2: Track maths and road builder

**Files:**
- Create: `godot/scripts/track/layout_builder.gd` (`class_name LayoutBuilder`), `godot/scripts/track/track_path.gd` (`class_name TrackPath`), `godot/scripts/track/road_builder.gd` (`class_name RoadBuilder`)
- Test: `godot/tests/test_track.gd`

**Interfaces:**
- Produces `LayoutBuilder` (turtle, metres, degrees): `straight(len: float, dy := 0.0) -> LayoutBuilder`, `left(radius, deg, dy := 0.0)`, `right(radius, deg, dy := 0.0)`, `mark(name: StringName)`, `width(w: float)` (applies from here on), `rigid(on: bool)`, `build() -> Dictionary {points: PackedVector3Array, widths: PackedFloat32Array, marks: Dictionary[name → distance m]}`; closing error spread over non-rigid points like the old `close()`.
- Produces `TrackPath.new(points, widths)`: `length: float`; `project(p: Vector3, hint_t := -1.0) -> Dictionary {t (0..1), dist (m along), lateral (+ = right), on_road, width, y}`; `point_at(dist: float, lateral := 0.0) -> Vector3`; `tangent_at(dist) -> Vector3`; `right_at(dist) -> Vector3`; samples every 0.5 m, Catmull-Rom.
- Produces `RoadBuilder.build(path: TrackPath, opts: Dictionary) -> Node3D` holding road `MeshInstance3D` (UVs along length), shoulders, optional walls (`opts.walls: Array[[from_m, to_m, side]]`), banking (`opts.bank: Array[[from_m, to_m, degrees]]`), and a `StaticBody3D` with trimesh collision in layer 1; surface name stored as metadata `surface` on each body (`road`, `grass`, `mud`, `wood`, `straw`).

- [ ] Step 1: tests — `test_square_closes` (4 × `right(10, 90)` + straights → closing gap < 0.01 m), `test_marks_distances`, `test_project_centre_and_lateral` (point 2 m right of the middle of a straight → lateral ≈ 2, on_road for width 6), `test_project_hint_picks_upper_level` (two stacked lanes 3 m apart; hint chooses), `test_road_has_collision` (raycast down from 5 m above `point_at(20)` hits at y ≈ path y).
- [ ] Step 2: run — Expected: FAIL (classes missing).
- [ ] Step 3: implement the three classes.
- [ ] Step 4: run — Expected: all pass.
- [ ] Step 5: commit.

### Task 3: Kart physics

**Files:**
- Create: `godot/scripts/race/kart_input.gd` (`class_name KartInput`: `throttle, brake, steer (−1..1), drift: bool, item: bool, item_back: bool`), `godot/scripts/race/kart_tuning.gd` (`class_name KartTuning extends Resource`, presets `light/medium/heavy`), `godot/scripts/race/kart.gd` (`class_name Kart extends Node3D`), `godot/scenes/kart.tscn`
- Test: `godot/tests/test_kart.gd` (uses a flat test road from Task 2 and a ramp)

**Interfaces:**
- Consumes: `RoadBuilder` collision bodies with `surface` metadata.
- Produces `Kart`: `input: KartInput`, `tuning: KartTuning`, `easy: bool`, `grip_mul := 1.0`; `speed() -> float`; `forward() -> Vector3`; `hit(kind: StringName) -> bool` (`&"spin"`, `&"flip"`, `&"bump"`; returns false when shielded/invulnerable/invincible); `boost(seconds: float, power := 1.0)`; `set_shield(seconds)`; `set_invincible(seconds)`; `respawn(xf: Transform3D)`; `in_air() -> bool`; `surface() -> StringName`; signals `drift_level_changed(level: int)`, `boosted(kind: StringName)`, `landed(air_time: float)`, `tricked()`, `got_hit(kind)`, `fell()`. Body = Jolt `RigidBody3D` sphere r 0.5 m, visual node `Body` follows with ground-aligned tilt and lean.
- Tuning values (medium): top speed 34 m/s, accel to 30 m/s in ≈ 3 s, off-road top ×0.55, mud ×0.4, boost +35%; drift levels at 0.6 s / 1.3 s / 2.2 s → boosts 0.5 / 0.9 / 1.4 s; light: top ×0.97, accel ×1.12, pushed more; heavy: top ×1.04, accel ×0.88, pushes others.

- [ ] Step 1: tests — `test_reaches_top_speed` (full throttle 6 s: speed within 5% of 34), `test_steer_left` (steer −1 for 1 s at speed → heading turned left by > 30°; steer −1 = left), `test_offroad_slower`, `test_drift_charges_and_boosts` (drift + steer 2.5 s, release → level 3 reached, speed > top for 1 s), `test_spin_slows_and_recovers`, `test_shield_blocks_hit`, `test_ramp_jump_and_trick` (off a 15° ramp at speed: in air > 0.4 s, drift pressed in air → `tricked`, landing gives boost), `test_heavy_pushes_light` (side impact: light moves more), `test_respawn_after_fall` (drive off the edge: `fell` emitted and kart back on road < 3 s when the race helper respawns — here: `fell` fires when y < path y − 6).
- [ ] Step 2: run — Expected: FAIL.
- [ ] Step 3: implement `Kart`, `KartTuning`, `kart.tscn`.
- [ ] Step 4: run — Expected: all pass; tune numbers until they do, without editing the assertions' spec values.
- [ ] Step 5: commit.

### Task 4: Race manager

**Files:**
- Create: `godot/scripts/race/racer.gd` (`class_name Racer extends RefCounted`: `id, name, kart, human: bool, player_index (−1 for CPU), lap, dist (along track, monotonic), place, finished, finish_time, kernels, item: StringName, item_count, char_id, difficulty`), `godot/scripts/race/race_manager.gd` (`class_name RaceManager extends Node`), `godot/scripts/track/track.gd` (`class_name Track extends Node3D`)
- Test: `godot/tests/test_race.gd` (oval test track)

**Interfaces:**
- Consumes: `TrackPath`, `Kart`.
- Produces `Track`: `path: TrackPath`, `marks: Dictionary`, `laps := 3`, `grid() -> Array[Transform3D]` (6 slots, 2 per row, behind dist 0), `respawn_xf(dist: float) -> Transform3D`, `racing_offset(dist) -> float` (lateral of the racing line), `elements: Node3D` (Task 6/7 add here).
- Produces `RaceManager`: `setup(track: Track, entrants: Array[Dictionary])` (`{name, char_id, weight, human, player_index, difficulty}`), `start()`; `state` ∈ `COUNTDOWN, RACING, FINISHING, DONE`; `countdown: float` (3 s); `race_time`; `racers: Array[Racer]`; `leader_lap()`; signals `countdown_tick(n)`, `go()`, `lap_started(racer, lap)`, `leader_lap_changed(lap)`, `racer_finished(racer)`, `race_over(results: Array[Racer])`; start boost: throttle pressed in the last 0.4 s before go → `kart.boost(1.0)`, pressed earlier than 1.2 s before go → short stall. Respawns karts that fell or are stuck (< 2 m/s off-road for 4 s, or `fell`), placing them at `respawn_xf(dist − 3)`. Lap counting needs passing 3 checkpoints in order (no cheating by reversing). Race ends when all humans finished + 30 s, or all finished.

- [ ] Step 1: tests — `test_countdown_then_go`, `test_lap_counts_only_forward` (drive backwards over the line → lap stays), `test_places_by_distance`, `test_start_boost`, `test_finish_after_three_laps` (teleport karts along), `test_race_ends_after_timeout`, `test_stuck_kart_respawned`.
- [ ] Step 2: run — Expected: FAIL.
- [ ] Step 3: implement.
- [ ] Step 4: run — Expected: pass.
- [ ] Step 5: commit.

### Task 5: Computer drivers

**Files:**
- Create: `godot/scripts/race/ai_driver.gd` (`class_name AiDriver extends RefCounted`)
- Test: `godot/tests/test_ai.gd`

**Interfaces:**
- Consumes: `Racer`, `Track.racing_offset`, `Track.path`, `RaceManager.racers`, hazard list `Track.hazards() -> Array[Dictionary] {pos, radius, moving: bool}` (empty until Task 7).
- Produces `AiDriver.new(racer, track, skill: float 0..1, rng)`; `think(delta, race) -> void` writes `racer.kart.input`; aims at the racing line 8–18 m ahead (speed-scaled), brakes for sharp corners, drifts long corners, steers around hazards and other karts, takes a shortcut with probability by skill, uses items (offensive when someone is within 25 m ahead, defensive behind when being chased, boosts on straights); mild catch-up: skill-based top-speed multiplier 0.94–1.0 plus +3% when > 60 m behind the leading human.

- [ ] Step 1: tests — `test_ai_laps_oval` (5 AIs, 3 laps of the oval < 120 s, no respawn), later `test_ai_finishes_barnyard` (added in Task 7).
- [ ] Step 2: run — Expected: FAIL.
- [ ] Step 3: implement.
- [ ] Step 4: run — Expected: pass.
- [ ] Step 5: commit.

### Task 6: Items, seed boxes and kernels

**Files:**
- Create: `godot/scripts/race/items.gd` (`class_name Items`: `const KINDS := [&"pepper", &"triple_pepper", &"egg", &"corn", &"triple_corn", &"bees", &"muck", &"shield", &"fox", &"golden_worm"]`, `static func roll(place: int, racers: int, rng) -> StringName`, `static func use(race, racer, back: bool)`), `godot/scripts/race/projectiles/*.gd` (corn cob, bee swarm, egg, muck puddle, fox fake box), `godot/scripts/track/seed_box.gd`, `godot/scripts/track/kernel.gd`
- Test: `godot/tests/test_items.gd`

**Interfaces:**
- Consumes: `Kart.hit/boost/set_shield/set_invincible`, `RaceManager.racers`, `Track.elements`.
- Produces: seed boxes (`SeedBox.new()`; Area3D, respawn 2 s, gives `Items.roll`); kernels (`Kernel`, +1 up to 10, kart top speed ×(1 + 0.01·kernels), a hit drops 3 which scatter); `RaceManager.item_used(racer, kind)` and `item_hit(victim, kind, by)` signals for HUD/sound; odds: front (place 1–2) mostly egg/corn/shield/fox/pepper, middle mixed, back (5–6) triple pepper/bees/triple corn/golden worm; golden worm only for place ≥ 4; bees never to place 1–2.

- [ ] Step 1: tests — `test_roll_respects_place` (1000 rolls each bucket), `test_pepper_boosts`, `test_egg_dropped_behind_spins`, `test_corn_bounces_off_wall_and_hits`, `test_bees_home_on_next_ahead_and_flip`, `test_muck_puddle_spins`, `test_shield_blocks_one`, `test_fox_box_flips_toucher`, `test_golden_worm_flips_on_bump`, `test_kernels_add_speed_and_drop_on_hit`, `test_seed_box_respawns`.
- [ ] Step 2: run — Expected: FAIL.
- [ ] Step 3: implement.
- [ ] Step 4: run — Expected: pass.
- [ ] Step 5: commit.

### Task 7: Barnyard layout and track elements

**Files:**
- Create: `godot/scripts/tracks/barnyard_layout.gd` (`static func build() -> Dictionary` from `LayoutBuilder`, port of `src/sim/tracks/barnyardLayout.ts` in metres, plus the pond plank shortcut and the farmhouse gate shortcut), `godot/scripts/tracks/barnyard.gd` (`extends Track`, builds road, walls, banks, elements), `godot/scenes/tracks/barnyard.tscn`
- Create elements in `godot/scripts/track/elements/`: `boost_pad.gd`, `jump_ramp.gd` (marks a trick zone), `breakable.gd` (crate/hay stack; bursts, slows 15%, spits 2 kernels, respawns 8 s), `shortcut.gd` (separate road piece with `open_from_lap`), `hay_hook.gd` (swinging pendulum hazard, bump), `tractor.gd`, `pig.gd`, `stampede.gd` (6 cows crossing the field on the leader's lap 3), `rain.gd` (lap 2: grip ×0.8 except Easy, puddles), `muck_spreader.gd` (lap 2+: new mud patch each lap), `gate.gd` (farmhouse gate opens lap 3)
- Test: `godot/tests/test_barnyard.gd`

**Interfaces:**
- Consumes: everything above; `Track.hazards()` fed by hazard elements.
- Produces: `Barnyard` with `marks` (`barnIn, rampTop, loftDoor, pen, crossing, jump, field, fieldEnd, home, farmhouse, pond`) and `shortcuts() -> Array[Dictionary] {from_dist, to_dist, open_from_lap}` used by AI.

- [ ] Step 1: tests — `test_layout_closes` (gap < 0.05 m), `test_lap_length` (380–440 m), `test_loft_above_barn_floor` (≥ 2.9 m with walls), `test_three_shortcuts_shorter`, `test_gate_closed_until_lap3`, `test_rain_lap2_not_easy`, `test_stampede_lap3`, `test_hazards_bump_not_spin`, `test_lap_without_fall` (scripted driver on the racing line does a lap without `fell`), `test_ai_finishes_barnyard` (5 AI, 3 laps, all finish < 200 s, ≤ 2 respawns each).
- [ ] Step 2: run — Expected: FAIL.
- [ ] Step 3: implement.
- [ ] Step 4: run — Expected: pass.
- [ ] Step 5: commit.

### Task 8: Blender pipeline, chickens and karts

**Files:**
- Create: `art/lib/clay.py` (clay material with vertex colour + shared clay normal texture, `blob()`, `capsule()`, `lumpify(obj, amount)`, `export_glb(objs, path)`, `save_blend(path)`), `art/chickens.py` (6 chickens with armature + actions `idle, boost, spin, celebrate, sulk, steer_l, steer_r`), `art/karts.py` (light/medium/heavy karts, wheels as separate nodes `wheel_fl/fr/rl/rr`), `art/build_all.py`, `art/README.md` (how to open/edit on a Mac)
- Create: `godot/assets/models/chickens/*.glb`, `godot/assets/models/karts/*.glb`, `godot/assets/textures/clay_normal.png`; `godot/scripts/race/kart_visual.gd` (spins wheels, plays chicken actions from kart state)
- Test: `godot/tests/test_models.gd`

**Interfaces:**
- Produces chicken ids `&"rosie", &"pepper"…` — final list: six original names chosen in this task, used by `I18n` keys `char_<id>` and select screen; each glb has node `Chicken` with `AnimationPlayer` holding the actions above; kart glbs have `Seat` marker node.

- [ ] Step 1: tests — `test_all_chickens_load_with_actions`, `test_karts_have_wheels_and_seat`.
- [ ] Step 2: run — Expected: FAIL (files missing).
- [ ] Step 3: write the Blender scripts; `python3 art/build_all.py` writes `.blend` + `.glb`; Godot imports.
- [ ] Step 4: run tests — Expected: pass; Playwright/editor screenshot of all six chickens in karts looks like clay, not polygons.
- [ ] Step 5: commit.

### Task 9: Farm models and Barnyard scenery

**Files:**
- Create: `art/farm.py` (barn with interior, loft, doors; farmhouse; tractor; muck spreader; pig; cow; goat; sheepdog; crow; cat; farmer; windmill; washing line; hay bales; crates; fences; trees; pond with ducks; seed box; kernel; boost-pad straw arrows), outputs `godot/assets/models/farm/*.glb`
- Create: `godot/scripts/tracks/barnyard_scenery.gd` (places models, terrain mesh with rolling hills that meets the road, sky, fog, sun), animal life scripts (`dog.gd`, `crows.gd`, `farmer.gd`, …)
- Test: `godot/tests/test_scenery.gd`

- [ ] Step 1: tests — `test_farm_models_load`, `test_scenery_not_on_road` (no solid prop within road width of the centreline except intended hazards), `test_terrain_under_road` (terrain below road everywhere, ≤ 1.5 m below at the edges).
- [ ] Step 2: run — Expected: FAIL.
- [ ] Step 3: implement.
- [ ] Step 4: run — Expected: pass; screenshots of barn, loft jump, pig pen, tractor, field, rain.
- [ ] Step 5: commit.

### Task 10: Cameras, HUD and effects

**Files:**
- Create: `godot/scripts/race/camera_rig.gd` (views `chase, far, high, eyes`; FOV 70→84 with speed; shake on landing/hit/boost; stays inside the barn), `godot/scripts/ui/hud.gd` + `godot/scenes/ui/hud.tscn` (place, lap, item slot with roll animation, kernels, minimap, countdown, "WRONG WAY", final lap banner, event banners "Rain!", "Stampede!"), `godot/scripts/fx/*.gd` (speed lines, drift sparks by level, boost flames, dust/grass, feathers on hit, rain, splash), `godot/scripts/core/quality.gd`
- Test: `godot/tests/test_camera_hud.gd`

- [ ] Step 1: tests — `test_view_cycle`, `test_fov_widens_with_speed`, `test_camera_inside_barn_walls`, `test_hud_shows_place_and_lap`, `test_wrong_way_after_2s_backwards`.
- [ ] Step 2: run — Expected: FAIL.
- [ ] Step 3: implement.
- [ ] Step 4: run — Expected: pass.
- [ ] Step 5: commit.

### Task 11: Menus, players, input, touch, languages, prefs

**Files:**
- Create: `godot/scripts/core/i18n.gd` (autoload `I18n`: `t(key) -> String`, `lang`, `set_lang(code)`, signal `changed`; tables `en`, `zh`), `godot/scripts/core/prefs.gd` (autoload `Prefs`, `user://prefs.cfg`: lang, quality, per-player view/difficulty/char/weight), `godot/scripts/core/game.gd` (autoload `Game`: scene flow `title → select → race → results`), `godot/scripts/ui/title.gd`, `select.gd`, `pause.gd`, `results.gd`, `touch_controls.gd`, `godot/scripts/race/player_input.gd` (maps keyboard/gamepad/touch for player 0/1 to `KartInput`), `godot/scenes/race.tscn` (1 or 2 `SubViewport`s side by side), `godot/assets/fonts/` (subset CJK font + latin display font, OFL licence files)
- Create: `tools/subset_font.py`
- Test: `godot/tests/test_ui.gd`, `e2e-godot/flow.spec.ts`, `e2e-godot/touch.spec.ts` (Playwright against `dist/next/`)

- [ ] Step 1: tests — `test_every_key_has_zh`, `test_prefs_roundtrip`, `test_two_players_two_viewports`, `test_language_switch_in_race`, `test_p2_keys_drive_p2`; e2e: title → select → race starts → pause → quit; touch: landscape iPhone two-finger steer+gas moves the kart; portrait shows the rotate message.
- [ ] Step 2: run — Expected: FAIL.
- [ ] Step 3: implement.
- [ ] Step 4: run — Expected: pass.
- [ ] Step 5: commit.

### Task 12: Sound and music

**Files:**
- Create: `tools/make_sounds.py` (numpy synth → `godot/assets/audio/*.wav`: engine loop, drift, boost, item pickup/roll/use for each item, hits, splash, clucks ×6 voices, honk, oink, moo, bark, caw, rain loop, countdown beeps, finish fanfare, and a 60–90 s music loop for the barnyard), `godot/scripts/core/sfx.gd` (autoload `Sfx`: `play(name, pos := null, player := -1)`, engine pitch per kart, rain level, music; muted until first input on web)
- Test: `godot/tests/test_audio.gd`

- [ ] Step 1: tests — `test_all_sounds_exist`, `test_engine_pitch_rises_with_speed`, `test_audio_muted_without_context`.
- [ ] Step 2: run — Expected: FAIL.
- [ ] Step 3: implement.
- [ ] Step 4: run — Expected: pass.
- [ ] Step 5: commit.

### Task 13: Web checks, docs and publish

**Files:**
- Modify: `README.md` (new "Chicken Cart in Godot (preview)" section, how to open the project and the Blender files on a Mac), `docs/screens/godot-*.png`
- Modify: `.github/workflows/deploy.yml` if needed

- [ ] Step 1: full test run `godot/tests/run.sh` — Expected: all pass.
- [ ] Step 2: export and run Playwright e2e — Expected: pass, no console errors; frame time on a 1280×720 medium-quality race recorded.
- [ ] Step 3: screenshots at deviceScaleFactor 2 for the README.
- [ ] Step 4: push the branch, fast-forward `main`, run `gh workflow run deploy.yml --ref claude/chicken-cart-design`; Expected: run succeeds.
- [ ] Step 5: commit docs.
