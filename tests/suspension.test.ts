import { describe, it, expect } from 'vitest';
import { Suspension } from '../src/render/suspension';

const DT = 1 / 60;
function hold(s: Suspension, lon: number, lat: number, secs: number) { for (let i = 0; i < secs * 60; i++) s.step(lon, lat, 0, DT); }

describe('suspension', () => {
  it('braking dips the nose', () => { const s = new Suspension(); hold(s, -1000, 0, 0.3); expect(s.pitch).toBeGreaterThan(0.03); });
  it('accelerating squats the back', () => { const s = new Suspension(); hold(s, 800, 0, 0.3); expect(s.pitch).toBeLessThan(-0.02); });
  it('cornering rolls outward', () => {
    const s = new Suspension(); hold(s, 0, 1200, 0.3); // accelerating to the right = turning right
    expect(s.roll).toBeLessThan(-0.03);
  });
  it('landing bounces then settles', () => {
    const s = new Suspension();
    s.step(0, 0, -500, DT);
    let flips = 0, last = Math.sign(s.heave), minH = s.heave;
    for (let i = 0; i < 90; i++) {
      s.step(0, 0, 0, DT);
      minH = Math.min(minH, s.heave);
      const sg = Math.sign(s.heave);
      if (sg !== 0 && last !== 0 && sg !== last) flips++;
      if (sg !== 0) last = sg;
    }
    expect(minH).toBeLessThan(-1);
    expect(flips).toBeGreaterThanOrEqual(1);
    expect(Math.abs(s.heave)).toBeLessThan(0.05);
  });
  it('all values stay bounded', () => {
    const s = new Suspension();
    for (let i = 0; i < 120; i++) s.step(i % 2 ? 1e6 : -1e6, i % 3 ? 1e6 : -1e6, i % 10 === 0 ? -1e5 : 0, DT);
    expect(Math.abs(s.pitch)).toBeLessThanOrEqual(0.15);
    expect(Math.abs(s.roll)).toBeLessThanOrEqual(0.15);
    expect(Math.abs(s.heave)).toBeLessThanOrEqual(8);
  });
});
