import { describe, it, expect } from 'vitest';
import { TrackPath } from '../src/sim/trackPath';
import { circleDef, baseDef } from './helpers/tracks';
import type { Vec3 } from '../src/sim/trackDef';

describe('TrackPath', () => {
  const path = new TrackPath(circleDef(1000, 300));

  it('length ≈ 2π·1000 ±1%', () => {
    expect(path.length).toBeGreaterThan(2 * Math.PI * 1000 * 0.99);
    expect(path.length).toBeLessThan(2 * Math.PI * 1000 * 1.01);
  });
  it('pointAt(0) equals pointAt(1)', () => {
    const a = path.pointAt(0), b = path.pointAt(1);
    expect(a.x).toBeCloseTo(b.x, 3); expect(a.z).toBeCloseTo(b.z, 3);
  });
  it('project of centre point gives lateral 0', () => {
    const p = path.pointAt(0.3);
    const r = path.project(p);
    expect(r.t).toBeCloseTo(0.3, 2);
    expect(Math.abs(r.lateral)).toBeLessThan(2);
    expect(r.onRoad).toBe(true);
    expect(r.surface).toBe('road');
  });
  it('project 100cm outward gives lateral of magnitude 100 and onRoad', () => {
    const p = path.pointAt(0.1);
    const len = Math.hypot(p.x, p.z);
    const out = { x: p.x / len * (len + 100), y: 0, z: p.z / len * (len + 100) };
    const r = path.project(out);
    expect(Math.abs(Math.abs(r.lateral) - 100)).toBeLessThan(3);
    expect(r.onRoad).toBe(true);
  });
  it('lateral sign follows the right-hand vector', () => {
    const p = path.pointAt(0.2), tg = path.tangentAt(0.2);
    const right = { x: -tg.z, y: 0, z: tg.x };
    const r = path.project({ x: p.x + right.x * 50, y: 0, z: p.z + right.z * 50 });
    expect(r.lateral).toBeGreaterThan(45);
  });
  it('200cm outward is off road (grass)', () => {
    const p = path.pointAt(0.1);
    const len = Math.hypot(p.x, p.z);
    const r = path.project({ x: p.x / len * (len + 200), y: 0, z: p.z / len * (len + 200) });
    expect(r.onRoad).toBe(false);
    expect(r.surface).toBe('grass');
  });
  it('zone surface reported', () => {
    const def = circleDef(1000, 300);
    def.zones = [{ from: 0.2, to: 0.3, surface: 'mud' }];
    const p2 = new TrackPath(def);
    expect(p2.project(p2.pointAt(0.25)).surface).toBe('mud');
    expect(p2.project(p2.pointAt(0.35)).surface).toBe('road');
  });
  it('zone wrapping past 1 works', () => {
    const def = circleDef(1000, 300);
    def.zones = [{ from: 0.95, to: 0.05, surface: 'water' }];
    const p2 = new TrackPath(def);
    expect(p2.project(p2.pointAt(0.01)).surface).toBe('water');
    expect(p2.project(p2.pointAt(0.97)).surface).toBe('water');
  });
  it('stacked spiral picks the level nearest in height', () => {
    // a figure that goes round twice: lower loop y=0, upper loop y=200, joined by ramps
    const pts: Vec3[] = [];
    const n = 32;
    for (let i = 0; i < n * 2; i++) {
      const a = (i / n) * Math.PI * 2;
      const y = i < n ? Math.min(200, Math.max(0, (i - n * 0.75) / (n * 0.25) * 200)) : Math.max(0, 200 - Math.max(0, (i - n * 1.75) / (n * 0.25) * 200));
      pts.push({ x: Math.cos(a) * 1000, y, z: Math.sin(a) * 1000 });
    }
    const sp = new TrackPath(baseDef(pts, 300));
    // a = 0.25 turn: lower loop at t≈0.125 (y=0), upper loop at t≈0.625 (y=200)
    const r = sp.project({ x: 0, y: 195, z: 1000 });
    expect(r.t).toBeGreaterThan(0.5);
    expect(r.groundY).toBeGreaterThan(150);
    const r2 = sp.project({ x: 0, y: 5, z: 1000 });
    expect(r2.t).toBeLessThan(0.5);
  });
  it('hint keeps projection local', () => {
    const r = path.project(path.pointAt(0.5), 0.49);
    expect(r.t).toBeCloseTo(0.5, 2);
  });
  it('startGrid slots are behind t=0 and do not overlap', () => {
    const slots = [0, 1, 2, 3, 4, 5].map((i) => path.startGrid(i));
    for (const s of slots) {
      const r = path.project(s.pos);
      expect(r.t).toBeGreaterThan(0.9);
      expect(r.onRoad).toBe(true);
    }
    for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
      const d = Math.hypot(slots[i].pos.x - slots[j].pos.x, slots[i].pos.z - slots[j].pos.z);
      expect(d).toBeGreaterThan(50);
    }
    // facing along the track: forward = (sin h, cos h)
    const tg = path.tangentAt(0);
    const h = slots[0].heading;
    expect(Math.sin(h) * tg.x + Math.cos(h) * tg.z).toBeGreaterThan(0.95);
  });
  it('shortcut counts as road with its surface', () => {
    const def = circleDef(1000, 300);
    def.shortcuts = [{ path: [{ x: 1000, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1000 }], width: 200, surface: 'mud' }];
    const p2 = new TrackPath(def);
    const r = p2.project({ x: 300, y: 0, z: 10 });
    expect(r.onRoad).toBe(true);
    expect(r.surface).toBe('mud');
  });
});

describe('embankments', () => {
  // a straight-ish loop with a 200 cm hill on one side
  const pts: Vec3[] = [];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    pts.push({ x: Math.cos(a) * 3000, y: Math.max(0, Math.sin(a)) * 200, z: Math.sin(a) * 3000 });
  }
  const top = { x: 0, z: 3000 }; // y = 200 here, road runs along x
  it('without embank the ground beside a raised road is flat field', () => {
    const p = new TrackPath(baseDef(pts, 300));
    expect(p.project({ x: top.x, y: 0, z: top.z + 450 }).groundY).toBe(0);
  });
  it('with embank the ground slopes down from the road edge to the field', () => {
    const p = new TrackPath({ ...baseDef(pts, 300), embank: true });
    const near = p.project({ x: top.x, y: 0, z: top.z + 450 }).groundY;
    expect(near).toBeGreaterThan(20);
    expect(near).toBeLessThan(200);
    expect(p.project({ x: top.x, y: 0, z: top.z + 3000 }).groundY).toBe(0);
    // inside, towards the middle of the loop, too
    expect(p.project({ x: top.x, y: 0, z: top.z - 450 }).groundY).toBeGreaterThan(20);
  });
  it('railings switch embankments off (bridges stay bridges)', () => {
    const p = new TrackPath({ ...baseDef(pts, 300), embank: true, walls: [{ from: 0, to: 0.999 }] });
    expect(p.project({ x: top.x, y: 0, z: top.z + 450 }).groundY).toBe(0);
  });
});
