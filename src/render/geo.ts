import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clayify } from './clay';
import { famId, type Fam } from './materials';

export type Xf = { p?: [number, number, number]; r?: [number, number, number]; s?: number | [number, number, number]; f?: Fam };

let seedCounter = 1;

/** Colour a geometry (vertex colours), optionally lumpify it, and move it into place. */
export function part(geo: THREE.BufferGeometry, color: number, xf: Xf = {}, lump = 0): THREE.BufferGeometry {
  let g = geo.index ? geo : geo;
  if (lump > 0) clayify(g, lump, seedCounter++);
  const m = new THREE.Matrix4();
  const s = xf.s === undefined ? [1, 1, 1] : typeof xf.s === 'number' ? [xf.s, xf.s, xf.s] : xf.s;
  m.compose(new THREE.Vector3(...(xf.p ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(xf.r ?? [0, 0, 0]), 'YXZ')), new THREE.Vector3(...(s as [number, number, number])));
  g.applyMatrix4(m);
  if (g.index) g = g.toNonIndexed();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  const col = new THREE.Color(color);
  const arr = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < arr.length; i += 3) { arr[i] = col.r; arr[i + 1] = col.g; arr[i + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  g.setAttribute('fam', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(famId(xf.f ?? 'clay')), 1));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color', 'fam'].includes(k)) g.deleteAttribute(k);
  return g;
}

export function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts, false)!;
  g.computeBoundingSphere();
  return g;
}

export const sphere = (r: number, ws = 16, hs = 12) => new THREE.SphereGeometry(r, ws >= 18 ? ws : Math.max(10, Math.round(ws * 2.2)), hs >= 14 ? hs : Math.max(8, Math.round(hs * 2.2)));
export const cyl = (rt: number, rb: number, h: number, seg = 36, open = false) => new THREE.CylinderGeometry(rt, rb, h, Math.max(seg, 24), 4, open);
export const cone = (r: number, h: number, seg = 32) => new THREE.ConeGeometry(r, h, Math.max(seg, 24), 4);
export const capsule = (r: number, len: number, seg = 24) => new THREE.CapsuleGeometry(r, len, 8, Math.max(seg, 20));
export const torus = (r: number, tube: number, rs = 16, ts = 44, arc = Math.PI * 2) => new THREE.TorusGeometry(r, tube, Math.max(rs, 14), Math.max(ts, 36), arc);

/** Box with rounded edges (clay never has sharp corners). */
export function rbox(w: number, h: number, d: number, r: number, seg = 5): THREE.BufferGeometry {
  r = Math.min(r, w / 2, h / 2, d / 2);
  const g = new THREE.BoxGeometry(w, h, d, seg * 2, seg * 2, seg * 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const nor = g.attributes.normal as THREE.BufferAttribute;
  const inner = new THREE.Vector3(w / 2 - r, h / 2 - r, d / 2 - r);
  const v = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    c.set(Math.max(-inner.x, Math.min(inner.x, v.x)), Math.max(-inner.y, Math.min(inner.y, v.y)), Math.max(-inner.z, Math.min(inner.z, v.z)));
    n.copy(v).sub(c);
    if (n.lengthSq() < 1e-9) continue;
    n.normalize();
    v.copy(c).addScaledVector(n, r);
    pos.setXYZ(i, v.x, v.y, v.z);
    nor.setXYZ(i, n.x, n.y, n.z);
  }
  return g;
}

/** A lathe from (radius, height) pairs, e.g. pots, buckets, eggs. */
export function lathe(profile: [number, number][], seg = 40): THREE.BufferGeometry {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), Math.max(seg, 32));
}

/** Egg shape of total height h. */
export function eggGeo(h: number, seg = 36): THREE.BufferGeometry {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI;
    const y = -Math.cos(a) * h / 2;
    const r = Math.sin(a) * h * 0.37 * (1 - 0.18 * (y / (h / 2)));
    pts.push([Math.max(0.01, r), y + h / 2]);
  }
  return lathe(pts, seg);
}
