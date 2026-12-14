import * as THREE from 'three';
import type { CartKind } from '../../data/chickens';
import { vertexClay } from '../clay';
import { capsule, cyl, lathe, merge, part, rbox, sphere, torus, cone } from '../geo';

export type CartRig = { group: THREE.Group; wheels: THREE.Object3D[]; wheelRadius: number; seatY: number };

const TYRE = 0x2b2b2b;

function wheelGeo(r: number, kind: 'cap' | 'tyre', hub: number): THREE.BufferGeometry {
  const parts = kind === 'cap'
    ? [part(cyl(r, r, 3, 18), hub, { r: [0, 0, Math.PI / 2] }, 0.15), part(torus(r - 0.6, 0.9, 6, 18), 0xe8e8e8, { r: [0, Math.PI / 2, 0], p: [1.6, 0, 0] })]
    : [part(torus(r * 0.7, r * 0.33, 8, 18), TYRE, { r: [0, Math.PI / 2, 0] }, 0.2), part(cyl(r * 0.45, r * 0.45, 3.2, 12), hub, { r: [0, 0, Math.PI / 2] })];
  return merge(parts);
}

function bodyGeo(kind: CartKind, col: number, accent: number): { geo: THREE.BufferGeometry; seatY: number; wheels: { x: number; z: number; r: number; type: 'cap' | 'tyre'; hub: number }[] } {
  const P: THREE.BufferGeometry[] = [];
  let seatY = 10;
  let wheels: { x: number; z: number; r: number; type: 'cap' | 'tyre'; hub: number }[] = [];
  const four = (r: number, fx: number, fz: number, bz: number, type: 'cap' | 'tyre', hub: number) => [
    { x: -fx, z: fz, r, type, hub }, { x: fx, z: fz, r, type, hub }, { x: -fx, z: bz, r, type, hub }, { x: fx, z: bz, r, type, hub }];
  switch (kind) {
    case 'wheelbarrow': {
      // rusty steel tray, tipped forward, handles at the back
      P.push(part(lathe([[2, 0], [14, 1], [17, 9], [17.5, 10], [16, 10]], 20), col, { p: [0, 6, 0], s: [1, 1, 1.25] }, 0.6));
      for (let i = 0; i < 6; i++) P.push(part(sphere(2.5, 8, 6), 0xa0522d, { p: [Math.sin(i * 2.1) * 12, 9 + (i % 2), Math.cos(i * 1.3) * 14], s: [1.4, 0.3, 1] }));
      for (const sx of [-1, 1]) P.push(part(capsule(1.4, 26), 0x8b5a2b, { p: [sx * 9, 9, -16], r: [Math.PI / 2 - 0.2, 0, 0] }, 0.2));
      for (const sx of [-1, 1]) P.push(part(capsule(1.8, 5), 0x333333, { p: [sx * 9, 11, -30], r: [Math.PI / 2, 0, 0] }));
      wheels = [{ x: 0, z: 17, r: 7, type: 'tyre', hub: 0xd63a2a }, { x: -13, z: -10, r: 5, type: 'cap', hub: 0xd63a2a }, { x: 13, z: -10, r: 5, type: 'cap', hub: 0xd63a2a }];
      seatY = 9;
      break;
    }
    case 'soapbox': {
      P.push(part(rbox(24, 9, 36, 3), col, { p: [0, 9, 0] }, 0.5));
      P.push(part(rbox(18, 3, 10, 1.5), 0xf2f2f2, { p: [0, 14, 13] }));
      // tractor seat: a dished metal pan on a spring
      P.push(part(lathe([[0, 0], [9, 1], [11, 4], [11.5, 6]], 18), accent, { p: [0, 13, -4], s: [1, 1, 1.1] }, 0.3));
      P.push(part(rbox(18, 12, 3, 2), accent, { p: [0, 21, -15], r: [0.2, 0, 0] }, 0.3));
      for (let i = 0; i < 5; i++) P.push(part(sphere(1, 6, 4), 0x0f3a26, { p: [-6 + i * 3, 21, -13.4] }));
      P.push(part(cyl(1.2, 1.2, 10, 8), 0x333333, { p: [8, 18, 14] }));
      P.push(part(sphere(2, 8, 6), 0x333333, { p: [8, 23, 14] }));
      wheels = [...four(6, 14, 13, 0, 'tyre', 0xf2c84b).slice(0, 2), { x: -15, z: -12, r: 8, type: 'tyre', hub: 0xf2c84b }, { x: 15, z: -12, r: 8, type: 'tyre', hub: 0xf2c84b }];
      seatY = 14;
      break;
    }
    case 'seedTin': {
      P.push(part(cyl(14, 14, 16, 22, false), col, { p: [0, 14, 0], s: [1, 1, 1.25] }, 0.4));
      P.push(part(cyl(14.3, 14.3, 5, 22), accent, { p: [0, 14, 0], s: [1, 1, 1.25] }, 0.2));
      P.push(part(torus(13.6, 1.3, 6, 22), 0xc9ced3, { p: [0, 22, 0], r: [Math.PI / 2, 0, 0], s: [1, 1.25, 1] }));
      for (let i = 0; i < 5; i++) P.push(part(sphere(1.6, 6, 4), 0xe2b04a, { p: [-6 + i * 3, 14 + (i % 2) * 2, 17.6], s: [1, 1.4, 0.4] }));
      wheels = four(5, 15, 13, -13, 'cap', 0xd63a2a);
      seatY = 12;
      break;
    }
    case 'eggCrate': {
      P.push(part(rbox(26, 8, 36, 2.5), col, { p: [0, 9, 0] }, 0.4));
      for (let x = -1; x <= 1; x += 2) for (let z = -2; z <= 2; z++) P.push(part(sphere(3.4, 10, 8), col, { p: [x * 8, 13, z * 6.5], s: [1, 0.9, 1] }, 0.3));
      P.push(part(rbox(4, 5, 34, 1.5), 0xb38b52, { p: [-12, 14, 0] }));
      P.push(part(rbox(4, 5, 34, 1.5), 0xb38b52, { p: [12, 14, 0] }));
      wheels = four(5.5, 15, 13, -13, 'cap', 0x3d7bbf);
      seatY = 12;
      break;
    }
    case 'wateringCan': {
      P.push(part(cyl(13, 14, 18, 22), col, { p: [0, 14, -2], s: [1, 1, 1.2] }, 0.4));
      P.push(part(torus(12.5, 1.3, 6, 22), 0x2f7a46, { p: [0, 23, -2], r: [Math.PI / 2, 0, 0], s: [1, 1.2, 1] }));
      P.push(part(cyl(1.8, 3, 28, 10), col, { p: [0, 22, 20], r: [1.0, 0, 0] }, 0.2));
      P.push(part(cyl(4.5, 2, 3, 12), col, { p: [0, 31, 32], r: [1.0, 0, 0] }));
      P.push(part(torus(8, 1.4, 6, 14, Math.PI), col, { p: [0, 26, -18], r: [0, Math.PI / 2, 0] }));
      wheels = four(5, 15, 12, -14, 'cap', 0xf2f2f2);
      seatY = 12;
      break;
    }
    case 'milkChurn': {
      P.push(part(lathe([[9, -16], [13, -13], [13.5, 8], [9, 14], [6, 18], [7, 20]], 20), col, { p: [0, 14, 0], r: [Math.PI / 2, 0, 0] }, 0.3));
      P.push(part(torus(13.6, 1.1, 6, 20), 0x9aa5ad, { p: [0, 14, -6] }));
      P.push(part(cyl(14, 14, 4, 20, true), col, { p: [0, 22, -2], s: [0.9, 0.5, 1.2] }));
      P.push(part(cyl(4.5, 4.5, 1, 16), accent, { p: [14, 15, 0], r: [0, 0, Math.PI / 2] }));
      P.push(part(cyl(4.5, 4.5, 1, 16), accent, { p: [-14, 15, 0], r: [0, 0, Math.PI / 2] }));
      P.push(part(cone(2.2, 6, 6), accent, { p: [14.5, 10, 0], r: [0, 0, Math.PI] }));
      wheels = four(5.5, 15, 13, -13, 'cap', 0x2b59c3);
      seatY = 16;
      break;
    }
  }
  return { geo: merge(P), seatY, wheels };
}

const cache = new Map<string, ReturnType<typeof bodyGeo>>();
const wheelCache = new Map<string, THREE.BufferGeometry>();

/** Build a cart facing +z; ground at y=0. */
export function makeCart(kind: CartKind, color: number, accent: number): CartRig {
  const key = `${kind}|${color}|${accent}`;
  let b = cache.get(key);
  if (!b) { b = bodyGeo(kind, color, accent); cache.set(key, b); }
  const mat = vertexClay();
  const group = new THREE.Group();
  const body = new THREE.Mesh(b.geo, mat);
  body.castShadow = true;
  group.add(body);
  const wheels: THREE.Object3D[] = [];
  for (const w of b.wheels) {
    const wk = `${w.r}|${w.type}|${w.hub}`;
    let wg = wheelCache.get(wk);
    if (!wg) { wg = wheelGeo(w.r, w.type, w.hub); wheelCache.set(wk, wg); }
    const m = new THREE.Mesh(wg, mat);
    m.position.set(w.x, w.r, w.z);
    m.castShadow = true;
    group.add(m);
    wheels.push(m);
  }
  return { group, wheels, wheelRadius: b.wheels[0]?.r ?? 5, seatY: b.seatY };
}
