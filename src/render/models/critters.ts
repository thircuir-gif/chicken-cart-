import * as THREE from 'three';
import { capsule, cone, cyl, eggGeo, merge, part, rbox, sphere, torus } from '../geo';

export type CritterKind = 'worm' | 'goldenWorm' | 'beetle' | 'grasshopper' | 'egg' | 'eggCracked' | 'bee' | 'muck' | 'hand' | 'seedBox' | 'yolk';

const cache = new Map<CritterKind, THREE.BufferGeometry>();
const shade2 = (c: number) => new THREE.Color(c).multiplyScalar(0.86).getHex();

function build(kind: CritterKind): THREE.BufferGeometry {
  const P: THREE.BufferGeometry[] = [];
  switch (kind) {
    case 'worm':
    case 'goldenWorm': {
      // a fat earthworm: tapering ringed segments, a saddle band, glossy and wet
      const gold = kind === 'goldenWorm';
      const c = gold ? 0xf2c230 : 0xe0857e, c2 = gold ? 0xe8b020 : 0xcf6f6c;
      const N = 16;
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1), z = (u - 0.5) * 30, x = Math.sin(u * 5.5) * 3.2;
        const r = 3.4 * (0.55 + 0.45 * Math.sin(Math.PI * (0.12 + u * 0.82)));
        P.push(part(sphere(r, 18, 14), i % 2 ? c : c2, { p: [x, r * 0.95, z], s: [1, 0.95, 0.75], f: gold ? 'metal' : 'veg' }, 0.05));
      }
      P.push(part(torus(3.3, 0.9, 12, 32), gold ? 0xffe680 : 0xc45a5e, { p: [Math.sin(0.62 * 5.5) * 3.2, 3.2, 0.62 * 30 - 15], f: gold ? 'metal' : 'veg' }));
      for (const sx of [-1, 1]) {
        P.push(part(sphere(0.95, 12, 10), 0xfdf8ea, { p: [Math.sin(5.5) * 3.2 + sx * 1.3, 4.1, 15.6], f: 'egg' }));
        P.push(part(sphere(0.5, 8, 6), 0x111111, { p: [Math.sin(5.5) * 3.2 + sx * 1.4, 4.3, 16.4] }));
      }
      if (gold) for (let i = 0; i < 5; i++) P.push(part(cone(0.5, 2.2, 8), 0xfff3a0, { p: [Math.sin(i * 1.7) * 4, 8 + (i % 2) * 2, (i - 2) * 6], r: [0, i, 0], f: 'metal' }));
      break;
    }
    case 'beetle': {
      // a big dung beetle: two domed, glossy wing cases with a seam, a pronotum, horned head, jointed legs
      const shell = 0x1f4d3a, dark = 0x101a15;
      for (const sx of [-1, 1]) P.push(part(sphere(10, 32, 22), shell, { p: [sx * 5.2, 9, -2], s: [0.62, 0.62, 1.55], r: [0, sx * -0.05, 0], f: 'veg' }, 0.1));
      P.push(part(rbox(0.8, 3, 30, 0.4), 0x0a1f16, { p: [0, 15, -2] }));
      P.push(part(sphere(9, 28, 20), 0x173a2c, { p: [0, 8.5, 13], s: [1.05, 0.62, 0.62], f: 'veg' }));
      P.push(part(sphere(6, 20, 16), dark, { p: [0, 6.5, 20], s: [1, 0.7, 0.8], f: 'rubber' }));
      P.push(part(cone(1.8, 9, 16), dark, { p: [0, 11, 21], r: [-0.4, 0, 0], f: 'rubber' }));
      for (const sx of [-1, 1]) {
        P.push(part(sphere(2, 16, 12), 0xfdf8ea, { p: [sx * 3.8, 8.2, 23.6], f: 'egg' }));
        P.push(part(sphere(1, 10, 8), 0x000000, { p: [sx * 4.1, 8.5, 25.2] }));
        P.push(part(sphere(0.3, 6, 4), 0xffffff, { p: [sx * 4.3, 9.1, 25.9] }));
        P.push(part(capsule(0.5, 9, 10), dark, { p: [sx * 3.6, 11, 27], r: [0.9, 0, sx * 0.35] }));
        P.push(part(sphere(1.1, 10, 8), dark, { p: [sx * 5.5, 13.8, 30.5], s: [1, 1, 1.6] }));
        for (let i = 0; i < 3; i++) {
          const z = 14 - i * 11;
          P.push(part(capsule(1.2, 9, 12), dark, { p: [sx * 12, 7, z], r: [0, 0, sx * 1.0], f: 'rubber' }));
          P.push(part(capsule(0.9, 10, 12), dark, { p: [sx * 18, 2.6, z + (i - 1) * 3], r: [(1 - i) * 0.4, 0, sx * 0.25], f: 'rubber' }));
          for (let k = 0; k < 3; k++) P.push(part(cone(0.5, 1.6, 8), dark, { p: [sx * (16.7 + k * 0.9), 6 - k * 1.3, z], r: [0, 0, sx * -1.2] }));
        }
      }
      break;
    }
    case 'grasshopper': {
      const g1 = 0x7fbf3f, g2 = 0x5f9e2f;
      for (let i = 0; i < 8; i++) P.push(part(sphere(4.8 - i * 0.25, 20, 14), i % 2 ? g1 : shade2(g1), { p: [0, 10 - i * 0.4, 6 - i * 3.2], s: [1, 1.05, 0.7], f: 'veg' }));
      P.push(part(sphere(5.6, 24, 18), 0x6fae35, { p: [0, 12.5, 14], s: [0.95, 1.25, 1], f: 'veg' }, 0.1));
      P.push(part(sphere(5, 20, 14), 0x6fae35, { p: [0, 12.5, 8.5], s: [1.1, 0.9, 0.9], f: 'veg' }));
      for (const sx of [-1, 1]) {
        P.push(part(sphere(2.3, 16, 12), 0x2b2b20, { p: [sx * 4, 15.5, 17], s: [0.8, 1, 1], f: 'veg' }));
        P.push(part(sphere(0.5, 6, 4), 0xffffff, { p: [sx * 4.8, 16.6, 18.3] }));
        // the big jumping legs: thigh, shin with spines, foot
        P.push(part(capsule(2.1, 18, 16), g2, { p: [sx * 6, 15, -6], r: [-0.9, 0, sx * 0.18], f: 'veg' }, 0.1));
        P.push(part(capsule(1.1, 20, 12), g2, { p: [sx * 7, 7, -15], r: [0.85, 0, 0], f: 'veg' }));
        for (let k = 0; k < 5; k++) P.push(part(cone(0.35, 1.8, 8), 0x3f6a20, { p: [sx * 7, 12 - k * 2.4, -9 - k * 2.6], r: [-0.4, 0, 0] }));
        P.push(part(capsule(0.7, 20, 10), g2, { p: [sx * 2, 23, 24], r: [-0.7, 0, sx * 0.3] }));
        for (const z of [10, 4]) P.push(part(capsule(0.9, 9, 10), g2, { p: [sx * 5, 4, z], r: [0.3, 0, sx * 0.6] }));
      }
      // folded wings
      P.push(part(sphere(8, 20, 12), 0x9fd45a, { p: [0, 15.5, -5], s: [0.55, 0.12, 1.9], f: 'glass' }));
      break;
    }
    case 'egg':
      P.push(part(eggGeo(16), 0xf6ead2, { f: 'egg' }, 0.1));
      break;
    case 'eggCracked': {
      // shell halves with zigzag edges, white spread and a domed yolk
      for (let i = 0; i < 10; i++) P.push(part(cone(1.5, 3, 4), 0xf6ead2, { p: [Math.cos(i * 0.63) * 5.4, 3.2, -5 + Math.sin(i * 0.63) * 5.4], f: 'egg' }));
      P.push(part(new THREE.SphereGeometry(6, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0xf6ead2, { p: [0, 3, -5], f: 'egg' }));
      P.push(part(new THREE.SphereGeometry(6, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0xf6ead2, { p: [8, 2, 7], r: [2.2, 0, 0.6], f: 'egg' }));
      P.push(part(cyl(14, 16, 0.8, 48), 0xfff7e6, { p: [0, 0.3, 0], s: [1, 1, 0.8], f: 'glass' }, 1.2));
      P.push(part(sphere(6, 28, 20), 0xf7b21c, { p: [0, 1, 0], s: [1, 0.48, 1], f: 'glass' }, 0.15));
      break;
    }
    case 'yolk':
      P.push(part(cyl(14, 16, 0.8, 48), 0xfff7e6, { p: [0, 0.3, 0], s: [1, 1, 0.8], f: 'glass' }, 1.2));
      P.push(part(sphere(6, 28, 20), 0xf7b21c, { p: [0, 1, 0], s: [1, 0.48, 1], f: 'glass' }, 0.15));
      break;
    case 'bee': {
      // fuzzy bumblebee: furry bands, glassy veined wings, big eyes
      for (let i = 0; i < 4; i++) P.push(part(sphere(5.5 - Math.abs(i - 1.5) * 0.9, 24, 18), i % 2 ? 0x222222 : 0xf6c21c, { p: [0, 0, (i - 1.5) * 3.2], f: 'feather' }, 0.25));
      for (let i = 0; i < 40; i++) { const a = i * 2.39, b = (i / 40) * 2.6 - 1.3; P.push(part(cone(0.35, 1.6, 6), i % 3 ? 0xf6c21c : 0x2a2a2a, { p: [Math.cos(a) * 5 * Math.cos(b), Math.sin(a) * 5 * Math.cos(b), Math.sin(b) * 6], r: [a, 0, b], f: 'feather' })); }
      P.push(part(cone(1.2, 4, 16), 0x222222, { p: [0, 0, -8.5], r: [-Math.PI / 2, 0, 0] }));
      P.push(part(sphere(4, 20, 16), 0x222222, { p: [0, 0.5, 7.5], f: 'feather' }));
      for (const sx of [-1, 1]) {
        P.push(part(sphere(5.5, 24, 8), 0xdff4ff, { p: [sx * 5, 5, 0], s: [1, 0.08, 0.7], r: [0, 0, sx * 0.4], f: 'glass' }));
        P.push(part(sphere(3.5, 20, 8), 0xdff4ff, { p: [sx * 4, 4.2, -3.5], s: [1, 0.08, 0.6], r: [0, 0.3 * sx, sx * 0.3], f: 'glass' }));
        P.push(part(sphere(1.8, 14, 10), 0xfdf8ea, { p: [sx * 2, 1.6, 10.2], f: 'egg' }));
        P.push(part(sphere(0.9, 10, 8), 0x000000, { p: [sx * 2.2, 1.8, 11.5] }));
        P.push(part(capsule(0.35, 5, 8), 0x222222, { p: [sx * 1.6, 4.5, 10.5], r: [0.6, 0, sx * 0.4] }));
      }
      break;
    }
    case 'muck':
      for (let i = 0; i < 5; i++) P.push(part(sphere(16 - i * 3, 24, 18), i % 2 ? 0x5a3b1e : 0x6b4726, { p: [Math.sin(i) * 3, 4 + i * 4.5, Math.cos(i * 2) * 2], s: [1, 0.6, 1], f: 'soil' }, 1));
      for (let i = 0; i < 7; i++) P.push(part(rbox(3, 0.6, 1, 0.2), 0xd9b24c, { p: [Math.cos(i * 0.9) * 12, 6 + (i % 3) * 3, Math.sin(i * 0.9) * 12], r: [i, i * 2, 0], f: 'straw' }));
      P.push(part(cyl(24, 26, 1.2, 48), 0x4a3018, { p: [0, 0.4, 0], f: 'soil' }, 2));
      break;
    case 'hand': {
      // a big clay farmer's hand, palm down, fingers forward
      const skin = 0xf0b48c;
      P.push(part(rbox(60, 22, 66, 11, 6), skin, { f: 'clay' }, 2));
      for (let i = 0; i < 4; i++) {
        const x = -21 + i * 14, z = 50 + (i === 1 || i === 2 ? 6 : 0);
        P.push(part(capsule(7.5, 34, 24), skin, { p: [x, -4, z], r: [Math.PI / 2 + 0.3, 0, 0], f: 'clay' }, 0.8));
        P.push(part(sphere(5, 20, 12), 0xf8d8c4, { p: [x, -6.5, z + 21], s: [1, 0.35, 1.2], r: [0.3, 0, 0], f: 'egg' }));
        for (const k of [0.1, 0.45]) P.push(part(torus(7.2, 0.6, 8, 28, Math.PI), 0xd8957a, { p: [x, -4 + 1.5, z - 17 + 34 * k], r: [0.3, 0, 0] }));
      }
      P.push(part(capsule(8.5, 26, 24), skin, { p: [-36, -4, 10], r: [Math.PI / 2, 0.9, 0], f: 'clay' }, 0.8));
      // denim sleeve with a turned-up cuff and stitching
      P.push(part(cyl(30, 30, 50, 48), 0x5b7fb5, { p: [0, 30, -48], r: [1.1, 0, 0], f: 'burlap' }, 1.5));
      P.push(part(torus(30, 4, 12, 48), 0x4a6a9a, { p: [0, 8, -28], r: [1.1 + Math.PI / 2, 0, 0], f: 'burlap' }));
      break;
    }
    case 'seedBox': {
      // a fat seed packet standing on its edge, with a big "?" stamped on
      P.push(part(rbox(30, 36, 9, 3, 6), 0xf6e3b4, { p: [0, 20, 0], f: 'burlap' }, 0.4));
      P.push(part(rbox(31, 10, 9.6, 2, 5), 0x6fae35, { p: [0, 7, 0], f: 'paint' }, 0.3));
      P.push(part(rbox(26, 4, 9.6, 1.5, 4), 0xd8322b, { p: [0, 36, 0], f: 'paint' }));
      for (let i = 0; i < 12; i++) P.push(part(rbox(30.6, 0.5, 9.4, 0.2), 0xe6d0a0, { p: [0, 39 + (i % 2) * 0.4, 0], r: [0, 0, (i - 6) * 0.004] }));
      for (const sz of [-1, 1]) for (let i = 0; i < 3; i++) P.push(part(sphere(1.6, 12, 8), [0xe2b04a, 0x7a5a2a, 0x9ad45b][i], { p: [-9 + i * 9, 6, sz * 4.9], s: [1, 1.5, 0.3], f: 'veg' }));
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
