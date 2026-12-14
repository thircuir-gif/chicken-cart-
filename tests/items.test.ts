import { describe, it, expect } from 'vitest';
import { rollItem, attachItems } from '../src/sim/items';
import { createRng } from '../src/core/rng';
import { Race } from '../src/sim/race';
import { TrackPath } from '../src/sim/trackPath';
import { circleDef } from './helpers/tracks';
import { placeAt, stepN } from './helpers/drive';
import type { ChickenId } from '../src/data/chickens';

const SIX: ChickenId[] = ['henrietta', 'rooster', 'fluffy', 'speckles', 'fred', 'duchess'];

function setup() {
  const def = circleDef(3000, 400);
  const race = new Race(new TrackPath(def), def, SIX, [0, null, null, null, null, null], 5);
  const items = attachItems(race);
  stepN(race, 3.1);
  for (let i = 0; i < 6; i++) placeAt(race, i, 0.5 + i * 0.03, (i % 2) * 120 - 60);
  race.events.length = 0;
  return { race, items };
}

describe('items', () => {
  it('leader never rolls goldenWorm', () => {
    const rng = createRng(1);
    for (let i = 0; i < 10000; i++) expect(rollItem(1, rng)).not.toBe('goldenWorm');
  });
  it('last place gets rocket+goldenWorm ≥ 55%', () => {
    const rng = createRng(2);
    let good = 0;
    for (let i = 0; i < 10000; i++) { const it = rollItem(6, rng); if (it === 'rocket' || it === 'goldenWorm') good++; }
    expect(good / 10000).toBeGreaterThanOrEqual(0.55);
  });
  it('bee homes on racer ahead and stuns', () => {
    const { race, items } = setup();
    // racer 0 at t=0.5 lateral -60; put racer 1 straight ahead, 700cm on, offset sideways
    placeAt(race, 0, 0.5, 0);
    placeAt(race, 1, 0.5 + 700 / race.path.length, 80);
    for (let i = 2; i < 6; i++) placeAt(race, i, 0.1 + i * 0.02);
    race.racers.forEach((r) => { r.progress = r.id === 0 ? 0.5 : r.id === 1 ? 0.51 : 0.1; r.t = r.progress; });
    race.racers[0].heldItem = 'bee';
    race.step(new Map([[0, { steer: 0, throttle: 0, brake: 0, item: true, lookBack: false, drift: false, view: false }]]), 1 / 60);
    expect(race.racers[0].heldItem).toBeNull();
    expect(items.projectiles).toHaveLength(1);
    stepN(race, 1.2);
    expect(race.racers[1].kart.stunTimer).toBeGreaterThan(0);
    expect(race.events.some((e) => e.type === 'beeHit' && e.racer === 1)).toBe(true);
    expect(items.projectiles).toHaveLength(0);
  });
  it('bee with nobody ahead flies straight and expires', () => {
    const { race, items } = setup();
    placeAt(race, 0, 0.95);
    race.racers[0].progress = 2.9; // clear leader
    race.racers[0].heldItem = 'bee';
    race.step(new Map([[0, { steer: 0, throttle: 0, brake: 0, item: true, lookBack: false, drift: false, view: false }]]), 1 / 60);
    const b = items.projectiles[0];
    const v0 = { ...b.vel };
    stepN(race, 1);
    expect(Math.abs(b.vel.x - v0.x) + Math.abs(b.vel.z - v0.z)).toBeLessThan(1);
    stepN(race, 3.5);
    expect(items.projectiles).toHaveLength(0);
  });
  it('muck slips the next kart and is consumed', () => {
    const { race, items } = setup();
    placeAt(race, 0, 0.3);
    race.racers[0].heldItem = 'muck';
    race.step(new Map([[0, { steer: 0, throttle: 0, brake: 0, item: true, lookBack: false, drift: false, view: false }]]), 1 / 60);
    expect(items.projectiles).toHaveLength(1);
    const m = items.projectiles[0];
    race.racers[2].kart.pos = { ...m.pos };
    race.step(new Map(), 1 / 60);
    expect(race.racers[2].kart.slipTimer).toBeGreaterThan(0.8);
    expect(items.projectiles).toHaveLength(0);
    expect(race.events.some((e) => e.type === 'slip' && e.racer === 2)).toBe(true);
  });
  it('owner does not hit own muck within 0.5 s', () => {
    const { race, items } = setup();
    placeAt(race, 0, 0.3);
    race.racers[0].heldItem = 'muck';
    race.step(new Map([[0, { steer: 0, throttle: 0, brake: 0, item: true, lookBack: false, drift: false, view: false }]]), 1 / 60);
    race.racers[0].kart.pos = { ...items.projectiles[0].pos };
    race.step(new Map(), 1 / 60);
    expect(race.racers[0].kart.slipTimer).toBe(0);
    expect(items.projectiles).toHaveLength(1);
  });
  it('muck lasts 20 s', () => {
    const { race, items } = setup();
    placeAt(race, 0, 0.3);
    race.racers[0].heldItem = 'muck';
    race.step(new Map([[0, { steer: 0, throttle: 0, brake: 0, item: true, lookBack: false, drift: false, view: false }]]), 1 / 60);
    placeAt(race, 0, 0.8);
    stepN(race, 19);
    expect(items.projectiles).toHaveLength(1);
    stepN(race, 1.2);
    expect(items.projectiles).toHaveLength(0);
  });
  it('rocket boosts strongly', () => {
    const { race } = setup();
    race.racers[0].heldItem = 'rocket';
    race.step(new Map([[0, { steer: 0, throttle: 1, brake: 0, item: true, lookBack: false, drift: false, view: false }]]), 1 / 60);
    expect(race.racers[0].kart.boostTimer).toBeGreaterThan(1.4);
    expect(race.racers[0].kart.boostPower).toBeCloseTo(1.6);
  });
  it('golden worm gives three boosts', () => {
    const { race } = setup();
    const r = race.racers[0];
    r.heldItem = 'goldenWorm';
    const press = new Map([[0, { steer: 0, throttle: 1, brake: 0, item: true, lookBack: false, drift: false, view: false }]]);
    let boosts = 0;
    for (let i = 0; i < 4; i++) {
      race.events.length = 0;
      race.step(press, 1 / 60);
      if (race.events.some((e) => e.type === 'boost' && e.racer === 0)) boosts++;
      stepN(race, 1);
    }
    expect(boosts).toBe(3);
    expect(r.heldItem).toBeNull();
  });
});
