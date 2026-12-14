import { describe, it, expect } from 'vitest';
import { createRaceSim } from '../src/sim/setup';
import { TRACKS } from '../src/sim/tracks';
import { eggRadiusFor } from '../src/sim/entities';
import { NO_INPUT, type PlayerInput } from '../src/core/input';
import type { ChickenId } from '../src/data/chickens';
import type { Difficulty } from '../src/sim/difficulty';

const SIX: ChickenId[] = ['henrietta', 'rooster', 'fluffy', 'speckles', 'fred', 'duchess'];
const HUMAN0: (0 | 1 | null)[] = [0, null, null, null, null, null];
const DT = 1 / 60;

function throttleOnly(track: number, diff: Difficulty, secs: number) {
  const sim = createRaceSim(TRACKS[track], SIX, HUMAN0, 3, false, [diff]);
  const input = new Map<number, PlayerInput>([[0, { ...NO_INPUT, throttle: 1 }]]);
  let respawns = 0;
  for (let i = 0; i < (3.1 + secs) * 60; i++) {
    sim.race.step(input, DT);
    respawns += sim.race.events.filter((e) => e.type === 'respawn' && e.racer === 0).length;
    sim.race.events.length = 0;
  }
  return { respawns, progress: sim.race.racers[0].progress };
}

describe('difficulty', () => {
  for (let tr = 0; tr < 3; tr++) {
    it(`easy assist keeps a throttle-only kart going on ${TRACKS[tr].id}`, () => {
      const easy = throttleOnly(tr, 'easy', 20), hard = throttleOnly(tr, 'hard', 20);
      expect(easy.respawns).toBe(0);
      expect(hard.respawns).toBeGreaterThan(0);
      expect(easy.progress).toBeGreaterThan(hard.progress);
    });
  }
  it('assist leaves shortcut alone', () => {
    const sim = createRaceSim(TRACKS[1], SIX, HUMAN0, 3, false, ['easy']);
    const go = new Map<number, PlayerInput>([[0, { ...NO_INPUT, throttle: 0.5 }]]);
    for (let i = 0; i < 3.1 * 60; i++) sim.race.step(go, DT);
    const sc = sim.def.shortcuts[0].path;
    const a = sc[0], b = sc[1], c = sc[2];
    const k = sim.race.racers[0].kart;
    k.pos = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
    k.heading = Math.atan2(c.x - k.pos.x, c.z - k.pos.z);
    k.speed = 250; k.vel = { x: Math.sin(k.heading) * 250, y: 0, z: Math.cos(k.heading) * 250 };
    const h0 = k.heading;
    for (let i = 0; i < 30; i++) sim.race.step(go, DT);
    const pr = sim.path.project(k.pos);
    expect(pr.onRoad).toBe(true);
    expect(Math.abs(k.heading - h0)).toBeLessThan(0.05);
  });
  it('egg touch radius depends on difficulty', () => {
    const sim = createRaceSim(TRACKS[2], SIX, [0, 1, null, null, null, null], 3, false, ['easy', 'hard']);
    const [p0, p1, ai] = sim.race.racers;
    expect(eggRadiusFor(p0)).toBeCloseTo(24 * 0.8);
    expect(eggRadiusFor(p1)).toBeCloseTo(24 * 1.25);
    expect(eggRadiusFor(ai)).toBe(24);
  });
  it('countdown ignores drift', () => {
    const sim = createRaceSim(TRACKS[0], SIX, HUMAN0, 3, false, ['hard']);
    const held = new Map<number, PlayerInput>([[0, { ...NO_INPUT, throttle: 1, steer: 1, drift: true }]]);
    while (sim.race.phase === 'countdown') sim.race.step(held, DT);
    const k = sim.race.racers[0].kart;
    expect(k.driftDir).toBe(0);
    expect(k.boostTimer).toBe(0);
  });
  it('respawn clears drift', () => {
    const sim = createRaceSim(TRACKS[0], SIX, HUMAN0, 3, false, ['hard']);
    for (let i = 0; i < 3.1 * 60; i++) sim.race.step(new Map(), DT);
    const r = sim.race.racers[0];
    r.kart.driftDir = 1; r.kart.driftTime = 1.5; r.kart.driftLevel = 2;
    sim.race.startRespawn(r);
    expect(r.kart.driftDir).toBe(0);
    expect(r.kart.driftTime).toBe(0);
  });
  it('a bump cancels both drifts', () => {
    const sim = createRaceSim(TRACKS[0], SIX, [0, 1, null, null, null, null], 3, false, ['hard', 'hard']);
    for (let i = 0; i < 3.1 * 60; i++) sim.race.step(new Map(), DT);
    const [a, b] = sim.race.racers;
    b.kart.pos = { ...a.kart.pos, z: a.kart.pos.z + 20 };
    a.kart.vel = { x: 0, y: 0, z: 400 }; a.kart.speed = 400;
    b.kart.vel = { x: 0, y: 0, z: -400 }; b.kart.speed = -400;
    a.kart.driftDir = 1; a.kart.driftTime = 1; b.kart.driftDir = -1; b.kart.driftTime = 1;
    const hold: PlayerInput = { ...NO_INPUT, throttle: 1, steer: 1, drift: true };
    sim.race.step(new Map([[0, hold], [1, hold]]), DT);
    expect(a.kart.driftTime).toBe(0);
    expect(b.kart.driftTime).toBe(0);
  });
  it('aiLevel is the harder of the humans', () => {
    expect(createRaceSim(TRACKS[0], SIX, [0, 1, null, null, null, null], 3, false, ['easy', 'hard']).race.aiLevel).toBe('hard');
    expect(createRaceSim(TRACKS[0], SIX, HUMAN0, 3, false, ['easy']).race.aiLevel).toBe('easy');
    expect(createRaceSim(TRACKS[0], SIX, HUMAN0, 3).race.aiLevel).toBe('easy');
  });
});
