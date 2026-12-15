import { describe, it, expect } from 'vitest';
import { TRACKS } from '../src/sim/tracks';
import { TrackPath } from '../src/sim/trackPath';

const SCALE_PROPS = new Set(['fencePost', 'bucket', 'boot', 'padlock', 'gate', 'wateringCan', 'shovel', 'pitchfork']);

describe('tracks', () => {
  it('three tracks in order', () => {
    expect(TRACKS.map((t) => t.id)).toEqual(['garden', 'barnyard', 'coop']);
  });
  for (const def of TRACKS) {
    describe(def.id, () => {
      const path = new TrackPath(def);
      it('closed loop and length in range', () => {
        const a = path.pointAt(0), b = path.pointAt(0.9999);
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(10);
        expect(path.length).toBeGreaterThan(18000);
        expect(path.length).toBeLessThan(def.id === 'barnyard' ? 45000 : 32000);
      });
      it('start grid on road', () => {
        for (let i = 0; i < 6; i++) expect(path.project(path.startGrid(i).pos).onRoad).toBe(true);
      });
      it('road width at least 220', () => {
        for (let t = 0; t < 1; t += 0.01) expect(path.widthAt(t)).toBeGreaterThanOrEqual(220);
      });
      it('all worms, boxes, eggs, grasshopper spawns project onto road', () => {
        const on = (t: number, lat: number) => {
          const c = path.pointAt(t), tg = path.tangentAt(t);
          const p = { x: c.x - tg.z * lat, y: c.y, z: c.z + tg.x * lat };
          return path.project(p).onRoad;
        };
        for (const w of def.worms) expect(on(w.t, w.lateral), `worm ${w.t}`).toBe(true);
        for (const g of def.grasshoppers) expect(on(g.t, g.lateral), `hopper ${g.t}`).toBe(true);
        for (const e of def.eggClutches) expect(on(e.t, e.lateral), `eggs ${e.t}`).toBe(true);
        for (const t of def.seedBoxRows) expect(on(t, 0)).toBe(true);
        expect(def.worms.length).toBeGreaterThanOrEqual(6);
        expect(def.seedBoxRows.length).toBeGreaterThanOrEqual(2);
        expect(def.eggClutches.length).toBeGreaterThanOrEqual(2);
      });
      it('no solid prop blocks the road', () => {
        for (const p of def.props) {
          if (!p.solidRadius) continue;
          const pr = path.project({ x: p.x, y: p.y ?? 0, z: p.z });
          const half = pr.width / 2;
          if (Math.abs(pr.lateral) - p.solidRadius >= half) continue; // off the road entirely
          expect(Math.abs(pr.lateral), `${p.kind} covers centreline`).toBeGreaterThan(p.solidRadius);
          const gap = Math.max(half - (pr.lateral + p.solidRadius), (pr.lateral - p.solidRadius) + half);
          expect(gap, `${p.kind} leaves too little room`).toBeGreaterThanOrEqual(120);
        }
      });
      it('shortcut joins the main road at both ends', () => {
        for (const sc of def.shortcuts) {
          for (const end of [sc.path[0], sc.path[sc.path.length - 1]]) {
            const pr = path.project(end);
            expect(Math.abs(pr.lateral)).toBeLessThan(pr.width / 2);
          }
        }
      });
      it('has ≥ 4 scale props', () => {
        expect(def.props.filter((p) => SCALE_PROPS.has(p.kind)).length).toBeGreaterThanOrEqual(4);
      });
      it('no flat self-crossing (except stacked levels)', () => {
        const N = 400;
        const pts = Array.from({ length: N }, (_, i) => path.pointAt(i / N));
        for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
          const sep = Math.min(j - i, N - (j - i)) / N * path.length;
          if (sep < 1500) continue;
          const a = pts[i], b = pts[j];
          const d = Math.hypot(a.x - b.x, a.z - b.z);
          if (Math.abs(a.y - b.y) > 150) continue;
          expect(d, `t=${(i / N).toFixed(3)} vs ${(j / N).toFixed(3)}`).toBeGreaterThan(path.widthAt(i / N) + 150);
        }
      });
    });
  }
  it('barnyard has the mud shortcut, coop has railings and a climb', () => {
    const [, barn, coop] = TRACKS;
    expect(barn.shortcuts[0].surface).toBe('mud');
    expect(coop.walls.length).toBeGreaterThan(0);
    expect(Math.max(...coop.points.map((p) => p.y))).toBeGreaterThanOrEqual(350);
    expect(coop.eggClutches.reduce((a, c) => a + c.count, 0)).toBeGreaterThan(barn.eggClutches.reduce((a, c) => a + c.count, 0));
  });

  describe('barnyard rework', () => {
    const def = TRACKS[1];
    const path = new TrackPath(def);
    const m = def.marks!;
    it('is about a third longer than the old flat lap (31 300 cm)', () => {
      expect(path.length).toBeGreaterThan(31300 * 1.25);
    });
    it('climbs to the hayloft inside the barn, with railings from the ramp to the loft door', () => {
      expect(path.pointAt((m.loftLane + 0.003) % 1).y).toBeGreaterThan(290);
      for (const t of [m.rampStart, (m.rampStart + m.rampTop) / 2, m.loftLane, (m.loftLane + m.loftDoor) / 2]) expect(path.hasWall(t), `wall at ${t}`).toBe(true);
      expect(def.jumps.some((j) => Math.abs(j.t - m.loftDoor) < 0.01)).toBe(true);
    });
    it('a kart on the ground lane stays on the ground lane (and loft on the loft)', () => {
      for (const [a, b] of [[m.barnIn, m.rampStart], [m.loftLane, m.loftDoor]]) {
        for (let u = 0.1; u < 1; u += 0.2) {
          const t = a + (b - a) * u, c = path.pointAt(t);
          const pr = path.project({ x: c.x, y: c.y, z: c.z }, t);
          expect(Math.abs(pr.t - t)).toBeLessThan(0.002);
          // without a hint too
          expect(Math.abs(path.project({ x: c.x, y: c.y, z: c.z }).t - t)).toBeLessThan(0.002);
        }
      }
    });
    it('has hills and a big jump outside the barn', () => {
      expect(def.embank).toBe(true);
      let hills = 0;
      for (let i = 0; i < 400; i++) { const t = i / 400; if (path.pointAt(t).y > 100 && !path.hasWall(t)) hills++; }
      expect(hills).toBeGreaterThan(15);
      expect(def.jumps.some((j) => Math.abs(j.t - m.jump) < 0.01)).toBe(true);
    });
    it('the old flat-track bits are still here: pig pen shortcut, eggs, critters', () => {
      expect(def.shortcuts[0].surface).toBe('mud');
      expect(def.beetlePaths.length).toBeGreaterThanOrEqual(3);
      expect(def.grasshoppers.length).toBeGreaterThanOrEqual(3);
    });
  });
});
