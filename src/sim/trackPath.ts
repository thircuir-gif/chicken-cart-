import type { Surface, TrackDef, Vec3 } from './trackDef';
import { inRange } from './trackDef';

const SAMPLE = 50; // cm between samples
const SHOULDER = 40; // ground keeps road height this far past the edge
const EMBANK = 1100; // on hilly tracks the bank reaches the field over this distance

export type Projection = { t: number; lateral: number; onRoad: boolean; surface: Surface; groundY: number; width: number; shortcut: boolean };

function cr(p0: number, p1: number, p2: number, p3: number, u: number): number {
  const u2 = u * u, u3 = u2 * u;
  return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
}

type Poly = { xs: number[]; ys: number[]; zs: number[]; width: number; surface: Surface };

/** Centerline maths for a closed track: sampling, progress, lateral offset, surfaces. */
export class TrackPath {
  readonly length: number;
  readonly n: number;
  readonly xs: Float64Array; readonly ys: Float64Array; readonly zs: Float64Array;
  readonly tx: Float64Array; readonly tz: Float64Array; readonly ty: Float64Array;
  readonly ws: Float64Array; readonly s: Float64Array;
  private shortcuts: Poly[];

  constructor(readonly def: TrackDef) {
    const pts = def.points, m = pts.length;
    const widths = Array.isArray(def.width) ? def.width : pts.map(() => def.width as number);
    const X: number[] = [], Y: number[] = [], Z: number[] = [], W: number[] = [];
    for (let i = 0; i < m; i++) {
      const p0 = pts[(i - 1 + m) % m], p1 = pts[i], p2 = pts[(i + 1) % m], p3 = pts[(i + 2) % m];
      const seg = Math.hypot(p2.x - p1.x, p2.y - p1.y, p2.z - p1.z);
      const k = Math.max(2, Math.ceil(seg / SAMPLE));
      const w1 = widths[i], w2 = widths[(i + 1) % m];
      for (let j = 0; j < k; j++) {
        const u = j / k;
        X.push(cr(p0.x, p1.x, p2.x, p3.x, u));
        Y.push(cr(p0.y, p1.y, p2.y, p3.y, u));
        Z.push(cr(p0.z, p1.z, p2.z, p3.z, u));
        W.push(w1 + (w2 - w1) * u);
      }
    }
    const n = X.length;
    this.n = n;
    this.xs = Float64Array.from(X); this.ys = Float64Array.from(Y); this.zs = Float64Array.from(Z); this.ws = Float64Array.from(W);
    this.s = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      this.s[i + 1] = this.s[i] + Math.hypot(X[j] - X[i], Y[j] - Y[i], Z[j] - Z[i]);
    }
    this.length = this.s[n];
    this.tx = new Float64Array(n); this.ty = new Float64Array(n); this.tz = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const a = (i - 1 + n) % n, b = (i + 1) % n;
      const dx = X[b] - X[a], dy = Y[b] - Y[a], dz = Z[b] - Z[a];
      const l = Math.hypot(dx, dz) || 1;
      this.tx[i] = dx / l; this.tz[i] = dz / l; this.ty[i] = dy / l;
    }
    this.shortcuts = def.shortcuts.map((sc) => {
      const xs: number[] = [], ys: number[] = [], zs: number[] = [];
      for (let i = 0; i < sc.path.length - 1; i++) {
        const a = sc.path[i], b = sc.path[i + 1];
        const k = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / SAMPLE));
        for (let j = 0; j < k; j++) { const u = j / k; xs.push(a.x + (b.x - a.x) * u); ys.push(a.y + (b.y - a.y) * u); zs.push(a.z + (b.z - a.z) * u); }
      }
      const last = sc.path[sc.path.length - 1];
      xs.push(last.x); ys.push(last.y); zs.push(last.z);
      return { xs, ys, zs, width: sc.width, surface: sc.surface };
    });
  }

  private indexAt(t: number): { i: number; u: number } {
    const tt = ((t % 1) + 1) % 1;
    const target = tt * this.length;
    let lo = 0, hi = this.n;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (this.s[mid] <= target) lo = mid; else hi = mid; }
    const segLen = this.s[lo + 1] - this.s[lo] || 1;
    return { i: lo, u: (target - this.s[lo]) / segLen };
  }

  pointAt(t: number): Vec3 {
    const { i, u } = this.indexAt(t);
    const j = (i + 1) % this.n;
    return { x: this.xs[i] + (this.xs[j] - this.xs[i]) * u, y: this.ys[i] + (this.ys[j] - this.ys[i]) * u, z: this.zs[i] + (this.zs[j] - this.zs[i]) * u };
  }

  /** Horizontal unit tangent (y holds slope). */
  tangentAt(t: number): Vec3 {
    const { i, u } = this.indexAt(t);
    const j = (i + 1) % this.n;
    const x = this.tx[i] + (this.tx[j] - this.tx[i]) * u, z = this.tz[i] + (this.tz[j] - this.tz[i]) * u;
    const l = Math.hypot(x, z) || 1;
    return { x: x / l, y: this.ty[i], z: z / l };
  }

  widthAt(t: number): number {
    const { i, u } = this.indexAt(t);
    return this.ws[i] + (this.ws[(i + 1) % this.n] - this.ws[i]) * u;
  }

  hasWall(t: number): boolean {
    return this.def.walls.some((w) => inRange(t, w.from, w.to));
  }

  surfaceAt(t: number): Surface {
    for (const z of this.def.zones) if (inRange(t, z.from, z.to)) return z.surface;
    return 'road';
  }

  private nearest(p: Vec3, from: number, count: number): { i: number; d: number } {
    let best = 0, bd = Infinity;
    for (let k = 0; k < count; k++) {
      const i = ((from + k) % this.n + this.n) % this.n;
      const dx = this.xs[i] - p.x, dy = this.ys[i] - p.y, dz = this.zs[i] - p.z;
      const d = dx * dx + dz * dz + dy * dy * 4;
      if (d < bd) { bd = d; best = i; }
    }
    return { i: best, d: Math.sqrt(bd) };
  }

  project(p: Vec3, hintT?: number): Projection {
    let hit: { i: number; d: number };
    if (hintT !== undefined) {
      const win = Math.max(20, Math.ceil(this.n * 0.05));
      const c = Math.floor((((hintT % 1) + 1) % 1) * this.n);
      hit = this.nearest(p, c - win, win * 2 + 1);
      if (hit.d > 600) hit = this.nearest(p, 0, this.n);
    } else {
      hit = this.nearest(p, 0, this.n);
    }
    // refine on the neighbouring segments in the horizontal plane
    const n = this.n;
    let bestT = 0, bestLat = 0, bestY = 0, bestD = Infinity, bestW = 0;
    for (const a of [(hit.i - 1 + n) % n, hit.i]) {
      const b = (a + 1) % n;
      const ex = this.xs[b] - this.xs[a], ez = this.zs[b] - this.zs[a];
      const l2 = ex * ex + ez * ez || 1;
      let u = ((p.x - this.xs[a]) * ex + (p.z - this.zs[a]) * ez) / l2;
      u = Math.max(0, Math.min(1, u));
      const cx = this.xs[a] + ex * u, cz = this.zs[a] + ez * u;
      const d = Math.hypot(p.x - cx, p.z - cz);
      if (d < bestD) {
        bestD = d;
        const sLen = this.s[a] + (this.s[a + 1] - this.s[a]) * u;
        bestT = (sLen / this.length) % 1;
        const tx = this.tx[a] + (this.tx[b] - this.tx[a]) * u, tz = this.tz[a] + (this.tz[b] - this.tz[a]) * u;
        const tl = Math.hypot(tx, tz) || 1;
        bestLat = (p.x - cx) * (-tz / tl) + (p.z - cz) * (tx / tl);
        bestY = this.ys[a] + (this.ys[b] - this.ys[a]) * u;
        bestW = this.ws[a] + (this.ws[b] - this.ws[a]) * u;
      }
    }
    const half = bestW / 2;
    const onMain = Math.abs(bestLat) <= half;
    if (onMain) return { t: bestT, lateral: bestLat, onRoad: true, surface: this.surfaceAt(bestT), groundY: bestY, width: bestW, shortcut: false };
    for (const sc of this.shortcuts) {
      for (let i = 0; i < sc.xs.length - 1; i++) {
        const ex = sc.xs[i + 1] - sc.xs[i], ez = sc.zs[i + 1] - sc.zs[i];
        const l2 = ex * ex + ez * ez || 1;
        const u = Math.max(0, Math.min(1, ((p.x - sc.xs[i]) * ex + (p.z - sc.zs[i]) * ez) / l2));
        const cx = sc.xs[i] + ex * u, cz = sc.zs[i] + ez * u, cy = sc.ys[i] + (sc.ys[i + 1] - sc.ys[i]) * u;
        if (Math.hypot(p.x - cx, p.z - cz) <= sc.width / 2 && Math.abs(p.y - cy) < 150) {
          return { t: bestT, lateral: bestLat, onRoad: true, surface: sc.surface, groundY: cy, width: bestW, shortcut: true };
        }
      }
    }
    const groundY = this.bankY(Math.abs(bestLat) - half, bestY, bestT);
    return { t: bestT, lateral: bestLat, onRoad: false, surface: 'grass', groundY, width: bestW, shortcut: false };
  }

  /** Ground height beside the road: road height on the shoulder, then (hilly tracks) a bank down to the field. */
  private bankY(excess: number, roadY: number, t: number): number {
    if (excess <= SHOULDER) return roadY;
    if (!this.def.embank || this.hasWall(t)) return 0;
    const u = Math.min(1, (excess - SHOULDER) / EMBANK);
    return roadY * 0.5 * (1 + Math.cos(Math.PI * u));
  }

  /** Six grid slots, two per row, behind the start line, facing forward. */
  startGrid(slot: number): { pos: Vec3; heading: number } {
    const row = Math.floor(slot / 2), side = slot % 2 === 0 ? -1 : 1;
    const back = 120 + row * 110;
    const t = 1 - back / this.length;
    const c = this.pointAt(t), tg = this.tangentAt(t);
    const lat = side * this.widthAt(t) * 0.22;
    const right = { x: -tg.z, z: tg.x };
    return { pos: { x: c.x + right.x * lat, y: c.y, z: c.z + right.z * lat }, heading: Math.atan2(tg.x, tg.z) };
  }
}
