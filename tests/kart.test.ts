import { describe, it, expect } from 'vitest';
import { newKart, stepKart, stepVertical, applyBoost, spinOut, collideKarts, topSpeedFor, massFor } from '../src/sim/kart';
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

describe('kart weight', () => {
  const light: Stats = { ...base, weight: 1 }, heavy: Stats = { ...base, weight: 5 };
  const at = (speed: number) => { const k = newKart({ x: 0, y: 0, z: 0 }, 0); k.speed = speed; k.vel = { x: 0, y: 0, z: speed }; return k; };
  const slip = (k: ReturnType<typeof newKart>) => {
    const v = Math.hypot(k.vel.x, k.vel.z);
    const c = (k.vel.x * Math.sin(k.heading) + k.vel.z * Math.cos(k.heading)) / Math.max(v, 1e-6);
    return Math.acos(Math.max(-1, Math.min(1, c)));
  };
  it('mass grows with the weight stat', () => {
    expect(massFor(light)).toBeCloseTo(0.95);
    expect(massFor(heavy)).toBeCloseTo(1.35);
  });
  it('heavier chicken builds speed more slowly', () => {
    const a = at(0), b = at(0);
    run(a, go, light, 1); run(b, go, heavy, 1);
    expect(a.speed).toBeGreaterThan(b.speed * 1.1);
  });
  it('heavier chicken coasts further', () => {
    const a = at(600), b = at(600);
    run(a, NO_INPUT, light, 1); run(b, NO_INPUT, heavy, 1);
    expect(b.speed).toBeGreaterThan(a.speed);
  });
  it('steering builds up instead of snapping', () => {
    const k = at(500);
    const h0 = k.heading;
    stepKart(k, { ...go, steer: 1 }, base, 'road', DT);
    const first = Math.abs(k.heading - h0);
    run(k, { ...go, steer: 1 }, base, 0.5);
    const h1 = k.heading;
    stepKart(k, { ...go, steer: 1 }, base, 'road', DT);
    const later = Math.abs(k.heading - h1);
    expect(first).toBeLessThan(later * 0.4);
  });
  it('heavy turns in slower than light', () => {
    const a = at(500), b = at(500);
    run(a, { ...go, steer: 1 }, light, 0.25); run(b, { ...go, steer: 1 }, heavy, 0.25);
    expect(Math.abs(a.heading)).toBeGreaterThan(Math.abs(b.heading) * 1.15);
  });
  it('fast corners slide wide', () => {
    const top = topSpeedFor(base);
    const fast = at(top), slow = at(top * 0.4);
    run(fast, { ...go, steer: 1 }, base, 1); run(slow, { ...NO_INPUT, throttle: 0.4, steer: 1 }, base, 1);
    expect(slip(fast)).toBeGreaterThan(slip(slow) * 2);
  });
  it('light kart is knocked at least 3x harder than heavy in a bump', () => {
    const a = newKart({ x: 0, y: 0, z: 0 }, 0), b = newKart({ x: 0, y: 0, z: 30 }, Math.PI);
    a.speed = 300; b.speed = 300;
    a.vel = { x: 0, y: 0, z: 300 }; b.vel = { x: 0, y: 0, z: -300 };
    collideKarts(a, 5, b, 1);
    const dva = Math.abs(a.vel.z - 300), dvb = Math.abs(b.vel.z + 300);
    expect(dvb).toBeGreaterThan(dva * 3);
  });
});

describe('crests', () => {
  const drive = (ground: (z: number) => number) => {
    const k = newKart({ x: 0, y: 0, z: -500 }, 0);
    k.speed = 900; k.vel = { x: 0, y: 0, z: 900 };
    let air = 0, peak = 0;
    for (let i = 0; i < 180; i++) {
      stepKart(k, go, { ...base, speed: 5 }, 'road', DT);
      const g = ground(k.pos.z);
      stepVertical(k, g, DT);
      if (k.airborne) air += DT;
      peak = Math.max(peak, k.pos.y - ground(k.pos.z));
    }
    return { air, peak };
  };
  it('cresting a climb at speed carries the kart up off the road', () => {
    // 25% climb for 600 cm, then flat
    const lip = (z: number) => z < 0 ? 0 : Math.min(z, 600) * 0.25;
    expect(drive(lip).peak).toBeGreaterThan(8);
  });
  it('a steady steep downhill does not make the kart flicker into the air', () => {
    // smooth entry (parabola over 400 cm), then a constant 25% descent
    const down = (z: number) => z < 0 ? 0 : z < 400 ? -(z * z) / 3200 : -50 - (z - 400) * 0.25;
    expect(drive(down).air).toBeLessThan(0.25);
  });
});
