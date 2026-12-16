# Rich Barnyard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the Godot Barnyard into a dense, hand-made clay world (surfaces, ground, grass, about 40 new models, a themed lap, life, crowd, atmosphere, horizon) that scales from iPhone to Mac. Also make Easy genuinely easier and put humans at the back of the grid.

**Architecture:**
- Blender (`bpy`, headless) builds hero models into `godot/assets/models/farm2/`. They have lumpy geometry, AO baked into vertex colours, and materials named by kind.
- Godot does the rest:
  - a shared clay shader with per-kind detail textures;
  - a splat-painted ground;
  - MultiMesh grass, flowers and crops;
  - per-section dressing;
  - life scripts;
  - faked atmosphere.
- Every layer reads its amounts from `Quality`.

**Tech Stack:** Godot 4.8 (GL Compatibility, Jolt), GDScript, Blender 5.3 `bpy`, Python 3 + numpy/PIL, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-16-rich-barnyard-design.md`

## Global Constraints

- GL Compatibility renderer only. No volumetric fog, SSAO or SDFGI. Atmosphere is faked with billboards, particles, depth/height fog and cards.
- Quality table (spec §8), exact values:

  | Setting | LOW | MEDIUM | HIGH |
  |---|---|---|---|
  | Grass/flower density | 0.25 | 0.5 | 1.0 |
  | Grass/flower draw distance (m) | 25 | 45 | 70 |
  | Crowd | 8 | 20 | 40 |
  | Texture size (px) | 256 | 512 | 512 |
  | Shadows (blob decals when off) | off | on | on |
  | Particles | ¼ | ½ | full |
  | Fog | depth fog | + height haze | + dust and beams |

- Render budget:
  - LOW: at most 400 draw calls and 250k triangles.
  - HIGH: at most 900 draw calls and 1.2M triangles (single player, chase view, worst section).
- Download: `dist/next` is 42 MB today. It may grow by at most 25 MB (at most 67 MB).
- The road path, items, hazards, shortcuts and race rules don't change. Scenery never sits on the road, the shortcuts, or within 1.5 m of their edges.
- Everything is original. No characters, buildings or vehicles from Wallace & Gromit or any other film or game.
- Commits end with:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01TxuHHhTdjcWvGkDMob3piX
  ```
  No model names in commits or files.
- Run tests with `godot/tests/run.sh [filter]`. All existing tests stay green (90 today).
- Rebuild models with `python art/farm2.py [names…]` and `python art/build_all.py`. The `.blend` files go to `art/blend/farm2/`.

## Review Focus

1. **Grass and props in the wrong places.** Expected: none on shortcuts, on the barn floor or ramp, or on the plank bridge. The test goes in Task 7 (`test_scatter_avoids_shortcuts_and_barn`).
2. **Tall crops or grass hiding item boxes or hazards.** Expected: no scatter taller than 0.6 m within 6 m of the road edge. The test goes in Task 7 (`test_tall_scatter_kept_back`).
3. **Scatter that collides.** Expected: grass, flowers and crops have no collision, so karts and the camera's clearance ray (mask 1) pass through. The test goes in Task 7 (`test_scatter_has_no_collision`).
4. **The title screen and select stage.** They also use `Models` and `ClayLook`. Expected: they still build and render with the new shader. The test goes in Task 2 (`test_menu_stage_builds_with_clay_shader`).
5. **Two-player split screen on HIGH.** It renders the world twice. Expected: it stays under 1.6× the single-player draw budget. The check goes in Task 12 (render stats with `players=2`).

---

### Task 1: Fairer difficulty and back-of-grid start

**Files:**
- Modify:
  - `godot/scripts/race/race_scene.gd`
  - `godot/scripts/race/ai_driver.gd`
  - `godot/scripts/race/kart.gd`
- Test: `godot/tests/test_difficulty.gd` (new)

**Interfaces:**
- Produces:
  - `static func RaceScene.cpu_difficulty(picks: Array) -> StringName`. Returns `&"easy"` if any pick's difficulty is `&"easy"`, otherwise `&"hard"`.
  - `static func RaceScene.order_entrants(humans: Array[Dictionary], cpus: Array[Dictionary]) -> Array[Dictionary]`. Returns CPUs first, then humans, so grid slot 0 (the front) is a CPU.
  - `AIDriver.easy: bool`, set from the racer's difficulty.
  - `Kart.easy` (existing) now also softens hits.

- [ ] **Step 1: Write failing tests** in `test_difficulty.gd`:
  ```gdscript
  func test_cpu_difficulty_follows_humans():
      T.eq(RaceScene.cpu_difficulty([{difficulty=&"hard"}]), &"hard")
      T.eq(RaceScene.cpu_difficulty([{difficulty=&"hard"}, {difficulty=&"easy"}]), &"easy")

  func test_humans_start_at_back():
      var o := RaceScene.order_entrants([{human=true}], [{human=false}, {human=false}])
      T.eq(o.size(), 3); T.ok(not o[0].human); T.ok(o[2].human)

  func test_easy_ai_slower_no_catchup():
      # race of 1 human 60 m+ ahead of an easy CPU with skill 1.0
      # → _speed_mul <= 0.92; the same with easy=false → >= 1.0
      ...

  func test_easy_ai_item_wait():
      # easy AI: _item_wait drawn in [1.5, 3.0]; hard: [0.3, 1.2]
      # (100 draws with a fixed rng)
      ...

  func test_easy_kart_softer_hits():
      # easy kart: hit(&"flip") → stun_kind() == &"spin", stun total 0.6 s
      # hard kart: flip stays a 1.5 s flip
      ...
  ```

- [ ] **Step 2: Run the tests.**
  Run: `godot/tests/run.sh difficulty`
  Expected: FAIL (`cpu_difficulty` is not defined).

- [ ] **Step 3: Implement.**
  - `RaceScene`:
    - Use `cpu_difficulty(picks)` for every CPU entrant.
    - Build entrants through `order_entrants`.
    - `player_index` stays as is, so the HUD and camera mapping don't change.
  - `AIDriver` when `easy`:
    - `_speed_mul` = `lerpf(0.88, 0.92, skill)` with no +0.03 catch-up;
    - `_item_wait` = `randf_range(1.5, 3.0)`;
    - fire backwards at most 30% of the time when a human is within 15 m behind.
  - `Kart.hit` when `easy`:
    - spin lasts 0.6 s;
    - a flip becomes a 0.6 s spin;
    - a bump keeps 70% of the speed instead of 55%.

- [ ] **Step 4: Run the full suite.**
  Run: `godot/tests/run.sh`
  Expected: every test passes. Update any existing test that assumed humans sit at grid slot 0, and record a ledger ruling for it.

- [ ] **Step 5: Commit** with the message "Easy CPUs and softer hits; humans start at the back".

### Task 2: Quality amounts, detail textures and the clay shader

**Files:**
- Create:
  - `tools/make_textures.py`
  - `godot/assets/textures/detail/{clay,wood,straw,metal,cloth,stone,water,ground_grass,ground_dry,ground_dirt,ground_mud,ground_gravel}_{n,a}_{512,256}.png`
  - `godot/shaders/clay.gdshader`
- Modify:
  - `godot/scripts/core/quality.gd`
  - `godot/scripts/render/clay_look.gd`
- Test: `godot/tests/test_look.gd` (new)

**Interfaces:**
- Produces:
  - `Quality.grass_density(q := -1) -> float`, giving [0.25, 0.5, 1.0].
  - `Quality.grass_range(q := -1) -> float`, giving [25, 45, 70].
  - `Quality.crowd(q := -1) -> int`, giving [8, 20, 40].
  - `Quality.texture_size(q := -1) -> int`, giving [256, 512, 512].
  - `Quality.haze(q := -1) -> bool`, true when q is at least MEDIUM.
  - `Quality.beams(q := -1) -> bool`, true when q is HIGH.
  - `Quality.props(q := -1) -> int`, which returns q. Props tagged with a minimum level are skipped below it.
  - `ClayLook.Kind`, an enum {CLAY, WOOD, STRAW, METAL, CLOTH, STONE, WATER}.
  - `ClayLook.kind_of(material_name: String) -> int`. It reads the name prefix before the first `_`: `wood_`, `straw_`, `metal_`, `cloth_`, `stone_`, `water_`. Anything else is CLAY.
  - `ClayLook.clay_of(src, strength := 1.0) -> ShaderMaterial`. It now returns a `ShaderMaterial` on `clay.gdshader`. Callers that set `albedo_color` must use `ClayLook.tint(mat, color) -> ShaderMaterial` instead. Fix the call sites (`BarnyardScenery.Ctx.mat`, menu stage, kart visual) in this task.
  - `ClayLook.detail(kind: int, q := -1) -> Array[Texture2D]`, returning [normal, albedo].
- Shader uniforms in `clay.gdshader`:
  - `albedo: vec4`, `roughness: float`, `detail_n: sampler2D`, `detail_a: sampler2D`;
  - `detail_scale: float` (per kind, default 3.0), `lump_scale: float` (0.35), `strength: float`;
  - `rim: float` (0.25), `use_vertex_ao: bool`.
  - Lighting: triplanar (object space) for both detail maps. A second, lower-frequency lump normal comes from `detail_n` sampled at `lump_scale`. `ALBEDO *= mix(1.0, COLOR.r, use_vertex_ao ? 1.0 : 0.0)` applies the AO.
- `make_textures.py`: seeded numpy patterns, all tiling.
  - clay: thumbprint ellipses plus lumps.
  - wood: grain and plank seams every ¼ tile.
  - straw: strands.
  - metal: dents and rust blotches in the albedo.
  - cloth: weave.
  - stone: cracks and cells.
  - water: ripples.
  - ground: grass, dry grass, dirt, mud and gravel variants.
  - Normals come from height by Sobel. Albedo maps are grey-scale value variation (the shader multiplies them by the tint), except rust and ground, which carry colour.

- [ ] **Step 1: Write failing tests:**
  - `test_quality_tables`: exact values from the table above for q = 0, 1, 2.
  - `test_kind_of`: `"wood_plank"`→WOOD, `"metal_tin"`→METAL, `"red"`→CLAY, `"cloth_shirt"`→CLOTH.
  - `test_clay_material_is_shader`: `clay_of(null)` is a ShaderMaterial with a non-null `detail_n`.
  - `test_detail_texture_size`: `detail(WOOD, 0)[0].get_width() == 256` and `detail(WOOD, 2)[0].get_width() == 512`.
  - `test_menu_stage_builds_with_clay_shader`: build `MenuStage`, wait 2 frames, and find at least one MeshInstance3D whose surface override is a ShaderMaterial.

- [ ] **Step 2: Run** `godot/tests/run.sh look`.
  Expected: FAIL (`grass_density` is not defined).

- [ ] **Step 3: Write `make_textures.py`, run it, and import.**
  Run: `python tools/make_textures.py && ls godot/assets/textures/detail | wc -l`
  Expected: 48.

- [ ] **Step 4: Implement the `Quality` additions, `clay.gdshader`, and the `ClayLook` changes plus call sites.**

- [ ] **Step 5: Run the full suite and a render check.**
  - Run: `godot/tests/run.sh`. Expected: all pass.
  - Run the `race_preview.gd` render check. Look at the shots: clay shows prints, and nothing is black or missing.

- [ ] **Step 6: Commit** with the message "Clay shader with wood, straw, metal, cloth and stone detail".

### Task 3: Blender pipeline for farm2, and village buildings

**Files:**
- Create:
  - `art/farm2.py` (`MODELS` dict, `main(only)` like `farm.py`)
  - `godot/assets/models/farm2/*.glb`
- Modify:
  - `art/lib/clay.py`
  - `art/build_all.py`
  - `godot/scripts/render/models.gd`
  - `art/README.md` (adds a farm2 row)
- Test: `godot/tests/test_farm2.gd` (new)

**Interfaces:**
- Produces:
  - `clay.kind_mat(kind: str, name: str, hexcol: str, rough=0.82) -> Material`. The material is named `f"{kind}_{name}"`, which `ClayLook.kind_of` reads.
  - `clay.bake_ao(obj, strength=0.8)`. Writes cavity/dirt AO into a vertex colour attribute named `Col`, exported as COLOR.
  - `clay.hand_made(obj, lumps=0.02, sag=0.01, seed=0)`. Adds lumpy displacement plus a slight droop and wobble so no edge is machine-straight. Every farm2 model uses it.
  - `Models.make(n)`: looks in `res://assets/models/farm2/` first, then `farm/`. `Models.exists(n)` checks both.
  - Model names (this task):
    - `farmhouse2`
    - `cottage_a`, `cottage_b`, `cottage_c`
    - `pub`, `chapel`, `shop`, `greenhouse`, `coop`, `silo`, `water_tower`, `stable`, `outhouse`
  - Named child nodes that later tasks animate: `chimney` (smoke anchor) on the cottages, `pub` and `farmhouse2`; `door`.
  - Size rule: each building is at most 6k triangles. Each GLB is at most 400 KB.

- [ ] **Step 1: Write failing tests:**
  - `test_village_models_load`: every name above exists, has meshes, and has at least one material whose kind is not CLAY.
  - `test_buildings_have_chimney_anchor`: the cottages, `pub` and `farmhouse2` each have a `chimney` child.
  - `test_vertex_ao_present`: the first mesh of `cottage_a` has a COLOR array.

- [ ] **Step 2: Run** `godot/tests/run.sh farm2`.
  Expected: FAIL.

- [ ] **Step 3: Implement the `clay.py` helpers, `farm2.py` buildings and the `Models` lookup.**
  - Buildings are cosy and British-rural, but original.
  - Each has these details:
    - stone or brick walls (`stone_`);
    - a thatch or slate roof (`straw_` / `stone_`);
    - wooden window frames and doors (`wood_`);
    - flower boxes;
    - drainpipes (`metal_`);
    - a sagging roof line.

- [ ] **Step 4: Build and test.**
  - Run: `python art/farm2.py && godot/tests/run.sh farm2`. Expected: PASS.
  - Run: `du -ch godot/assets/models/farm2/*.glb | tail -1`. Expected: at most 5 MB.

- [ ] **Step 5: Showroom check.**
  Run `showroom.gd` on the new models and view the PNG. Each looks hand-made, not boxy. Rework any that look like primitives.

- [ ] **Step 6: Commit** with the message "Village buildings in Blender with baked AO".

### Task 4: Barn interior, vehicles and clutter

**Files:**
- Modify:
  - `art/farm2.py`
  - `godot/tests/test_farm2.gd`

**Interfaces:**
- Produces these models:
  - Barn interior: `beam_set`, `hay_loft`, `ladder`, `lantern` (with a `light` anchor node), `tool_rack`, `cart_wheel`, `sacks`, `stall2`.
  - Vehicles: `tractor2` (with a `wheels_*` node for each wheel), `farm_truck`, `trailer`, `bicycle`, `wheelbarrow`, `milk_float`.
  - Clutter: `churn`, `bucket`, `sack`, `crate2`, `barrel`, `watering_can`, `pitchfork`, `oil_drum`, `tyre`, `gas_bottle`, `signpost`, `letterbox`, `scarecrow`, `gate2`, `wall_stone` (a 4 m dry-stone wall segment), `hedge` (a 4 m segment), `bunting` (an 8 m string), `notice_board`, `band_stand`, `hay_stand` (a grandstand of bales, 8 m), `jetty`, `rowing_boat`, `water_mill` (with a `wheel` node), `trough`, `muck_heap`.
- Size rule: clutter is at most 1.5k triangles. Vehicles are at most 6k.

- [ ] **Step 1: Write failing test** `test_props_load`. Every name exists; `water_mill` has `wheel`; `lantern` has `light`; `tractor2` has at least 4 `wheels_*` nodes.
- [ ] **Step 2: Run** `godot/tests/run.sh farm2`. Expected: FAIL.
- [ ] **Step 3: Model them** in `farm2.py` with kind materials, `hand_made` and `bake_ao`.
- [ ] **Step 4: Build and test.** Run `python art/farm2.py && godot/tests/run.sh farm2`. Expected: PASS. Check the showroom shot by eye.
- [ ] **Step 5: Commit** with the message "Barn dressing, vehicles and farm clutter".

### Task 5: People, animals, plants and distant pieces

**Files:**
- Modify:
  - `art/farm2.py`
  - `art/chickens.py` (export decimation)
  - `godot/tests/test_farm2.gd`

**Interfaces:**
- Produces these models:
  - People:
    - `farmer_fork`, `farmer_bucket`, `farmer_driver`, each with `arm_l` and `arm_r`.
    - `person_a`, `person_b`, `person_c`, `person_d` (crowd), each with `arm_l`, `arm_r` and `head`. Their shirt material is named `cloth_shirt` so it can be recoloured.
  - Animals:
    - `sheep`, `goose`, `cow2`, `horse` and `sheepdog`, each with a `head` node;
    - `bird`, with `wing_l` and `wing_r`.
  - Plants for scatter (each at most 300 triangles):
    - `flower_a`, `flower_b`, `flower_c`, `clover`, `dandelion`, `nettle`, `reeds`;
    - `corn_plant`, `cabbage`, `wheat_tuft`;
    - `apple_tree2`, `bush`.
  - Distant pieces:
    - `hill_card` (a 60×20 m curved strip of patchwork fields with hedgerow lines);
    - `village_far` (a silhouette cluster);
    - `wood_edge`;
    - `church_far` (with a spire).
- Chicken GLBs: export with a decimate ratio so all the chickens total at most 2 MB (they're about 5 MB today). This makes room in the download budget.

- [ ] **Step 1: Write failing tests:**
  - `test_life_models_load`: names and nodes as above.
  - `test_plants_light`: each plant is at most 300 triangles, counted from its mesh arrays.
  - `test_chickens_size`: the chicken folder totals at most 2 MB, using `DirAccess` and `FileAccess.get_length`.
- [ ] **Step 2: Run** `godot/tests/run.sh farm2`. Expected: FAIL.
- [ ] **Step 3: Model them, and add the chicken decimation.** Rebuild with `python art/farm2.py && python art/chickens.py`.
- [ ] **Step 4: Run the full suite.** Run `godot/tests/run.sh`. Expected: all pass, including the existing chicken and animation tests.
- [ ] **Step 5: Commit** with the message "Farmers, crowd, animals, plants and distant hills; lighter chickens".

### Task 6: Painted ground and a worn road

**Files:**
- Create:
  - `godot/shaders/ground.gdshader`
  - `godot/shaders/road.gdshader`
- Modify:
  - `godot/scripts/track/terrain_builder.gd`
  - `godot/scripts/track/road_builder.gd`
  - `godot/scripts/tracks/barnyard.gd`
- Test: `godot/tests/test_ground.gd` (new)

**Interfaces:**
- Produces:
  - `TerrainBuilder.paint(terrain: Node3D, path: TrackPath, zones: Array[Dictionary]) -> void`. Writes vertex COLOR:
    - R = road nearness: 1 at the road edge, falling to 0 at 12 m;
    - G = slope: 0 flat, 1 at 35° or more;
    - B = mud zone weight;
    - A = gravel zone weight.
  - Zones: `{kind: &"mud"|&"gravel", centre: Vector3, radius: float}`. Each blends over its last 30%.
  - `Barnyard.ground_zones() -> Array[Dictionary]`:
    - mud at the pig pen (around the `pen` mark, radius 14);
    - gravel at the farmhouse (`farmhouse` mark, radius 12);
    - gravel at the start green (distance 0, radius 10).
  - Ground shader logic:
    - grass and dry grass mix by a noise and slope;
    - dirt mixes in by R × 0.6 and by slope;
    - mud by B, gravel by A.
    - Each layer uses the `ground_*` detail textures in world space, with triplanar sampling on slopes.
  - Road shader:
    - two wheel-rut bands at ±0.25 of the width, darker and compressed;
    - edge crumble from noise in the outer 8%;
    - puddles as glossy dark patches by noise, with low roughness.
  - The road mesh UV.x must be the lateral position −1…1. Check that `RoadBuilder` provides this; add it if it doesn't.

- [ ] **Step 1: Write failing tests:**
  - `test_paint_road_nearness`: on the Barnyard terrain, a vertex within 1 m of the road edge has R ≥ 0.9, and one 20 m away has R = 0.
  - `test_mud_zone`: the vertex nearest the pen centre has B ≥ 0.9.
  - `test_ground_uses_shader`: the terrain mesh material is a ShaderMaterial on `ground.gdshader`.
- [ ] **Step 2: Run** `godot/tests/run.sh ground`. Expected: FAIL.
- [ ] **Step 3: Implement `paint`, `ground_zones`, the two shaders, and the wiring in `Barnyard._build_terrain` and the road build.**
- [ ] **Step 4: Run the full suite and a render check.** Run `godot/tests/run.sh`. Expected: all pass. In the preview shots, the ground shows grass, dirt and mud variation, and the road shows ruts.
- [ ] **Step 5: Commit** with the message "Painted ground and rutted road".

### Task 7: Grass, flowers and crops (scatter)

**Files:**
- Create:
  - `godot/scripts/render/scatter.gd`
  - `godot/scripts/render/grass_mesh.gd`
  - `godot/shaders/grass.gdshader`
- Test: `godot/tests/test_scatter.gd` (new)

**Interfaces:**
- Produces:
  - `GrassMesh.clump(blades: int, height: float, seed: int) -> ArrayMesh`. Tapered, slightly curved clay blades. Vertex COLOR.g is 0 at the root and 1 at the tip, for sway.
  - `class_name Scatter`, with `static func build(area: AABB, rules: Array[Dictionary], keep: Callable, ground: Callable, q := -1) -> Node3D`.
    - `keep(p: Vector3) -> bool` filters out positions.
    - `ground(x, z) -> float` gives the height.
    - The area is cut into 20 m cells. Each cell holds one `MultiMeshInstance3D` per rule, with `visibility_range_end = Quality.grass_range(q)` and `cast_shadow = OFF`.
    - The returned node carries meta `count` (the total number of instances).
  - Rule shape:
    - `{mesh: Mesh or String (Models name), per_m2: float, scale: Vector2, min_road: float, max_height: float, near_road_max_height: float, zones: Array[StringName] (empty means anywhere)}`.
    - The count per cell is `per_m2 × cell area × Quality.grass_density(q)`.
  - `Scatter.road_keep(path: TrackPath, extra_clear: Array[Callable], min_road: float) -> Callable`.
    - It rejects points within `min_road` of the road edge, of any shortcut, and of anything in `extra_clear`.
    - Barn floor/ramp: reuse the logic of `BarnyardScenery._in_barn`, exposed as a static on `BarnyardScenery`.
  - Height near the road: if an instance's distance to the road edge is under 6 m, its height must not exceed the rule's `near_road_max_height` (default 0.6).
  - `grass.gdshader`: wind sway by COLOR.g × sin(time + world position), clay tint variation, and alpha-free (solid) blades.

- [ ] **Step 1: Write failing tests** (use the Barnyard `path`):
  - `test_density_scales`: the same rules on a 40×40 m area give LOW count ≈ ¼ of HIGH (within ±15%).
  - `test_scatter_not_on_road`: no instance origin has `abs(lateral) < width/2 + 1.5`.
  - `test_scatter_avoids_shortcuts_and_barn`: no instance lies inside the shortcut corridors or the barn box.
  - `test_tall_scatter_kept_back`: no instance taller than 0.6 m lies within 6 m of the road edge.
  - `test_scatter_has_no_collision`: the result has no `CollisionObject3D` descendants.
  - `test_visibility_range`: each MultiMeshInstance3D has `visibility_range_end == Quality.grass_range(q)`.
- [ ] **Step 2: Run** `godot/tests/run.sh scatter`. Expected: FAIL.
- [ ] **Step 3: Implement** `grass_mesh.gd`, `scatter.gd` and `grass.gdshader`.
- [ ] **Step 4: Run** `godot/tests/run.sh scatter`. Expected: PASS.
- [ ] **Step 5: Commit** with the message "Scattered clay grass, flowers and crops".

### Task 8: Themed sections and dense dressing

**Files:**
- Create:
  - `godot/scripts/tracks/barnyard_sections.gd`
  - `godot/scripts/tracks/barnyard_dressing.gd`
- Modify:
  - `godot/scripts/tracks/barnyard_scenery.gd` (`build` calls the dressing and scatter; retire the old per-type dressing it replaces)
- Test: `godot/tests/test_scenery.gd` (extend)

**Interfaces:**
- Produces:
  - `BarnyardSections.ranges(t: Barnyard) -> Array[Dictionary]`. Returns `{id: StringName, from: float, to: float}` in lap order, built from layout marks. Ranges wrap through the start.
    | id | from | to |
    |---|---|---|
    | `&"green"` | farmhouseEnd | barnIn (crosses start/finish) |
    | `&"barn"` | barnIn | hayEnd |
    | `&"pigpen"` | hayEnd | penEnd |
    | `&"pond"` | penEnd | jump |
    | `&"fields"` | jump | fieldEnd |
    | `&"orchard"` | fieldEnd | home |
    | `&"village"` | home | farmhouseEnd |
  - Ruling: the spec's story order is illustrative. Sections follow the real lap order. The fields section holds the jump crowd.
  - `BarnyardSections.at(t, dist) -> StringName`.
  - `BarnyardDressing.dress(c: BarnyardScenery.Ctx, q := -1) -> void`.
    - One function per section id. Each places props with `BarnyardScenery.place` (unchanged clearance rules).
    - Each prop has a minimum quality: key props 0, most 1, extra clutter 2.
    - Content per section follows spec §5. It uses the Task 3–5 models, keeps the existing pond and barn shell, and adds the scatter rules for that section's zones: crops in fields, reeds at the pond, flowers on the green and in the village, orchard trees.
    - Every point along the lap has props within 25 m on at least one side.
    - Every scenery node gets `set_meta(&"section", id)`.
  - Horizon and life are not placed here (Tasks 9 and 10).

- [ ] **Step 1: Write failing tests:**
  - `test_sections_cover_lap`: the ranges join end to end with no gaps, and their total length equals `t.path.length` (±0.5).
  - `test_section_at_barn`: `at(t, t.off(&"rampTop", 0))` is `&"barn"`.
  - `test_every_section_dressed`: on HIGH, each section has at least 15 props (nodes with meta `radius`).
  - `test_low_lighter`: on LOW, each section keeps at least 5 props and at most 50% of its HIGH count.
  - `test_no_empty_stretch`: for every 10 m step along the lap, some prop lies within 25 m of the road.
  - Keep the existing `test_scenery_not_on_road` and raise its count to at least 150 on HIGH.
- [ ] **Step 2: Run** `godot/tests/run.sh scenery`. Expected: FAIL.
- [ ] **Step 3: Implement** the sections, the dressing, and the wiring in `BarnyardScenery.build`.
- [ ] **Step 4: Run the full suite, and check the preview shots for every section.** Run `godot/tests/run.sh`. Expected: all pass. Then add a `sections` mode to `race_preview.gd` that takes one chase shot per section, run it, and read the PNGs.
- [ ] **Step 5: Commit** with the message "Themed lap: green, barn, pig pen, pond, fields, orchard, village".

### Task 9: Life and crowd

**Files:**
- Modify:
  - `godot/scripts/tracks/farm_life.gd`
  - `godot/scripts/tracks/barnyard_dressing.gd`
  - `godot/scripts/race/race_scene.gd` (connect race events)
- Test: `godot/tests/test_life.gd` (new)

**Interfaces:**
- Produces, in `farm_life.gd`:
  - `class Crowd extends Node3D`:
    - `func setup(spot: Transform3D, count: int, length: float) -> void`. Builds `count` people from `person_a…d` with 4 shirt colours, in rows along `length`.
    - `func cheer(strength := 1.0) -> void`. Arms up and a jump for 2 s, decaying.
    - `var excitement: float`, from 0 to 1.
    - Idle state: light bob and head turns toward the nearest kart within 30 m.
  - `class FarmerJob extends Node3D`. Loops the job animation (fork, bucket or tractor-driving) on the `arm_*` nodes. A tractor driver moves along a field path.
  - `class Smoke extends GPUParticles3D`. Attached to every `chimney` anchor; amount scaled by `Quality.particles`.
  - `class BirdFlock extends Node3D`. Flapping birds that circle; 3 flocks on HIGH, 2 on MEDIUM, 1 on LOW.
  - Mill wheel and windmill turn. Animals graze and look up (`head` node).
- Crowds:
  - The total crowd across the track is `Quality.crowd(q)`, split as green 50%, fields jump 30%, pub 20%.
  - `RaceScene` calls `cheer()` on the green crowd at the GO and on each human lap and the finish. It calls `cheer()` on the jump crowd when any kart passes the `jump` mark airborne.

- [ ] **Step 1: Write failing tests:**
  - `test_crowd_counts`: dressing on q = 0, 1, 2 gives a total number of crowd people equal to 8, 20 and 40.
  - `test_cheer_raises_excitement`: after `cheer()`, `excitement` is above 0.9; after 3 s of frames it is below 0.2.
  - `test_chimneys_smoke`: every `chimney` anchor in the scenery has a `Smoke` child.
  - `test_race_go_cheers`: in a quick race, `excitement` of the green crowd is above 0.5 within 1 s after GO.
- [ ] **Step 2: Run** `godot/tests/run.sh life`. Expected: FAIL.
- [ ] **Step 3: Implement**, and wire the crowds and jobs into the dressing.
- [ ] **Step 4: Run the full suite.** Run `godot/tests/run.sh`. Expected: all pass.
- [ ] **Step 5: Commit** with the message "Cheering crowds, working farmers, smoke and birds".

### Task 10: Atmosphere, sky and horizon

**Files:**
- Create:
  - `godot/scripts/render/horizon.gd`
  - `godot/scripts/tracks/barnyard_atmosphere.gd`
  - `godot/shaders/sky.gdshader`
  - `godot/shaders/beam.gdshader`
  - `godot/scripts/render/blob_shadow.gd`
- Modify:
  - `godot/scripts/tracks/barnyard_scenery.gd` (`_sky` moves to atmosphere)
  - `godot/scripts/fx/rain_fx.gd` (dim the new sky and fog colours too)
- Test: `godot/tests/test_atmosphere.gd` (new)

**Interfaces:**
- Produces:
  - `Horizon.build(centre: Vector3, radius: float, q := -1) -> Node3D`. Builds 3 rings (near hills, far hills, sky silhouettes), using `hill_card`, `village_far`, `wood_edge` and `church_far`, all unshaded-lit and fog-tinted. The node has a child per ring named `ring0..2`.
  - `BarnyardAtmosphere.build(t: Barnyard, q := -1) -> Node3D`:
    - a WorldEnvironment with `sky.gdshader`: painted late-afternoon gradient, soft clay clouds that drift, and a warm sun disc;
    - depth fog always on (warm tint, starting at 60 m);
    - height haze when `Quality.haze(q)`;
    - dust/pollen GPUParticles along the camera, when q ≥ 1;
    - barn light beams (additive quads, `beam.gdshader`, with dust in them) only when `Quality.beams(q)`.
  - `BlobShadow.attach(node: Node3D, radius: float) -> void`. Adds a soft dark decal quad at ground level. Used by `BarnyardScenery.place` and the karts when `not Quality.shadows()`.
  - `RainFx` dims `sky.gdshader` uniforms `top_color`, `horizon_color` and the fog colour. It keeps the base values in meta, as it does today.

- [ ] **Step 1: Write failing tests:**
  - `test_fog_levels`: fog is enabled on all levels; height haze (`fog_height_density > 0`) only on q ≥ 1; a `Beams` node exists only on q = 2.
  - `test_horizon_rings`: there are 3 rings, each with at least 8 pieces, all farther than 120 m from the track centre.
  - `test_blob_shadows_on_low`: on LOW, scenery props have a `BlobShadow` child; on HIGH they don't.
  - `test_rain_dims_sky`: after `add_rain`, the sky `top_color` value is lower than its base.
- [ ] **Step 2: Run** `godot/tests/run.sh atmosphere`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the full suite, and check the preview shots** (barn interior, open fields and the horizon). Run `godot/tests/run.sh`. Expected: all pass.
- [ ] **Step 5: Commit** with the message "Painted sky, haze, dust, barn light beams and a far horizon".

### Task 11: Item pictures in the HUD

This was promised to the owner alongside the spec: items show as pictures instead of words.

**Files:**
- Create:
  - `tools/make_item_icons.py`
  - `godot/assets/textures/items/<item>.png`
- Modify: `godot/scripts/ui/hud.gd`
- Test: `godot/tests/test_camera_hud.gd` (extend)

**Interfaces:**
- Produces:
  - `Hud.icon_for(item: StringName) -> Texture2D`, with a 128 px icon for every id in `Items.KINDS` (`godot/scripts/race/items.gd`).
  - The icons are rendered from the clay item models via a headless Godot render. If an item has no model, the icon is drawn by PIL in the same palette.
  - The item panel shows a TextureRect, and the rolling animation cycles icons.

- [ ] **Step 1: Write failing test** `test_item_icons`: every id in `Items.KINDS` has a non-null `icon_for`; after `item_got`, the panel's TextureRect texture equals `icon_for(item)`.
- [ ] **Step 2: Run** `godot/tests/run.sh camera_hud`. Expected: FAIL.
- [ ] **Step 3: Implement**, generate the icons, then run the full suite. Expected: all pass. Check the `ui_shots` image by eye.
- [ ] **Step 4: Commit** with the message "Item pictures in the HUD".

### Task 12: Performance, size and the web build

**Files:**
- Modify:
  - `godot/scripts/dev/render_stats.gd` (adds the args `quality=` and `players=` and a per-section worst case)
  - `e2e-godot/perf.spec.ts`
  - Whatever Tasks 2–10 need trimmed

**Interfaces:**
- Consumes everything above. Produces no new API.

- [ ] **Step 1: Measure.**
  Run `render_stats.gd` with `quality=0` and with `quality=2`, at each section's start point. Write the table to the ledger.
  Expected: LOW at most 400 draws and 250k triangles; HIGH at most 900 draws and 1.2M triangles; 2P HIGH at most 1.6× single.
- [ ] **Step 2: Trim if over budget.** In this order:
  1. merge static clutter per section into a few meshes (`MeshInstance3D` batching via `SurfaceTool` merge per material);
  2. raise prop minimum-quality levels;
  3. shorten visibility ranges.

  Re-measure until within budget.
- [ ] **Step 3: Web export and size.**
  Run: `tools/godot-export.sh && du -sm dist/next`.
  Expected: at most 67 MB.
- [ ] **Step 4: Browser tests.**
  Run: `npm run e2e:godot`.
  Expected: flow, touch (landscape and portrait) and perf all pass, with no console errors.
- [ ] **Step 5: Full suite.**
  Run: `godot/tests/run.sh`.
  Expected: all pass.
- [ ] **Step 6: Commit** with the message "Rich Barnyard within LOW/HIGH budgets".

### Task 13: Screenshots for the owner, then publish

**Files:**
- Modify:
  - `docs/screens/godot-*.png`
  - `README.md` (Godot section: describe the richer Barnyard and Easy)

- [ ] **Step 1: Take screenshots.** Run `race_preview.gd` in sections mode at `quality=2` and at `quality=0`, and `ui_shots.gd`, at 2560×1440. Pick the best 7 HIGH shots plus 2 LOW shots.
- [ ] **Step 2: Send them to the owner** with SendUserFile, and wait for their go-ahead. This is the spec's review gate before deploy. Apply any feedback through the normal task loop.
- [ ] **Step 3: Update the docs and screens, and commit** with the message "Rich Barnyard screenshots and README".
- [ ] **Step 4: Publish.**
  - Push to `claude/chicken-cart-design`.
  - Fast-forward `main`.
  - Run `gh workflow run deploy.yml --ref claude/chicken-cart-design`.
  - Watch the run until both build and deploy succeed.
