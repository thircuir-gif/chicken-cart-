import { describe, it, expect } from 'vitest';
import { Loop } from '../src/core/loop';

function fakeClock() {
  let t = 0;
  return { now: () => t, advance: (s: number) => { t += s * 1000; } };
}

describe('loop', () => {
  it('loop runs 60 steps for 1s of fake time', () => {
    const c = fakeClock();
    let steps = 0;
    const loop = new Loop(() => steps++, () => {}, c.now);
    loop.tick();
    for (let i = 0; i < 60; i++) { c.advance(1 / 60); loop.tick(); }
    expect(Math.abs(steps - 60)).toBeLessThanOrEqual(1);
  });
  it('clamps long frames', () => {
    const c = fakeClock();
    let steps = 0;
    const loop = new Loop(() => steps++, () => {}, c.now);
    loop.tick();
    c.advance(10);
    loop.tick();
    expect(steps).toBeLessThanOrEqual(5);
  });
  it('paused loop does not step but still renders', () => {
    const c = fakeClock();
    let steps = 0, renders = 0;
    const loop = new Loop(() => steps++, () => renders++, c.now);
    loop.paused = true;
    loop.tick();
    c.advance(0.5);
    loop.tick();
    expect(steps).toBe(0);
    expect(renders).toBe(2);
  });
  it('passes dt of 1/60 to step', () => {
    const c = fakeClock();
    const dts: number[] = [];
    const loop = new Loop((dt) => dts.push(dt), () => {}, c.now);
    loop.tick(); c.advance(0.05); loop.tick();
    expect(dts.length).toBe(3);
    expect(dts[0]).toBeCloseTo(1 / 60);
  });
});
