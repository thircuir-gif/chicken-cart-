import { describe, it, expect } from 'vitest';
import { createRaceSim } from '../src/sim/setup';
import { TRACKS } from '../src/sim/tracks';
import type { ChickenId } from '../src/data/chickens';
import type { Difficulty } from '../src/sim/difficulty';

/** Winner times (s), seed 7 (barnyard re-measured after the 2026-12-15 rework); races must stay within ±15%. */
export const BASELINE: Record<string, number> = { garden: 79.8, barnyard: 155.7, coop: 115.7 };
const BASELINE_EGGS: Record<string, number> = { garden: 0, barnyard: 0, coop: 6 };
const SIX: ChickenId[] = ['henrietta', 'rooster', 'fluffy', 'speckles', 'fred', 'duchess'];

function runAll(trackIdx: number, seed = 7, level: Difficulty = 'hard') {
  const sim = createRaceSim(TRACKS[trackIdx], SIX, [null, null, null, null, null, null], seed);
  sim.race.aiLevel = level;
  let eggs = 0, maxDrift = 0;
  const respawns = new Map<number, number>();
  const got = new Map<number, number>(), used: number[] = [];
  let lateUse = 0;
  for (let i = 0; i < 360 * 60 && sim.race.phase !== 'done'; i++) {
    sim.race.step(new Map(), 1 / 60);
    for (const e of sim.race.events) {
      if (e.type === 'eggCrack') eggs++;
      if (e.type === 'respawn') respawns.set(e.racer, (respawns.get(e.racer) ?? 0) + 1);
      if (e.type === 'itemGot') got.set(e.racer, sim.race.time);
      if (e.type === 'itemUse' || (e.type === 'boost' && got.has(e.racer))) {
        const t0 = got.get(e.racer);
        if (t0 !== undefined) { used.push(sim.race.time - t0); if (sim.race.time - t0 > 10.05) lateUse++; got.delete(e.racer); }
      }
    }
    sim.race.events.length = 0;
    for (const r of sim.race.racers) maxDrift = Math.max(maxDrift, r.kart.driftLevel);
  }
  return { sim, respawns, used, lateUse, eggs, maxDrift };
}

describe('ai', () => {
  for (let ti = 0; ti < 3; ti++) {
    describe(TRACKS[ti].id, () => {
      const res = runAll(ti);
      it('six AIs finish 3 laps within 360 s simulated', () => {
        expect(res.sim.race.phase).toBe('done');
        for (const r of res.sim.race.racers) expect(r.progress, `racer ${r.id}`).toBeGreaterThanOrEqual(3);
      });
      it('no AI is respawned more than 3 times per race', () => {
        for (const [id, n] of res.respawns) expect(n, `racer ${id}`).toBeLessThanOrEqual(3);
      });
      it('AI uses held items within 10 s', () => {
        expect(res.used.length).toBeGreaterThan(0);
        expect(res.lateUse).toBe(0);
      });
      it('winner time within ±15% of baseline', () => {
        const best = Math.min(...res.sim.race.racers.map((r) => r.finishTime));
        const b = BASELINE[TRACKS[ti].id];
        expect(best).toBeGreaterThan(b * 0.85);
        expect(best).toBeLessThan(b * 1.15);
      });
      it('cracks no more eggs than before (+1)', () => {
        expect(res.eggs).toBeLessThanOrEqual(BASELINE_EGGS[TRACKS[ti].id] + 1);
      });
      it('AI drifts in long corners', () => {
        expect(res.maxDrift).toBeGreaterThanOrEqual(1);
      });
      it('race takes a sensible time (40–240 s)', () => {
        const times = res.sim.race.racers.map((r) => r.finishTime);
        expect(Math.min(...times)).toBeGreaterThan(40);
        expect(Math.max(...times)).toBeLessThan(240);
      });
    });
  }
  it('AI steers around egg clutches on the coop', () => {
    const res = runAll(2, 11);
    const broken = res.sim.race.racers.reduce((a, r) => a + r.eggsBroken, 0);
    expect(broken).toBeLessThanOrEqual(6);
  });
  it('hard AIs beat easy AIs', () => {
    const win = (lvl: Difficulty) => Math.min(...runAll(0, 7, lvl).sim.race.racers.map((r) => r.finishTime));
    expect(win('hard')).toBeLessThan(win('easy'));
  });
});
