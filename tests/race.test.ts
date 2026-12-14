import { describe, it, expect } from 'vitest';
import { Race } from '../src/sim/race';
import { TrackPath } from '../src/sim/trackPath';
import { NO_INPUT } from '../src/core/input';
import { circleDef } from './helpers/tracks';
import { placeAt, stepN, walk } from './helpers/drive';
import type { ChickenId } from '../src/data/chickens';

const SIX: ChickenId[] = ['henrietta', 'rooster', 'fluffy', 'speckles', 'fred', 'duchess'];

function make(humans: (0 | 1 | null)[] = [0, null, null, null, null, null], def = circleDef(1000, 300)) {
  return new Race(new TrackPath(def), def, SIX, humans, 1);
}
const go = new Map([[0, { ...NO_INPUT, throttle: 1 }]]);

describe('race', () => {
  it('countdown blocks movement for 3 s', () => {
    const r = make();
    const p0 = { ...r.racers[0].kart.pos };
    stepN(r, 2.9, go);
    expect(r.phase).toBe('countdown');
    expect(r.racers[0].kart.pos).toEqual(p0);
    stepN(r, 0.6, go);
    expect(r.phase).toBe('racing');
    expect(r.racers[0].kart.speed).toBeGreaterThan(0);
  });
  it('starts on lap 1', () => {
    const r = make();
    expect(r.racers[0].lap).toBe(1);
  });
  it('lap counts after full loop', () => {
    const r = make(); stepN(r, 3.1);
    walk(r, 0, 0.97, 1.08);
    expect(r.racers[0].lap).toBe(2);
    expect(r.events.some((e) => e.type === 'lap' && e.racer === 0)).toBe(true);
  });
  it('reversing over the line and back does not add a lap', () => {
    const r = make(); stepN(r, 3.1);
    walk(r, 0, 0.97, 0.1);   // cross line forward → lap 1 under way
    walk(r, 0, 0.07, -0.12); // back over the line
    walk(r, 0, 0.95, 0.1);   // forward again
    expect(r.racers[0].lap).toBe(1);
    walk(r, 0, 0.05, 0.98);  // complete the loop properly
    expect(r.racers[0].lap).toBe(2);
  });
  it('shortcut still counts the lap', () => {
    const def = circleDef(1000, 300);
    def.shortcuts = [{ path: [{ x: 0, y: 0, z: 1000 }, { x: -700, y: 0, z: 700 }, { x: -1000, y: 0, z: 0 }], width: 250, surface: 'mud' }];
    const r = make(undefined, def); stepN(r, 3.1);
    walk(r, 0, 0.97, 0.28);  // to t=0.25 (x=0,z=1000)
    const k = r.racers[0].kart;
    for (let i = 0; i <= 20; i++) { // drive the chord
      const u = i / 20;
      k.pos = { x: -1000 * u, y: 0, z: 1000 * (1 - u) };
      r.step(new Map(), 1 / 60);
    }
    walk(r, 0, 0.5, 0.52);
    expect(r.racers[0].lap).toBe(2);
  });
  it('positions ordered by lap then t', () => {
    const r = make([0, 1, null, null, null, null]); stepN(r, 3.1);
    walk(r, 0, 0.97, 0.4);
    walk(r, 1, 0.97, 0.2);
    const pos = r.positions();
    expect(pos.indexOf(0)).toBeLessThan(pos.indexOf(1));
    expect(pos.indexOf(1)).toBeLessThan(pos.indexOf(2));
  });
  it('finish after 3 laps records time', () => {
    const r = make(); stepN(r, 3.1);
    walk(r, 0, 0.97, 3.06, 0.02);
    expect(r.racers[0].finished).toBe(true);
    expect(r.racers[0].finishTime).toBeGreaterThan(0);
    expect(r.events.some((e) => e.type === 'finish' && e.racer === 0)).toBe(true);
  });
  it('final lap event fires once', () => {
    const r = make(); stepN(r, 3.1);
    walk(r, 0, 0.97, 2.1, 0.02);
    expect(r.events.filter((e) => e.type === 'finalLap' && e.racer === 0)).toHaveLength(1);
  });
  it('respawns when off track', () => {
    const r = make(); stepN(r, 3.1);
    walk(r, 0, 0.97, 0.2);
    const k = r.racers[0].kart;
    k.pos = { x: k.pos.x * 3, y: 0, z: k.pos.z * 3 };
    let back = false;
    for (let i = 0; i < 180; i++) {
      r.step(new Map(), 1 / 60);
      const pr = r.path.project(k.pos);
      if (pr.onRoad && Math.abs(pr.lateral) < 30 && r.racers[0].respawnTimer <= 0) { back = true; break; }
    }
    expect(back).toBe(true);
    expect(r.events.some((e) => e.type === 'respawn' && e.racer === 0)).toBe(true);
  });
  it('respawns when stuck', () => {
    const def = circleDef(1000, 300);
    const r0 = new TrackPath(def);
    const blockT = 0.03, bp = r0.pointAt(blockT);
    def.props = [{ kind: 'rock', x: bp.x, z: bp.z, solidRadius: 220 }];
    const r = make(undefined, def); stepN(r, 3.1);
    placeAt(r, 0, 0.0);
    let respawned = false;
    for (let i = 0; i < 60 * 5 && !respawned; i++) {
      r.step(go, 1 / 60);
      respawned = r.events.some((e) => e.type === 'respawn');
      r.events.length = 0;
    }
    expect(respawned).toBe(true);
  });
  it('race done when all humans finished, AI placed by progress', () => {
    const r = make(); stepN(r, 3.1);
    walk(r, 1, 0.97, 0.5);
    walk(r, 2, 0.97, 0.3);
    walk(r, 0, 0.97, 3.06, 0.02);
    stepN(r, 5);
    expect(r.phase).toBe('done');
    const pos = r.positions();
    expect(pos[0]).toBe(0);
    expect(pos[1]).toBe(1);
    expect(pos[2]).toBe(2);
    for (const rc of r.racers) expect(rc.finishTime).toBeGreaterThan(0);
  });
});

describe('lap count', () => {
  it('a one-lap race (fast mode) finishes after one lap', async () => {
    const { createRaceSim } = await import('../src/sim/setup');
    const { TRACKS } = await import('../src/sim/tracks');
    const { CHICKENS } = await import('../src/data/chickens');
    const sim = createRaceSim(TRACKS[0], CHICKENS.map((c) => c.id), [0, null, null, null, null, null], 3, true);
    sim.race.laps = 1;
    while (sim.race.phase !== 'done' && sim.race.time < 200) sim.race.step(new Map(), 1 / 60);
    expect(sim.race.phase).toBe('done');
    const human = sim.race.racers[0];
    expect(human.finished).toBe(true);
    expect(human.finishTime).toBeLessThan(70);
    expect(human.lap).toBe(1);
  });
});
