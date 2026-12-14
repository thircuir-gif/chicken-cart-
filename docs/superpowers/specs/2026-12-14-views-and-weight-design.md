# Chicken Cart: camera views, kart weight, drifting, Easy/Hard (design)

Date: 2026-12-14. Builds on `2026-12-14-chicken-cart-design.md`.

## Intent

The owner played the live game and wants (1) more ways to see the race, including a view from above and a first-person view, and (2) karts that feel heavy, like real loaded carts, rather than toys that turn on a dime. Gameplay changes are allowed this time. A child and an adult should both be able to enjoy it, hence Easy and Hard.

## Goals

- Four camera views per player, switchable mid-race with one key.
- Karts with momentum, corners that slide wide at speed, visible suspension, and solid mass-based bumps.
- Chickens that drive clearly differently according to their Weight stat.
- A drift button with a mini-boost on release.
- Easy and Hard, chosen per player.

## Non-goals

- Phone-as-controller, new tracks, new items: later.
- A physics engine library (wheels, springs, rigid bodies): rejected, see Approaches.

## Anti-goals (a failure even if it works)

- Karts flip, jitter, or get stuck on props.
- A child on Easy can't finish a race or spends it on the grass.
- Computer chickens crack many more eggs or fall off the coop track more than today.
- First person is unreadable in split screen (the chicken's own head blocks the road).

## Approaches

- **A: extend the current arcade model** (`src/sim/kart.ts`): add yaw inertia, slip angle, mass, drift; draw suspension in the renderer. Deterministic, AI retunable, existing tests keep guarding laps/eggs/respawns. **Chosen by the owner.**
- B: a physics engine. More "real", but flips, jitter, harder AI and tests. Rejected.

## Decided by the owner

### Camera views

| View | Name | Placement |
|---|---|---|
| 1 | Chase (default) | as today: ~95 cm behind, 38 cm up |
| 2 | Far chase | further back and higher (my call: ~170 behind, ~70 up) |
| 3 | High | high behind and tilted down, turns with the kart (my call: ~150 behind, ~220 up, looking ~120 ahead) |
| 4 | Eyes | first person from the chicken's head: its beak and comb visible at the bottom of the screen, its wings on the steering wheel |

- Each player cycles views with their own key; each player's view is independent in split screen.
- The view is remembered per player between races (localStorage `cc.view.p1` / `cc.view.p2`).
- Eyes view shakes on bumps, landings, hits and egg cracks, decaying quickly.
- Look-back works in every view; in Eyes it turns the chicken's head to look behind.
- The cheer/boost field-of-view widening applies in every view.

### Keys

| | Player 1 | Player 2 | Gamepad |
|---|---|---|---|
| Switch view | E | . (Period) | Y / Triangle (button 3) |
| Drift | Left Shift | Right Option (AltRight) | R1 (button 5) |

The pause menu's controls hint (if any) and the README list the new keys.

### Weight

- **Momentum:** slower to build speed and slower to coast down and brake; heavier chickens more so.
- **Corners slide wide at speed:** grip falls off as speed rises, so a fast kart drifts toward the outside of a corner unless the player eases off or brakes. Heavier = more slide, more momentum; lighter = turns in sharply.
- **Steering builds up:** the kart's turn rate ramps toward the stick instead of snapping (yaw inertia), heavier slower.
- **Bumps by mass:** a heavy chicken shoves a light one aside and barely moves itself.
- **Visible suspension (looks only):** the cart leans out in corners, dips its nose under braking, squats on acceleration, and bounces on its springs after landing a jump.
- **Chickens differ clearly:** Big Rooster heavy (slow to turn, hard to push), Fluffy light and nimble (easy to knock away); the others between, by their Weight stat.

### Drift

- Hold Drift while steering above ~40% of top speed: the kart enters a drift: the back steps out, it turns tighter than normal, and it slides on low grip.
- Time held in a drift charges a mini-boost: two levels (my call: ~0.7 s small, ~1.4 s bigger), shown by dust/sparks at the wheels changing colour.
- Releasing Drift (or straightening for long) ends it and fires the charged boost (my call: 0.4 s / 0.8 s).
- Bumping or getting hit cancels the drift and its charge.
- Computer chickens drift too, in long corners, so they keep pace.

### Easy and Hard

Chosen per player on the chicken-select screen, next to their chicken; remembered (localStorage `cc.diff.p1` / `cc.diff.p2`). Default: Easy.

| | Easy | Hard |
|---|---|---|
| Steering help | gently steers the kart back toward the road near the edge | none |
| Corner slide | less (more grip) | full weight and slide |
| Drift boost | charges faster | as designed |
| Eggs | slightly smaller touch area | slightly larger touch area (crack more easily) |

Computer chickens follow the harder of the human players' settings: on Easy they are slower and forgiving; on Hard they race at full speed with catch-up and fight for the lead.

## Calls I made (owner can change)

- Exact camera distances above; Easy is the default; drift threshold and charge times; egg touch area ±20% (Easy ×0.8, Hard ×1.25).
- In Eyes view the player's own chicken head is hidden from their own camera only (still visible to the other player), so it never blocks the road.
- Shake is on Eyes view only; other views get a smaller jolt on landing.

## Left to the builder

- The exact model (yaw inertia, slip falloff curve, mass constants), tuned so that: every chicken on Easy can lap every track without leaving the road when holding accelerate and steering sensibly; computer chickens still finish all three tracks without falling off or breaking more eggs than today's tests allow; lap times stay within about ±15% of today.
- How the suspension spring is simulated (render-side only; it must not affect the race).
- The drift spark/dust look, in the clay style.
- Test coverage: per-chicken handling differences, drift charge and boost, Easy assist keeps a kart on the road, mass-based bumps, AI still finishes every track, view cycling per player, settings remembered.

## Addendum: playing on a phone (owner answers, same day)

The owner opened the live game on an iPhone and could not drive. Decided:

- **A: play on the phone itself**, in this round. **B: phone as a controller for the Mac**, later (needs a pairing service; owner deferred).
- **One player per phone.** On touch devices the 2-player option is unavailable, with a short note.
- **Buttons, not a stick or tilt.** Left thumb: steer left / right. Right thumb: brake, item, drift (hold), view; plus a small look-back button and a pause button in a top corner (no Esc key on a phone).
- **Auto-gas** on touch: the kart accelerates by itself; brake slows and reverses.
- **Landscape only:** in portrait a clay "turn your phone" card covers the screen; the race pauses behind it.
- **Low graphics chosen automatically** on touch devices when the player has not chosen a quality yet; still changeable in the pause menu.
- **Vibrate** on bumps, hits and egg cracks where the browser allows it (Android); silently nothing on iPhone Safari.

My calls: touch device = `(pointer: coarse)` media query, overridable with `?touch=1` / `?touch=0`; buttons are semi-transparent clay discs sized ≥ 64 CSS px, inside the safe area (notch); menus already respond to taps and get larger tap targets on touch; sound unlocks on the first tap (`touchend` as well as `pointerdown`, for iOS); the page blocks pinch/double-tap zoom during races.
