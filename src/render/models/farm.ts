import * as THREE from 'three';
import { vertexClay } from '../clay';
import { capsule, cone, cyl, merge, part, rbox, sphere, torus } from '../geo';

/** Farm folk and machines (all original): each a group facing +z, feet at y = 0, with the parts that move named. */
type G = THREE.BufferGeometry;
const mesh = (parts: G[]): THREE.Mesh => { const m = new THREE.Mesh(merge(parts), vertexClay()); m.castShadow = true; m.receiveShadow = true; return m; };
const RED = 0xd63a2a, RUBBER = 0x2a2a2a, HUB = 0xe3b22c, PINK = 0xf2a6b4, PINK_D = 0xe88a9c, BLACK = 0x1d1d1d, WHITE = 0xf6f0e0;

function wheel(r: number, w: number): G {
  const P: G[] = [];
  P.push(part(torus(r * 0.72, r * 0.3, 10, 28), RUBBER, { r: [0, Math.PI / 2, 0], f: 'rubber' }, r * 0.02));
  const n = Math.round(r / 7);
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; P.push(part(rbox(w * 0.9, r * 0.16, r * 0.22, 3, 1), 0x222222, { p: [0, Math.sin(a) * r * 0.98, Math.cos(a) * r * 0.98], r: [a, 0, 0], f: 'rubber' })); }
  P.push(part(cyl(r * 0.46, r * 0.46, w * 0.7, 20), HUB, { r: [0, 0, Math.PI / 2], f: 'paint' }, 1));
  P.push(part(cyl(r * 0.12, r * 0.12, w * 0.9, 10), 0x888888, { r: [0, 0, Math.PI / 2], f: 'metal' }));
  return merge(P);
}

export type Tractor = { group: THREE.Group; wheels: THREE.Mesh[]; radii: number[]; body: THREE.Mesh };

/** A chunky red tractor (optionally towing a muck spreader), with a driver in a flat cap. */
export function makeTractor(spreader = false): Tractor {
  const g = new THREE.Group();
  const P: G[] = [];
  P.push(part(rbox(170, 90, 420, 20, 2), RED, { p: [0, 120, 20], f: 'paint' }, 3));
  P.push(part(rbox(150, 110, 200, 30, 2), RED, { p: [0, 200, 120], f: 'paint' }, 3));
  P.push(part(rbox(130, 80, 14, 8, 1), 0x555555, { p: [0, 190, 224], f: 'metal' }));
  for (let i = 0; i < 5; i++) P.push(part(rbox(120, 6, 16, 2, 1), 0x333333, { p: [0, 160 + i * 14, 228], f: 'metal' }));
  for (const sx of [-1, 1]) P.push(part(sphere(16, 12, 10), 0xfff3b0, { p: [sx * 55, 230, 222], f: 'glass' }));
  P.push(part(cyl(9, 9, 150, 10), 0x333333, { p: [45, 300, 170], f: 'metal' }));
  P.push(part(cyl(13, 9, 16, 10), 0x333333, { p: [45, 380, 170], f: 'metal' }));
  // cab: four posts, roof, back glass, a seat and a steering wheel
  for (const [x, z] of [[-75, -150], [75, -150], [-75, -10], [75, -10]]) P.push(part(cyl(6, 6, 220, 8), 0x333333, { p: [x, 280, z], f: 'metal' }));
  P.push(part(rbox(190, 18, 190, 8, 1), RED, { p: [0, 395, -80], f: 'paint' }, 2));
  P.push(part(rbox(150, 140, 6, 6, 1), 0x8fd0f0, { p: [0, 300, -150], f: 'glass' }));
  P.push(part(rbox(80, 20, 70, 8, 1), 0x333333, { p: [0, 210, -100], f: 'rubber' }));
  P.push(part(torus(24, 3, 6, 18), 0x222222, { p: [0, 270, -30], r: [-0.9, 0, 0], f: 'rubber' }));
  // mudguards over the big wheels
  for (const sx of [-1, 1]) P.push(part(torus(130, 12, 6, 20, Math.PI), 0xb8322a, { p: [sx * 150, 125, -110], r: [0, Math.PI / 2, 0], f: 'paint' }));
  // the driver: round clay face, flat cap, green jacket
  P.push(part(rbox(70, 80, 50, 20, 2), 0x3f7a4a, { p: [0, 255, -95], f: 'burlap' }, 2));
  P.push(part(sphere(30, 16, 12), 0xf0b89a, { p: [0, 318, -92] }, 1));
  P.push(part(sphere(9, 10, 8), 0xe07a6a, { p: [0, 316, -62] }));
  P.push(part(cyl(33, 33, 14, 18), 0x7a6a50, { p: [0, 345, -92], f: 'burlap' }, 1));
  P.push(part(rbox(50, 6, 30, 3, 1), 0x7a6a50, { p: [0, 342, -62], f: 'burlap' }));
  if (spreader) {
    // muck spreader on two wheels behind, heaped with brown muck
    P.push(part(rbox(20, 20, 160, 6, 1), 0x444444, { p: [0, 70, -300], f: 'metal' }));
    P.push(part(rbox(200, 110, 360, 12, 2), 0x2f7a46, { p: [0, 150, -540], f: 'paint' }, 2));
    P.push(part(sphere(150, 16, 10), 0x5e4024, { p: [0, 205, -540], s: [0.62, 0.35, 1.15], f: 'soil' }, 14));
    for (let i = 0; i < 4; i++) P.push(part(cyl(10, 10, 210, 10), 0x6b7b85, { p: [0, 170, -730 - (i % 2) * 6], r: [0, 0, Math.PI / 2], f: 'rust' }));
  }
  const body = mesh(P);
  g.add(body);
  const wheels: THREE.Mesh[] = [], radii: number[] = [];
  const add = (r: number, w: number, x: number, z: number) => { const m = new THREE.Mesh(wheel(r, w), vertexClay()); m.position.set(x, r, z); m.castShadow = true; g.add(m); wheels.push(m); radii.push(r); };
  for (const sx of [-1, 1]) { add(120, 70, sx * 150, -110); add(62, 44, sx * 105, 160); if (spreader) add(75, 40, sx * 125, -560); }
  return { group: g, wheels, radii, body };
}

export type Walker = { group: THREE.Group; legs: THREE.Mesh[]; head: THREE.Object3D; tail?: THREE.Mesh };

function legs(g: THREE.Group, color: number, r: number, h: number, at: [number, number][]): THREE.Mesh[] {
  return at.map(([x, z]) => {
    const m = mesh([part(capsule(r, h - r * 2, 10), color, { p: [0, -h / 2, 0] }), part(sphere(r * 1.15, 10, 8), 0x3a2a20, { p: [0, -h + r * 0.4, 0], s: [1, 0.6, 1.2] })]);
    m.position.set(x, h, z);
    g.add(m);
    return m;
  });
}

/** A round pink pig with a curly tail. */
export function makePig(): Walker {
  const g = new THREE.Group();
  g.add(mesh([
    part(sphere(60, 22, 16), PINK, { p: [0, 80, 0], s: [0.9, 0.82, 1.35] }, 3),
    part(sphere(12, 10, 8), PINK_D, { p: [25, 105, -10], s: [1, 0.5, 1.4] }),
    part(sphere(14, 10, 8), 0x8a6a5a, { p: [-30, 95, 30], s: [1.5, 0.3, 1.2], f: 'soil' }),
  ]));
  const head = new THREE.Group();
  head.position.set(0, 95, 70);
  head.add(mesh([
    part(sphere(42, 20, 14), PINK, { s: [1, 0.95, 0.95] }, 2),
    part(cyl(19, 21, 18, 18), PINK_D, { p: [0, -8, 40], r: [Math.PI / 2, 0, 0] }, 1),
    ...[-1, 1].flatMap((sx) => [
      part(sphere(4, 8, 6), 0x6a3a3a, { p: [sx * 7, -8, 50] }),
      part(sphere(6, 10, 8), WHITE, { p: [sx * 17, 12, 34], f: 'egg' }),
      part(sphere(3.2, 8, 6), BLACK, { p: [sx * 17, 13, 39] }),
      part(cone(15, 30, 10), PINK, { p: [sx * 26, 34, 4], r: [0.5, 0, sx * -0.5] }, 1),
    ]),
  ]));
  g.add(head);
  const tail = mesh([part(torus(9, 3, 6, 18, Math.PI * 1.7), PINK, {})]);
  tail.position.set(0, 100, -82);
  g.add(tail);
  return { group: g, legs: legs(g, PINK, 11, 48, [[-30, 40], [30, 40], [-30, -40], [30, -40]]), head, tail };
}

/** A black-and-white farm sheepdog. */
export function makeDog(): Walker {
  const g = new THREE.Group();
  g.add(mesh([
    part(capsule(30, 80, 14), BLACK, { p: [0, 80, 0], r: [Math.PI / 2, 0, 0] }, 2),
    part(sphere(30, 14, 10), WHITE, { p: [0, 70, 50], s: [0.9, 1, 0.8] }, 2),
    part(sphere(16, 10, 8), WHITE, { p: [0, 98, 30], s: [1.6, 0.6, 1] }),
  ]));
  const head = new THREE.Group();
  head.position.set(0, 115, 75);
  head.add(mesh([
    part(sphere(28, 16, 12), BLACK, {}, 1),
    part(capsule(13, 22, 10), WHITE, { p: [0, -8, 30], r: [Math.PI / 2, 0, 0] }),
    part(sphere(7, 8, 6), BLACK, { p: [0, -4, 48] }),
    part(capsule(4, 20, 6), 0xe86a7a, { p: [0, -20, 40], r: [0.5, 0, 0] }),
    ...[-1, 1].flatMap((sx) => [
      part(sphere(6, 10, 8), WHITE, { p: [sx * 12, 8, 22], f: 'egg' }),
      part(sphere(3, 8, 6), 0x3a2410, { p: [sx * 12, 9, 27] }),
      part(cone(10, 26, 8), BLACK, { p: [sx * 17, 26, -4], r: [0.3, 0, sx * -0.4] }),
    ]),
  ]));
  g.add(head);
  const tail = mesh([part(capsule(9, 60, 10), BLACK, { p: [0, 0, -30], r: [Math.PI / 2 - 0.5, 0, 0] }), part(sphere(10, 10, 8), WHITE, { p: [0, 26, -56] })]);
  tail.position.set(0, 90, -55);
  g.add(tail);
  return { group: g, legs: legs(g, BLACK, 8, 60, [[-16, 40], [16, 40], [-16, -40], [16, -40]]), head, tail };
}

export type Crow = { group: THREE.Group; wings: THREE.Mesh[] };
/** A glossy black crow; wings flap from the shoulders. */
export function makeCrow(): Crow {
  const g = new THREE.Group();
  g.add(mesh([
    part(sphere(16, 14, 10), 0x16161c, { p: [0, 24, 0], s: [0.8, 0.8, 1.3], f: 'feather' }),
    part(sphere(11, 12, 10), 0x16161c, { p: [0, 34, 17], f: 'feather' }),
    part(cone(4.5, 16, 8), 0x2a2a2a, { p: [0, 33, 31], r: [Math.PI / 2, 0, 0] }),
    part(rbox(14, 3, 22, 1.5, 1), 0x16161c, { p: [0, 26, -24], r: [0.3, 0, 0], f: 'feather' }),
    ...[-1, 1].map((sx) => part(sphere(2.2, 8, 6), 0xf2c21c, { p: [sx * 6, 37, 24] })),
    ...[-1, 1].map((sx) => part(capsule(1.2, 12, 6), 0x3a3a3a, { p: [sx * 5, 6, 0] })),
  ]));
  const wings = [-1, 1].map((sx) => {
    const w = mesh([part(sphere(14, 12, 8), 0x1d1d24, { p: [sx * 16, 0, -4], s: [1.6, 0.2, 1], f: 'feather' })]);
    w.position.set(sx * 6, 27, 0);
    g.add(w);
    return w;
  });
  return { group: g, wings };
}

export type Farmer = { group: THREE.Group; arm: THREE.Object3D; head: THREE.Object3D };
/** The farmer: round and rosy, green overalls, check shirt, wide straw hat, yellow boots. */
export function makeFarmer(): Farmer {
  const g = new THREE.Group();
  g.add(mesh([
    ...[-1, 1].flatMap((sx) => [
      part(rbox(36, 60, 56, 14, 2), 0xe3b22c, { p: [sx * 26, 30, 6], f: 'rubber' }, 1),
      part(capsule(20, 90, 10), 0x2f6a46, { p: [sx * 26, 120, 0], f: 'burlap' }, 1),
    ]),
    part(sphere(70, 22, 16), 0x2f6a46, { p: [0, 220, 0], s: [1, 1.1, 0.85], f: 'burlap' }, 3),
    part(rbox(120, 70, 30, 12, 1), 0xc0503a, { p: [0, 290, 6], f: 'burlap' }, 2),
    ...[-1, 1].map((sx) => part(rbox(10, 90, 6, 3, 1), 0x2f6a46, { p: [sx * 30, 275, 50], r: [0.15, 0, 0], f: 'burlap' })),
    part(capsule(20, 60, 10), 0xc0503a, { p: [-80, 250, 0], r: [0, 0, 0.35], f: 'burlap' }, 1),
    part(sphere(18, 12, 10), 0xf0b89a, { p: [-95, 205, 6] }),
  ]));
  const head = new THREE.Group();
  head.position.set(0, 345, 0);
  head.add(mesh([
    part(sphere(46, 20, 16), 0xf0b89a, {}, 1.5),
    part(sphere(13, 12, 10), 0xe07a6a, { p: [0, -4, 44] }),
    ...[-1, 1].flatMap((sx) => [
      part(sphere(10, 10, 8), 0xe89a90, { p: [sx * 28, -10, 34], s: [1, 0.6, 0.5] }),
      part(sphere(6, 10, 8), WHITE, { p: [sx * 15, 12, 40], f: 'egg' }),
      part(sphere(3.5, 8, 6), BLACK, { p: [sx * 15, 12, 45] }),
      part(rbox(18, 5, 4, 2, 1), 0x8a6a4a, { p: [sx * 16, 26, 42], r: [0, 0, sx * -0.3] }),
    ]),
    part(rbox(30, 6, 6, 3, 1), 0x8a3a30, { p: [0, -24, 40] }),
    part(cyl(90, 90, 8, 28), 0xe6c35c, { p: [0, 34, 0], f: 'straw' }, 2),
    part(cyl(46, 50, 46, 22), 0xe6c35c, { p: [0, 58, 0], f: 'straw' }, 2),
    part(cyl(50, 50, 10, 22), 0xc8352b, { p: [0, 44, 0], f: 'burlap' }),
  ]));
  g.add(head);
  // right arm pivots at the shoulder: raised, shaking a fist
  const arm = new THREE.Group();
  arm.position.set(80, 290, 0);
  arm.add(mesh([part(capsule(20, 70, 10), 0xc0503a, { p: [0, 45, 0], f: 'burlap' }, 1), part(sphere(22, 12, 10), 0xf0b89a, { p: [0, 100, 0] })]));
  g.add(arm);
  return { group: g, arm, head };
}

/** A ginger cat sitting on a post; the head follows the karts. */
export function makeCat(): { group: THREE.Group; head: THREE.Object3D; tail: THREE.Mesh } {
  const g = new THREE.Group();
  const GINGER = 0xe8913a, CREAM = 0xf6dcb0;
  g.add(mesh([
    part(sphere(26, 16, 12), GINGER, { p: [0, 30, 0], s: [0.9, 1.15, 1] }, 1),
    part(sphere(16, 12, 10), CREAM, { p: [0, 30, 16], s: [0.9, 1.2, 0.6] }),
    ...[-1, 1].map((sx) => part(sphere(9, 10, 8), GINGER, { p: [sx * 12, 6, 16], s: [1, 0.7, 1.4] })),
    ...[0, 1, 2].map((i) => part(rbox(26, 3, 8, 1, 1), 0xc06a20, { p: [0, 22 + i * 12, -24], r: [0.2, 0, 0] })),
  ]));
  const head = new THREE.Group();
  head.position.set(0, 66, 4);
  head.add(mesh([
    part(sphere(20, 16, 12), GINGER, { s: [1.1, 0.95, 1] }, 0.5),
    part(sphere(9, 10, 8), CREAM, { p: [0, -6, 15], s: [1.3, 0.8, 0.8] }),
    part(sphere(3, 8, 6), 0xe86a7a, { p: [0, -2, 21] }),
    ...[-1, 1].flatMap((sx) => [
      part(cone(9, 16, 8), GINGER, { p: [sx * 12, 19, 0], r: [0, 0, sx * -0.3] }),
      part(sphere(5, 10, 8), 0x9ad45b, { p: [sx * 8, 4, 16], s: [1, 1.2, 0.6], f: 'glass' }),
      part(sphere(2, 6, 4), BLACK, { p: [sx * 8, 4, 19], s: [0.4, 1.2, 0.4] }),
    ]),
  ]));
  g.add(head);
  const tail = mesh([part(capsule(5, 50, 8), GINGER, { p: [0, 0, -25], r: [Math.PI / 2 + 0.6, 0, 0] })]);
  tail.position.set(0, 12, -18);
  g.add(tail);
  return { group: g, head, tail };
}

/** Front half of a cow at her stall gate: the head pokes out over the gate. */
export function makeCow(): { group: THREE.Group; head: THREE.Object3D } {
  const g = new THREE.Group();
  g.add(mesh([
    part(rbox(150, 150, 260, 50, 2), WHITE, { p: [0, 160, -120] }, 4),
    part(sphere(50, 14, 10), BLACK, { p: [55, 190, -90], s: [0.4, 1, 1.2] }, 3),
    part(sphere(40, 14, 10), BLACK, { p: [-55, 160, -170], s: [0.4, 1, 1.1] }, 3),
  ]));
  const head = new THREE.Group();
  head.position.set(0, 200, 30);
  head.add(mesh([
    part(rbox(80, 90, 110, 34, 2), WHITE, { p: [0, 0, 30] }, 2),
    part(sphere(30, 12, 10), BLACK, { p: [20, 20, 20], s: [0.6, 1, 1] }),
    part(rbox(86, 50, 40, 20, 2), 0xf2b6c0, { p: [0, -24, 88] }, 1),
    ...[-1, 1].flatMap((sx) => [
      part(sphere(5, 8, 6), 0x7a4a4a, { p: [sx * 16, -24, 108] }),
      part(sphere(9, 10, 8), WHITE, { p: [sx * 34, 18, 60], f: 'egg' }),
      part(sphere(5, 8, 6), BLACK, { p: [sx * 36, 18, 66] }),
      part(cone(9, 34, 8), 0xf0e4c0, { p: [sx * 36, 52, 0], r: [0, 0, sx * -0.9], f: 'egg' }),
      part(sphere(18, 10, 8), WHITE, { p: [sx * 55, 22, 0], s: [1.4, 0.5, 0.8] }),
    ]),
  ]));
  g.add(head);
  return { group: g, head };
}

/** A goat at her stall: white, little horns, a beard. */
export function makeGoat(): { group: THREE.Group; head: THREE.Object3D } {
  const g = new THREE.Group();
  g.add(mesh([part(rbox(90, 90, 170, 34, 2), 0xe8e0d0, { p: [0, 110, -80] }, 3)]));
  const head = new THREE.Group();
  head.position.set(0, 150, 10);
  head.add(mesh([
    part(rbox(50, 60, 80, 22, 2), 0xe8e0d0, { p: [0, 0, 20] }, 2),
    part(cone(8, 34, 8), 0xc8c0b0, { p: [0, -40, 46], r: [Math.PI, 0, 0] }),
    ...[-1, 1].flatMap((sx) => [
      part(torus(16, 4, 6, 14, Math.PI), 0x8a7a60, { p: [sx * 14, 34, -6], r: [0, Math.PI / 2, 0] }),
      part(sphere(7, 10, 8), 0xf2c21c, { p: [sx * 22, 12, 42], f: 'glass' }),
      part(rbox(9, 3, 4, 1, 1), BLACK, { p: [sx * 22, 12, 48] }),
      part(sphere(12, 10, 8), 0xe8e0d0, { p: [sx * 36, 10, 6], s: [1.6, 0.4, 0.7] }),
    ]),
  ]));
  g.add(head);
  return { group: g, head };
}

/** A lamp hanging on a cord: metal shade and a glowing bulb (bulb uses its own unlit material). */
export function makeLamp(cord: number): { group: THREE.Group; bulb: THREE.Mesh } {
  const g = new THREE.Group();
  g.add(mesh([
    part(cyl(1.5, 1.5, cord, 6), 0x222222, { p: [0, cord / 2, 0] }),
    part(cone(30, 26, 18), 0x3f7a4a, { p: [0, 2, 0], f: 'paint' }),
  ]));
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(11, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffd890 }));
  bulb.position.y = -10;
  g.add(bulb);
  return { group: g, bulb };
}
