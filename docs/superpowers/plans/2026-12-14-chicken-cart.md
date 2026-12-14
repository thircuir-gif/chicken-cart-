# Chicken Cart Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A browser 3D kart racer where 1–2 players (split-screen) race clay-looking chickens in farm carts against computer chickens on 3 chicken-scale farm tracks, hosted on GitHub Pages.

**Architecture:** Pure, renderer-free game logic (track math, kart physics, race rules, entities, items, AI) in `src/sim/`, stepped at a fixed 60 Hz and fully unit-tested. A Three.js view layer in `src/render/` reads sim state each frame and draws it into one or two viewports. DOM overlay screens in `src/ui/`, sound synthesized with Web Audio in `src/audio/`. No server; static build deployed by GitHub Actions.

**Tech Stack:** TypeScript 5, Vite 6, Three.js (latest r17x), Vitest (unit), Playwright (smoke/screenshots, preinstalled Chromium), GitHub Actions → GitHub Pages.

**Spec:** `docs/superpowers/specs/2026-12-14-chicken-cart-design.md`

## Global Constraints

- Static site only; Vite `base: '/chicken-cart-/'` (repo `thircuir-gif/chicken-cart-`).
- No external 3D models, textures, fonts or audio files; all generated in code. No CDN at runtime.
- All characters, items, art and music original; no names/looks from existing kart games or Wallace & Gromit.
- 6 racers, 3 laps. Grand Prix points 10, 8, 6, 4, 2, 1; ties broken by last race's position.
- Chicken stats are integers 1–5: `speed`, `accel`, `handling`, `weight`.
- Languages: `en` and `zh` (Simplified Chinese). Every visible string goes through `t()`. Chosen language persisted in `localStorage` key `cc.lang`.
- Controls: P1 W/A/S/D, item Space, look-back Q; P2 arrows, item Enter or ShiftRight, look-back Slash; Esc pauses. Gamepad 0 → P1, gamepad 1 → P2.
- Split-screen is top/bottom.
- Character animation poses update at 12 Hz (stop-motion); world and karts move at full frame rate.
- Target: ≥ 50 fps median in 2-player split-screen on the Coop track in headless Chromium at 1280×720 (stand-in for "ordinary laptop").
- Commit after each task; commit messages end with the session attribution lines.

## Review Focus

1. **Two players on one keyboard at once** — both holding accelerate + steering + item simultaneously must each affect only their own kart. (Task 3 test `simultaneous keys stay per-player`.)
2. **Tab hidden / window loses focus mid-race** — no giant time jump on return, held keys released, race auto-pauses. (Task 3 `blur releases keys`; Task 2 `clamps long frames`; Task 13 e2e `auto-pause on hidden`.)
3. **Lap cheating / driving backwards over the line** — reversing across the finish and back must not add a lap; a shortcut (pig-pen) must still count. (Task 6 tests.)
4. **Getting stuck or falling off** (silo ramp, wedged on a prop) — racer is put back on the road by the farmer's hand within 3 s. (Task 6 `respawns when off track`, `respawns when stuck`; Task 11 AI-finishes-race test.)
5. **Sound blocked until first click** (browser autoplay rules) and language switched while paused — no errors, audio starts on first interaction, HUD text changes immediately. (Task 14 `resumes on first gesture`; Task 13 e2e `language switch in pause updates HUD`.)

---

## File Structure

```
index.html                     page shell, #app root
vite.config.ts                 base path, vitest config
.github/workflows/deploy.yml   build + deploy to Pages
src/main.ts                    boot: create App, start loop
src/app.ts                     App: screen state machine (title→setup→select→race→results→podium)
src/core/loop.ts               fixed-timestep loop
src/core/input.ts              keyboard + gamepad → PlayerInput per player
src/core/rng.ts                seeded RNG
src/i18n/strings.ts            en / zh dictionaries
src/i18n/i18n.ts               t(), setLang(), getLang(), onLangChange()
src/data/chickens.ts           6 chickens + carts + stats
src/sim/trackPath.ts           centerline math (progress, lateral, surface)
src/sim/trackDef.ts            TrackDef type
src/sim/tracks/garden.ts       Vegetable Garden Grand Prix
src/sim/tracks/barnyard.ts     Barnyard Run
src/sim/tracks/coop.ts         Coop & Silo Circuit
src/sim/kart.ts                kart physics step
src/sim/collide.ts             kart↔kart and kart↔circle collisions
src/sim/race.ts                Race: racers, laps, positions, respawn, finish
src/sim/grandPrix.ts           points table + standings
src/sim/entities.ts            worms, beetles, grasshoppers, eggs, angry hen, seed boxes
src/sim/items.ts               bee, muck, corn rocket, golden worm; odds
src/sim/ai.ts                  computer driver
src/render/clay.ts             clay material + lumpy geometry helpers
src/render/models/chicken.ts   chicken model + 12 Hz poses
src/render/models/carts.ts     6 carts
src/render/models/critters.ts  worm, beetle, grasshopper, egg, hen, bee, muck, hand
src/render/models/props.ts     cabbage, tomato, hose, tyre, hay bale, silo, fence post, boot…
src/render/trackMesh.ts        road ribbon, kerbs, ground, props from TrackDef
src/render/raceView.ts         scene, 1–2 viewports, chase cameras, sync from sim
src/render/fx.ts               feather puff, yolk splat, muck splat, boost puffs
src/ui/style.css               clay UI look
src/ui/screens.ts              title, setup, chicken select, pause, results, podium
src/ui/hud.ts                  per-player HUD (position, lap, item, minimap)
src/audio/audio.ts             AudioContext unlock, volume/mute (persisted)
src/audio/sfx.ts               synthesized effects
src/audio/music.ts             synthesized looping tunes per track + menu
tests/*.test.ts                vitest unit tests (one per sim/core module)
e2e/smoke.spec.ts              Playwright: menus → race, screenshots, fps
```

Coordinate convention (all of `src/sim`): world units = centimetres at chicken scale; y up; track lies in x/z plane with optional height `y` per centerline point (silo ramp). Karts are ~30 cm long. Props are real-world sizes (a fence post 120 cm tall), which is what makes the world feel huge.

---

### Task 1: Project scaffold and Pages deploy

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.ts`, `.github/workflows/deploy.yml`, `.gitignore`, `README.md`, `tests/smoke.test.ts`

**Interfaces:**
- Produces: `npm run dev`, `npm run build`, `npm test` (vitest run), `npm run e2e` (playwright).

- [ ] **Step 1:** `npm init`, install `three`, dev deps `typescript vite vitest jsdom @types/three @playwright/test` (do not run `playwright install`; launch with default Chromium).
- [ ] **Step 2: Write `tests/smoke.test.ts`:** `expect(1 + 1).toBe(2)`; run `npm test` → PASS.
- [ ] **Step 3:** `vite.config.ts` with `base: '/chicken-cart-/'`, vitest `environment: 'node'`. `index.html` with `<div id="app">` and title "Chicken Cart". `src/main.ts` renders a Three.js clear-colour canvas.
- [ ] **Step 4:** `deploy.yml`: on push to `main` → `npm ci`, `npm test`, `npm run build`, `actions/upload-pages-artifact` (`dist`), `actions/deploy-pages`.
- [ ] **Step 5:** `npm run build` → exits 0, `dist/index.html` references `/chicken-cart-/assets/`.
- [ ] **Step 6:** README: how to run locally, controls, and "Settings → Pages → Source: GitHub Actions". Commit.

### Task 2: Seeded RNG and fixed-timestep loop

**Files:** Create `src/core/rng.ts`, `src/core/loop.ts`, `tests/loop.test.ts`, `tests/rng.test.ts`

**Interfaces:**
- Produces: `createRng(seed: number): () => number` (0 ≤ x < 1, deterministic).
- Produces: `class Loop { constructor(step: (dt: number) => void, render: (alpha: number) => void, now?: () => number); tick(): void; start(): void; stop(): void; paused: boolean }`. Fixed `dt = 1/60`; at most 5 steps per tick; a frame gap > 0.25 s is clamped to 0.25 s.

- [ ] **Step 1: Tests:** `rng same seed same sequence`; `loop runs 60 steps for 1s of fake time` (fake `now`, tick at 1/60 intervals → step count 60 ±1); `clamps long frames` (single 10 s gap → ≤ 5 steps); `paused loop does not step but still renders`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement (mulberry32 for RNG). **Step 4:** Run → PASS. **Step 5:** Commit.

### Task 3: Input (keyboard + gamepad, two players)

**Files:** Create `src/core/input.ts`, `tests/input.test.ts`

**Interfaces:**
- Produces: `type PlayerInput = { steer: number /* -1 left..1 right */; throttle: number /*0..1*/; brake: number /*0..1*/; item: boolean /* true only on the frame pressed */; lookBack: boolean }`
- Produces: `class Input { constructor(target: EventTarget, getGamepads?: () => (Gamepad|null)[]); read(player: 0|1): PlayerInput; pausePressed(): boolean; releaseAll(): void; dispose(): void }` — uses `KeyboardEvent.code` (layout-independent; AZERTY users get the same physical keys).

- [ ] **Step 1: Tests** (dispatch fake `keydown`/`keyup` on an `EventTarget`):
  - `P1 W gives throttle 1`, `P2 ArrowLeft gives steer -1`.
  - `simultaneous keys stay per-player`: KeyW, KeyD, Space, ArrowUp, ArrowLeft, Enter all down → P1 `{steer:1, throttle:1, item:true}`, P2 `{steer:-1, throttle:1, item:true}`.
  - `item is edge-triggered`: second `read` with Space still held → `item:false`.
  - `blur releases keys`: KeyW down, dispatch `blur` → P1 throttle 0.
  - `gamepad 1 drives P2`: fake pads, pad[1] axes[0] = -0.8 → P2 steer ≈ -0.8; dead zone 0.15.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit.

### Task 4: Languages and chicken data

**Files:** Create `src/i18n/strings.ts`, `src/i18n/i18n.ts`, `src/data/chickens.ts`, `tests/i18n.test.ts`, `tests/chickens.test.ts`

**Interfaces:**
- Produces: `type Lang = 'en'|'zh'`; `t(key: StringKey, vars?: Record<string, string|number>): string` (`{name}` interpolation); `setLang(l: Lang): void` (writes `localStorage['cc.lang']`); `getLang(): Lang` (default from `navigator.language` starting `zh` → `zh`, else `en`); `onLangChange(cb: () => void): () => void`.
- Produces: `type Stats = { speed: number; accel: number; handling: number; weight: number }`; `type ChickenId = 'henrietta'|'rooster'|'fluffy'|'speckles'|'fred'|'duchess'`; `type ChickenDef = { id: ChickenId; nameKey: StringKey; cartKey: StringKey; stats: Stats; colors: { body: number; comb: number; cart: number } }`; `CHICKENS: ChickenDef[]`.

Values (from spec §5.4):

| id | cart | speed | accel | handling | weight |
|---|---|---|---|---|---|
| henrietta | wheelbarrow | 5 | 3 | 3 | 3 |
| rooster | tractor-seat soapbox | 4 | 2 | 2 | 5 |
| fluffy | seed tin | 3 | 3 | 5 | 2 |
| speckles | egg-crate cart | 3 | 4 | 3 | 3 |
| fred | watering-can cart | 3 | 5 | 3 | 2 |
| duchess | milk-churn cart | 4 | 3 | 4 | 1 |

Strings to include at minimum: menu items, mode names, 6 chicken names, 6 cart names, 3 track names, countdown "Ready…", "Steady…", "CLUCK!", position ordinals, "Lap {n}/3", "Final lap!", item names, "Eggs broken: {n}", "Egg-cellent driving!", pause/resume/quit, volume, mute, language, results/podium labels, controls help. Chinese chicken names chosen for meaning/pun (e.g. Fluffy → 毛毛, Big Rooster → 大公鸡).

- [ ] **Step 1: Tests:** `every en key exists in zh and is non-empty`; `t interpolates vars`; `setLang persists and notifies` (stub `localStorage`); `six chickens with stats 1..5`; `stat totals within 13..15` (balance guard); `ids unique`.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit.

### Task 5: Track path math and track definition type

**Files:** Create `src/sim/trackDef.ts`, `src/sim/trackPath.ts`, `tests/trackPath.test.ts`

**Interfaces:**
- Produces:
```ts
type Vec3 = { x: number; y: number; z: number };
type Surface = 'road' | 'mud' | 'grass' | 'water';
type Zone = { from: number; to: number; surface: Surface };          // progress range 0..1
type PropPlacement = { kind: PropKind; x: number; z: number; y?: number; rot?: number; scale?: number; solidRadius?: number };
type Spawn = { t: number; lateral: number };                          // along track, lateral in cm from centre
type TrackDef = {
  id: 'garden'|'barnyard'|'coop'; nameKey: StringKey; musicTheme: 'garden'|'barnyard'|'coop';
  points: Vec3[];            // closed centerline control points (Catmull-Rom)
  width: number | number[];  // road width in cm, constant or per control point
  zones: Zone[];             // non-road stretches inside the road
  shortcuts: { path: Vec3[]; width: number; surface: Surface }[];  // e.g. pig-pen
  jumps: { t: number; boost: number }[];
  props: PropPlacement[];
  worms: Spawn[]; beetlePaths: { t: number; period: number }[]; grasshoppers: Spawn[];
  eggClutches: { t: number; lateral: number; count: number }[];
  seedBoxRows: number[];     // progress values where a row of 4 boxes sits
  sky: number; ground: number; // colours
};
class TrackPath {
  constructor(def: TrackDef);
  readonly length: number;
  pointAt(t: number): Vec3; tangentAt(t: number): Vec3; widthAt(t: number): number;
  project(p: Vec3, hintT?: number): { t: number; lateral: number; onRoad: boolean; surface: Surface; groundY: number };
  startGrid(slot: number): { pos: Vec3; heading: number };   // 6 slots, 2 per row, behind t=0
}
```
`project` searches near `hintT` first (window ±0.05) so it stays O(1) per frame and does not snap to an overlapping part of the track (silo spiral crosses over itself in plan view: choose the nearest sample in 3D, not 2D).

- [ ] **Step 1: Tests** (on a circle track radius 1000, width 300): `length ≈ 2π·1000 ±1%`; `pointAt(0) equals pointAt(1)`; `project of centre point gives lateral 0`; `project 100cm outward gives lateral +100 and onRoad`; `200cm outward is off road (grass)`; `zone surface reported` (mud zone 0.2–0.3); `stacked spiral picks the level nearest in height` (two loops at y=0 and y=200 → point at y=195 projects to upper loop); `startGrid slots are behind t=0 and do not overlap`.
- [ ] **Step 2–4:** FAIL → implement (sample centerline every 50 cm into arrays) → PASS. **Step 5:** Commit.

### Task 6: Kart physics, collisions, race rules, Grand Prix

**Files:** Create `src/sim/kart.ts`, `src/sim/collide.ts`, `src/sim/race.ts`, `src/sim/grandPrix.ts`, tests `tests/kart.test.ts`, `tests/race.test.ts`, `tests/grandPrix.test.ts`

**Interfaces:**
- Consumes: `PlayerInput`, `Stats`, `TrackPath`.
- Produces:
```ts
type KartState = { pos: Vec3; vel: Vec3; heading: number; speed: number; airborne: boolean;
  spinTimer: number; stunTimer: number; boostTimer: number; boostPower: number; slipTimer: number };
function stepKart(k: KartState, input: PlayerInput, stats: Stats, surface: Surface, dt: number): void;
function applyBoost(k: KartState, seconds: number, power: number): void;
function spinOut(k: KartState, seconds: number): void;
function collideKarts(a: KartState, wa: number, b: KartState, wb: number): void; // weights 1..5
type Racer = { id: number; chicken: ChickenId; human: 0|1|null; kart: KartState;
  lap: number; t: number; lastT: number; finished: boolean; finishTime: number;
  eggsBroken: number; heldItem: ItemKind|null; respawnTimer: number; stuckTime: number };
class Race {
  constructor(track: TrackPath, def: TrackDef, chickens: ChickenId[], humans: (0|1|null)[], seed: number);
  racers: Racer[]; time: number; phase: 'countdown'|'racing'|'done'; countdown: number; // 3 s
  step(inputs: Map<number, PlayerInput>, dt: number): void;
  positions(): number[];  // racer ids, 1st first
  events: RaceEvent[];    // drained by view/audio each frame
}
type RaceEvent = { type: 'lap'|'finalLap'|'finish'|'respawn'|'boost'|'hit'|'eggCrack'|'henChase'|'itemGot'|'itemUse'|'worm'|'bump'; racer: number; data?: unknown };
function gpPoints(position: number): number;           // 1→10,2→8,3→6,4→4,5→2,6→1
function gpStandings(results: number[][]): { racer: number; points: number }[]; // ties by last race
```
Tuning targets (cm/s): top speed `600 + 60·speed`; time to 90% top speed `2.6 − 0.3·accel` s; grass caps speed at 45%; mud 70% with 3× slide; boosts multiply top speed by `boostPower` (1.3 worm, 1.6 rocket). Handling sets turn rate `1.6 + 0.25·handling` rad/s at low speed, easing to 70% at top speed.

- [ ] **Step 1: Kart tests:** `reaches top speed for its stats on road`; `heavier accel stat gets there faster`; `steer right turns heading clockwise`; `grass slows to 45%`; `spinOut ignores input for its duration`; `boost exceeds normal top speed then decays`; `heavier kart pushes lighter one further` (rooster vs duchess head-on → duchess displacement > rooster).
- [ ] **Step 2: Race tests** (circle track): `countdown blocks movement for 3 s`; `lap counts after full loop`; `reversing over the line and back does not add a lap`; `shortcut still counts the lap` (progress jump ≤ 0.15 allowed forward); `positions ordered by lap then t`; `finish after 3 laps records time`; `respawns when off track` (place kart 2000 cm off → back on road centre within 3 s, `respawn` event); `respawns when stuck` (speed < 20 cm/s for 2 s while throttle held, not in countdown); `race done when all humans finished, AI placed by progress` (not waiting for slow AI more than 15 s).
- [ ] **Step 3: GP tests:** `points table 10,8,6,4,2,1`; `tie broken by last race`.
- [ ] **Step 4:** FAIL → implement → PASS. **Step 5:** Commit.

### Task 7: Critters, eggs and seed boxes

**Files:** Create `src/sim/entities.ts`, `tests/entities.test.ts`; Modify `src/sim/race.ts` (own an `Entities` instance, step it, raise events)

**Interfaces:**
- Produces:
```ts
type Worm = { id: number; pos: Vec3; alive: boolean; respawn: number };         // respawn 8 s
type Beetle = { id: number; pos: Vec3; dir: 1|-1; t: number; period: number };  // walks across road
type Grasshopper = { id: number; pos: Vec3; vel: Vec3; hopTimer: number };
type Egg = { id: number; pos: Vec3; cracked: boolean };
type Hen = { id: number; pos: Vec3; target: number; timer: number } ;           // chases one racer
type SeedBox = { id: number; pos: Vec3; respawn: number };                     // respawn 3 s
class Entities { constructor(def: TrackDef, path: TrackPath, rng: () => number);
  worms: Worm[]; beetles: Beetle[]; hoppers: Grasshopper[]; eggs: Egg[]; hens: Hen[]; boxes: SeedBox[];
  step(race: Race, dt: number): void; }
```
Rules (spec §5.6): worm → `applyBoost(0.8 s, 1.3)`; beetle hit → bump back + `stunTimer 0.6 s` (speed ×0.5); grasshopper landing within 40 cm → lateral knock 150 cm/s; egg hit → egg cracked, `spinOut 0.8 s`, spawn hen chasing that racer for 4 s at 95% of that racer's top speed, hen catch → `stunTimer 0.8 s` and hen leaves; seed box → `heldItem = rollItem(position)` if empty.

- [ ] **Step 1: Tests:** `eating worm boosts and worm respawns after 8 s`; `beetle crosses and returns`; `beetle hit slows`; `grasshopper knock is sideways not backwards`; `egg crack spins out, counts eggsBroken, spawns hen`; `hen gives up after 4 s`; `hen catch pecks once`; `seed box gives item only if hand empty`; `cracked egg stays cracked for the race`.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit.

### Task 8: Items

**Files:** Create `src/sim/items.ts`, `tests/items.test.ts`; Modify `src/sim/race.ts` (item use on `input.item`)

**Interfaces:**
- Produces: `type ItemKind = 'bee'|'muck'|'rocket'|'goldenWorm'`; `rollItem(position: number, rng: () => number): ItemKind`; `type Projectile = { kind: 'bee'|'muck'; pos: Vec3; vel: Vec3; owner: number; target: number|null; life: number }`; `useItem(race: Race, racer: Racer): void`; `stepProjectiles(race: Race, dt: number): void`.

Odds (position 1..6) — `bee, muck, rocket, goldenWorm` weights: pos 1–2 `[35,55,10,0]`; pos 3–4 `[40,25,30,5]`; pos 5–6 `[35,5,40,20]`.
Effects: bee flies 900 cm/s toward next racer ahead (gentle homing 2 rad/s, life 4 s), hit → `stunTimer 1.2 s` + wobble; muck dropped 60 cm behind, lasts 20 s, drive-through → `slipTimer 1.0 s` (steering reversed-ish slide) then disappears; rocket → `applyBoost(1.5 s, 1.6)`; golden worm → three boosts `(0.8 s, 1.3)` on the next three presses.

- [ ] **Step 1: Tests:** `leader never rolls goldenWorm` (10 000 rolls); `last place gets rocket+goldenWorm ≥ 55%`; `bee homes on racer ahead and stuns`; `bee with nobody ahead flies straight and expires`; `muck slips the next kart and is consumed`; `owner does not hit own muck within 0.5 s`; `golden worm gives three boosts`.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit.

### Task 9: Three tracks

**Files:** Create `src/sim/tracks/garden.ts`, `barnyard.ts`, `coop.ts`, `src/sim/tracks/index.ts` (`TRACKS: TrackDef[]` in order garden, barnyard, coop), `tests/tracks.test.ts`

Content per spec §5.5 (scale: road 260–360 cm wide, lap ~6000–9000 cm):
- **garden**: cabbage chicanes (S-bends with `cabbage` props), watering-can waterfall (water zone, slight slow), hose jump (`jumps`), flowerpot tunnels, giant tomatoes, carrot tops, fence posts, boot. Eggs: 2 clutches. Easiest, wide road.
- **barnyard**: barn doors start, tractor underpass between `tyre` props, pig-pen mud shortcut (`shortcuts`, mud), hay bales slalom, feed trough, bucket, padlocked gate. Eggs: 3 clutches.
- **coop**: hen-house straw section with nesting boxes and 5 clutches, silo spiral ramp (1.5 turns rising 400 cm, railings except two gaps where you can fall), drop through corn rows, seed-sack banner finish. Hardest, narrow sections (≥ 220 cm).

Every track places at least 4 "known size" props near the road (fence post, bucket, boot, padlock/gate).

- [ ] **Step 1: Tests (for each track):** `closed loop and length in range`; `start grid on road`; `all worms, boxes, eggs, grasshopper spawns project onto road`; `no solid prop overlaps the road centreline` (prop `solidRadius` vs `project().lateral`); `shortcut joins the main road at both ends`; `has ≥ 4 scale props`.
- [ ] **Step 2–4:** FAIL → author tracks → PASS. **Step 5:** Commit.

### Task 10: AI drivers

**Files:** Create `src/sim/ai.ts`, `tests/ai.test.ts`; Modify `src/sim/race.ts` (non-human racers get `aiInput`)

**Interfaces:**
- Produces: `class AiDriver { constructor(racerId: number, skill: number /*0..1*/, rng: () => number); input(race: Race, path: TrackPath): PlayerInput }`.
Behaviour: steer toward a point 400–700 cm ahead (look-ahead grows with speed) plus a slowly wandering lateral offset (±30% of width); brake into sharp curves; avoid uncracked eggs within 600 cm by shifting lateral target; use bee when a racer is ahead within 1500 cm, muck when someone is within 800 cm behind, boosts on straights; catch-up: if > 0.5 lap behind leader, top speed ×1.06. Skill spread across the 4–5 AIs: 0.55–0.85.

- [ ] **Step 1: Tests:** `six AIs finish 3 laps on every track within 360 s simulated` (seeded, step at 1/60); `no AI is respawned more than 3 times per race`; `AI steers around an egg clutch` (eggs broken across a full AI race on coop ≤ 6 total); `AI uses held items within 10 s`.
- [ ] **Step 2–4:** FAIL → implement → PASS (tune tracks if a test exposes a bad corner). **Step 5:** Commit.

### Task 11: Clay rendering, models and the race view

**Files:** Create `src/render/clay.ts`, `src/render/models/*.ts`, `src/render/trackMesh.ts`, `src/render/raceView.ts`, `src/render/fx.ts`, `e2e/smoke.spec.ts` (first test), `src/dev/viewer.ts` (dev-only page `?view=models` showing all models in a row)

**Interfaces:**
- Consumes: `Race`, `TrackDef`, `TrackPath`, `CHICKENS`.
- Produces: `clayMaterial(color: number, opts?: { roughness?: number; bumpScale?: number }): THREE.MeshStandardMaterial` (shared procedural normal map: low-frequency lumps + thumbprint ridges, generated once on a 512² canvas); `clayify(geo: THREE.BufferGeometry, amount: number, seed: number): THREE.BufferGeometry` (noise vertex displacement); model factories `makeChicken(def: ChickenDef): ChickenRig` with `setPose(p: 'drive'|'boost'|'hit'|'cheer'|'sad', time: number)` quantising time to 12 Hz; `makeCart(id: ChickenId)`; `makeCritter(kind)`; `makeProp(kind)`.
- Produces: `class RaceView { constructor(canvas: HTMLCanvasElement, race: Race, def: TrackDef, path: TrackPath, humans: number[]); render(alpha: number): void; resize(w: number, h: number): void; dispose(): void }` — 1 viewport for one human, 2 stacked (top P1, bottom P2) via `renderer.setScissor`; chase camera 90 cm behind, 35 cm up, FOV 70, spring-smoothed; look-back flips it. Warm hemisphere + low sun directional light with soft shadows (PCFSoft, 2048 map on player-near area); light fog for depth.

- [ ] **Step 1:** e2e `renders a race in split-screen`: open `?debug=race&track=garden&players=2`, wait 2 s, screenshot both halves; assert canvas non-blank (pixel variance) and no console errors.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement clay helpers, models, track mesh, view. **Step 4:** Run → PASS; save screenshots to `e2e/shots/` (gitignored) and look at them: clay texture visible, props tower over karts, chickens readable.
- [ ] **Step 5:** e2e `model viewer shows all 6 chickens and carts` screenshot review. Commit.

### Task 11b: Richer look (spec §10)

**Files:** `src/render/post.ts` (post-processing + quality), `src/render/textures.ts` (procedural texture families), `src/render/materials.ts` (material families), upgrades to `geo.ts`, `models/*`, `trackMesh.ts`, new `src/render/dressing.ts` (grass, pebbles, clutter, backdrop).

- [ ] R1 Film lighting: environment light, soft shadows, ambient occlusion, depth blur, bloom, grade, vignette, grain; quality presets (high/medium/low), auto-low in split-screen if slow. Verify with screenshots.
- [ ] R2 Material families with procedural textures (clay, wood, metal, painted metal, rust, burlap, terracotta, straw, rubber, glossy veg); `part()` gains a material family; merged models keep per-family groups.
- [ ] R3 Smooth high-detail geometry defaults; trees, clouds and ground redone without facets.
- [ ] R4 Detailed chickens (feather layers, tail fans, eyelids + blink, comb points, nostrils, scaly legs) and the angry hen.
- [ ] R5 Detailed carts and critters.
- [ ] R6 World dressing: dense grass, pebbles, ruts, puddles, weeds, flowers, clutter, hedgerows, distant farm, hills, painted sky.
- [ ] R7 Prop upgrades (vegetables, tractor, barn, coop, silo, tools).
- [ ] Each step: unit tests still green, e2e smoke green, screenshots reviewed and sent to the owner.

### Task 12: HUD, effects hookup and in-race flow

**Files:** Create `src/ui/hud.ts`, `src/ui/style.css`; Modify `src/render/raceView.ts`, `src/render/fx.ts`

**Interfaces:**
- Produces: `class Hud { constructor(root: HTMLElement, race: Race, humans: number[]); update(): void; dispose(): void }` — per viewport: position ("2nd / 6"), lap ("Lap 2/3"), item slot icon, minimap (SVG polyline of track + dots), countdown text, "Final lap!" banner, wrong-way warning when heading opposes tangent for > 1 s. Numbers wobble (CSS keyframe) on change.
- FX on events: `hit` feather puff, `eggCrack` yolk splat + hen appears, `boost` dust puffs, muck splat, `respawn` farmer's hand lowers the kart.

- [ ] **Step 1:** e2e `HUD shows position and lap for both players` (text content contains "/6" twice and "1/3" twice after countdown). Also unit test in `tests/hud.test.ts` (jsdom env for this file): `wrong-way after 1 s reversed`.
- [ ] **Step 2–4:** FAIL → implement → PASS; screenshot review. **Step 5:** Commit.

### Task 13: Screens and game flow

**Files:** Create `src/app.ts`, `src/ui/screens.ts`; Modify `src/main.ts`, `src/ui/style.css`

**Interfaces:**
- Produces: `type Screen = 'title'|'players'|'mode'|'track'|'select'|'race'|'results'|'podium'`; `class App { constructor(root: HTMLElement); go(s: Screen): void; state: { players: 1|2; mode: 'single'|'gp'; track: number; picks: ChickenId[]; gpResults: number[][] } }`.
Flow per spec §5.1: Title (bobbing clay chicken, EN/中文 toggle) → players (1/2) → mode (Single Race/Grand Prix) → track (single only) → chicken select (P1 then P2; taken chickens greyed; stats shown as egg icons) → race → results (times, eggs broken, "Egg-cellent driving!" if 0) → next race (GP) → podium after GP (top 3 chickens cheer at 12 Hz, confetti of feathers) → title. Pause (Esc or `visibilitychange` hidden): Resume, Volume, Mute, Language, Quit. All menus keyboard-navigable (arrows + Enter/Space) and clickable.

- [ ] **Step 1: e2e tests:** `full single race flow reaches results` (debug flag `?fast=1` makes laps = 1 and AI auto-drives humans); `grand prix reaches podium after 3 races` (fast mode); `auto-pause on hidden` (emulate `visibilitychange` → pause menu visible, sim time frozen); `language switch in pause updates HUD` (switch to 中文 → HUD lap label contains "圈").
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit.

### Task 14: Sound and music

**Files:** Create `src/audio/audio.ts`, `src/audio/sfx.ts`, `src/audio/music.ts`, `tests/audio.test.ts`; Modify `src/app.ts` (route `RaceEvent`s to sfx, start/stop music per screen)

**Interfaces:**
- Produces: `class Audio { constructor(ctxFactory?: () => AudioContext); unlock(): void; volume: number; muted: boolean /* persisted cc.vol, cc.mute */; master: GainNode }`; `playSfx(name: 'cluck'|'squawk'|'eggCrack'|'henScreech'|'buzz'|'boing'|'splat'|'cowbell'|'countBeep'|'go'|'pickup'|'worm'): void`; `engine(racer: number, speed: number)` (putt-putt pitch follows speed, only for human karts); `music.play(theme: 'menu'|'garden'|'barnyard'|'coop')`, `music.stop()` — short bouncy loops (oom-pah bass, plucky melody, woodblock) built from oscillators and a scheduler; final lap → tempo ×1.1.
- [ ] **Step 1: Tests** (fake AudioContext): `resumes on first gesture` (suspended context → `unlock()` on first `pointerdown`/`keydown` calls `resume`); `mute persists`; `sfx before unlock does not throw`.
- [ ] **Step 2–4:** FAIL → implement → PASS; listen check via a quick manual note in the PR (can't hear in CI). **Step 5:** Commit.

### Task 15: Performance pass and release

**Files:** Modify render files as needed; extend `e2e/smoke.spec.ts`; update `README.md`

- [ ] **Step 1: e2e `split-screen fps on coop`:** 1280×720, 2 players, 10 s of racing, collect `requestAnimationFrame` deltas → median fps ≥ 50.
- [ ] **Step 2:** If below: instanced meshes for repeated props (corn, straw, hay), merge static track geometry, shadow map only near players, cap pixel ratio at 1.5.
- [ ] **Step 3:** `npm test && npm run e2e && npm run build` all green.
- [ ] **Step 4:** Final screenshots of all 3 tracks, title, select, podium (deviceScaleFactor 2) for the owner.
- [ ] **Step 5:** Commit; push branch; owner merges to `main` and enables Pages (Settings → Pages → Source: GitHub Actions); confirm the live URL `https://thircuir-gif.github.io/chicken-cart-/` loads.
