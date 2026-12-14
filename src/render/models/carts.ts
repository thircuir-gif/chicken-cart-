import * as THREE from 'three';
import type { CartKind } from '../../data/chickens';
import { vertexClay } from '../clay';
import { capsule, cyl, lathe, merge, part, rbox, sphere, torus, cone } from '../geo';

export type CartRig = { group: THREE.Group; wheels: THREE.Object3D[]; wheelRadius: number; seatY: number };

const TYRE = 0x2a2826;
const STEEL = 0xa9b0b4;
const DARK = 0x3a3634;
const WOOD = 0x9a6a3c;
type WheelKind = 'cap' | 'tyre' | 'spoke';
type WheelSpec = { x: number; z: number; r: number; type: WheelKind; hub: number };
type G = THREE.BufferGeometry;

/** Wheel geometry around the x axis. */
function wheelGeo(r: number, kind: WheelKind, hub: number): G {
  const P: G[] = [];
  const side = { r: [0, 0, Math.PI / 2] as [number, number, number] };
  if (kind === 'tyre') {
    // fat rubber tyre with tread lugs, painted rim and hub nuts
    P.push(part(torus(r * 0.68, r * 0.32, 18, 48), TYRE, { r: [0, Math.PI / 2, 0], f: 'rubber' }, 0.08));
    const lugs = 22;
    for (let i = 0; i < lugs; i++) {
      const a = (i / lugs) * Math.PI * 2;
      P.push(part(rbox(r * 0.55, r * 0.16, r * 0.2, r * 0.05, 2), TYRE, { p: [(i % 2 ? 1 : -1) * r * 0.12, Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98], r: [-a, 0, 0], f: 'rubber' }));
    }
    P.push(part(cyl(r * 0.5, r * 0.5, r * 0.5, 36), hub, { ...side, f: 'paint' }));
    P.push(part(cyl(r * 0.2, r * 0.24, r * 0.62, 24), STEEL, { ...side, f: 'metal' }));
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; for (const sx of [-1, 1]) P.push(part(cyl(r * 0.05, r * 0.05, r * 0.08, 6), STEEL, { p: [sx * r * 0.29, Math.cos(a) * r * 0.32, Math.sin(a) * r * 0.32], ...side, f: 'metal' })); }
  } else if (kind === 'spoke') {
    // wooden cart wheel: iron rim, felloes, turned spokes, hub
    P.push(part(torus(r * 0.93, r * 0.08, 10, 56), DARK, { r: [0, Math.PI / 2, 0], f: 'rust' }));
    P.push(part(torus(r * 0.82, r * 0.09, 10, 56), WOOD, { r: [0, Math.PI / 2, 0], s: [1.6, 1, 1], f: 'wood' }));
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; P.push(part(cyl(r * 0.045, r * 0.065, r * 0.78, 10), WOOD, { p: [0, Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42], r: [a, 0, 0], f: 'wood' })); }
    P.push(part(lathe([[r * 0.12, -r * 0.24], [r * 0.2, -r * 0.18], [r * 0.2, r * 0.18], [r * 0.12, r * 0.24]], 32), hub, { r: [0, 0, Math.PI / 2], f: 'paint' }));
  } else {
    // pressed-steel cap wheel with a thin rubber band
    P.push(part(torus(r * 0.88, r * 0.14, 14, 48), TYRE, { r: [0, Math.PI / 2, 0], f: 'rubber' }));
    P.push(part(lathe([[0.01, r * 0.12], [r * 0.3, r * 0.11], [r * 0.55, r * 0.05], [r * 0.78, r * 0.06], [r * 0.8, -r * 0.08]], 40), hub, { r: [0, 0, -Math.PI / 2], f: 'paint' }));
    P.push(part(sphere(r * 0.16, 12, 8), STEEL, { p: [r * 0.13, 0, 0], s: [0.6, 1, 1], f: 'metal' }));
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; P.push(part(sphere(r * 0.1, 8, 6), DARK, { p: [r * 0.08, Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5], s: [0.4, 1, 1] })); }
  }
  return merge(P);
}

const rivetRing = (P: G[], n: number, rx: number, rz: number, y: number, col: number, size = 0.7) => {
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; P.push(part(sphere(size, 8, 6), col, { p: [Math.sin(a) * rx, y, Math.cos(a) * rz], f: 'metal' })); }
};

function bodyGeo(kind: CartKind, col: number, accent: number): { geo: G; seatY: number; wheels: WheelSpec[] } {
  const P: G[] = [];
  let seatY = 10;
  let wheels: WheelSpec[] = [];
  const four = (r: number, fx: number, fz: number, bz: number, type: WheelKind, hub: number): WheelSpec[] => [
    { x: -fx, z: fz, r, type, hub }, { x: fx, z: fz, r, type, hub }, { x: -fx, z: bz, r, type, hub }, { x: fx, z: bz, r, type, hub }];
  const axle = (x: number, z: number, y: number) => P.push(part(cyl(0.9, 0.9, x * 2, 12), DARK, { p: [0, y, z], r: [0, 0, Math.PI / 2], f: 'rust' }));
  switch (kind) {
    case 'wheelbarrow': {
      // steel tray: painted outside, rusty and dented inside, rolled lip, rivets
      P.push(part(lathe([[2, 0], [13, 0.6], [16, 8], [17.2, 10.2], [16.4, 10.6], [15.4, 8.6], [12.4, 1.6], [1, 1.4]], 48), col, { p: [0, 6, 0], s: [1, 1, 1.28], f: 'paint' }, 0.35));
      P.push(part(lathe([[1, 1.5], [12.2, 1.7], [15.2, 8.7], [15.6, 9.2]], 48), 0x8a4a22, { p: [0, 6.05, 0], s: [1, 1, 1.28], f: 'rust' }, 0.25));
      P.push(part(torus(16.9, 0.85, 10, 64), col, { p: [0, 16.4, 0], r: [Math.PI / 2, 0, 0], s: [1, 1.28, 1], f: 'paint' }));
      rivetRing(P, 18, 16.6, 21.2, 13, STEEL, 0.35);
      // wooden handles with grip ends, iron legs and braces
      for (const sx of [-1, 1]) {
        P.push(part(rbox(2.6, 2.6, 46, 1, 3), WOOD, { p: [sx * 9.5, 8, -12], r: [-0.18, sx * 0.08, 0], f: 'wood' }));
        P.push(part(capsule(1.45, 4.5, 16), 0x3a2a22, { p: [sx * 11.4, 12.3, -34], r: [Math.PI / 2 - 0.18, 0, 0], f: 'rubber' }));
        P.push(part(cyl(0.8, 0.8, 11, 10), DARK, { p: [sx * 10, 3.6, -12], r: [0.15, 0, 0], f: 'rust' }));
        P.push(part(rbox(3, 0.8, 3, 0.3), DARK, { p: [sx * 10, 0.3, -11], f: 'rust' }));
        P.push(part(cyl(0.6, 0.6, 22, 8), DARK, { p: [sx * 5, 6, 13], r: [Math.PI / 2 - 0.25, 0, sx * 0.25], f: 'rust' }));
      }
      // a few clumps of soil and a stray carrot in the tray
      for (let i = 0; i < 5; i++) P.push(part(sphere(2.2, 10, 8), 0x5b3a22, { p: [Math.sin(i * 2.1) * 10, 8.5 + (i % 2), Math.cos(i * 1.3) * 12], s: [1.4, 0.45, 1], f: 'soil' }, 0.3));
      P.push(part(cone(1.4, 9, 16), 0xe8761e, { p: [8, 9.5, -12], r: [1.4, 0.6, 0], f: 'veg' }));
      wheels = [{ x: 0, z: 18, r: 7, type: 'tyre', hub: accent }, { x: -13, z: -10, r: 5, type: 'cap', hub: accent }, { x: 13, z: -10, r: 5, type: 'cap', hub: accent }];
      P.push(part(rbox(1.4, 6, 8, 0.6), DARK, { p: [-4, 7, 18], f: 'rust' }), part(rbox(1.4, 6, 8, 0.6), DARK, { p: [4, 7, 18], f: 'rust' }));
      axle(13, -10, 5);
      seatY = 9;
      break;
    }
    case 'soapbox': {
      // plank body with gaps between boards, a painted number roundel, steering wheel and a tractor seat
      for (let i = 0; i < 5; i++) P.push(part(rbox(4.6, 2.4, 38, 0.8, 3), col, { p: [-9.6 + i * 4.8, 6.5, 0], f: 'paint' }, 0.1));
      for (const sx of [-1, 1]) P.push(part(rbox(1.8, 7, 38, 0.7, 3), col, { p: [sx * 12.4, 9.5, 0], f: 'paint' }, 0.1));
      P.push(part(rbox(24, 7, 2, 0.8, 3), col, { p: [0, 9.5, 19], f: 'paint' }));
      // rounded nose block with a painted number roundel
      P.push(part(sphere(12, 32, 20), col, { p: [0, 9.5, 19], s: [1.02, 0.42, 0.55], f: 'paint' }, 0.1));
      P.push(part(cyl(4.2, 4.2, 0.6, 40), 0xf4efe2, { p: [0, 11.6, 23.5], r: [Math.PI / 2 - 0.55, 0, 0], f: 'paint' }));
      P.push(part(torus(4.2, 0.4, 8, 40), DARK, { p: [0, 11.65, 23.6], r: [-0.55, 0, 0], f: 'metal' }));
      P.push(part(rbox(0.9, 4, 0.4, 0.2), DARK, { p: [0, 11.9, 23.9], r: [-0.55, 0, 0] }));
      for (const z of [-17, 0, 17]) for (const sx of [-1, 1]) P.push(part(sphere(0.5, 8, 6), STEEL, { p: [sx * 13.4, 11.5, z], f: 'metal' }));
      // steering column and wheel
      P.push(part(cyl(0.8, 0.8, 12, 10), DARK, { p: [0, 15, 11], r: [-0.7, 0, 0], f: 'metal' }));
      P.push(part(torus(4.6, 0.75, 10, 40), DARK, { p: [0, 19.5, 7.5], r: [-0.7 + Math.PI / 2, 0, 0], f: 'rubber' }));
      for (let i = 0; i < 3; i++) P.push(part(cyl(0.4, 0.4, 4.6, 6), STEEL, { p: [0, 19.5, 7.5], r: [-0.7 + Math.PI / 2, 0, (i / 3) * Math.PI * 2], f: 'metal' }));
      // tractor seat: pressed-steel pan with drain holes on a leaf spring
      P.push(part(lathe([[0.01, 0], [8.5, 0.6], [10.8, 4], [11.3, 6.2], [10.6, 6.4], [10, 4.2], [8, 1.2], [0.01, 0.8]], 44), accent, { p: [0, 12.5, -6], s: [1, 1, 1.05], f: 'paint' }, 0.15));
      for (let i = 0; i < 6; i++) P.push(part(cyl(0.9, 0.9, 0.4, 10), 0x1a1a1a, { p: [Math.cos(i) * 5, 13.15, -6 + Math.sin(i) * 5] }));
      P.push(part(rbox(3, 1, 14, 0.4), DARK, { p: [0, 10.5, -6], r: [0.12, 0, 0], f: 'metal' }));
      wheels = [...four(6, 14.5, 13, 0, 'tyre', 0xf2c84b).slice(0, 2), { x: -15.5, z: -13, r: 8, type: 'spoke', hub: 0xf2c84b }, { x: 15.5, z: -13, r: 8, type: 'spoke', hub: 0xf2c84b }];
      axle(14.5, 13, 6); axle(15.5, -13, 8);
      seatY = 14;
      break;
    }
    case 'seedTin': {
      // a big seed tin on its side: printed label band, rolled seams, embossed lid, rivets
      P.push(part(cyl(14, 14, 30, 64, false), col, { p: [0, 14, 0], r: [Math.PI / 2, 0, 0], f: 'paint' }, 0.15));
      P.push(part(cyl(14.25, 14.25, 12, 64, true), 0xf1e3bd, { p: [0, 14, 1], r: [Math.PI / 2, 0, 0], f: 'paint' }));
      P.push(part(cyl(14.3, 14.3, 2.5, 64, true), accent, { p: [0, 14, 7.5], r: [Math.PI / 2, 0, 0], f: 'paint' }));
      P.push(part(cyl(14.3, 14.3, 2.5, 64, true), accent, { p: [0, 14, -5.5], r: [Math.PI / 2, 0, 0], f: 'paint' }));
      for (const z of [-15, 15]) P.push(part(torus(14, 1.1, 10, 64), STEEL, { p: [0, 14, z], f: 'metal' }));
      P.push(part(torus(8, 0.6, 8, 48), STEEL, { p: [0, 14, 15.4], f: 'metal' }));
      // seeds spilling from the open top where the chicken sits
      P.push(part(sphere(12.5, 24, 10), 0xc99a46, { p: [0, 26, 0], s: [1, 0.18, 1.1], f: 'straw' }, 0.4));
      for (let i = 0; i < 16; i++) P.push(part(sphere(0.9, 8, 6), i % 3 ? 0xe2b04a : 0x7a5a2a, { p: [Math.sin(i * 2.3) * 9, 27.5, Math.cos(i * 1.7) * 10], s: [1, 0.6, 1.6], r: [0, i, 0], f: 'veg' }));
      // bracket frame
      for (const sx of [-1, 1]) P.push(part(rbox(1.2, 3, 34, 0.5), DARK, { p: [sx * 14.6, 6, 0], f: 'rust' }));
      wheels = four(5.5, 16, 13, -13, 'cap', 0xd63a2a);
      axle(16, 13, 5.5); axle(16, -13, 5.5);
      seatY = 22;
      break;
    }
    case 'eggCrate': {
      // slatted wooden crate with corner posts, nails, and a pulp egg tray on top
      for (const y of [6, 10.5]) for (const sx of [-1, 1]) P.push(part(rbox(1.4, 3.6, 36, 0.5, 3), 0xc79a5e, { p: [sx * 13, y, 0], f: 'wood' }, 0.05));
      for (const y of [6, 10.5]) for (const sz of [-1, 1]) P.push(part(rbox(26, 3.6, 1.4, 0.5, 3), 0xc79a5e, { p: [0, y, sz * 17.6], f: 'wood' }, 0.05));
      for (let i = 0; i < 6; i++) P.push(part(rbox(4.8, 1.2, 34, 0.4, 3), 0xb88d55, { p: [-11 + i * 4.4, 4.2, 0], f: 'wood' }));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        P.push(part(rbox(2.6, 11, 2.6, 0.6, 3), 0x9c7444, { p: [sx * 12.6, 8.2, sz * 17.2], f: 'wood' }));
        for (const y of [6, 10.5]) P.push(part(sphere(0.4, 6, 4), DARK, { p: [sx * 13.8, y, sz * 16.5], f: 'metal' }));
      }
      P.push(part(rbox(25, 1.6, 34, 0.8, 4), col, { p: [0, 12.6, 0], f: 'burlap' }));
      for (let x = -1; x <= 1; x += 2) for (let z = -2; z <= 2; z++) {
        P.push(part(sphere(3.5, 16, 10), col, { p: [x * 7, 13.4, z * 6.4], s: [1, 0.65, 1], f: 'burlap' }, 0.15));
        if ((x + z) % 3 === 0) P.push(part(sphere(2.6, 24, 18), 0xf6ead2, { p: [x * 7, 15.5, z * 6.4], s: [0.85, 1.15, 0.85], f: 'egg' }));
      }
      P.push(part(rbox(10, 0.3, 6, 0.2), 0xf2ebd8, { p: [0, 10.4, 17.85], r: [Math.PI / 2, 0, 0], f: 'paint' }));
      wheels = four(5.5, 15.5, 13, -13, 'spoke', 0x3d7bbf);
      axle(15.5, 13, 5.5); axle(15.5, -13, 5.5);
      seatY = 13;
      break;
    }
    case 'wateringCan': {
      // galvanised can: soldered seams, rolled rim, long spout with a sprinkler rose, carry handle
      P.push(part(lathe([[0.01, 0], [13, 0], [13.6, 1], [13, 18], [12.2, 19], [12.6, 20]], 56), col, { p: [0, 5, -2], s: [1, 1, 1.18], f: 'metal' }, 0.2));
      P.push(part(torus(12.6, 1, 10, 56), STEEL, { p: [0, 25, -2], r: [Math.PI / 2, 0, 0], s: [1, 1.18, 1], f: 'metal' }));
      for (const y of [9, 17]) P.push(part(torus(13.3, 0.45, 8, 56), STEEL, { p: [0, y, -2], r: [Math.PI / 2, 0, 0], s: [1, 1.18, 1], f: 'metal' }));
      P.push(part(rbox(0.8, 18, 0.8, 0.3), STEEL, { p: [0, 14, -17.6], f: 'metal' }));
      P.push(part(cyl(1.6, 3.2, 30, 24), col, { p: [0, 21, 21], r: [1.0, 0, 0], f: 'metal' }, 0.1));
      P.push(part(lathe([[1.8, 0], [4.2, 2.4], [4.6, 3.2], [0.01, 3.4]], 40), STEEL, { p: [0, 30.5, 33], r: [1.0, 0, 0], f: 'metal' }));
      for (let i = 0; i < 13; i++) {
        const a = i * 2.4, rr = i === 0 ? 0 : 0.9 + (i % 3) * 1.1;
        const cx = Math.cos(a) * rr, cy = 32.3 + 0.03 - Math.sin(a) * rr * Math.sin(1), cz = 35.9 + 0.05 + Math.sin(a) * rr * Math.cos(1);
        P.push(part(sphere(0.32, 8, 6), 0x222222, { p: [cx, cy + 0.54 * 0.1, cz + 0.84 * 0.1], s: [1, 0.4, 1], r: [1.0, 0, 0] }));
      }
      P.push(part(torus(9, 1.1, 10, 40, Math.PI), col, { p: [0, 25, -18], r: [0, Math.PI / 2, 0], f: 'metal' }));
      P.push(part(rbox(30, 2, 34, 1, 3), DARK, { p: [0, 4, 0], f: 'rust' }));
      // a dribble of water on the side
      P.push(part(capsule(0.6, 6, 12), 0x9fd3ea, { p: [12.6, 14, 6], f: 'glass' }));
      wheels = four(5, 15.5, 12, -14, 'cap', 0xf2f2f2);
      axle(15.5, 12, 5); axle(15.5, -14, 5);
      seatY = 12;
      break;
    }
    case 'milkChurn': {
      // churn on its side: shoulder, neck, collar rings, side handles, dents; a chassis underneath
      P.push(part(lathe([[0.01, -17], [10, -17], [13, -14.5], [13.5, 6], [12, 9], [8.6, 13.5], [6, 16], [6.6, 18], [7, 20.5], [0.01, 20.5]], 56), col, { p: [0, 15, 0], r: [Math.PI / 2, 0, 0], f: 'metal' }, 0.25));
      for (const z of [-14, -8, 4]) P.push(part(torus(13.6, 0.9, 10, 56), STEEL, { p: [0, 15, z], f: 'metal' }));
      P.push(part(torus(6.9, 0.9, 10, 40), STEEL, { p: [0, 15, 19], f: 'metal' }));
      for (const sx of [-1, 1]) P.push(part(torus(4, 0.8, 10, 32, Math.PI), DARK, { p: [sx * 13.8, 15, -4], r: [Math.PI / 2, 0, sx * Math.PI / 2], f: 'metal' }));
      P.push(part(cyl(4.6, 4.6, 0.8, 32), accent, { p: [13.8, 15, -4], r: [0, 0, Math.PI / 2], f: 'paint' }));
      P.push(part(cyl(4.6, 4.6, 0.8, 32), accent, { p: [-13.8, 15, -4], r: [0, 0, Math.PI / 2], f: 'paint' }));
      P.push(part(cyl(14, 14, 4, 40, true), col, { p: [0, 23, -2], s: [0.9, 0.5, 1.2], f: 'metal' }));
      P.push(part(rbox(1.2, 0.3, 6, 0.1), 0xd63a2a, { p: [0, 28.4, 8], f: 'paint' }));
      for (const sx of [-1, 1]) P.push(part(rbox(2, 3.6, 36, 0.8, 3), WOOD, { p: [sx * 9, 4.5, 0], f: 'wood' }));
      for (const z of [-12, 12]) P.push(part(rbox(20, 2.4, 3, 0.8, 3), WOOD, { p: [0, 6.5, z], f: 'wood' }));
      wheels = four(5.5, 15.5, 13, -13, 'cap', 0x2b59c3);
      axle(15.5, 13, 5.5); axle(15.5, -13, 5.5);
      seatY = 17;
      break;
    }
  }
  return { geo: merge(P), seatY, wheels };
}

const cache = new Map<string, ReturnType<typeof bodyGeo>>();
const wheelCache = new Map<string, G>();

/** Build a cart facing +z; ground at y=0. */
export function makeCart(kind: CartKind, color: number, accent: number): CartRig {
  const key = `${kind}|${color}|${accent}`;
  let b = cache.get(key);
  if (!b) { b = bodyGeo(kind, color, accent); cache.set(key, b); }
  const mat = vertexClay();
  const group = new THREE.Group();
  const body = new THREE.Mesh(b.geo, mat);
  body.castShadow = true; body.receiveShadow = true;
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
