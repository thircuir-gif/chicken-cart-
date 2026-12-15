import { describe, it, expect } from 'vitest';
import { Race } from '../src/sim/race';
import { TrackPath } from '../src/sim/trackPath';
import { Farm, TRACTOR_CROSS } from '../src/sim/farm';
import { circleDef } from './helpers/tracks';
import { placeAt, stepN } from './helpers/drive';
import type { ChickenId } from '../src/data/chickens';
import type { FarmDef, TrackDef } from '../src/sim/trackDef';
import { TRACKS } from '../src/sim/tracks';
import { createRaceSim } from '../src/sim/setup';
import { NO_INPUT } from '../src/core/input';

const SIX: ChickenId[] = ['henrietta', 'rooster', 'fluffy', 'speckles', 'fred', 'duchess'];

function setup(farm: FarmDef, diffs: ('easy' | 'hard')[] = ['hard']) {
  const def: TrackDef = { ...circleDef(3000, 300), farm };
  const path = new TrackPath(def);
  const race = new Race(path, def, SIX, [0, null, null, null, null, null], 3, diffs);
  const f = new Farm(def, path, race.rng);
  race.systems.push(f);
  stepN(race, 3.1);
  for (let i = 1; i < 6; i++) placeAt(race, i, 0.5 + i * 0.05);
  race.events.length = 0;
  return { race, f, path };
}
const types = (race: Race) => race.events.map((e) => e.type);

describe('farm: tractor crossing', () => {
  it('honks before it reaches the road, then crosses it, every period', () => {
    const { race, f, path } = setup({ tractor: { t: 0.25, period: 12 } });
    placeAt(race, 0, 0.9);
    let honk = -1, onRoad = -1;
    const seen: string[] = [];
    for (let i = 0; i < 26 * 60; i++) {
      race.step(new Map(), 1 / 60);
      placeAt(race, 0, 0.9);
      if (types(race).includes('honk')) { if (honk < 0) honk = race.time; seen.push('honk'); }
      race.events.length = 0;
      const lat = Math.abs(path.project(f.tractor.pos).lateral);
      if (lat < 150 && onRoad < 0 && honk >= 0) onRoad = race.time;
    }
    expect(honk).toBeGreaterThan(0);
    expect(onRoad - honk).toBeGreaterThan(1.5);
    expect(seen.length).toBeGreaterThanOrEqual(2); // a second crossing in the next period
    expect(TRACTOR_CROSS).toBeLessThan(12);
  });
  it('touching it nudges and slows the kart, a short stun, never a spin-out', () => {
    const { race, f, path } = setup({ tractor: { t: 0.25, period: 12 } });
    // wait until the tractor is on the road centre, then drive into it
    for (let i = 0; i < 30 * 60 && Math.abs(path.project(f.tractor.pos).lateral) > 100; i++) race.step(new Map(), 1 / 60);
    const t0 = 0.25 - 260 / path.length;
    placeAt(race, 0, t0);
    const k = race.racers[0].kart;
    k.speed = 800; k.vel = { x: path.tangentAt(t0).x * 800, y: 0, z: path.tangentAt(t0).z * 800 };
    let hit = false, maxStun = 0, spun = false;
    for (let i = 0; i < 90; i++) {
      race.step(new Map([[0, { ...NO_INPUT, throttle: 1 }]]), 1 / 60);
      if (types(race).includes('farmHit')) hit = true;
      race.events.length = 0;
      maxStun = Math.max(maxStun, k.stunTimer); spun ||= k.spinTimer > 0;
    }
    expect(hit).toBe(true);
    expect(maxStun).toBeGreaterThan(0);
    expect(maxStun).toBeLessThanOrEqual(0.4);
    expect(spun).toBe(false);
  });
  it('a kart waiting at the tractor is not sent back by the stuck check', () => {
    const { race, f, path } = setup({ tractor: { t: 0.25, period: 12 } });
    for (let i = 0; i < 30 * 60 && Math.abs(path.project(f.tractor.pos).lateral) > 200; i++) race.step(new Map(), 1 / 60);
    placeAt(race, 0, 0.25 - 230 / path.length);
    race.events.length = 0;
    for (let i = 0; i < 4 * 60; i++) { race.step(new Map([[0, { ...NO_INPUT, throttle: 1 }]]), 1 / 60); }
    expect(types(race)).not.toContain('respawn');
  });
});

describe('farm: pig', () => {
  it('wanders across the road and bumps a kart that drives into it', () => {
    const { race, f, path } = setup({ pig: { t: 0.25, period: 10 } });
    const lats = new Set<number>();
    for (let i = 0; i < 10 * 60; i++) { race.step(new Map(), 1 / 60); lats.add(Math.round(path.project(f.pig.pos).lateral / 50)); }
    expect(lats.size).toBeGreaterThan(4);
    const k = race.racers[0].kart;
    k.pos = { ...f.pig.pos }; k.pos.x += 1; k.speed = 600;
    race.events.length = 0;
    race.step(new Map(), 1 / 60);
    expect(types(race)).toContain('farmHit');
    expect(k.spinTimer).toBe(0);
    expect(k.stunTimer).toBeLessThanOrEqual(0.3);
  });
});

describe('farm: muck spreader', () => {
  it('leaves a mud patch on the road that makes karts slower and moves each lap', () => {
    const { race, f, path } = setup({ spreader: { from: 0.2, to: 0.4 } });
    expect(race.patches.length).toBe(1);
    const p0 = { ...race.patches[0] };
    const pr = path.project({ x: p0.x, y: 0, z: p0.z });
    expect(pr.onRoad).toBe(true);
    expect(pr.t).toBeGreaterThan(0.19); expect(pr.t).toBeLessThan(0.41);
    // racer 0 sitting in it reads mud
    race.racers[0].kart.pos = { x: p0.x, y: 0, z: p0.z };
    race.step(new Map(), 1 / 60);
    expect(race.racers[0].surface).toBe('mud');
    // leader starts lap 2: the spreader moves it
    race.racers[3].progress = 1.01; race.racers[3].lap = 2;
    race.step(new Map(), 1 / 60);
    const p1 = race.patches[0];
    expect(Math.hypot(p1.x - p0.x, p1.z - p0.z)).toBeGreaterThan(100);
    void f;
  });
});

describe('farm: rain', () => {
  it('a shower on the given lap makes the road slippery for Hard and the computer, not Easy, then stops', () => {
    const { race, f } = setup({ rain: { lap: 2, duration: 20 } });
    expect(f.raining).toBe(0);
    race.racers[3].progress = 1.01; race.racers[3].lap = 2;
    race.events.length = 0;
    stepN(race, 4);
    expect(types(race)).toContain('rainStart');
    expect(f.raining).toBeGreaterThan(0.9);
    expect(race.weatherGrip).toBeLessThan(0.9);
    expect(race.gripFor(race.racers[0])).toBeLessThan(1);  // hard human
    expect(race.gripFor(race.racers[2])).toBeLessThan(1);  // computer
    stepN(race, 22);
    expect(types(race)).toContain('rainEnd');
    expect(race.weatherGrip).toBe(1);
  });
  it('easy players keep their grip in the rain', () => {
    const { race } = setup({ rain: { lap: 2, duration: 20 } }, ['easy']);
    race.racers[3].progress = 1.01; race.racers[3].lap = 2;
    stepN(race, 4);
    expect(race.gripFor(race.racers[0])).toBe(1);
  });
});

describe('farm on real tracks', () => {
  it('the barnyard has every farm event; the garden and coop have none (yet)', () => {
    expect(TRACKS[1].farm?.tractor && TRACKS[1].farm?.pig && TRACKS[1].farm?.spreader && TRACKS[1].farm?.rain).toBeTruthy();
    expect(createRaceSim(TRACKS[1], SIX, [0, null, null, null, null, null], 1).farm).not.toBeNull();
    expect(createRaceSim(TRACKS[0], SIX, [0, null, null, null, null, null], 1).farm).toBeNull();
  });
});

import { AiDriver } from '../src/sim/ai';

describe('farm: computer chickens', () => {
  const approach = (aware: boolean) => {
    const { race, f, path } = setup({ tractor: { t: 0.25, period: 12 } });
    const d = new AiDriver(1, 0.8, () => 0.5, path, null);
    if (aware) d.farm = f;
    race.drivers.set(1, d);
    for (let i = 0; i < 30 * 60 && path.project(f.tractor.pos).lateral * -1 < 500; i++) race.step(new Map(), 1 / 60);
    for (let i = 0; i < 30 * 60 && Math.abs(path.project(f.tractor.pos).lateral) > 500; i++) race.step(new Map(), 1 / 60);
    const t0 = 0.25 - 1200 / path.length;
    placeAt(race, 1, t0);
    const k = race.racers[1].kart;
    k.speed = 700; k.vel = { x: path.tangentAt(t0).x * 700, y: 0, z: path.tangentAt(t0).z * 700 };
    race.events.length = 0;
    let hits = 0;
    for (let i = 0; i < 4 * 60; i++) { race.step(new Map(), 1 / 60); hits += race.events.filter((e) => e.type === 'farmHit' && e.racer === 1).length; race.events.length = 0; }
    return { hits, passed: race.racers[1].t > 0.25 };
  };
  it('they wait for the tractor instead of driving into it', () => {
    expect(approach(false).hits).toBeGreaterThan(0); // the scenario really is a collision course
    const aware = approach(true);
    expect(aware.hits).toBe(0);
    expect(aware.passed).toBe(true);
  });
});

describe('farm: background life', () => {
  it('the sheepdog runs beside a kart in its stretch, off the road, barking, and goes home after', () => {
    const { race, f, path } = setup({ dog: { from: 0.2, to: 0.4, home: 0.2 } });
    placeAt(race, 0, 0.25);
    const k = race.racers[0].kart;
    let barks = 0, minOff = Infinity, maxRun = 0;
    for (let i = 0; i < 3 * 60; i++) {
      // the kart cruises along the stretch
      const t = 0.25 + (i / 180) * 0.1;
      placeAt(race, 0, t); k.speed = 600;
      race.step(new Map(), 1 / 60);
      barks += race.events.filter((e) => e.type === 'bark').length; race.events.length = 0;
      const pr = path.project(f.dog.pos);
      if (i > 90) { minOff = Math.min(minOff, Math.abs(pr.lateral) - pr.width / 2); maxRun = Math.max(maxRun, pr.t); }
    }
    expect(barks).toBeGreaterThan(0);
    expect(minOff).toBeGreaterThan(30);
    expect(maxRun).toBeGreaterThan(0.3);
    placeAt(race, 0, 0.8);
    stepN(race, 12);
    expect(path.project(f.dog.pos).t).toBeLessThan(0.23);
  });
  it('crows take off with a caw when a kart comes close, and settle again later', () => {
    const { race, f } = setup({ crows: [{ t: 0.3, lateral: 400 }] });
    placeAt(race, 0, 0.9);
    stepN(race, 1);
    expect(f.crows[0].fly).toBe(0);
    placeAt(race, 0, 0.3); race.racers[0].kart.speed = 500;
    race.events.length = 0;
    race.step(new Map(), 1 / 60);
    expect(types(race)).toContain('caw');
    expect(f.crows[0].fly).toBeGreaterThan(0);
    placeAt(race, 0, 0.9);
    stepN(race, 12);
    expect(f.crows[0].fly).toBe(0);
  });
  it('the cow moos at karts going past her stall (not every frame)', () => {
    const { race } = setup({ cow: { t: 0.3 } });
    placeAt(race, 0, 0.3);
    race.events.length = 0;
    stepN(race, 3);
    expect(types(race).filter((t) => t === 'moo').length).toBe(1);
  });
});
