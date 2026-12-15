# Barnyard Rework Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild race 2 with a drive-through barn (ground floor, ramp, hayloft, loft-door jump), hills and jumps, and a living farm around the road.

**Architecture:** Height and the barn come from the existing track builder (`dy`, walls). A new `Farm` race system (pure sim, `src/sim/farm.ts`) runs the tractor, pig, muck spreader mud and rain; render-only life (crows, dog, farmer, cat, cow, goat) lives in `src/render/farmView.ts` and reads sim state.

**Tech Stack:** TypeScript, Three.js, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-15-barnyard-rework-design.md`

## Global Constraints
- All characters original (farmer, animals); no film/game look-alikes.
- Events are a show: no spin-outs from farm events; stun ≤ 0.4 s.
- Sim stays deterministic (race rng only), 60 Hz, cm units.
- Phones (Low quality): fewer crows, no shaft cones, fewer drops, no extra real lights.
- Existing garden and coop behaviour unchanged except the shared crest physics.

## Review Focus
- A kart on the ground lane of the barn must never project onto the loft lane above/beside it (and vice versa).
- Respawn inside the barn or on the hay pile puts the kart on the road, not in a wall.
- Crest physics must not make coop silo/drop or garden unplayable (AI baseline still finishes, eggs low).
- Tractor must not trap a kart (stuck → respawn loop).
- Rain grip must reset when the race ends / restarts.

---

### Task 1: Crest lift and embankments
**Files:** Modify `src/sim/kart.ts`, `src/sim/trackPath.ts`, `src/sim/trackDef.ts`, `src/sim/tracks/builder.ts`, `src/render/trackMesh.ts`; Test `tests/kart.test.ts`, `tests/trackPath.test.ts`
**Interfaces — Produces:** `TrackDef.embank?: boolean`; `TrackPath.groundAt(lateralExcess, roadY, t)` used inside `project()`; `stepVertical(k, groundY, dt)` keeps its signature.
- [ ] Test: kart driving over a crest (ground rises then drops sharply) becomes airborne at the top; on a gentle slope it stays grounded.
- [ ] Test: with `embank`, a point 300 cm beyond the edge of a 200 cm-high road has ground between 0 and 200, 2000 cm out it is 0; with walls at that t it is 0 (old rule).
- [ ] Implement; ground mesh and grass dressing follow `groundY`; `propAt` uses projected ground height.
- [ ] Run full suite (AI baselines for garden/coop must still pass).

### Task 2: New barnyard layout
**Files:** Modify `src/sim/tracks/barnyard.ts`, `src/sim/trackDef.ts` (new prop kinds `bigBarn`, `hayPile`, `farmhouse`), `tests/tracks.test.ts`
**Interfaces — Produces:** marks exposed as `def.marks?: Record<string, number>` (t values) for render/farm: `barnIn, rampTop, loftDoor, pen, crossing, field, fieldEnd`.
- [ ] Tests: lap ≥ 1.25× old length (old ≈ 37 800 cm); max road height ≥ 290 (loft); barn lanes: projecting a point on the ground lane with its own hint returns the ground lane's t (and the loft's for the loft); walls cover the ramp and loft; a jump at the loft door; hills exist outside the barn (road y > 100 somewhere with no wall).
- [ ] Implement layout and props.
- [ ] AI test: all six computer chickens finish 3 laps on the new barnyard; update `BASELINE.barnyard` (ruling).

### Task 3: Farm system
**Files:** Create `src/sim/farm.ts`, `tests/farm.test.ts`; modify `src/sim/setup.ts`, `src/sim/race.ts` (event types `honk`, `oink`, `farmHit`, `splash`, `rainStart`, `rainEnd`; `race.gripMul` weather multiplier), `src/sim/trackDef.ts` (`farm?: FarmDef`)
**Interfaces — Produces:** `class Farm implements RaceSystem { tractor: {pos, heading, onRoad, active}; pig: {pos, heading}; mud: {pos, r}[]; raining: number /*0..1*/ }`.
- [ ] Tests: tractor honks before entering the road and crosses periodically; a kart touching it is nudged and stunned ≤ 0.4 s, never spun; pig crossing bumps; mud patch moves each lap and slows; rain starts on lap 2 for ~25 s and lowers non-Easy grip; nothing happens on tracks without `farm`.
- [ ] Implement.

### Task 4: AI respects the farm
**Files:** Modify `src/sim/ai.ts`; Test `tests/ai.test.ts`
- [ ] Test: AI brakes for a tractor on the road ahead (fewer tractor hits than an AI that ignores it over a race).
- [ ] Implement; baselines pass.

### Task 5: Barn, farm life and light (render)
**Files:** Modify `src/render/models/props.ts`, `src/render/raceView.ts`, `src/render/trackMesh.ts`; Create `src/render/farmView.ts`, `src/render/models/farm.ts`
- [ ] Barn interior (stalls, cow, goat, lamps, shafts, loft, ramp planks, loft door), hay pile, farmhouse.
- [ ] Moving tractor + spreader, pig, mud patches, rain, crows, dog, farmer, cat; Low quality trims.
- [ ] Per-track light: barnyard warm low sun; darker during rain.
- [ ] Smoke check renders without errors (existing e2e smoke) and screenshots look right.

### Task 6: Sound and phone buzz
**Files:** Modify `src/audio/sfx.ts`, `src/app.ts`; Test `tests/audio.test.ts`
- [ ] New sfx `honk`, `oink`, `moo`, `bark`, `caw`, `rain`; event → sound mapping; `farmHit` buzzes the phone.

### Task 7: Screenshots, docs, deploy
- [ ] e2e full run; new screenshots of barn interior, loft jump, tractor, rain; README track notes; push and deploy.
