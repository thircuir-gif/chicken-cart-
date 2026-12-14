import { describe, it, expect } from 'vitest';
import { newKart, stepKart, applyBoost, spinOut, collideKarts, topSpeedFor } from '../src/sim/kart';
import { NO_INPUT, type PlayerInput } from '../src/core/input';
import type { Stats } from '../src/data/chickens';

const DT = 1 / 60;
const go: PlayerInput = { ...NO_INPUT, throttle: 1 };
const base: Stats = { speed: 3, accel: 3, handling: 3, weight: 3 };

function run(k: ReturnType<typeof newKart>, input: PlayerInput, stats: Stats, secs: number, surface: any = 'road') {
  for (let i = 0; i < Math.round(secs * 60); i++) stepKart(k, input, stats, surface, DT);
}

describe('kart', () => {
  it('reaches top speed for its stats on road', () => {
    const s = { ...base, speed: 5 };
    const k = newKart({ x: 0, y: 0, z: 0 }, 0);
    run(k, go, s, 12);
    expect(topSpeedFor(s)).toBe(900);
    expect(k.speed).toBeGreaterThan(900 * 0.97);
    expect(k.speed).toBeLessThanOrEqual(900 * 1.001);
  });
  it('higher accel stat gets there faster', () => {
    const time90 = (accel: number) => {
      const s = { ...base, accel }, k = newKart({ x: 0, y: 0, z: 0 }, 0);
      let t = 0;
      while (k.speed < topSpeedFor(s) * 0.9 && t < 10) { stepKart(k, go, s, 'road', DT); t += DT; }
      return t;
    };
    expect(time90(5)).toBeLessThan(time90(2));
    expect(time90(3)).toBeCloseTo(2.6 - 0.9, 0);
  });
  it('steer right turns towards the right-hand side', () => {
    const k = newKart({ x: 0, y: 0, z: 0 }, 0);
    run(k, go, base, 1);
    const h0 = k.heading;
    const right = { x: -Math.cos(h0), z: Math.sin(h0) };
    run(k, { ...go, steer: 1 }, base, 0.5);
    const f = { x: Math.sin(k.heading), z: Math.cos(k.heading) };
    expect(f.x * right.x + f.z * right.z).toBeGreaterThan(0.2);
  });
  it('does not turn when standing still', () => {
    const k = newKart({ x: 0, y: 0, z: 0 }, 0);
    run(k, { ...NO_INPUT, steer: 1 }, base, 1);
    expect(k.heading).toBeCloseTo(0, 5);
  });
  it('grass slows to 45%', () => {
    const k = newKart({ x: 0, y: 0, z: 0 }, 0);
    run(k, go, base, 12, 'grass');
    expect(k.speed / topSpeedFor(base)).toBeCloseTo(0.45, 1);
  });
  it('spinOut ignores input for its duration', () => {
    const k = newKart({ x: 0, y: 0, z: 0 }, 0);
    spinOut(k, 1);
    run(k, go, base, 0.9);
    expect(k.speed).toBeLessThan(5);
    run(k, go, base, 1.5);
    expect(k.speed).toBeGreaterThan(100);
  });
  it('boost exceeds normal top speed then decays', () => {
    const k = newKart({ x: 0, y: 0, z: 0 }, 0);
    run(k, go, base, 10);
    const top = topSpeedFor(base);
    applyBoost(k, 1.5, 1.6);
    run(k, go, base, 1.4);
    expect(k.speed).toBeGreaterThan(top * 1.2);
    run(k, go, base, 3);
    expect(k.speed).toBeLessThan(top * 1.05);
  });
  it('braking then reversing', () => {
    const k = newKart({ x: 0, y: 0, z: 0 }, 0);
    run(k, { ...NO_INPUT, brake: 1 }, base, 3);
    expect(k.speed).toBeLessThan(0);
    expect(k.speed).toBeGreaterThan(-topSpeedFor(base) * 0.4);
  });
  it('heavier kart pushes lighter one further', () => {
    const a = newKart({ x: 0, y: 0, z: 0 }, 0), b = newKart({ x: 0, y: 0, z: 20 }, Math.PI);
    a.speed = 500; b.speed = 500;
    a.vel = { x: 0, y: 0, z: 500 }; b.vel = { x: 0, y: 0, z: -500 };
    collideKarts(a, 5, b, 1);
    const da = Math.abs(a.pos.z - 0), db = Math.abs(b.pos.z - 20);
    expect(db).toBeGreaterThan(da);
    expect(Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z)).toBeGreaterThanOrEqual(35.9);
  });
});
