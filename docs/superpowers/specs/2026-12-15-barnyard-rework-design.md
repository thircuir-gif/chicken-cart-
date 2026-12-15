# Barnyard rework — design

## Why
The player found race 2 (Barnyard Run) boring: completely flat, the barn is only scenery,
long empty straights, nothing going on around the road. They want to drive *inside* the barn,
real height, and a farm that is alive around the race. Later rounds give the garden and coop the
same "richer" treatment; this round is the barnyard only.

## Decisions from the player (2026-12-15)
1. Barn: in at ground level, up a plank ramp to the hayloft, out of the loft door with a jump (c).
2. Height: gentle rolling fields + real hills with a few jumps (a+b). No figure-8 bridge.
3. Around the race: wandering animals, timed farm machines, a rain shower, background life that reacts (a b c e).
   No player-triggered levers (d).
4. Events are mostly a show: small time costs at most, never a wreck.
5. Lap may be longer.
6. Everything should become richer — barnyard now, others later.
7. Worms, beetles, grasshoppers, eggs, seed boxes all stay.
8. Warm late-afternoon light.
9. Phones may show less background life / dust.

## Approaches
- **A. Extend the existing track system (chosen).** Height comes from the track builder's `dy`
  (already used by the coop silo); the barn interior is walled road (as the hen house); events are a
  new sim system next to `Entities`. Cheap, consistent with the other tracks, testable in the pure sim.
- B. A heightmap terrain with free driving — far larger change to projection, AI and respawn; rejected.
- C. Pre-scripted cinematic set pieces (render only) — no gameplay feel; rejected.

## The new Barnyard Run (one lap, in order)
- Start straight past the farmhouse fence, rolling over a first low hump.
- **The barn.** A big new walk-in barn (about 15 m wide, 36 m long, chicken scale). The road enters the
  front doors on the left lane: stalls with a sleepy cow and a goat that poke their heads out as karts pass,
  hanging lamps, sun shafts with dust. A plank ramp climbs along the left wall to the hayloft (3 m), a hairpin
  across the back of the loft, then the loft lane runs back to the front past hay bales and exits the
  **loft door** high on the front gable: a jump onto a big hay pile that slopes down to the yard.
  Railings keep karts on the ramp and loft.
- Yard corner with the **pig pen** (shortcut through the mud stays); a pig wanders across the road.
- **Tractor crossing**: a farm lane crosses the track; a tractor drives across every ~14 s, honking first.
- Hills: two crests where the kart goes light, then a real jump over a ditch.
- Field lane (was the long back straight): bumpy rolling dirt between fields; a **muck spreader** drives in the
  field beside it and leaves a mud patch on the road that moves each lap; crows lift off as karts pass; a
  sheepdog runs alongside the leader barking.
- Back to the start past a farmer (original character) who shakes a fist when karts pass close, and a cat
  on the fence whose head follows the karts.
- **Rain shower** on lap 2 for about 25 s: rain, darker light, the road a little slippery.
- Lap is roughly 1.3× the old one.

## Effects (all "show" level)
| Event | Effect on a kart |
|---|---|
| Tractor | solid while crossing; touching it nudges the kart aside and slows it (stun 0.4 s); horn 2 s before it enters the road |
| Pig | small bump and slow (stun 0.3 s); oinks |
| Mud patch | mud surface (slower) while inside; splash |
| Rain | road grip ×0.85 while raining, Easy unaffected (Easy grip bonus already) |
| Dog, crows, farmer, cat, cow, goat | none (looks and sound only) |

## Light
Per-track light: the barnyard gets a low, orange sun from the west, warmer sky, longer shadows;
inside the barn it is dim with lamp glow and sun shafts.

## Physics additions needed
- Ground falls away at crests: a grounded kart keeps the ground's vertical speed; if the ground drops faster
  than gravity can follow, the kart goes airborne (the "goes light" feel).
- Embankments: on tracks marked as hilly, the ground beside a raised road slopes down to the field instead of
  the road floating on pillars (except where there are railings: barn ramp/loft).

## Phones / Low quality
Fewer crows, no sun-shaft cones, fewer rain drops, lamp glow without real lights.

## Left to the builder
Exact coordinates, prop shapes and colours, sound design, AI handling of the tractor (slow down when it is
on the road ahead), updating the AI baseline times for the new lap.
