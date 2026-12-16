# Rich Barnyard — Design

Date: 2026-12-16 · Game: Chicken Cart in Godot (`/next/`) · Track: Barnyard

## Why

After playing the Godot preview, the owner said: "spped is ok...feels harder than before......details are too poor feels like simple polygons...i want a much richer environment".

The aim is a Barnyard that looks hand-made and full of life, closer in feel to a Wallace & Gromit clay film than to a low-poly game. This is about feel only. Nothing is copied from those films: no characters, places or designs.

The race should also feel fairer than it does now. Every CPU driver races on Hard, whatever the player picks.

## Owner's decisions

- **Scope of "richer":** all of the following, everywhere along the track (the owner said "everywhere").
  - Thick grass and flowers, with no bare ground.
  - Textured surfaces.
  - Many more props.
  - A farm village.
  - A far horizon.
  - Life: animals, farmers and a crowd.
  - Light and atmosphere.
- **Look:** stay clay, but much more detailed. That means thumbprints, lumpy hand-made shapes, and cloth, wood, straw and rust surfaces.
- **Reference:** the feel of Wallace & Gromit. Cosy, hand-made, a British farm.
- **Devices:** full detail on Mac. iPhone gets a lighter version.
- **What feels hard:** opponents too fast (a) and too many hits (c).
- **Difficulty:** Easy also slows down and softens the opponents.
- **Start:** humans start at the back of the grid.
- **Order:** finish the Barnyard first. Other tracks come later, built to this standard.
- **Approach:** C, a hybrid.
  - Blender builds the things you look at up close: buildings, vehicles, animals, people and the crowd.
  - Godot builds the large areas: ground, grass, crops, the clay surface shader and the far hills.

## Goals

1. Wherever the chase camera looks during a lap, every view shows layered detail:
   - a foreground of grass, flowers and clutter;
   - a midground of props and buildings;
   - a background horizon.
2. Surfaces read as material, not flat colour. Clay has thumbprints, wood has grain and planks, straw has strands, metal has rust and dents, and cloth has weave.
3. The world is busy with life:
   - animals that move;
   - farmers doing jobs;
   - a cheering crowd at the start and finish and at the jump;
   - birds overhead;
   - smoke from chimneys;
   - turning windmills.
4. Atmosphere fits the warm late-afternoon light (already chosen):
   - dust motes;
   - soft beams of light inside the barn;
   - haze toward the horizon;
   - long, soft shadows.
5. On Easy, a careful player can win.
6. iPhone stays playable. A Mac shows the full detail.

## Non-goals

- New race mechanics, items or track layout. The road keeps its path; only the scenery changes.
- Other tracks (Garden, Coop). They come in a later round.
- Changes to the menu screens, beyond the title stage picking up the new props.

## Anti-goals (a failure even if it works)

- Generic low-poly or "asset store" look; anything that again reads as "simple polygons".
- Clutter that hides the road, the hazards or item boxes, or that makes the track hard to read at speed.
- iPhone below about 30 fps on the low setting, or a download that stalls on mobile.
- Anything recognisably taken from Wallace & Gromit or another existing film or game.

## Constraints

- Godot 4.8 with the GL Compatibility renderer. The web export only supports Compatibility.
  - That rules out real volumetric fog, SSAO and SDFGI.
  - Atmosphere is therefore faked: billboard light beams, dust particles, depth/height fog, painted sky and horizon cards, and baked ambient occlusion in the textures.
- Models are built headless in this container with Blender's `bpy` module (`art/*.py`, `art/lib/clay.py`).
  - The owner has Blender on their Mac, but it isn't needed.
- Quality levels LOW / MEDIUM / HIGH already exist (`scripts/core/quality.gd`). Phones default to LOW.
  - Every new layer must scale down with them.
  - Grass density, prop count, crowd size, particles and texture size all scale.
- Download budget: about 25 MB more at most in total for `/next/`.
  - The chicken GLBs (about 5 MB) should shrink as part of this work so there is headroom.
- Everything must be original.
- Existing tests (90) and browser tests stay green.

## Approaches considered

- **A — everything hand-made in Blender:** every surface baked; grass and ground modelled.
  - Best look.
  - Slowest to build, heaviest download, hardest to thin out for iPhone.
- **B — everything procedural in Godot:** shaders plus scattering by code.
  - Light and quick to build.
  - Looks repetitive, and not hand-made enough for the clay goal.
- **C — hybrid (chosen):**
  - Blender makes the hero assets with baked texture maps.
  - Godot makes the large surfaces, the scatter and the shader detail.
  - Close to A's look at a fraction of the cost, and it scales cleanly per quality level.

## Design

### 1. Clay surface system (Godot)

A shared clay shader replaces the plain `ClayLook` material conversion.

- **Triplanar thumbprint and lump normals at two scales.** Big lumps stop surfaces from looking machine-flat; fine prints sit on top.
- **A colour-variation layer** for slight hue/value mottling and darker crevices, using baked ambient occlusion from the GLB's vertex colours or texture.
- **Material kinds** chosen per material name: clay, wood, straw, metal, cloth, stone, water.
  - Each has its own detail normal map plus an albedo pattern.
  - Wood has grain and plank seams. Straw has strands. Metal has rust patches. Cloth has weave. Stone has cracks.
- **Detail textures** are generated once by a Python tool (`tools/make_textures.py`, numpy) as small tiling PNGs (512 px; 256 px on LOW).

### 2. Ground (Godot)

The terrain gets a splat shader that blends grass, dry grass, dirt, mud and gravel.

- The blend is driven by distance from the road, slope and painted zones: mud around the pig pen, gravel by the farmhouse.
- The road gets wheel ruts, puddles and edge crumble.

### 3. Grass, flowers and crops (Godot MultiMesh)

- Clumps of clay grass blades are scattered across every grass area. They sway in the wind (vertex shader).
- Kart-proof: none grow on the road, and there is a margin at the edges.
- Flower clumps (several colours), clover, dandelions, nettles and reeds by the pond.
- Crop fields: rows of corn, cabbages and wheat, filling the farmland beyond the fences.
- Density per quality level: HIGH full, MEDIUM half, LOW a quarter, with shorter draw distance.

### 4. Hero assets (Blender, `art/`)

There are about 40 new or rebuilt models. Each one:

- has lumpy hand-made geometry;
- is UV-unwrapped;
- has baked AO and a material kind per part;
- is exported to `godot/assets/models/farm2/`.

| Group | Models |
|---|---|
| Buildings | farmhouse (rebuilt), stone cottages (×3 kinds), pub, chapel, shop, greenhouse, chicken coop, silo, water tower, stable, outhouse |
| Barn | inside dressing: beams, hay lofts, ladders, lanterns, tool racks, cart wheels, sacks, stalls with animals |
| Vehicles | old tractor (rebuilt), boxy farm truck (own design), trailer, bicycle, wheelbarrow, milk float |
| Clutter | milk churns, buckets, sacks, crates, barrels, watering cans, pitchforks, oil drums, tyres, gas cylinders, signposts, letterbox, scarecrow, gate, dry-stone wall pieces, hedges |
| Life | farmers (×3 variants with jobs: pitchforking, carrying a bucket, on a tractor), crowd people (×4 base variants, recoloured, with waving and cheering poses), sheep, more hens, geese, cows (rebuilt), horse, sheepdog, birds |
| Distant | hill cards, distant village silhouette, woodland edge, church spire |

### 5. Layout of richness along the lap

Every section of the track gets a "theme" so the lap tells a little story. Each section has dense scatter plus props.

1. **Start/finish:** a village green, bunting, a grandstand of hay bales with a crowd, and a brass band stand.
2. **First fields:** crops, a scarecrow, sheep in a walled pasture, a farmer on a tractor across the field.
3. **Into the barn:** a cluttered interior with light beams through gaps in the boards, dust, hanging lanterns and animals in stalls.
4. **Pig pen and mud:** churned mud, troughs, a muck heap, flies.
5. **Pond and mill:** reeds, ducks and geese, a turning water-mill, a jetty, a rowing boat.
6. **Village edge:** cottages with smoking chimneys, washing lines, a pub with a crowd outside, a little village notice board, a postbox.
7. **Back straight:** orchards, a greenhouse, an allotment, a hilltop windmill on the horizon.

A far horizon all round: rolling patchwork hills (cards plus low-poly meshes with the clay shader), hedgerows, woods, and a distant village and church.

### 6. Atmosphere and light (faked for Compatibility)

- Painted late-afternoon sky with clouds.
- Depth fog tinted warm, plus height haze in the distance.
- Floating dust and pollen particles along the track.
- Barn light beams as additive billboards.
- Chimney smoke, mill wheel spray, birds circling.
- A soft fake contact shadow (blob decal) under props on LOW, where real shadows are off.

### 7. Difficulty and grid

- **CPUs follow the humans' choice:** if any human picks Easy, CPUs race on Easy.
  - With two players on different settings, Easy wins.
  - Easy CPUs:
    - lower skill (speed multiplier about 0.88 to 0.92 instead of 0.94 to 1.0);
    - no catch-up boost when behind;
    - fewer items fired (longer waits);
    - throw backwards less often at a human right behind.
  - Hard CPUs stay as today.
- **Fewer hits on Easy:** a human on Easy is hit less hard. Spin time is shorter, and a flip turns into a spin.
- **Grid:** humans start at the back; CPUs fill the front.

### 8. Quality levels

| | LOW (iPhone) | MEDIUM | HIGH (Mac) |
|---|---|---|---|
| Grass/flowers | ¼ density, 25 m | ½, 45 m | full, 70 m |
| Props/clutter | key props only | most | all |
| Crowd | 8 cards | 20 | 40 |
| Textures | 256 px | 512 | 512 |
| Shadows | off, blob decals | on | on |
| Particles | ¼ | ½ | full |
| Fog/haze | depth fog | + height haze | + dust, beams |

### 9. Checks

- Screenshot pass of every section (the existing `race_preview.gd`) at LOW and HIGH. These go to the owner for review before deploy.
- Render stats (`render_stats.gd`) per level.
  - Budget: LOW at most about 400 draws and 250k triangles; HIGH at most about 900 draws and 1.2M triangles.
- Download size checked after the export.
- Tests:
  - CPU speed and item pacing follow the difficulty.
  - The grid order puts humans at the back.
  - No grass or props on the road or within the margin.
  - Every quality level builds the scene without errors.
- Browser tests stay green.

## Left to the builder

- Exact model shapes and counts within each group; colour palettes in the warm late-afternoon range.
- Exact shader maths, texture patterns, and scatter rules.
- How sections are marked along the track (distance ranges along the centre line).
- Order of the work, as long as each step ships a visibly richer track.
- Whether the old `farm.py` models are rebuilt in place or replaced (`farm2/`).
