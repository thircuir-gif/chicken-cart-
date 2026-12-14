import * as THREE from 'three';
import { capsule, cone, cyl, eggGeo, merge, part, rbox, sphere, torus } from '../geo';

export type CritterKind = 'worm' | 'goldenWorm' | 'beetle' | 'grasshopper' | 'egg' | 'eggCracked' | 'bee' | 'muck' | 'hand' | 'seedBox' | 'yolk';

const cache = new Map<CritterKind, THREE.BufferGeometry>();

function build(kind: CritterKind): THREE.BufferGeometry {
  const P: THREE.BufferGeometry[] = [];
  switch (kind) {
    case 'worm':
    case 'goldenWorm': {
      const c = kind === 'worm' ? 0xe98a8a : 0xf2c230;
      for (let i = 0; i < 7; i++) P.push(part(sphere(3.6 - Math.abs(i - 3) * 0.25, 10, 8), i % 2 ? c : (kind === 'worm' ? 0xdb7676 : 0xe8b020), { p: [Math.sin(i * 0.9) * 3, 3.2, (i - 3) * 4.2] }, 0.2));
      P.push(part(sphere(0.8, 6, 4), 0x111111, { p: [-1.6, 5, 13.5] }));
      P.push(part(sphere(0.8, 6, 4), 0x111111, { p: [1.6, 5, 13.5] }));
      P.push(part(torus(3.6, 0.8, 6, 14), kind === 'worm' ? 0xc96464 : 0xffe680, { p: [0, 3.2, -1], r: [0, 0, 0] }));
      break;
    }
    case 'beetle': {
      P.push(part(sphere(16, 16, 12), 0x1f4d3a, { p: [0, 9, 0], s: [1, 0.6, 1.25] }, 0.8));
      P.push(part(rbox(1, 9, 36, 0.5), 0x0d2a1e, { p: [0, 14.5, 0] }));
      P.push(part(sphere(7, 12, 10), 0x16241d, { p: [0, 7, 20] }, 0.4));
      for (const sx of [-1, 1]) {
        P.push(part(sphere(1.8, 8, 6), 0xffffff, { p: [sx * 3.6, 9, 25.5] }));
        P.push(part(sphere(0.9, 6, 4), 0x000000, { p: [sx * 4, 9.4, 27] }));
        P.push(part(capsule(0.8, 10), 0x16241d, { p: [sx * 3, 13, 28], r: [0.9, 0, sx * 0.3] }));
        for (let i = 0; i < 3; i++) P.push(part(capsule(1.3, 14), 0x16241d, { p: [sx * 16, 4, -8 + i * 9], r: [0, 0, sx * 1.1] }));
      }
      break;
    }
    case 'grasshopper': {
      P.push(part(capsule(5, 24, 10), 0x7fbf3f, { p: [0, 10, 0], r: [Math.PI / 2, 0, 0] }, 0.4));
      P.push(part(sphere(5.5, 12, 10), 0x6fae35, { p: [0, 12, 16], s: [1, 1.2, 1] }, 0.3));
      for (const sx of [-1, 1]) {
        P.push(part(sphere(2, 8, 6), 0x2b2b2b, { p: [sx * 4, 15, 18] }));
        P.push(part(capsule(2, 20), 0x5f9e2f, { p: [sx * 6, 16, -6], r: [-0.9, 0, sx * 0.2] }, 0.2));
        P.push(part(capsule(1.2, 22), 0x5f9e2f, { p: [sx * 7, 6, -14], r: [0.9, 0, 0] }));
        P.push(part(capsule(0.8, 18), 0x5f9e2f, { p: [sx * 2, 22, 24], r: [-0.6, 0, sx * 0.3] }));
        P.push(part(capsule(1, 8), 0x5f9e2f, { p: [sx * 5, 3, 8], r: [0.3, 0, sx * 0.5] }));
      }
      P.push(part(sphere(8, 10, 8), 0x9fd45a, { p: [0, 15, -4], s: [0.6, 0.15, 1.8] }));
      break;
    }
    case 'egg':
      P.push(part(eggGeo(16), 0xf6ead2, {}, 0.3));
      P.push(part(sphere(1, 6, 4), 0xd9c3a0, { p: [3, 9, 4] }));
      break;
    case 'eggCracked':
      P.push(part(sphere(6, 12, 8, ), 0xf6ead2, { p: [0, 0, -5], s: [1, 0.7, 1] }, 0.2));
      P.push(part(sphere(6, 12, 8), 0xf6ead2, { p: [7, 0, 6], s: [1, 0.6, 1], r: [0.5, 0, 0.6] }, 0.2));
      P.push(part(cyl(14, 16, 1, 20), 0xfff7e6, { p: [0, 0.3, 0], s: [1, 1, 0.8] }, 0.8));
      P.push(part(sphere(6, 14, 10), 0xf7b21c, { p: [0, 1, 0], s: [1, 0.45, 1] }, 0.3));
      break;
    case 'yolk':
      P.push(part(cyl(14, 16, 1, 20), 0xfff7e6, { p: [0, 0.3, 0], s: [1, 1, 0.8] }, 0.8));
      P.push(part(sphere(6, 14, 10), 0xf7b21c, { p: [0, 1, 0], s: [1, 0.45, 1] }, 0.3));
      break;
    case 'bee': {
      for (let i = 0; i < 4; i++) P.push(part(sphere(5.5 - Math.abs(i - 1.5) * 0.9, 12, 10), i % 2 ? 0x222222 : 0xf6c21c, { p: [0, 0, (i - 1.5) * 3.2] }, 0.2));
      P.push(part(cone(1.4, 4, 8), 0x222222, { p: [0, 0, -8.5], r: [-Math.PI / 2, 0, 0] }));
      P.push(part(sphere(4, 10, 8), 0x222222, { p: [0, 0.5, 7.5] }));
      for (const sx of [-1, 1]) {
        P.push(part(sphere(5.5, 10, 6), 0xdff4ff, { p: [sx * 5, 5, 0], s: [1, 0.15, 0.7], r: [0, 0, sx * 0.4] }));
        P.push(part(sphere(1.6, 6, 4), 0xffffff, { p: [sx * 2, 1.6, 10.4] }));
        P.push(part(sphere(0.8, 6, 4), 0x000000, { p: [sx * 2.2, 1.8, 11.6] }));
      }
      break;
    }
    case 'muck':
      for (let i = 0; i < 5; i++) P.push(part(sphere(16 - i * 3, 12, 10), i % 2 ? 0x5a3b1e : 0x6b4726, { p: [Math.sin(i) * 3, 4 + i * 4.5, Math.cos(i * 2) * 2], s: [1, 0.6, 1] }, 1));
      P.push(part(cyl(24, 26, 1.2, 20), 0x4a3018, { p: [0, 0.4, 0] }, 2));
      break;
    case 'hand': {
      // a big clay farmer's hand, palm down, fingers forward
      P.push(part(rbox(60, 22, 66, 11), 0xf0b48c, { p: [0, 0, 0] }, 2));
      for (let i = 0; i < 4; i++) P.push(part(capsule(7.5, 34), 0xf0b48c, { p: [-21 + i * 14, -4, 50 + (i === 1 || i === 2 ? 6 : 0)], r: [Math.PI / 2 + 0.3, 0, 0] }, 0.8));
      P.push(part(capsule(8.5, 26), 0xf0b48c, { p: [-36, -4, 10], r: [Math.PI / 2, 0.9, 0] }, 0.8));
      P.push(part(cyl(30, 30, 50, 18), 0x5b7fb5, { p: [0, 30, -48], r: [1.1, 0, 0] }, 1.5));
      break;
    }
    case 'seedBox': {
      // a fat seed packet standing on its edge, with a big "?" stamped on
      P.push(part(rbox(30, 36, 9, 3), 0xf6e3b4, { p: [0, 20, 0] }, 0.4));
      P.push(part(rbox(31, 10, 9.6, 2), 0x6fae35, { p: [0, 7, 0] }, 0.3));
      P.push(part(rbox(26, 4, 9.6, 1.5), 0xd8322b, { p: [0, 36, 0] }));
      for (const sz of [-1, 1]) {
        P.push(part(torus(5, 1.6, 6, 14, Math.PI * 1.4), 0xd8322b, { p: [0, 24, sz * 5], r: [0, sz > 0 ? 0 : Math.PI, -0.9] }));
        P.push(part(capsule(1.6, 3), 0xd8322b, { p: [0, 16.5, sz * 5] }));
        P.push(part(sphere(1.9, 8, 6), 0xd8322b, { p: [0, 11.5, sz * 5] }));
      }
      break;
    }
  }
  return merge(P);
}

export function critterGeo(kind: CritterKind): THREE.BufferGeometry {
  let g = cache.get(kind);
  if (!g) { g = build(kind); cache.set(kind, g); }
  return g;
}
