# Chicken Cart — Design

Date: 2026-12-14
Status: approved by owner 2026-12-14

## 1. Intent

A 3D kart-racing game in the browser where chickens race little farm carts
through a world seen from chicken height: cabbages the size of houses, a garden
hose you can jump off, a feed silo you spiral up. It should feel hand-made from
modelling clay (Play-Doh / claymation feel), be full of farming jokes, and be
best enjoyed by **two people playing together**.

It is for sharing with friends and family through a link: no install, no
store. Success = two people sit down, pick their chickens, race all three
tracks, laugh at the egg-cracking and the angry mother hen, and want another go.

## 2. Goals, non-goals, anti-goals

**Goals (version 1)**
- 3 playable tracks, 3 laps each.
- 1 or 2 human players on one screen (split-screen), plus computer chickens to
  make 6 racers.
- 6 original chicken characters, each in its own farm cart, with different
  handling.
- Critters and eggs on the track that change the race (see §5).
- A podium at the end with chickens celebrating.
- A Grand Prix mode (all 3 tracks, points) and a Single Race mode.
- Menus and all text in **English and Chinese (简体中文)**, switchable.
- Farmyard music and sound effects (clucks, squawks, egg crunch), generated in
  code.
- Hosted on GitHub Pages from the `chicken-cart-` repo.

**Non-goals (not in version 1, maybe later)**
- Phone-as-controller play (planned as the **next** milestone, §9).
- Online play with each player on their own phone, own screen.
- More than 3 tracks, unlockables, accounts, leaderboards online.
- Phone/tablet as the main game screen (it should load, but split-screen on a
  small screen is not a target).

**Anti-goals (would make it a failure even if it "works")**
- Looks like generic shiny 3D — the clay feel is the point.
- Feels like a copy of an existing kart game or of Wallace & Gromit: all
  characters, items, art and music are our own.
- The world doesn't feel huge — if the camera and props don't sell
  "chicken scale", it misses.
- Unfair or confusing: a player should always see why they spun out.
- Choppy on an ordinary laptop in split-screen.

## 3. Constraints

- Runs in a modern desktop browser (Chrome, Edge, Firefox, Safari) on an
  ordinary laptop at ~60 fps in split-screen.
- Static website only (no server of our own) so GitHub Pages can host it.
- No paid or licensed assets; everything made in code or original.
- Controls: keyboard for two players on one keyboard; game controllers
  (gamepads) also supported.

## 4. Approaches considered

| Approach | Trade-off |
|---|---|
| **A. Browser game (Three.js)** — chosen | Plays from a link anywhere; phone controllers are practical later. Less polish ceiling; not sellable on stores without a port. |
| B. Game engine (Godot) | More polish, stores/consoles later. Needs install; phone-controllers hard; slower iteration. |
| C. Browser first, engine later | Same as A now, port later if it becomes a product. |

Picked **A** by the owner: the goal is sharing with friends and family via a
link.

## 5. The game as players meet it

### 5.1 Flow
Title screen (clay chicken bobbing, cart engine putt-putt) →
choose **1 or 2 players** → choose **Single Race** (pick track) or
**Grand Prix** (all 3) → each player picks a chicken → countdown
("Ready… Steady… CLUCK!") → race → results / podium → next race or menu.
A language toggle (EN / 中文) sits on the title screen and in pause.

### 5.2 Split-screen
Two players: screen split top/bottom (better for a wide laptop screen
than left/right with a low, wide racing view). Each half has its own camera,
position, lap, item slot and mini-map.

### 5.3 Controls
| | Player 1 | Player 2 |
|---|---|---|
| Steer / accelerate / brake | W A S D | Arrow keys |
| Use item | Space | Enter / right Shift |
| Look behind | Q | / |
| Pause | Esc | Esc |

Gamepads: first pad = player 1, second = player 2 (stick/triggers/A button).

### 5.4 Chickens and carts
Six original characters. Stats are 1–5 for speed, acceleration, handling,
weight (weight = how much you push others and resist being pushed).

| Chicken | Cart | Personality | Stats leaning |
|---|---|---|---|
| Henrietta | Rusty wheelbarrow | speedy brown hen | high speed |
| Big Rooster | Tractor-seat soapbox | heavy, loud | high weight |
| Fluffy (silkie) | Seed tin on bottle-cap wheels | fluffy, turns well | high handling |
| Speckles | Egg-crate cart | balanced | all-rounder |
| Featherless Fred | Watering-can cart | silly, bald | high acceleration |
| Duchess (show hen) | Milk-churn cart with a rosette | posh | speed + handling, light |

Computer chickens take whichever characters humans didn't pick.

### 5.5 Tracks (all at chicken scale)
1. **Vegetable Garden Grand Prix**: winding through cabbage-leaf chicanes,
   under a dripping watering-can waterfall, a jump off a coiled garden hose,
   flowerpot tunnels, giant tomatoes and carrot tops. Easiest track.
2. **Barnyard Run**: out of the barn doors, under the tractor between huge
   tyre treads, a muddy pig-pen shortcut (slippery but shorter), over and
   between hay bales, past the feed trough. Medium.
3. **Coop & Silo Circuit**: through the hen-house (straw floor, nesting boxes,
   **lots of eggs**), a spiral ramp up and around the feed silo, a drop
   through the cornfield to a finish line made of a seed-sack banner. Hardest.

Scale cue on every track: things we know the size of (a fence post, a
bucket, a boot, a padlock) placed near the road and towering over the karts;
camera kept low.

### 5.6 Critters, eggs and items
- **Worms** (pickups, wriggle on the road): drive over = eat it = short speed
  boost with a happy "bawk".
- **Seed-packet boxes** (item boxes, respawn): give a random item; racers
  further back get better odds of the good ones.
- **Beetles** (hazard): plod slowly across the road; hitting one bumps you
  and slows you briefly.
- **Grasshoppers** (hazard): hop around unpredictably near the road; one
  landing on/near you knocks you sideways.
- **Eggs** (do-not-touch): sit in clutches, mostly in the coop and by the
  hedges. Driving into one **cracks it** → you spin out for a moment and an
  **angry mother hen** chases you for a few seconds; if she catches you she
  pecks (slows you again). Results screen shows eggs broken
  ("Egg-cellent driving!" for zero).
- **Items** (one held at a time):
  - **Bee** — thrown forward, buzzes toward the next racer ahead; a hit
    makes them wobble and slow.
  - **Muck pile** — dropped behind you; whoever drives through skids.
  - **Corn-cob rocket** — strong boost, short.
  - **Golden worm** — three boosts in a row (rarer).

### 5.7 Racing rules
- 6 racers, 3 laps, position shown live ("2nd / 6").
- Grand Prix points per race: 10, 8, 6, 4, 2, 1. Ties broken by last race.
- Falling off the track (e.g. off the silo ramp): a farmer's hand
  (just a big clay hand, no face) puts you back on.
- Computer chickens follow the racing line with some randomness, use items,
  and get a mild catch-up if far behind so races stay close.

### 5.8 Look and feel (the clay part)
- Everything looks like modelling clay: soft, matte, slightly lumpy shapes,
  visible thumbprint marks, rounded edges, saturated but not neon colours.
- Characters animate in a slightly **stop-motion** way (poses update at
  ~12 per second while the world moves smoothly) to sell claymation.
- Soft, warm lighting like a sunny afternoon on a model set; gentle shadows.
- UI: chunky rounded lettering, as if cut from clay, with clay-coloured
  buttons; numbers wobble a little when they change.
- Effects: feathers puff when you're hit, clay splat for muck, yolk splat for
  eggs.

### 5.9 Sound
- Plinky, bouncy farmyard music per track, plus menu theme (made in code with
  the browser's sound system).
- Clucks when boosting, squawks when hit, putt-putt cart engines, egg crunch,
  angry-hen screech, bee buzz, cowbell for the final lap.
- Volume and mute in the pause menu.

### 5.10 Languages
English and Simplified Chinese for every piece of text (menus, chicken names,
track names, results). Chicken names get proper Chinese names, not just
transliterations where a pun works better. Chosen language is remembered on
that computer.

## 6. Decisions on how it gets made

Owner decided:
- Browser game, hosted on GitHub Pages from `thircuir-gif/chicken-cart-`.

Builder's calls (stated so they can be checked):
- Three.js for 3D; Vite + TypeScript for building; an automatic GitHub
  Actions workflow publishes each update to GitHub Pages.
- All models built in code from simple shapes and then "clayed" (lumpy
  surfaces, thumbprint texture made in code) — no external 3D files, so
  nothing to license and it loads fast.
- Arcade driving handled by our own simple physics (the track is a closed path
  with a width and edges), not a full physics engine — simpler and more
  predictable for a kart game.
- Sound and music generated in code (no audio files).
- Chinese text uses the computer's built-in Chinese fonts.
- Split-screen first; phone controllers next milestone (owner did not choose,
  this is the builder's recommendation from the earlier discussion).

## 7. Left to the builder

Exact track layouts, item odds, stat numbers, AI tuning, camera details,
colour palette, music tunes, the Chinese wording (Simplified;
builder's translations accepted by the owner).

## 8. How we'll know it works

- Two people can play a full Grand Prix on one laptop with keyboard only.
- Each critter/egg/item does what §5.6 says, visibly.
- Steady frame rate in split-screen on an ordinary laptop.
- Switching language changes every visible word.
- The game opens from the GitHub Pages link.

## 9. Next milestone (after version 1)

Phone controllers: the race shows on a laptop or TV; each player scans a QR
code and their phone becomes a steering wheel (tilt or on-screen buttons).
Needs a free public connection service to link phone and game (e.g. PeerJS's
public broker); no server of our own.

## 10. Visual direction, revised 2026-12-14 (owner feedback)

After seeing the first pass, the owner said everything "feels like some
polygons": too simple. New direction, approved by the owner:

- **Reference:** the richness of a claymation feature film: warm cinematic
  light, soft contact shadows, a shallow depth of field that makes the
  world look like a miniature set, dirt, wear and clutter in every corner.
  We take the *style* only. Characters, places and designs stay our own.
- **Still all made in code, in the browser.** No external 3D models.
- **No gameplay changes.**

What "richer" means concretely:
1. **No visible polygons**: smooth, high-detail shapes everywhere.
2. **Film lighting**: soft image-based fill light, soft shadows, ambient
   occlusion (contact shadows), miniature-style depth blur, gentle bloom,
   colour grading, vignette and film grain.
3. **Real materials**: clay with fingerprints, but also wood grain,
   galvanised and painted metal with chips and rust, burlap, terracotta,
   straw, rubber, each with its own surface texture.
4. **Detailed characters**: layered feathers, fanned tails, eyes with lids
   and highlights, combs with points, wattles, beaks with nostrils, scaly
   legs. Carts with planks, bolts, rust, dents and stickers.
5. **A dressed world**: dense grass, pebbles, wheel ruts, puddles, weeds,
   dandelions, scattered straw and feathers, crates and sacks, hedgerows,
   distant farm buildings, rolling hills and a painted sky.
6. A quality setting so slower computers can turn effects down.
