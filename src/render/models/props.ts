import * as THREE from 'three';
import type { PropKind } from '../../sim/trackDef';
import { capsule, cone, cyl, lathe, merge, part as basePart, rbox, sphere, torus } from '../geo';
import { seeded } from '../noise';
import type { Fam } from '../materials';
import type { Xf } from '../geo';

const WOOD = 0x9c6b3f, WOOD_D = 0x7a5230, GREEN = 0x5aa83a, LEAF = 0x6dbb45, RED = 0xc8352b, STRAW = 0xe6c35c;

const FAM_BY_COLOR: Record<number, Fam> = {
  0x9c6b3f: 'wood', 0x7a5230: 'bark', 0xc89b62: 'wood', 0x8a5a2e: 'wood', 0xc9a26b: 'wood', 0x5a3020: 'wood', 0xb4b0a6: 'wood',
  0xe6c35c: 'straw', 0xd9b24c: 'straw', 0xf0d27a: 'straw', 0xb58a2b: 'straw', 0xd8b45a: 'straw', 0xf2d27a: 'straw', 0xd9b86a: 'straw',
  0xc5cdd3: 'metal', 0x9aa5ad: 'metal', 0x8aa1ad: 'metal', 0x6f8591: 'metal', 0x7b8b94: 'rust', 0xc0c0c0: 'metal', 0x888888: 'metal', 0x8a9aa4: 'metal', 0xb8b8b8: 'metal', 0x6b7b85: 'rust', 0x9a9a92: 'stone', 0x555555: 'metal',
  0xb8322a: 'paint', 0xd63a2a: 'paint', 0x8c2620: 'paint', 0xa0402c: 'paint', 0x7a3020: 'paint', 0xf6f0e0: 'paint', 0x3f9b5a: 'paint', 0x2f7a46: 'paint', 0xe3b22c: 'paint', 0xd4a84a: 'metal', 0xf2c84b: 'paint',
  0x2a2a2a: 'rubber', 0x222222: 'rubber', 0x333333: 'rubber', 0x1d1d1d: 'rubber', 0x2e6b3a: 'rubber', 0x24572f: 'rubber', 0x3fa34d: 'rubber',
  0xc8683c: 'clay', 0xb85a30: 'clay', 0xd6b98a: 'burlap', 0xc8352b: 'paint',
  0x9a958c: 'stone', 0x8a857c: 'stone', 0x5e4024: 'soil', 0x4e341c: 'soil', 0x6b4a2a: 'soil',
  0x8fd0f0: 'glass', 0x6fc0ea: 'glass', 0x7fc8ec: 'glass', 0xfff3b0: 'glass',
  0xe5821f: 'veg', 0xf09330: 'veg', 0xec7a1c: 'veg', 0xe8a33a: 'veg', 0xb5d98a: 'veg', 0x7cb950: 'veg', 0x8fca5f: 'veg', 0x9ad45b: 'veg', 0x7cc043: 'veg',
  0x5aa83a: 'leaf', 0x4f9a35: 'leaf', 0x6dbb45: 'veg', 0x58a83a: 'veg', 0x7cbf45: 'veg', 0x6aa83a: 'veg', 0x5c9a35: 'veg', 0x9ccf65: 'veg', 0xf6c21c: 'veg', 0x5a3a1e: 'soil',
  0xf2a6b4: 'clay', 0xe88a9c: 'clay', 0xf6ead2: 'egg',
};
/** part() with a material family picked from the colour unless given. */
const part = (g: THREE.BufferGeometry, color: number, xf: Xf = {}, lump = 0) => basePart(g, color, { ...xf, f: xf.f ?? FAM_BY_COLOR[color] ?? 'clay' }, lump);

function build(kind: PropKind): THREE.BufferGeometry {
  const P: THREE.BufferGeometry[] = [];
  const rnd = seeded(kind.length * 97 + kind.charCodeAt(0));
  switch (kind) {
    case 'cabbage': {
      // tight pale heart wrapped in big cupped leaves with raised veins
      P.push(part(sphere(78, 24, 18), 0xc4e09a, { p: [0, 82, 0] }, 7));
      for (let layer = 0; layer < 2; layer++) for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + layer * 0.35, rr = 55 + layer * 22;
        const c = layer ? (i % 2 ? 0x6fae48 : 0x7cb950) : (i % 2 ? 0x8fca5f : 0x9fd66e);
        P.push(part(sphere(78 - layer * 4, 22, 16), c, { p: [Math.cos(a) * rr, 62 - layer * 18 + (i % 3) * 8, Math.sin(a) * rr], s: [1, 0.9, 0.22], r: [0, -a + Math.PI / 2, 0.45 + layer * 0.35] }, 5));
      }
      break;
    }
    case 'lettuce':
      for (let i = 0; i < 12; i++) { const a = rnd() * 6.28; P.push(part(sphere(45, 12, 8), i % 2 ? 0x9ad45b : 0x7cc043, { p: [Math.cos(a) * 30, 40 + rnd() * 20, Math.sin(a) * 30], s: [1, 0.7, 0.4], r: [0, -a, 0.6] }, 6)); }
      break;
    case 'carrot':
      P.push(part(cone(28, 40, 14), 0xec7a1c, { p: [0, 6, 0], r: [Math.PI, 0, 0] }, 2));
      for (let i = 0; i < 7; i++) P.push(part(cone(7, 120, 6), LEAF, { p: [Math.cos(i) * 10, 80, Math.sin(i) * 10], r: [Math.sin(i) * 0.3, 0, Math.cos(i * 1.7) * 0.3] }, 2));
      break;
    case 'tomatoPlant':
      P.push(part(cyl(4, 5, 380, 8), 0xc9a26b, { p: [0, 190, 0] }));
      for (let i = 0; i < 6; i++) P.push(part(capsule(5, 120), 0x4f9a35, { p: [Math.sin(i) * 30, 60 + i * 50, Math.cos(i) * 30], r: [Math.cos(i) * 0.6, 0, Math.sin(i) * 0.6] }, 2));
      for (let i = 0; i < 5; i++) P.push(part(sphere(34, 14, 12), i % 3 === 0 ? 0xe8a33a : RED, { p: [Math.cos(i * 2.4) * 50, 70 + i * 55, Math.sin(i * 2.4) * 50] }, 3));
      for (let i = 0; i < 8; i++) P.push(part(sphere(30, 10, 8), 0x58a83a, { p: [Math.cos(i * 1.3) * 60, 100 + i * 35, Math.sin(i * 1.3) * 60], s: [1, 0.3, 0.6] }, 3));
      break;
    case 'pumpkin':
      // ribbed lobes, a twisted woody stem and a curly tendril and leaf
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; P.push(part(sphere(58, 24, 18), i % 2 ? 0xe5821f : 0xf09330, { p: [Math.cos(a) * 34, 56, Math.sin(a) * 34], s: [0.5, 0.88, 0.62], r: [0, -a, 0] }, 2.5)); }
      P.push(part(sphere(40, 20, 14), 0xd8701a, { p: [0, 96, 0], s: [1, 0.25, 1] }));
      P.push(part(cyl(7, 11, 42, 16), 0x6b7a3a, { p: [0, 118, 0], r: [0.25, 0, 0.12], f: 'bark' }, 1.2));
      P.push(part(torus(14, 2, 10, 32, Math.PI * 1.6), 0x5d8a2a, { p: [22, 104, 8], r: [1.2, 0.3, 0], f: 'veg' }));
      P.push(part(sphere(36, 20, 12), 0x4f8a2a, { p: [-60, 18, 40], s: [1, 0.12, 0.8], r: [0, 0.6, 0.2], f: 'veg' }, 3));
      break;
    case 'sunflower':
      P.push(part(cyl(9, 12, 600, 10), 0x5c9a35, { p: [0, 300, 0] }, 2));
      for (let i = 0; i < 3; i++) P.push(part(sphere(50, 10, 8), LEAF, { p: [i % 2 ? 50 : -50, 150 + i * 130, 0], s: [1, 0.2, 0.5] }, 3));
      P.push(part(cyl(55, 55, 20, 20), 0x5a3a1e, { p: [0, 600, 18], r: [1.3, 0, 0] }, 2));
      for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; P.push(part(sphere(30, 8, 6), 0xf6c21c, { p: [Math.cos(a) * 80, 600 + Math.sin(a) * 80, 10], s: [0.5, 1, 0.25], r: [0, 0, a - Math.PI / 2] }, 2)); }
      break;
    case 'hose': {
      // coiled garden hose lying across the road as a ramp (top edge at z=0)
      for (let i = 0; i < 5; i++) P.push(part(capsule(6 + i * 0.5, 440, 8), 0x3fa34d, { p: [0, 5 + i * 6, -150 + i * 30], r: [0, 0, Math.PI / 2] }, 1));
      P.push(part(torus(60, 7, 8, 24), 0x3fa34d, { p: [300, 7, -60], r: [Math.PI / 2, 0, 0] }, 1));
      P.push(part(torus(45, 7, 8, 24), 0x3fa34d, { p: [300, 20, -60], r: [Math.PI / 2, 0, 0] }, 1));
      P.push(part(rbox(30, 18, 18, 4), 0xf2c84b, { p: [-260, 10, -100] }));
      break;
    }
    case 'wateringCan': {
      // giant can beside the road, spout over the road (+x), with a clay water stream
      P.push(part(cyl(110, 120, 220, 24), 0x3f9b5a, { p: [0, 160, 0] }, 4));
      P.push(part(torus(105, 10, 8, 24), 0x2f7a46, { p: [0, 270, 0], r: [Math.PI / 2, 0, 0] }));
      P.push(part(cyl(14, 26, 260, 12), 0x3f9b5a, { p: [180, 300, 0], r: [0, 0, -1.1] }, 2));
      P.push(part(cyl(45, 20, 20, 16), 0x2f7a46, { p: [300, 360, 0], r: [0, 0, -1.1] }));
      P.push(part(torus(70, 12, 8, 18, Math.PI), 0x3f9b5a, { p: [-100, 240, 0], r: [0, 0, Math.PI / 2] }));
      P.push(part(rbox(260, 50, 260, 20), 0x9a9a92, { p: [0, 25, 0] }, 6));
      for (let i = 0; i < 9; i++) P.push(part(capsule(9, 40, 6), i % 2 ? 0x8fd0f0 : 0x6fc0ea, { p: [320 + Math.sin(i) * 8, 330 - i * 38, Math.cos(i * 2) * 10] }, 1));
      P.push(part(cyl(90, 100, 2, 20), 0x7fc8ec, { p: [330, 1, 0] }, 4));
      break;
    }
    case 'flowerpot': {
      // terracotta pot lying on its side as a tunnel (axis along z)
      const g = cyl(300, 260, 420, 28, true);
      P.push(part(g, 0xc8683c, { p: [0, 220, 0], r: [Math.PI / 2, 0, 0] }, 8));
      P.push(part(torus(305, 22, 8, 28), 0xb85a30, { p: [0, 220, 210] }, 3));
      for (let i = 0; i < 4; i++) P.push(part(sphere(40, 8, 6), 0x6b4a2a, { p: [-250 + i * 40, 30, -100 + i * 60], s: [1, 0.3, 1] }, 3));
      break;
    }
    case 'fencePost':
      P.push(part(rbox(14, 150, 14, 4), WOOD, { p: [0, 75, 0] }, 1.5));
      P.push(part(cone(9, 10, 4), WOOD_D, { p: [0, 155, 0], r: [0, Math.PI / 4, 0] }));
      break;
    case 'fence':
      for (const x of [-150, 0, 150]) P.push(part(rbox(12, 130, 12, 3), WOOD, { p: [x, 65, 0] }, 1));
      for (const y of [45, 100]) P.push(part(rbox(320, 12, 6, 3), WOOD_D, { p: [0, y, 4] }, 1));
      break;
    case 'boot':
      P.push(part(rbox(30, 70, 32, 12), 0x2e6b3a, { p: [0, 60, -6] }, 2));
      P.push(part(rbox(32, 22, 52, 10), 0x2e6b3a, { p: [0, 11, 6] }, 2));
      P.push(part(torus(16, 3, 6, 16), 0x24572f, { p: [0, 95, -6], r: [Math.PI / 2, 0, 0] }));
      P.push(part(rbox(34, 5, 54, 2), 0x1d1d1d, { p: [0, 1, 6] }));
      return scaled(merge(P), 1.6);
    case 'bucket':
      P.push(part(lathe([[0.1, 0], [22, 0], [27, 50], [26, 50], [21, 2]], 22), 0x8aa1ad, { p: [0, 0, 0] }, 1.5));
      P.push(part(torus(27, 1.5, 6, 22), 0x6f8591, { p: [0, 50, 0], r: [Math.PI / 2, 0, 0] }));
      P.push(part(torus(27, 1.2, 6, 20, Math.PI), 0x555555, { p: [0, 50, 0], r: [0, 0, 0] }));
      return scaled(merge(P), 1.6);
    case 'rock':
      P.push(part(sphere(60, 10, 8), 0x9a958c, { p: [0, 25, 0], s: [1.2, 0.7, 1] }, 12));
      P.push(part(sphere(35, 10, 8), 0x8a857c, { p: [55, 15, 20], s: [1, 0.7, 1] }, 8));
      break;
    case 'tyre':
      P.push(part(torus(75, 38, 12, 24), 0x2a2a2a, { p: [0, 100, 0], r: [0, Math.PI / 2, 0] }, 3));
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; P.push(part(rbox(18, 14, 26, 4), 0x222222, { p: [0, 100 + Math.sin(a) * 112, Math.cos(a) * 112], r: [a, 0, 0] })); }
      P.push(part(cyl(45, 45, 50, 18), 0xe3b22c, { p: [0, 100, 0], r: [0, 0, Math.PI / 2] }, 2));
      break;
    case 'tractor': {
      // the tractor's belly spanning the road (x across the road), resting on tyres either side
      P.push(part(rbox(600, 140, 560, 40), 0xd63a2a, { p: [0, 320, 0] }, 6));
      P.push(part(rbox(300, 160, 420, 30), 0xd63a2a, { p: [0, 450, -40] }, 5));
      P.push(part(rbox(330, 220, 200, 20), 0x333333, { p: [0, 560, -200] }, 3));
      P.push(part(rbox(340, 20, 220, 10), 0xd63a2a, { p: [0, 680, -200] }, 2));
      P.push(part(cyl(14, 14, 200, 10), 0x333333, { p: [110, 600, 150] }));
      P.push(part(rbox(220, 40, 40, 10), 0xc0c0c0, { p: [0, 290, 290] }, 2));
      for (const sx of [-1, 1]) P.push(part(sphere(26, 10, 8), 0xfff3b0, { p: [sx * 90, 420, 172] }));
      break;
    }
    case 'hayBale':
      // compressed straw block with fraying edges, two twine bands and stray stalks
      P.push(part(rbox(120, 80, 80, 14, 6), STRAW, { p: [0, 40, 0] }, 3));
      for (const z of [-20, 20]) P.push(part(torus(41.5, 1.6, 8, 48), 0xb58a2b, { p: [0, 40, z], s: [1.45, 1, 1] }));
      for (let i = 0; i < 60; i++) {
        const side = i % 4, u = rnd() - 0.5;
        const p: [number, number, number] = side === 0 ? [u * 110, 80, (rnd() - 0.5) * 70] : side === 1 ? [60, rnd() * 75, u * 70] : side === 2 ? [-60, rnd() * 75, u * 70] : [u * 110, rnd() * 75, 40 * (rnd() < 0.5 ? -1 : 1)];
        P.push(part(capsule(0.9, 14 + rnd() * 18, 6), rnd() < 0.5 ? 0xf0d27a : 0xd9b24c, { p, r: [rnd() * 3, rnd() * 3, rnd() * 3] }));
      }
      break;
    case 'trough':
      P.push(part(rbox(120, 60, 300, 10), 0x7b8b94, { p: [0, 30, 0] }, 2));
      P.push(part(rbox(100, 6, 280, 3), 0xd8b45a, { p: [0, 58, 0] }, 1));
      for (let i = 0; i < 10; i++) P.push(part(sphere(5, 6, 4), 0xf2d27a, { p: [(rnd() - 0.5) * 80, 62, (rnd() - 0.5) * 260] }));
      break;
    case 'barn': {
      // board-and-batten walls, white trim, a gambrel roof with shingle rows, hay loft and big doors
      P.push(part(rbox(900, 600, 1200, 20, 4), 0xb8322a, { p: [0, 300, 0] }, 4));
      for (let x = -420; x <= 420; x += 60) for (const sz of [-1, 1]) P.push(part(rbox(10, 590, 8, 3), 0xa02a22, { p: [x, 300, sz * 603] }));
      for (let z = -570; z <= 570; z += 60) for (const sx of [-1, 1]) P.push(part(rbox(8, 590, 10, 3), 0xa02a22, { p: [sx * 453, 300, z] }));
      for (const [sx, sy] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) P.push(part(rbox(26, 26, 1240, 6), 0xf6f0e0, { p: [sx * 455, sy * 600, 0] }));
      // gambrel roof: steep lower panels, shallow upper panels, shingle courses
      for (const sx of [-1, 1]) {
        P.push(part(rbox(300, 24, 1280, 8), 0x5a3020, { p: [sx * 360, 720, 0], r: [0, 0, sx * -1.0] }, 2));
        P.push(part(rbox(320, 24, 1280, 8), 0x5a3020, { p: [sx * 130, 905, 0], r: [0, 0, sx * -0.38] }, 2));
        for (let k = 0; k < 7; k++) P.push(part(rbox(6, 10, 1282, 3), 0x4a2618, { p: [sx * (250 + k * 30), 610 + k * 47 + 120, 0], r: [0, 0, sx * -1.0] }));
      }
      P.push(part(rbox(30, 30, 1300, 8), 0x3a1e12, { p: [0, 965, 0] }));
      // gable end with doors and loft (front face at z = 600)
      for (const sz of [-1, 1]) P.push(part(cyl(0.01, 450, 340, 4, false), 0xb8322a, { p: [0, 770, sz * 598], r: [0, Math.PI / 4, 0], s: [1, 1, 0.02] }));
      P.push(part(rbox(380, 420, 20, 10), 0x8c2620, { p: [0, 210, 610] }, 2));
      for (const x of [-95, 95]) { P.push(part(rbox(20, 420, 24, 6), 0xf6f0e0, { p: [x * 2, 210, 614] })); for (const r of [0.92, -0.92]) P.push(part(rbox(18, 460, 22, 6), 0xf6f0e0, { p: [x, 210, 616], r: [0, 0, r] })); }
      P.push(part(rbox(400, 22, 26, 6), 0xf6f0e0, { p: [0, 420, 614] }));
      P.push(part(rbox(180, 140, 20, 8), 0x3a2416, { p: [0, 750, 606] }));
      P.push(part(rbox(200, 16, 26, 5), 0xf6f0e0, { p: [0, 828, 610] }));
      P.push(part(rbox(16, 150, 26, 5), 0xf6f0e0, { p: [-98, 750, 610] }));
      P.push(part(rbox(16, 150, 26, 5), 0xf6f0e0, { p: [98, 750, 610] }));
      for (let i = 0; i < 12; i++) P.push(part(capsule(3, 50, 6), 0xe6c35c, { p: [-70 + i * 12, 690 + (i % 3) * 6, 618], r: [Math.PI / 2 + 0.6, (rnd() - 0.5), 0] }));
      P.push(part(cyl(8, 8, 260, 12), 0x333333, { p: [0, 870, 660], r: [Math.PI / 2, 0, 0] }));
      P.push(part(sphere(30, 16, 12), 0x888888, { p: [0, 870, 780] }));
      break;
    }
    case 'gate':
      for (const x of [-200, 200]) P.push(part(rbox(18, 170, 18, 4), WOOD, { p: [x, 85, 0] }, 1));
      for (let i = 0; i < 4; i++) P.push(part(rbox(400, 12, 6, 3), 0xb4b0a6, { p: [0, 30 + i * 35, 0] }, 1));
      P.push(part(rbox(400, 12, 6, 3), 0xb4b0a6, { p: [0, 80, 4], r: [0, 0, 0.32] }, 1));
      break;
    case 'padlock':
      P.push(part(rbox(30, 34, 14, 6), 0xd4a84a, { p: [0, 70, 0] }, 1));
      P.push(part(torus(10, 3, 6, 14, Math.PI), 0xb8b8b8, { p: [0, 87, 0] }));
      P.push(part(cyl(3, 3, 2, 8), 0x222222, { p: [0, 66, 7.5], r: [Math.PI / 2, 0, 0] }));
      return scaled(merge(P), 2);
    case 'pigpenFence': {
      const hx = 520, hz = 700, gap = 170;
      const rail = (x1: number, z1: number, x2: number, z2: number) => {
        const len = Math.hypot(x2 - x1, z2 - z1), ang = Math.atan2(x2 - x1, z2 - z1);
        for (const y of [35, 75]) P.push(part(rbox(6, 10, len, 3), WOOD_D, { p: [(x1 + x2) / 2, y, (z1 + z2) / 2], r: [0, ang, 0] }, 1));
        const n = Math.max(1, Math.round(len / 150));
        for (let i = 0; i <= n; i++) P.push(part(rbox(12, 100, 12, 3), WOOD, { p: [x1 + ((x2 - x1) * i) / n, 50, z1 + ((z2 - z1) * i) / n] }, 1));
      };
      rail(-hx, -hz, -hx, hz); rail(hx, -hz, hx, hz);
      for (const z of [-hz, hz]) { rail(-hx, z, -gap, z); rail(gap, z, hx, z); }
      // the pig, wallowing happily
      P.push(part(sphere(70, 16, 12), 0xf2a6b4, { p: [300, 40, 200], s: [1, 0.7, 1.4] }, 3));
      P.push(part(sphere(40, 14, 10), 0xf2a6b4, { p: [300, 55, 310] }, 2));
      P.push(part(cyl(18, 20, 16, 14), 0xe88a9c, { p: [300, 50, 352], r: [Math.PI / 2, 0, 0] }));
      for (const sx of [-1, 1]) {
        P.push(part(sphere(4, 8, 6), 0x222222, { p: [300 + sx * 7, 50, 361] }));
        P.push(part(sphere(5, 8, 6), 0x222222, { p: [300 + sx * 16, 72, 340] }));
        P.push(part(cone(12, 22, 8), 0xf2a6b4, { p: [300 + sx * 24, 92, 300], r: [0, 0, sx * -0.4] }, 1));
      }
      P.push(part(torus(8, 2.5, 6, 12), 0xf2a6b4, { p: [300, 60, 100], r: [0, Math.PI / 2, 0] }));
      break;
    }
    case 'mudPuddle':
      P.push(part(cyl(500, 520, 3, 28), 0x5e4024, { p: [0, 1.5, 0], s: [1, 1, 1.5] }));
      for (let i = 0; i < 8; i++) P.push(part(sphere(40, 8, 6), 0x4e341c, { p: [(rnd() - 0.5) * 700, 4, (rnd() - 0.5) * 1100], s: [1, 0.2, 1] }));
      break;
    case 'nestBox':
      P.push(part(rbox(80, 60, 70, 6), WOOD, { p: [0, 30, 0] }, 2));
      P.push(part(rbox(64, 20, 54, 6), STRAW, { p: [0, 58, 0] }, 3));
      P.push(part(sphere(10, 10, 8), 0xf6ead2, { p: [8, 68, 0], s: [0.8, 1, 0.8] }));
      break;
    case 'coop': {
      // a hen house over the road: board walls with window gaps, gable roof; 2600 cm long along z
      const L = 2600, half = 165, H = 260;
      for (const sx of [-1, 1]) {
        for (let z = -L / 2; z < L / 2; z += 200) {
          P.push(part(rbox(16, H, 120, 5), 0xc89b62, { p: [sx * half, H / 2, z + 60] }, 2));
          P.push(part(rbox(16, 70, 80, 4), 0xc89b62, { p: [sx * half, 35, z + 160] }, 2));
          P.push(part(rbox(16, 50, 80, 4), 0xc89b62, { p: [sx * half, H - 25, z + 160] }, 2));
        }
        P.push(part(rbox(30, 20, L + 40, 6), 0x8a5a2e, { p: [sx * half, H + 5, 0] }, 1));
        P.push(part(rbox(260, 16, L + 120, 6), 0xa0402c, { p: [sx * 110, H + 70, 0], r: [0, 0, sx * -0.62] }, 3));
      }
      for (let z = -L / 2; z <= L / 2; z += 400) P.push(part(rbox(10, 10, 10, 2), 0xf2f2f2, { p: [0, H + 140, z] }));
      P.push(part(rbox(30, 30, L + 120, 8), 0x7a3020, { p: [0, H + 140, 0] }, 1));
      for (let i = 0; i < 30; i++) P.push(part(cone(4, 30, 4), STRAW, { p: [(rnd() - 0.5) * 300, 6, (rnd() - 0.5) * L], r: [Math.PI / 2, rnd() * 6, 0] }));
      break;
    }
    case 'silo': {
      P.push(part(cyl(390, 390, 1300, 32), 0xc5cdd3, { p: [0, 650, 0] }, 6));
      for (let y = 150; y < 1300; y += 180) P.push(part(torus(392, 6, 6, 32), 0x9aa5ad, { p: [0, y, 0], r: [Math.PI / 2, 0, 0] }));
      P.push(part(sphere(395, 24, 12), 0xd63a2a, { p: [0, 1300, 0], s: [1, 0.45, 1] }, 4));
      P.push(part(rbox(80, 140, 20, 10), 0x6b7b85, { p: [0, 70, 392] }));
      break;
    }
    case 'cornStalk':
      P.push(part(cyl(7, 10, 440, 8), 0x6aa83a, { p: [0, 220, 0] }, 2));
      for (let i = 0; i < 5; i++) P.push(part(capsule(10, 140, 6), 0x7cbf45, { p: [Math.cos(i * 2.1) * 50, 120 + i * 60, Math.sin(i * 2.1) * 50], r: [Math.sin(i * 2.1) * 0.9, 0, Math.cos(i * 2.1) * 0.9], s: [1, 1, 0.3] }, 2));
      P.push(part(capsule(16, 60, 8), 0xf2c84b, { p: [18, 260, 0], r: [0, 0, -0.4] }, 2));
      P.push(part(cone(18, 70, 8), 0x9ccf65, { p: [14, 240, 0], r: [0, 0, -0.4] }, 2));
      P.push(part(cone(12, 60, 6), 0xd9b86a, { p: [0, 470, 0] }, 2));
      break;
    case 'seedSack':
      P.push(part(sphere(55, 14, 12), 0xd6b98a, { p: [0, 55, 0], s: [1, 1.1, 0.8] }, 6));
      P.push(part(cyl(14, 25, 30, 12), 0xd6b98a, { p: [0, 125, 0] }, 2));
      P.push(part(torus(15, 4, 6, 12), 0x8a5a2e, { p: [0, 120, 0], r: [Math.PI / 2, 0, 0] }));
      P.push(part(rbox(50, 30, 4, 4), 0xc8352b, { p: [0, 60, 44] }));
      break;
    case 'strawPile':
      for (let i = 0; i < 10; i++) P.push(part(sphere(50, 8, 6), i % 2 ? STRAW : 0xd9b24c, { p: [(rnd() - 0.5) * 120, 20 + rnd() * 30, (rnd() - 0.5) * 120], s: [1, 0.5, 1] }, 6));
      break;
    case 'banner': {
      // start/finish: two posts and a hessian seed-sack banner with a checkered stripe
      for (const sx of [-1, 1]) P.push(part(rbox(20, 330, 20, 5), WOOD, { p: [sx * 215, 165, 0] }, 1));
      P.push(part(rbox(440, 90, 8, 6), 0xd6b98a, { p: [0, 290, 0] }, 2));
      for (let i = 0; i < 11; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2 === 0) P.push(part(rbox(38, 22, 3, 2), 0x222222, { p: [-190 + i * 38, 262 + j * 22, 5] }));
      for (let i = 0; i < 4; i++) P.push(part(sphere(14, 8, 6), RED, { p: [-120 + i * 80, 318, 6] }));
      break;
    }
    case 'pitchfork':
      P.push(part(cyl(4, 4, 300, 8), WOOD, { p: [0, 150, 0], r: [0, 0, 0.25] }));
      for (let i = -1; i <= 1; i++) P.push(part(capsule(2, 60), 0x888888, { p: [-75 + i * 9, 320, 0], r: [0, 0, 0.25] }));
      P.push(part(rbox(30, 8, 6, 2), 0x888888, { p: [-70, 285, 0], r: [0, 0, 0.25] }));
      break;
    case 'shovel':
      P.push(part(cyl(4, 4, 260, 8), WOOD, { p: [0, 130, 0], r: [0, 0, -0.3] }));
      P.push(part(rbox(50, 70, 6, 8), 0x8a9aa4, { p: [40, 18, 0], r: [0, 0, -0.3] }, 1));
      P.push(part(torus(12, 3, 6, 12), WOOD_D, { p: [-42, 260, 0] }));
      break;
    case 'tree': {
      // a big old oak: flared trunk with roots, a few heavy limbs, a canopy of leafy clumps
      P.push(part(lathe([[125, 0], [92, 40], [72, 160], [64, 420], [58, 720], [40, 760]], 40), 0x7a5230, { f: 'bark' }, 8));
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + rnd() * 0.4; P.push(part(capsule(22, 120, 16), 0x6e4a2b, { p: [Math.cos(a) * 95, 14, Math.sin(a) * 95], r: [Math.PI / 2, a + Math.PI / 2, 0], s: [1, 1, 0.6], f: 'bark' }, 4)); }
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.4; P.push(part(cyl(18, 34, 380, 16), 0x7a5230, { p: [Math.cos(a) * 140, 760, Math.sin(a) * 140], r: [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9], f: 'bark' }, 4)); }
      for (let i = 0; i < 16; i++) {
        const a = rnd() * Math.PI * 2, rr = 120 + rnd() * 260, y = 860 + rnd() * 420 - rr * 0.35;
        P.push(part(sphere(170 + rnd() * 90, 18, 14), [0x4f9a35, GREEN, 0x66ad3f, 0x3f8a2e][i % 4], { p: [Math.cos(a) * rr, y, Math.sin(a) * rr], s: [1, 0.78, 1], f: 'leaf' }, 30));
      }
      P.push(part(sphere(260, 18, 14), 0x5aa83a, { p: [0, 1240, 0], s: [1, 0.7, 1], f: 'leaf' }, 30));
      break;
    }
  }
  return merge(P);
}

function scaled(g: THREE.BufferGeometry, s: number): THREE.BufferGeometry {
  g.scale(s, s, s);
  g.computeBoundingSphere();
  return g;
}

const cache = new Map<PropKind, THREE.BufferGeometry>();
export function propGeo(kind: PropKind): THREE.BufferGeometry {
  let g = cache.get(kind);
  if (!g) { g = build(kind); cache.set(kind, g); }
  return g;
}

/** Some props only stretch along the road (coop length). */
export function propScale(kind: PropKind, s: number): [number, number, number] {
  return kind === 'coop' ? [1, 1, s] : [s, s, s];
}

export const ALL_PROPS: PropKind[] = ['cabbage', 'tomatoPlant', 'carrot', 'lettuce', 'pumpkin', 'sunflower', 'hose', 'wateringCan', 'flowerpot', 'fencePost', 'fence', 'boot', 'bucket', 'rock', 'tyre', 'tractor', 'hayBale', 'trough', 'barn', 'gate', 'padlock', 'pigpenFence', 'mudPuddle', 'nestBox', 'coop', 'silo', 'cornStalk', 'seedSack', 'strawPile', 'banner', 'pitchfork', 'shovel', 'tree'];
