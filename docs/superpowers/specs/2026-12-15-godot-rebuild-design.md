# Chicken Cart in Godot — design

## Why

The player finds all three races boring and the look home-made. Every model is assembled in code from
spheres and boxes, the karts follow a hand-written rail physics, and a race has few things in it.
They asked to rebuild the game "in a real 3D engine" with "more elements in each race", chose Godot,
and answered "yes" to every proposal below (and then "go with godot on your own").

Success: racing feels fast and busy, something happens every few seconds, you hit and get hit, the
chickens and the farm look properly modelled clay, and it still runs from a web link on a Mac and an
iPhone, with 2-player split-screen and Chinese.

## Decisions taken with the player

| Question | Answer |
|---|---|
| Engine | Godot 4 (4.8 stable), built and tested headless in the cloud container |
| More elements | all of: track features, ~10 items, 2+ shortcuts per track, big race events, track changes on later laps, collectibles |
| How hard things hit | items spin you out or flip you; hazards slow you down |
| Combat | cartoon style: you hit and get hit a lot |
| Order | one track done really well first (Barnyard), then Garden, then Coop, maybe a 4th |
| Speed | about 30% faster than the current game, with speed lines and camera shake |
| Look | clay, with properly modelled and animated chickens (Blender) |
| Hosting | new game at its own address until it is better, then it replaces the old one at the same address |
| iPhone | the web version stays playable on iPhone, simpler looking if needed |
| Blender | the player has Blender on their Mac: every model's .blend file is kept in the repo |

## Goals (this round = phase 1)

1. A Godot project in the existing repo that exports to the web and runs at
   `https://thircuir-gif.github.io/chicken-cart-/next/` while the old game stays at the root.
2. The Barnyard Run rebuilt in full, with everything below.
3. Everything the current game has that isn't track-specific: title, character select (6 chickens),
   1 or 2 players split-screen, Easy/Hard per player, 4 camera views, English/Simplified Chinese,
   keyboard + gamepad + iPhone touch controls, sound, pause, results.

Later phases (not this round): Garden and Coop rebuilt to the same standard; Grand Prix of 3+ races
and podium; a 4th track; replacing the old game at the root address.

## Non-goals / anti-goals

- No online play.
- No copying of any existing game's characters, tracks, item looks or names. Everything is original.
- Not a realistic driving game: arcade handling, forgiving, readable.
- A race must not feel like a slideshow on an iPhone: we trim effects there rather than drop frames.

## Racing feel

- Top speed ≈ 30% above the current game. Sense of speed from FOV widening, speed lines, camera shake
  on landings and hits, dust and grass flying.
- Kart physics: a sphere rigid body rolls on Godot's physics (Jolt); the visible kart follows it, tilts
  with the ground and leans into turns. Gives real bumping between karts, ramps, walls and pushes for free.
- Drift: hold drift while turning; sparks go blue → orange → purple; release for a mini boost of
  increasing length.
- Start boost: press accelerate at the right moment of the countdown.
- Tricks: press drift in the air off a ramp → a flip/twirl, and a small boost on landing.
- Being hit: spin-out (~1 s) or flip (~1.5 s); a short invulnerability after.
- Off-road (grass) slows you; mud slows more; hay piles stop you softly.
- Respawn when you fall off or get stuck: a farm crow drops you back on the track.

## Items (10)

Picked up from seed boxes (respawn after 2 s). Position-weighted: leaders get defensive items, backmarkers
strong ones. Shown in a slot in the HUD; use with one button; some can be held behind you as a shield.

| Item | Effect |
|---|---|
| Pepper | short speed boost |
| Triple Pepper | three boosts |
| Egg | drop behind (or throw forward); whoever drives into it spins out |
| Corn Cob | fired forward, bounces off walls; hit = spin-out |
| Triple Corn | three cobs circling you, fire one at a time |
| Bee Swarm | homes in on the racer just ahead; hit = flip |
| Muck Bucket | thrown forward, leaves a brown splat on the screen of the player ahead / a puddle that spins |
| Feather Shield | blocks one hit, for 8 s |
| Fox Mask | turns into a fake seed box behind you; touching it flips you |
| Golden Worm | 6 s invincible and fast; bumping others flips them (back of the pack only) |

## Collectibles

Corn kernels lie in lines on the track. Each held kernel adds 1% top speed, up to 10. Being hit drops 3.

## The Barnyard Run (phase 1 track)

Keeps the shape players know from the current version: barn interior and hayloft jump, pig pen, tractor
crossing, hills, field lane, farmhouse. Lap about 400 m of game space at the new speed ≈ 45–55 s per lap.

Elements on the lap:
- **Barn:** in through the big doors, cow and goat in stalls, swinging hay hooks to dodge (hazard), plank
  ramp up to the hayloft, out of the loft door with a jump and trick onto the hay pile.
- **Shortcut 1 — the pig pen:** through the mud (slow) but shorter; the pig wanders through.
- **Shortcut 2 — the plank over the duck pond:** narrow, fast, falling off = respawn.
- **Shortcut 3 (opens on lap 3):** the farmhouse garden gate swings open.
- **Tractor crossing:** the tractor crosses every few seconds; hitting it = slow + bump.
- **Boost pads** (fresh straw arrows) on the hill run-up and after the farmhouse.
- **Jumps:** loft door, the hill jump, a ramp off a hay trailer.
- **Half-pipe:** the field lane's banked wall of hay bales you can ride along.
- **Breakables:** stacks of crates and hay bales on corners burst (slows a little) and throw out kernels.
- **Big event lap 2:** a rain shower (slippery, darker, puddles) and the muck spreader driving the field.
- **Big event lap 3:** cow stampede across the field lane (dodge the cows; hits slow you).
- **Life around the track:** sheepdog chasing, crows, farmer shaking a fist, cat, chickens in the yard,
  windmill turning, washing line flapping.
- Warm late-afternoon light, long shadows.

## Look

- All characters, karts, buildings and props modelled in Blender by Python scripts (`art/`), saved as
  `.blend` and exported as `.glb` into the Godot project. Clay look: soft subdivided shapes, slight lumps,
  thumbprints via a shared clay normal texture, matte material with a warm rim.
- 6 original chickens (different breeds and colours, each with a hat or accessory) with animation:
  idle bob, wing flap when boosting, head turn, spin-out panic, celebrate, sulk.
- Karts: 3 body types (light, medium, heavy) matching the current weight classes.
- Renderer: Godot "Compatibility" (WebGL 2) for the web; shadows, fog, glow, simple tone mapping.
- Quality setting (low/medium/high) as now; iPhone defaults to low.

## Players, controls, UI

- 1 or 2 local players; 2 = vertical split-screen on desktop. Computer racers fill to 6.
- Keyboard (P1 arrows + right shift/enter, P2 WASD + left shift/space), gamepads, iPhone touch buttons
  (steer left/right, gas, brake, drift, item, view) in landscape; "turn your phone" in portrait.
- Easy/Hard per human player (Easy: steering assist, more grip, rain doesn't affect grip).
- Camera views: chase, far, high, eyes; per player; remembered.
- Languages: English and Simplified Chinese, switchable from title and pause; CJK font embedded
  (subset of a free font).
- Sound: engine per kart, drift, boost, item sounds, clucks, farm animals, rain, music loop.
  Sounds made offline by Python scripts and committed as .wav/.ogg.

## Technical shape

- Repo `chicken-cart-`, new folders: `godot/` (the Godot project), `art/` (Blender scripts + .blend),
  `audio/` scripts. The old web game stays as is.
- Godot 4.8 stable, GDScript, Jolt physics, Compatibility renderer, web export without threads
  (GitHub Pages cannot send the headers threads need).
- Deploy: the GitHub Actions workflow builds the old game as now, then downloads Godot + web templates,
  exports the new game into `dist/next/`, and publishes both.
- Tests: a small headless test runner in GDScript (`godot --headless -s`) for game logic (items, lap
  counting, positions, drift, AI finishing laps, track data); Playwright screenshots of the web export for looks.

## Left to the builder

Exact numbers (speeds, item odds, timings), the precise lap layout, the chickens' names and designs,
music, the menu look. Each is decided while building and listed in the final report.
