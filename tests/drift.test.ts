import { describe, it, expect } from 'vitest';
import { newKart, stepKart, spinOut, topSpeedFor, type KartOpts } from '../src/sim/kart';
import { NO_INPUT, type PlayerInput } from '../src/core/input';
import type { Stats } from '../src/data/chickens';

const DT = 1 / 60;
const base: Stats = { speed: 3, accel: 3, handling: 3, weight: 3 };
const TOP = topSpeedFor(base);
const drift: PlayerInput = { ...NO_INPUT, throttle: 1, steer: 1, drift: true };
const release: PlayerInput = { ...NO_INPUT, throttle: 1 };

function at(frac: number) {
  const k = newKart({ x: 0, y: 0, z: 0 }, 0);
  k.speed = TOP * frac; k.vel = { x: 0, y: 0, z: TOP * frac };
  return k;
}
function run(k: ReturnType<typeof newKart>, input: PlayerInput, secs: number, opts: KartOpts = {}) {
  for (let i = 0; i < Math.round(secs * 60); i++) stepKart(k, input, base, 'road', DT, opts);
}

describe('drift', () => {
  it('drift starts above threshold with steer', () => {
    const k = at(0.6);
    run(k, drift, DT);
    expect(k.driftDir).toBe(1);
    const k2 = at(0.6);
    run(k2, { ...drift, steer: -1 }, DT);
    expect(k2.driftDir).toBe(-1);
  });
  it('no drift below threshold speed', () => {
    const k = at(0.3);
    run(k, { ...drift, throttle: 0 }, 0.2);
    expect(k.driftDir).toBe(0);
  });
  it('drift turns tighter than normal', () => {
    const a = at(0.7), b = at(0.7);
    run(a, drift, 1);
    run(b, { ...drift, drift: false }, 1);
    expect(Math.abs(a.heading)).toBeGreaterThan(Math.abs(b.heading) * 1.2);
  });
  it('charge reaches level 1 at 0.7 s and level 2 at 1.4 s', () => {
    const k = at(0.8);
    run(k, drift, 0.65);
    expect(k.driftLevel).toBe(0);
    run(k, drift, 0.1);
    expect(k.driftLevel).toBe(1);
    run(k, drift, 0.7);
    expect(k.driftLevel).toBe(2);
  });
  it('release fires the charged boost', () => {
    for (const [secs, boost] of [[1.5, 0.8], [0.8, 0.4], [0.3, 0]] as const) {
      const k = at(0.9);
      run(k, drift, secs);
      run(k, release, DT);
      expect(k.driftDir).toBe(0);
      expect(k.boostTimer, `after ${secs}s`).toBeCloseTo(boost, 1);
    }
  });
  it('driftChargeMul speeds up charging', () => {
    const k = at(0.8);
    run(k, drift, 0.51, { driftChargeMul: 1.4 });
    expect(k.driftLevel).toBe(1);
  });
  it('spin-out cancels drift', () => {
    const k = at(0.9);
    run(k, drift, 1.5);
    spinOut(k, 0.5);
    expect(k.driftDir).toBe(0);
    expect(k.driftTime).toBe(0);
    run(k, release, 0.6);
    expect(k.boostTimer).toBe(0);
  });
});
