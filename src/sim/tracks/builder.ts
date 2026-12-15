import type { PropKind, PropPlacement, Vec3 } from '../trackDef';
import type { TrackPath } from '../trackPath';

const STEP = 350;

/**
 * Lays out a closed track like a turtle: straights and arcs.
 * Left turns increase heading (forward = (sin h, cos h)). Closing error is
 * spread over the non-rigid points so the loop meets itself.
 */
export class TrackBuilder {
  private pts: { p: Vec3; rigid: boolean; s: number }[] = [];
  private x: number; private y: number; private z: number; private h: number;
  private s = 0;
  private rigid = false;
  readonly marks: Record<string, Vec3> = {};

  constructor(start: Vec3, heading: number) {
    this.x = start.x; this.y = start.y; this.z = start.z; this.h = heading;
    this.push();
  }

  private push(): void { this.pts.push({ p: { x: this.x, y: this.y, z: this.z }, rigid: this.rigid, s: this.s }); }

  mark(name: string): this { this.marks[name] = { x: this.x, y: this.y, z: this.z }; return this; }
  setRigid(r: boolean): this { this.rigid = r; return this; }

  straight(len: number, dy = 0): this {
    const n = Math.max(1, Math.round(len / STEP));
    for (let i = 0; i < n; i++) {
      this.x += Math.sin(this.h) * (len / n); this.z += Math.cos(this.h) * (len / n); this.y += dy / n;
      this.s += len / n;
      this.push();
    }
    return this;
  }

  /** Arc turning by `deg` degrees (positive = left) with the given radius. */
  arc(radius: number, deg: number, dy = 0): this {
    const total = (deg * Math.PI) / 180;
    const len = Math.abs(total) * radius;
    const n = Math.max(2, Math.round(len / STEP));
    for (let i = 0; i < n; i++) {
      const dh = total / n;
      const chord = 2 * radius * Math.sin(Math.abs(dh) / 2);
      const mid = this.h + dh / 2;
      this.x += Math.sin(mid) * chord; this.z += Math.cos(mid) * chord; this.y += dy / n;
      this.h += dh;
      this.s += len / n;
      this.push();
    }
    return this;
  }
  left(radius: number, deg: number, dy = 0): this { return this.arc(radius, Math.abs(deg), dy); }
  right(radius: number, deg: number, dy = 0): this { return this.arc(radius, -Math.abs(deg), dy); }

  /** Returns the control points (last point dropped: it coincides with the first). */
  close(): Vec3[] {
    const first = this.pts[0].p, last = this.pts[this.pts.length - 1].p;
    const ex = first.x - last.x, ey = first.y - last.y, ez = first.z - last.z;
    const flex = this.pts.map((q, i) => (i === 0 || q.rigid ? 0 : this.pts[i].s - this.pts[i - 1].s));
    const total = flex.reduce((a, b) => a + b, 0) || 1;
    let acc = 0;
    const out = this.pts.map((q, i) => {
      acc += flex[i];
      const f = acc / total;
      return { x: q.p.x + ex * f, y: q.p.y + ey * f, z: q.p.z + ez * f };
    });
    // shift marks the same way (nearest point's correction)
    for (const k of Object.keys(this.marks)) {
      const m = this.marks[k];
      let bi = 0, bd = Infinity;
      this.pts.forEach((q, i) => { const d = (q.p.x - m.x) ** 2 + (q.p.y - m.y) ** 2 + (q.p.z - m.z) ** 2; if (d < bd) { bd = d; bi = i; } });
      const dx = out[bi].x - this.pts[bi].p.x, dz = out[bi].z - this.pts[bi].p.z, dyy = out[bi].y - this.pts[bi].p.y;
      this.marks[k] = { x: m.x + dx, y: m.y + dyy, z: m.z + dz };
    }
    out.pop();
    return out;
  }
}

/** A prop placed beside/on the track at progress t and lateral offset, facing along the track. */
export function propAt(path: TrackPath, t: number, lateral: number, kind: PropKind, extra: Partial<PropPlacement> = {}): PropPlacement {
  const c = path.pointAt(t), tg = path.tangentAt(t);
  const x = c.x - tg.z * lateral, z = c.z + tg.x * lateral;
  // stand on whatever is there: the road, a bank or the field
  const y = path.project({ x, y: c.y, z }, t).groundY;
  return { kind, x, z, y, rot: Math.atan2(tg.x, tg.z), ...extra };
}

/** Deterministic scatter of decoration along a stretch, beyond the road edge on both sides. */
export function lineProps(path: TrackPath, from: number, to: number, every: number, kinds: PropKind[], opts: { minOff?: number; maxOff?: number; sides?: -1 | 1 | 0; scale?: [number, number]; solid?: number; seed?: number } = {}): PropPlacement[] {
  const out: PropPlacement[] = [];
  let seed = opts.seed ?? 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const span = ((to - from + 1) % 1) || 1;
  const n = Math.max(1, Math.floor((span * path.length) / every));
  for (let i = 0; i < n; i++) {
    const t = (from + (span * (i + rnd() * 0.6)) / n) % 1;
    const w = path.widthAt(t) / 2;
    const sides = opts.sides === undefined || opts.sides === 0 ? [-1, 1] : [opts.sides];
    for (const sd of sides) {
      const off = w + (opts.minOff ?? 60) + rnd() * ((opts.maxOff ?? 250) - (opts.minOff ?? 60));
      const [s0, s1] = opts.scale ?? [0.8, 1.25];
      const scale = s0 + rnd() * (s1 - s0);
      const kind = kinds[Math.floor(rnd() * kinds.length)];
      // keep clear of every part of the road, not just the stretch we are decorating
      const c = path.pointAt(t), tg = path.tangentAt(t);
      const pr = path.project({ x: c.x - tg.z * sd * off, y: 0, z: c.z + tg.x * sd * off });
      if (Math.abs(pr.lateral) < pr.width / 2 + (opts.minOff ?? 60) * 0.9) continue;
      out.push(propAt(path, t, sd * off, kind, { scale, rot: rnd() * Math.PI * 2, ...(opts.solid ? { solidRadius: opts.solid * scale } : {}) }));
    }
  }
  return out;
}
