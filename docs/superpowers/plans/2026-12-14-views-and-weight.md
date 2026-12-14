# Camera Views, Kart Weight, Drifting, Easy/Hard: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Four per-player camera views, heavy-feeling karts with drifting, and per-player Easy/Hard, in the existing Chicken Cart game.

**Architecture:** Extend the pure arcade kart model in `src/sim/kart.ts` (mass, yaw inertia, speed-dependent grip, drift) and the race/AI around it; difficulty is data on each racer. Cameras become a pure pose function (`src/render/cameras.ts`) consumed by `RaceView`; suspension is a render-only spring (`src/render/suspension.ts`). Input gains a view-cycle press and a drift hold.

**Tech Stack:** TypeScript, Three.js 0.187, Vite, Vitest, Playwright (existing; no new dependencies).

**Spec:** `docs/superpowers/specs/2026-12-14-views-and-weight-design.md` (builds on `docs/superpowers/specs/2026-12-14-chicken-cart-design.md`).

## Global Constraints

- No new npm dependencies; no physics engine.
- Sim stays deterministic and render-free (`src/sim/*` never imports three).
- Units are cm, fixed 60 Hz step.
- Every new on-screen string exists in English and Simplified Chinese (`src/i18n/strings.ts`).
- Keys: P1 view **E** (`KeyE`), drift **Left Shift** (`ShiftLeft`); P2 view **.** (`Period`), drift **Right Option** (`AltRight`); gamepad view **button 3**, drift **button 5** (R1).
- localStorage keys: `cc.view.p1`, `cc.view.p2`, `cc.diff.p1`, `cc.diff.p2`. Default view `chase`, default difficulty `easy`.
- Egg touch radius: Easy ×0.8, Hard ×1.25 (human racers only; computer ×1).
- Lap/race times stay within ±15% of today's (baseline measured in Task 2 before the physics changes).
- Touch (phones): one player per device, button steering, auto-gas, landscape only, Low graphics by default, vibrate where supported. Phone-as-controller for the Mac is out of scope.
- Branch: `claude/chicken-cart-design`; the live site deploys from `main`.

## Review Focus

1. **Split screen, one player in Eyes view:** that player's own chicken head is hidden from their camera only; the other player still sees it. (Task 7 test `head hidden only from own eyes camera`.)
2. **Drift held through a hit, egg crack, respawn or finish:** the drift and its charge are cancelled; no boost fires after a respawn. (Task 3 test `spin-out cancels drift`, Task 4 test `respawn clears drift`.)
3. **Drift held during the countdown:** no drift starts, no boost fires at "CLUCK!". (Task 3 test `no drift below threshold speed`, Task 4 test `countdown ignores drift`.)
4. **Easy steering help on a shortcut (barnyard mud pen):** the help treats shortcuts as road and does not pull the kart out of them. (Task 4 test `assist leaves shortcut alone`.)
5. **Heavier physics on the coop spiral:** computer chickens still finish every track without extra respawns. (Task 5, existing `ai.test.ts` suite plus baseline time check.)

---

## File Structure

- `src/core/input.ts`: modify: `PlayerInput.drift`, `PlayerInput.view` (press), new keys and pad buttons.
- `src/sim/kart.ts`: modify: mass, yaw inertia, grip falloff, drift state, `KartOpts`.
- `src/sim/difficulty.ts`: create: `Difficulty`, per-difficulty constants.
- `src/sim/race.ts`: modify: `Racer.difficulty`, steering assist, drift cancel on bump/respawn, pass `KartOpts`.
- `src/sim/entities.ts`: modify: egg touch radius by racer difficulty.
- `src/sim/ai.ts`, `src/sim/setup.ts`: modify: AI level from difficulty, AI drifting, retune.
- `src/render/cameras.ts`: create: `ViewMode`, `VIEWS`, `nextView`, `cameraPose`, `Shake`.
- `src/render/suspension.ts`: create: render-only spring.
- `src/render/raceView.ts`: modify: per-viewport view, eyes view (head layers, beak/comb overlay), shake, suspension, drift dust.
- `src/app.ts`, `src/ui/style.css`, `src/i18n/strings.ts`: modify: difficulty toggle on select, view keys in race, persistence, controls hint.
- Tests: `tests/input.test.ts`, `tests/kart.test.ts`, `tests/drift.test.ts` (new), `tests/difficulty.test.ts` (new), `tests/ai.test.ts`, `tests/cameras.test.ts` (new), `tests/suspension.test.ts` (new), `e2e/flow.spec.ts`.

---

### Task 1: Input for view and drift

**Files:** Modify `src/core/input.ts`; Test `tests/input.test.ts`

**Interfaces:**
- Produces: `PlayerInput` gains `drift: boolean` (held) and `view: boolean` (true only on the read after a press, like `item`). `NO_INPUT` gets `drift: false, view: false`.

- [ ] **Step 1: Write failing tests** in `tests/input.test.ts`:
  - `view press latches once per player`: keydown `KeyE` → `read(0).view === true`, next `read(0).view === false`, `read(1).view === false`; keydown `Period` → `read(1).view === true`.
  - `drift is held per player`: keydown `ShiftLeft` → `read(0).drift === true` and `read(1).drift === false` on repeated reads; keyup → false. Same for `AltRight` / player 1.
  - `gamepad button 3 cycles view, button 5 drifts, button 2 is item`: fake pad with buttons[3]=1 → view true once; buttons[5]=1 → drift true and item false; buttons[2]=1 → item true.
- [ ] **Step 2:** Run `npx vitest run tests/input.test.ts`. Expected: the three new tests FAIL.
- [ ] **Step 3: Implement** in `src/core/input.ts`: `KeyMap` gains `view: string; drift: string`; latch view presses on keydown like items; add both to `GAME_KEYS` (so `preventDefault` stops Option/Shift side effects); pad: view = button 3 latched, drift = button 5 held, item = button 2 only.
- [ ] **Step 4:** Run `npx vitest run tests/input.test.ts`. Expected: PASS. Run `npx tsc --noEmit`; fix every `PlayerInput` literal the compiler flags (AI, tests) by adding `drift: false, view: false`.
- [ ] **Step 5: Commit** `git commit -m "Input: view switch and drift keys"`.

### Task 2: Kart weight

**Files:** Modify `src/sim/kart.ts`; Test `tests/kart.test.ts`, `tests/ai.test.ts`

**Interfaces:**
- Produces: `massFor(s: Stats): number` = `0.85 + 0.1 * s.weight` (1 → 0.95, 5 → 1.35). `KartState` gains `yawRate: number`, `lonAcc: number`, `latAcc: number` (last step's accelerations in cm/s², for suspension). `export type KartOpts = { gripMul?: number; driftChargeMul?: number }`; `stepKart(k, input, stats, surface, dt, opts: KartOpts = {})`.

- [ ] **Step 1: Record the baseline before changing physics.** Add to `tests/ai.test.ts` a `describe` that, for each track, runs the existing six-AI race (same seed as the suite) and `console.log`s the winner's finish time. Run `npx vitest run tests/ai.test.ts`; write the three times into the ledger and into a `const BASELINE: Record<string, number>` in `tests/ai.test.ts`; remove the logging.
- [ ] **Step 2: Write failing tests** in `tests/kart.test.ts`:
  - `heavier chicken builds speed more slowly`: same speed/accel stats, weight 1 vs 5, full throttle 1.0 s on road → light speed > heavy speed × 1.1.
  - `heavier chicken coasts further`: both at 600 cm/s, throttle 0 for 1.0 s → heavy speed > light speed.
  - `steering builds up instead of snapping`: at 500 cm/s, steer 1 for one step (1/60 s) → heading change < 40% of heading change per step after 0.5 s of steering.
  - `heavy turns in slower than light`: heading change after 0.25 s steering at 500 cm/s: light > heavy × 1.15.
  - `fast corners slide wide`: steer 1 for 1 s at top speed vs at 40% top: slip angle (angle between `vel` and heading) at top speed > 2 × slip angle at 40%.
  - `heavier kart pushes lighter one further` (existing) still passes; add `light kart moves at least 3x further than heavy in a bump` (weight 1 vs 5, head-on at 300 cm/s each, compare displacement over 0.3 s).
- [ ] **Step 3:** Run `npx vitest run tests/kart.test.ts`. Expected: the new tests FAIL.
- [ ] **Step 4: Implement** in `src/sim/kart.ts`: acceleration rate ÷ mass; coast decay `0.9 / mass`; brake rate ÷ mass; yaw: `targetYaw = turn * steer`, `yawRate += (targetYaw - yawRate) * (1 - exp(-(7 / mass) * dt))`, `heading -= yawRate * dt`; grip `= SURFACE_GRIP * gripMul * (1 - 0.55 * frac²) / mass` floored at 2; `lonAcc`/`latAcc` from velocity change in the kart's frame. In `collideKarts`, convert weights with `massFor`-like `m = 0.85 + 0.1 * w` and make the positional push and impulse split ∝ `m_other² / (m_a² + m_b²)`. Keep the existing tests green (adjust only numeric expectations the spec now changes, and ledger each).
- [ ] **Step 5:** Run `npx vitest run`. Expected: kart tests PASS. AI tests may fail: note which, they are fixed in Task 5. Do not commit failing AI tests: if any fail, mark them `it.todo`-free by leaving the suite as is and commit only once Task 5 makes them pass, OR commit with the failing list ledgered as "fixed in Task 5". Ledger the choice.
- [ ] **Step 6: Commit** `git commit -m "Kart weight: momentum, yaw inertia, corner slide, mass bumps"`.

### Task 3: Drift and mini-boost

**Files:** Modify `src/sim/kart.ts`; Test `tests/drift.test.ts` (new)

**Interfaces:**
- Consumes: `PlayerInput.drift` (Task 1), `KartOpts` (Task 2).
- Produces: `KartState` gains `driftDir: -1 | 0 | 1`, `driftTime: number`, `driftLevel: 0 | 1 | 2`; `cancelDrift(k: KartState): void`. Constants `DRIFT_MIN_FRAC = 0.4`, `DRIFT_LEVELS = [0.7, 1.4]` (s), `DRIFT_BOOST = [[0.4, 1.15], [0.8, 1.25]]` (seconds, power).

- [ ] **Step 1: Write failing tests** in `tests/drift.test.ts`:
  - `drift starts above threshold with steer`: speed 0.6 × top, steer 1, drift true → `driftDir === -1 or 1` matching steer sign after one step.
  - `no drift below threshold speed`: speed 0.3 × top → `driftDir === 0`.
  - `drift turns tighter than normal`: heading change over 1 s drifting > 1.2 × non-drifting at same speed/steer.
  - `charge reaches level 1 at 0.7 s and level 2 at 1.4 s`.
  - `release fires the charged boost`: after 1.5 s drift, drift false → `boostTimer ≈ 0.8`; after 0.8 s → `≈ 0.4`; after 0.3 s → 0.
  - `driftChargeMul speeds up charging`: `driftChargeMul: 1.4` reaches level 1 in ≤ 0.51 s.
  - `spin-out cancels drift`: drifting 1.5 s, `spinOut(k, 0.5)` → `driftDir 0, driftTime 0`, and releasing drift fires no boost.
- [ ] **Step 2:** Run `npx vitest run tests/drift.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** in `stepKart`: start when `drift && |steer| > 0.3 && speed > DRIFT_MIN_FRAC × top && !airborne`; while drifting turn rate × `(1.25 + 0.35 × steer × dir)`, grip 2.5, charge `driftTime += dt × driftChargeMul`; end when drift released or speed < 0.3 × top, firing `applyBoost` for the reached level; `spinOut` calls `cancelDrift`.
- [ ] **Step 4:** Run `npx vitest run tests/drift.test.ts tests/kart.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Drift with two-level mini-boost"`.

### Task 4: Difficulty in the race

**Files:** Create `src/sim/difficulty.ts`; Modify `src/sim/race.ts`, `src/sim/entities.ts`, `src/sim/setup.ts`; Test `tests/difficulty.test.ts` (new)

**Interfaces:**
- Produces: `export type Difficulty = 'easy' | 'hard'`; `export const DIFF = { easy: { gripMul: 1.3, driftChargeMul: 1.4, eggMul: 0.8, assist: 0.6 }, hard: { gripMul: 1, driftChargeMul: 1, eggMul: 1.25, assist: 0 } }`. `Racer.difficulty: Difficulty | null` (null for computer). `createRaceSim(def, chickens, humans, seed, autoHumans = false, diffs: Difficulty[] = [])` where `diffs[p]` is player p's choice (default `'easy'`); `Race.aiLevel: Difficulty` = `'hard'` if any human is hard, else `'easy'`.

- [ ] **Step 1: Write failing tests** in `tests/difficulty.test.ts`:
  - `easy assist keeps a throttle-only kart on the road`: garden, one human on easy, input throttle 1 steer 0 for 20 s → on-road fraction ≥ 0.8; same on hard → on-road fraction < 0.6.
  - `assist leaves shortcut alone`: barnyard, human easy placed on the mud shortcut centreline heading along it, throttle only 1 s → still `onRoad` and lateral within the shortcut.
  - `egg touch radius depends on difficulty`: a kart passing at lateral offset `EGG_R × 1.0` from an egg cracks it on hard, not on easy.
  - `countdown ignores drift`: drift + throttle held through countdown → `driftDir 0` and `boostTimer 0` at GO.
  - `respawn clears drift`: drifting racer forced to respawn → `driftDir 0`, `driftTime 0`.
  - `aiLevel is the harder of the humans`: diffs `['easy','hard']` → `'hard'`; `['easy']` → `'easy'`.
- [ ] **Step 2:** Run `npx vitest run tests/difficulty.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement:** `Race.step` passes `{ gripMul, driftChargeMul }` from the racer's difficulty to `stepKart`; for humans with `assist > 0`, when the projected lateral exceeds 0.6 × half-width of the road the racer is on (main road or shortcut, from `path.project`), add `assist × clamp(...)` steering toward the centre; countdown zeroes `drift`; respawn and bump call `cancelDrift`; `Entities` uses `EGG_R × eggMul` for human racers.
- [ ] **Step 4:** Run `npx vitest run`. Expected: difficulty tests PASS; others as after Task 2.
- [ ] **Step 5: Commit** `git commit -m "Easy and Hard per player"`.

### Task 5: Computer chickens on the new physics

**Files:** Modify `src/sim/ai.ts`, `src/sim/setup.ts`; Test `tests/ai.test.ts`

**Interfaces:**
- Consumes: `Race.aiLevel` (Task 4), drift (Task 3).
- Produces: AI top-speed multiplier: easy `0.88 + 0.06 × skill`, hard `0.95 + 0.07 × skill`, catch-up ×1.06 on both. AI sets `drift` on long corners.

- [ ] **Step 1: Write failing tests** in `tests/ai.test.ts`:
  - per track `winner time within ±15% of baseline` (uses `BASELINE` from Task 2).
  - `AI drifts in long corners`: over a full garden race at least one AI's `driftLevel` reaches ≥ 1.
  - `hard AIs beat easy AIs`: same seed, winner time with `aiLevel 'hard'` < `'easy'`.
- [ ] **Step 2:** Run `npx vitest run tests/ai.test.ts`. Expected: new tests FAIL (and any Task 2 casualties).
- [ ] **Step 3: Implement:** AI brakes/eases before corners using the heading difference to its look-ahead target scaled by mass; starts a drift when the turn ahead persists (heading change over the next ~600 cm > ~0.5 rad) and speed > 0.6 × top, releases when it straightens; top-speed by `aiLevel`. Tune constants until every test in `tests/ai.test.ts` passes, including the existing egg-avoidance and respawn tests.
- [ ] **Step 4:** Run `npx vitest run`. Expected: ALL PASS.
- [ ] **Step 5: Commit** `git commit -m "Computer chickens drive and drift with weight"`.

### Task 6: Camera views (pure)

**Files:** Create `src/render/cameras.ts`; Test `tests/cameras.test.ts` (new)

**Interfaces:**
- Produces: `export type ViewMode = 'chase' | 'far' | 'high' | 'eyes'`; `VIEWS: ViewMode[]` in that order; `nextView(v): ViewMode`; `cameraPose(view, kart: { x, y, z, heading }, lookBack: boolean, headY: number): { pos: V3; look: V3; near: number }` with offsets: chase back 95 up 38 look ahead 70 up 20; far back 170 up 70 look ahead 90; high back 150 up 220 look ahead 120; eyes at `headY` above kart, 6 forward, look 200 ahead (behind when `lookBack`), near 2 (others 5). `class Shake { kick(amount: number): void; step(dt: number): { x: number; y: number; roll: number } }` decaying with half-life 0.08 s.

- [ ] **Step 1: Write failing tests** in `tests/cameras.test.ts`: `nextView cycles through all four and wraps`; `far is further and higher than chase`; `high is above far`; `eyes sits at the head and looks forward`; `eyes lookBack looks behind`; `shake decays below 5% within 0.5 s`; `shake is zero with no kick`.
- [ ] **Step 2:** Run `npx vitest run tests/cameras.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `src/render/cameras.ts` (no three import; plain `{x,y,z}`).
- [ ] **Step 4:** Run it. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Camera view poses and shake"`.

### Task 7: Views, suspension and drift dust in the race view

**Files:** Create `src/render/suspension.ts`; Modify `src/render/raceView.ts`, `src/render/models/chicken.ts` (expose head group); Test `tests/suspension.test.ts` (new), `tests/raceView.test.ts` (new, jsdom)

**Interfaces:**
- Consumes: `cameraPose`, `Shake`, `ViewMode` (Task 6); `KartState.lonAcc/latAcc/driftLevel` (Tasks 2–3).
- Produces: `class Suspension { step(lonAcc: number, latAcc: number, landingVy: number, dt: number): void; pitch: number; roll: number; heave: number }` (render only). `RaceView.setView(viewport: number, v: ViewMode): void`, `RaceView.viewOf(viewport: number): ViewMode`. `ChickenRig.head: THREE.Object3D` (head, comb, beak, eyes, wattles grouped).

- [ ] **Step 1: Write failing tests:**
  - `tests/suspension.test.ts`: `braking dips the nose` (negative lonAcc → pitch forward sign); `accelerating squats the back`; `cornering rolls outward`; `landing bounces then settles` (heave changes sign at least once, |heave| < 0.05 after 1.5 s); `all values stay bounded` (|pitch|,|roll| ≤ 0.15 rad, |heave| ≤ 8 cm under extreme input).
  - `tests/raceView.test.ts` (`// @vitest-environment jsdom`, build a `RaceView` with a stub WebGL renderer or the existing debug path if one exists; if the constructor can't run under jsdom, test the layer helper instead: export `headLayerFor(viewport)` and `cameraLayers(viewport, view)` from raceView and test those): `head hidden only from own eyes camera`: player 0 in eyes → camera 0 does not see layer of P0's head, camera 1 does; player 0 in chase → camera 0 sees it.
- [ ] **Step 2:** Run both. Expected: FAIL.
- [ ] **Step 3: Implement:**
  - `Suspension`: two damped springs (pitch/roll, ζ≈0.35, ω≈14 rad/s) plus heave (ζ≈0.3, ω≈12), driven by `lonAcc`, `latAcc`, landing `vy`.
  - In `RaceView`, each kart's body rotation = slope pitch + suspension, replacing the old `steerVis` lean.
  - Cameras use `cameraPose` with smoothing as today; boost FOV widening kept.
  - Shake is kicked on that racer's `land`, `bump`, `hit`, `eggCrack`, `beeHit` events: full in eyes, landing-only ×0.3 otherwise.
  - Eyes view: each human's head group on layer `10 + p`; every camera enables layers 0, 10, 11 except camera p in eyes mode disables `10 + p`; a small clay beak + comb parented to the camera at the lower edge of view (shown only in eyes); look-back turns the head group 180° over 0.15 s for the other camera's benefit.
  - Drift dust: clay puffs at the rear wheels while `driftDir ≠ 0`; white at level 0, orange at 1, pink at 2 (use the existing particle/puff helper if present, else a small instanced pool).
- [ ] **Step 4:** Run `npx vitest run` and `npx tsc --noEmit`. Expected: PASS. Then take screenshots of each view on each track with the scratchpad tour script (1p and 2p) and look at them: head never blocks the eyes view; high view shows the road ahead; dust colours visible.
- [ ] **Step 5: Commit** `git commit -m "Race view: four camera views, suspension, drift dust"`.

### Task 8: Menus, persistence and controls hint

**Files:** Modify `src/app.ts`, `src/ui/style.css`, `src/i18n/strings.ts`, `README.md`, `e2e/flow.spec.ts`; Test `tests/i18n.test.ts`

**Interfaces:**
- Consumes: `createRaceSim(..., diffs)` (Task 4), `RaceView.setView/viewOf` (Task 7), `PlayerInput.view` (Task 1).
- Produces: strings `difficulty`, `easy`, `hard`, `easyDesc`, `hardDesc`, `viewChase`, `viewFar`, `viewHigh`, `viewEyes`, `controlsP1`, `controlsP2` (en + zh).

- [ ] **Step 1: Write failing tests:**
  - `tests/i18n.test.ts`: every new key exists in en and zh (the existing all-keys test may already cover this; add the keys to its list if it enumerates).
  - `e2e/flow.spec.ts`: `difficulty toggle on select is remembered`: pick Hard for P1, finish selecting, reload, reach select again → Hard still selected; `view key cycles the camera`: in a race press `e` → `window.__cc.view.viewOf(0) === 'far'`; reload and start a race → still `'far'`.
- [ ] **Step 2:** Run `npx vitest run tests/i18n.test.ts` and `npx playwright test e2e/flow.spec.ts -g "difficulty|view key" --trace off`. Expected: FAIL.
- [ ] **Step 3: Implement:** Easy/Hard pill toggle beside each player's heading on the select screen (keyboard reachable, saved to `cc.diff.pN`); race reads `cc.view.pN` into `setView`, cycles on `input.view`, saves; show the current view name briefly in the HUD corner on change (1 s); a one-line controls hint on the select screen per player (`controlsP1`: "WASD drive · Space item · Q look back · E view · Left Shift drift", `controlsP2`: "Arrows drive · Enter item · / look back · . view · Right Option drift", plus zh). README controls table updated.
- [ ] **Step 4:** Run `npx vitest run`, `npx tsc --noEmit`, and the two e2e tests. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Difficulty and view choices in the menus, controls hint"`.

### Task 9: Touch controls for phones

**Files:** Create `src/core/touch.ts`, `src/ui/touchPad.ts`; Modify `src/core/input.ts`, `src/app.ts`, `src/audio/audio.ts`, `src/render/post.ts` (quality default), `src/ui/style.css`, `src/i18n/strings.ts`, `index.html`; Test `tests/touch.test.ts` (new, jsdom), `e2e/touch.spec.ts` (new)

**Interfaces:**
- Consumes: `PlayerInput` (Task 1), `RaceView.setView` (Task 7).
- Produces: `isTouchDevice(): boolean` (`?touch=1/0` override, else `matchMedia('(pointer: coarse)')`). `class TouchPad { constructor(parent: HTMLElement); state: { left: boolean; right: boolean; brake: boolean; drift: boolean; look: boolean }; takeItem(): boolean; takeView(): boolean; takePause(): boolean; dispose(): void }`. `Input.attachTouch(pad: TouchPad | null)`: when attached, `read(0)` merges the pad with auto-gas (`throttle = brake ? 0 : 1`). `vibrate(ms: number): void` (no-op when unsupported). Strings `rotatePhone`, `onePlayerPerPhone` (en + zh).

- [ ] **Step 1: Write failing tests** in `tests/touch.test.ts` (`// @vitest-environment jsdom`):
  - `steer buttons steer player 1`: pointerdown on the left button → `read(0).steer === -1`; pointerup → 0; right → 1.
  - `auto-gas unless braking`: nothing pressed → `throttle 1`; brake held → `throttle 0, brake 1`.
  - `item and view are one-shot`: tap item → `read(0).item` true once; tap view → `read(0).view` true once.
  - `drift is held`: pointerdown drift → `read(0).drift` true until pointerup / pointercancel.
  - `two thumbs at once`: pointerdown left (pointerId 1) and drift (pointerId 2) → steer -1 and drift true; pointerup id 1 → steer 0, drift still true.
  - `touch never affects player 2`: `read(1)` all neutral while pad pressed.
  - `isTouchDevice honours ?touch=`.
  - `vibrate is safe without navigator.vibrate`.
- [ ] **Step 2:** Run `npx vitest run tests/touch.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement:** pointer events with `setPointerCapture`, `touch-action: none` on the pad; button layout per spec addendum inside `env(safe-area-inset-*)`; pause button calls the app's pause; on touch devices the players screen disables 2 players with `onePlayerPerPhone`; portrait shows the `rotatePhone` card (CSS `orientation: portrait`) and pauses a running race; `getQuality()` returns `low` on touch when nothing is stored; audio unlock also on `touchend`; vibrate 30 ms on that player's `bump`/`hit`/`eggCrack`; `index.html` viewport gains `viewport-fit=cover`; menu buttons ≥ 48 px tall on touch.
- [ ] **Step 4:** Run `npx vitest run`, `npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Write e2e** `e2e/touch.spec.ts` with Playwright `devices['iPhone 13 landscape']` (`hasTouch`), `?quality=low&fast=1`: title → tap through to a single race (2-player option disabled) → touch pad visible → hold the right button 1 s → kart heading changed; portrait device shows the rotate card. Run `npx playwright test e2e/touch.spec.ts --trace off`. Expected: PASS.
- [ ] **Step 6: Commit** `git commit -m "Touch controls for phones"`.

### Task 10: Release

**Files:** Modify `docs/screens/*`

- [ ] **Step 1:** Run `npx vitest run`, `npx tsc --noEmit`, `npm run build`, `npx playwright test --trace off`. Expected: all pass (fps test skipped).
- [ ] **Step 2:** Screenshots: each view on coop (1p), 2p split with P1 eyes / P2 high, a drift with dust, a phone-sized race with the touch pad; copy to `docs/screens/`.
- [ ] **Step 3: Commit** `git commit -m "Screenshots: views and drifting"`; push the branch; fast-forward `main` to it (`git push origin HEAD:main`) and confirm the deploy workflow succeeds (if the Pages environment rejects `main` because the default branch is still the work branch, dispatch the workflow on the work branch and tell the owner).

---

## Execution note

Tasks 2–5 change how racing feels; after Task 5, play-test numbers (lap times, respawns, eggs) are the gate, not just green tests. Tuning constants is expected; record each changed constant in the ledger.
