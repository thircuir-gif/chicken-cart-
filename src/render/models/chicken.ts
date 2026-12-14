import * as THREE from 'three';
import type { ChickenDef } from '../../data/chickens';
import { vertexClay } from '../clay';
import { cone, merge, part, sphere, capsule, cyl, torus, rbox } from '../geo';
import { seeded } from '../noise';

export type Pose = 'drive' | 'boost' | 'hit' | 'cheer' | 'sad' | 'run';
export const POSE_RATE = 12; // stop-motion: poses change 12 times a second

export type ChickenRig = {
  group: THREE.Group;
  /** The neck pivot holding the whole head (comb, beak, eyes): for look-back turns and hiding it from a first-person camera. */
  head: THREE.Object3D;
  setPose(p: Pose, time: number): void;
};

type Look = ChickenDef['look'] & { angry?: boolean; legs?: boolean };
type Colors = { body: number; comb: number; accent: number };

const BEAK = 0xf0a640, EYE_W = 0xfdf8ea, EYE_B = 0x141210, IRIS = 0xe0902a, LEG = 0xf0a030;
type G = THREE.BufferGeometry;

/** Lighter (k > 0) or darker (k < 0) version of a colour. */
function shade(c: number, k: number): number {
  const col = new THREE.Color(c);
  return k >= 0 ? col.lerp(new THREE.Color(0xfff6e6), k).getHex() : col.multiplyScalar(1 + k).getHex();
}

/** One soft rounded feather: a flattened, slightly cupped teardrop lying along +z (tip at +z). */
function feather(len: number, wid: number): G {
  const g = new THREE.SphereGeometry(1, 20, 14);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const t = (z + 1) / 2; // 0 base .. 1 tip
    const taper = Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.95)) * (1 - 0.35 * t);
    pos.setXYZ(i, x * wid * taper, y * wid * 0.22 - x * x * wid * 0.12, z * len * 0.5 + len * 0.5);
  }
  g.computeVertexNormals();
  return g;
}

/** Place a ring of overlapping feathers on an ellipsoid surface. */
function featherRows(P: G[], c: number, rnd: () => number, opts: { rx: number; ry: number; rz: number; cy: number; rows: [number, number][]; n: number; len: number; wid: number; skipFront?: number; lift?: number }) {
  for (const [lat, spread] of opts.rows) {
    for (let i = 0; i < opts.n; i++) {
      const a = -Math.PI + (i + (rnd() - 0.5) * 0.3 + (lat * 7 % 1)) / opts.n * Math.PI * 2 * spread;
      if (opts.skipFront !== undefined && Math.abs(Math.sin(a)) < opts.skipFront && Math.cos(a) > 0) continue;
      const x = Math.sin(a) * Math.cos(lat) * opts.rx, y = Math.sin(lat) * opts.ry + opts.cy, z = Math.cos(a) * Math.cos(lat) * opts.rz;
      const k = (rnd() - 0.5) * 0.16 + (lat > 0.3 ? 0.04 : -0.03);
      // lie on the surface, pointing back/down
      const yaw = Math.atan2(-x, -z) * 0.25 + Math.atan2(x, z) + Math.PI;
      P.push(part(feather(opts.len * (0.85 + rnd() * 0.3), opts.wid * (0.85 + rnd() * 0.3)), shade(c, k), { p: [x, y, z], r: [-(opts.lift ?? 0.35) - lat * 0.4, yaw, 0], f: 'feather' }));
    }
  }
}

function bodyGeo(c: Colors, look: Look): G {
  const rnd = seeded(look.big ? 3 : look.fluffy ? 5 : look.angry ? 7 : 9);
  const P: G[] = [];
  const col = c.body;
  // pear-shaped core: fuller at the back and bottom, like a sitting hen
  const core = new THREE.SphereGeometry(12, 48, 36);
  const pos = core.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const back = z < 0 ? 1 + (-z / 12) * 0.12 : 1;
    const low = y < 0 ? 1 + (-y / 12) * 0.08 : 1 - (y / 12) * 0.08;
    pos.setXYZ(i, x * back * low, y * 0.92, z * 1.18 * low);
  }
  core.computeVertexNormals();
  P.push(part(core, col, { f: 'feather' }, 0.5));
  P.push(part(sphere(8.4, 20, 16), shade(col, 0.06), { p: [0, 2.5, 8], s: [1, 1.05, 0.85], f: 'feather' }, 0.4));
  // overlapping feather rows on the back and flanks
  featherRows(P, col, rnd, { rx: 11.6, ry: 10.4, rz: 13.6, cy: 0, rows: [[0.75, 1], [0.45, 1], [0.15, 1], [-0.15, 1]], n: 16, len: 7, wid: 4.2, skipFront: 0.5 });
  // tail
  if (look.big) {
    // rooster: long iridescent sickle feathers arching up and back
    for (let i = 0; i < 7; i++) {
      const sp = (i - 3) / 3;
      const cc = i % 2 ? 0x1b5e43 : 0x123c2e;
      for (let s = 0; s < 4; s++) P.push(part(feather(8, 3.6), s === 3 ? shade(cc, 0.1) : cc, { p: [sp * 3.5, 9 + s * 5.5 - s * s * 1.1, -13 - s * 4.5], r: [-1.25 + s * 0.6, sp * 0.35, 0], f: 'feather' }));
    }
    P.push(part(feather(10, 5), c.accent, { p: [0, 10, -12], r: [-1.1, 0, 0], f: 'feather' }));
  } else {
    const tc = look.tail ? shade(col, -0.25) : col;
    for (let i = 0; i < 9; i++) {
      const sp = (i - 4) / 4;
      P.push(part(feather(10 - Math.abs(sp) * 3, 3.4), shade(tc, (rnd() - 0.5) * 0.15), { p: [sp * 4.5, 7 + (1 - Math.abs(sp)) * 2, -12.5], r: [-1.05 - (1 - Math.abs(sp)) * 0.25, Math.PI + sp * 0.5, sp * 0.4], f: 'feather' }));
    }
  }
  if (look.fluffy) for (let i = 0; i < 40; i++) {
    const a = rnd() * Math.PI * 2, b = rnd() * Math.PI - Math.PI / 2;
    const x = Math.cos(a) * Math.cos(b) * 11.5, y = Math.sin(b) * 9.6 + 1, z = Math.sin(a) * Math.cos(b) * 13.6;
    P.push(part(feather(6, 3.4), shade(col, (rnd() - 0.3) * 0.2), { p: [x, y, z], r: [rnd() * 6, rnd() * 6, 0], f: 'feather' }));
  }
  if (look.speckled) for (let i = 0; i < 70; i++) {
    const a = rnd() * Math.PI * 2, b = rnd() * 1.3 - 0.35;
    const x = Math.cos(a) * Math.cos(b) * 12.4, y = Math.sin(b) * 10.6, z = Math.sin(a) * Math.cos(b) * 14.6;
    P.push(part(sphere(0.9 + rnd() * 0.6, 8, 6), rnd() < 0.7 ? c.accent : shade(c.accent, 0.3), { p: [x, y, z], s: [1, 0.6, 1.4], r: [0, Math.atan2(x, z), 0], f: 'feather' }));
  }
  if (look.bald) {
    for (let i = 0; i < 9; i++) P.push(part(cone(0.9, 6, 12), 0xfaf3e8, { p: [-5 + i * 1.3, 10.5, -5 + rnd() * 5], r: [rnd() - 0.5, 0, rnd() - 0.5], f: 'feather' }));
    for (let i = 0; i < 18; i++) P.push(part(sphere(0.35, 6, 4), 0xd89880, { p: [(rnd() - 0.5) * 18, rnd() * 6 - 1, 11 + rnd() * 2] }));
  }
  if (look.rosette) {
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; P.push(part(rbox(2.2, 0.6, 3.2, 0.3), 0x2b59c3, { p: [Math.cos(a) * 4.2, 3 + Math.sin(a) * 4.2, 14], r: [Math.PI / 2, 0, a + Math.PI / 2], f: 'burlap' })); }
    P.push(part(cyl(2.8, 2.8, 1.4, 32), 0xf2c84b, { p: [0, 3, 14.6], r: [Math.PI / 2, 0, 0], f: 'paint' }));
    P.push(part(cyl(1.6, 1.6, 1.6, 24), 0xf6e7a8, { p: [0, 3, 14.8], r: [Math.PI / 2, 0, 0], f: 'metal' }));
    for (const sx of [-1, 1]) P.push(part(rbox(2.4, 7, 0.5, 0.2), 0x2b59c3, { p: [sx * 1.6, -2.5, 14], r: [0.1, 0, sx * 0.25], f: 'burlap' }));
  }
  if (look.legs) for (const sx of [-1, 1]) {
    P.push(part(feather(7, 4.5), shade(col, -0.1), { p: [sx * 4.5, -8, 1], r: [Math.PI / 2 + 0.2, 0, 0], f: 'feather' }));
    P.push(part(capsule(1.15, 9, 16), LEG, { p: [sx * 4, -14, 0], f: 'clay' }));
    for (let k = 0; k < 6; k++) P.push(part(torus(1.2, 0.22, 8, 20), shade(LEG, -0.12), { p: [sx * 4, -17.5 + k * 1.3, 0], r: [Math.PI / 2, 0, 0] }));
    for (const ta of [-0.5, 0, 0.5, Math.PI]) {
      const fx = Math.sin(ta) * 3, fz = Math.cos(ta) * 3.4;
      P.push(part(capsule(0.75, 3.4, 12), LEG, { p: [sx * 4 + fx * 0.7, -19.5, fz * 0.7], r: [Math.PI / 2, ta, 0] }));
      P.push(part(cone(0.5, 1.4, 12), 0x3a3028, { p: [sx * 4 + fx * 1.3, -19.6, fz * 1.3], r: [Math.PI / 2, ta, 0] }));
    }
  }
  return merge(P);
}

function headGeo(c: Colors, look: Look): G {
  const rnd = seeded(look.big ? 11 : 13);
  const P: G[] = [];
  const skin = look.bald ? 0xeeb59a : c.body;
  P.push(part(sphere(7.5, 20, 16), skin, { s: [0.95, 1.05, 1], f: look.bald ? 'clay' : 'feather' }, 0.35));
  // red face skin around the eyes, cheeks
  for (const sx of [-1, 1]) P.push(part(sphere(3.6, 16, 12), shade(c.comb, 0.15), { p: [sx * 4.1, 0.3, 4.6], s: [0.55, 1, 1], r: [0, sx * 0.5, 0] }, 0.1));
  // neck hackles: long pointed feathers falling down over the shoulders
  if (!look.bald) for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    if (Math.cos(a) > 0.75) continue;
    P.push(part(feather(8, 2.6), shade(look.big ? 0xd88a2a : c.body, (rnd() - 0.4) * 0.2), { p: [Math.sin(a) * 6.2, -4.5, Math.cos(a) * 5.8], r: [Math.PI / 2 + 0.5, a, 0], f: 'feather' }));
  }
  // beak: upper hooked mandible, lower jaw, nostrils
  P.push(part(cone(2.4, 6.4, 32), BEAK, { p: [0, -0.1, 8.6], r: [Math.PI / 2 + 0.12, 0, 0], s: [1, 1, 0.75], f: 'clay' }, 0.1));
  P.push(part(cone(1.8, 4.4, 32), shade(BEAK, -0.08), { p: [0, -1.6, 8], r: [Math.PI / 2 - 0.12, 0, 0], s: [0.9, 1, 0.55], f: 'clay' }));
  for (const sx of [-1, 1]) P.push(part(sphere(0.38, 8, 6), 0x5a3018, { p: [sx * 0.9, 0.9, 8.6], s: [1, 0.6, 1.4] }));
  // comb: a serrated blade with points
  const n = look.big ? 6 : 4, h = look.big ? 6.5 : 4.5;
  P.push(part(rbox(1.8, h * 0.6, 9, 0.8, 4), c.comb, { p: [0, 7.2, 0.8], f: 'clay' }, 0.15));
  for (let i = 0; i < n; i++) {
    const z = 4.5 - i * (9 / (n - 1)), tall = h * (0.75 + 0.4 * Math.sin((i / (n - 1)) * Math.PI));
    P.push(part(capsule(1.15 + (look.big ? 0.3 : 0), tall * 0.5, 16), c.comb, { p: [0, 7.5 + tall * 0.5, z], r: [-(i - n / 2) * 0.12, 0, 0], s: [0.75, 1, 1], f: 'clay' }, 0.1));
  }
  // wattles and earlobes
  for (const sx of [-1, 1]) {
    P.push(part(sphere(1.7, 16, 12), c.comb, { p: [sx * 1.1, -5.2, 6.6], s: [0.7, 1.5, 0.9], f: 'clay' }, 0.1));
    P.push(part(sphere(1.2, 12, 8), look.big ? 0xf5efe2 : shade(c.comb, 0.25), { p: [sx * 6.2, -1.6, 1.4], s: [0.5, 1, 0.9], f: 'clay' }));
  }
  // eyes: white, amber iris, pupil and a catch-light
  for (const sx of [-1, 1]) {
    P.push(part(sphere(2.3, 20, 16), EYE_W, { p: [sx * 4.6, 1.8, 5], f: 'egg' }));
    P.push(part(sphere(1.5, 16, 12), look.angry ? 0xd04a20 : IRIS, { p: [sx * 5.25, 1.95, 6.15], s: [0.7, 1, 1] }));
    P.push(part(sphere(0.9, 12, 10), EYE_B, { p: [sx * 5.55, 2, 6.65], s: [0.7, 1, 1] }));
    P.push(part(sphere(0.32, 8, 6), 0xffffff, { p: [sx * 5.75, 2.55, 7.05] }));
    if (look.angry) P.push(part(capsule(0.9, 4.4, 12), 0x3a2414, { p: [sx * 4.2, 4.6, 5.8], r: [0, 0, sx * 0.6 + Math.PI / 2], f: 'feather' }));
  }
  if (look.fluffy) for (let i = 0; i < 12; i++) P.push(part(feather(5.5, 3.2), shade(c.body, (rnd() - 0.3) * 0.2), { p: [Math.cos(i * 0.52) * 3.5, 6.8, Math.sin(i * 0.52) * 3.5 - 1.5], r: [-1.2 + rnd() * 0.5, i * 0.52, 0], f: 'feather' }));
  return merge(P);
}

/** Eyelids that close for a blink: one hemisphere cap per eye, pivoting on the eye centre. */
function lidGeo(c: Colors, look: Look): G {
  const P: G[] = [];
  for (const sx of [-1, 1]) {
    P.push(part(sphere(2.45, 20, 16), look.bald ? 0xeeb59a : shade(c.body, -0.05), { p: [sx * 4.6, 1.8, 5], f: 'clay' }));
    P.push(part(torus(1.6, 0.18, 8, 24, Math.PI), 0x3a2a20, { p: [sx * 5.9, 1.8, 6.1], r: [0, sx * 0.9, Math.PI], s: [1, 0.35, 1] }));
  }
  return merge(P);
}

function wingGeo(c: Colors, look: Look): G {
  const rnd = seeded(look.big ? 17 : 19);
  const col = look.bald ? 0xeeb59a : c.body;
  const P: G[] = [part(sphere(7, 20, 16), col, { p: [0, -2, -1], s: [0.32, 0.8, 1.2], f: 'feather' }, 0.3)];
  // coverts: small scallops in rows
  for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) P.push(part(feather(4.2, 3), shade(col, (rnd() - 0.5) * 0.12 - r * 0.03), { p: [0.6, 3 - r * 3.2, 5 - i * 3 - r], r: [Math.PI + 0.3, 0, Math.PI / 2], s: [1, 1, 1], f: 'feather' }));
  // primaries: long feathers fanning back
  const pc = look.speckled ? c.accent : look.big ? 0x1b5e43 : shade(col, -0.18);
  for (let i = 0; i < 6; i++) P.push(part(feather(11, 2.8), i % 2 ? pc : shade(pc, 0.08), { p: [0.2, -4 - i * 0.7, -4], r: [Math.PI - 0.15 - i * 0.12, 0, Math.PI / 2], f: 'feather' }));
  return merge(P);
}

const cache = new Map<string, { body: G; head: G; wing: G; lids: G }>();

/** Build a chicken (sitting height ~45 cm with comb), facing +z, origin at seat. */
export function makeChickenRig(colors: Colors, look: Look, key: string): ChickenRig {
  let g = cache.get(key);
  if (!g) { g = { body: bodyGeo(colors, look), head: headGeo(colors, look), wing: wingGeo(colors, look), lids: lidGeo(colors, look) }; cache.set(key, g); }
  const mat = vertexClay();
  const group = new THREE.Group();
  const inner = new THREE.Group();
  group.add(inner);
  const body = new THREE.Mesh(g.body, mat);
  body.position.y = 12;
  const head = new THREE.Mesh(g.head, mat);
  const neck = new THREE.Group();
  neck.position.set(0, 22, 8);
  neck.add(head);
  // lids pivot around the eye line; rotated up and back = open
  const lids = new THREE.Group();
  const lidMesh = new THREE.Mesh(g.lids, mat);
  lids.add(lidMesh);
  head.add(lids);
  const wl = new THREE.Mesh(g.wing, mat), wr = new THREE.Mesh(g.wing, mat);
  const sl = new THREE.Group(), sr = new THREE.Group();
  sl.position.set(-11, 16, 0); sr.position.set(11, 16, 0);
  sl.add(wl); sr.add(wr);
  inner.add(body, neck, sl, sr);
  for (const m of [body, head, wl, wr]) { m.castShadow = true; }
  const scale = look.big ? 1.15 : 1;
  group.scale.setScalar(scale);

  let lastFrame = -1;
  const jit = seeded(key.length * 13 + 7);
  const blinkSeed = (key.charCodeAt(0) % 7) * 0.37;
  return {
    group,
    head: neck,
    setPose(p: Pose, time: number) {
      const frame = Math.floor(time * POSE_RATE);
      if (frame === lastFrame) return;
      lastFrame = frame;
      const t = frame / POSE_RATE;
      // the "boil": tiny frame-to-frame jitter like re-posed plasticine
      inner.scale.set(1 + (jit() - 0.5) * 0.025, 1 + (jit() - 0.5) * 0.025, 1 + (jit() - 0.5) * 0.025);
      inner.position.y = 0; inner.rotation.set(0, 0, 0);
      neck.rotation.set(0, 0, 0); head.position.set(0, 0, 0);
      sl.rotation.set(0, 0, 0); sr.rotation.set(0, 0, 0);
      // blink about every 3 s for two frames; squint when hit
      const bp = (t + blinkSeed) % 3.1;
      const closed = bp < 2 / POSE_RATE || p === 'hit';
      lidMesh.visible = closed;
      switch (p) {
        case 'drive': {
          neck.rotation.x = Math.sin(t * 9) * 0.08;
          head.position.z = Math.sin(t * 9) * 0.8;
          sl.rotation.z = -0.05; sr.rotation.z = 0.05;
          break;
        }
        case 'boost': {
          neck.rotation.x = 0.35;
          head.position.z = 2;
          const f = Math.sin(t * 30) * 0.6;
          sl.rotation.z = -0.9 - f; sr.rotation.z = 0.9 + f;
          break;
        }
        case 'hit': {
          neck.rotation.z = Math.sin(t * 20) * 0.4;
          neck.rotation.x = -0.3;
          sl.rotation.z = -1.4; sr.rotation.z = 1.4;
          inner.position.y = Math.abs(Math.sin(t * 14)) * 3;
          break;
        }
        case 'cheer': {
          const f = Math.sin(t * 16);
          sl.rotation.z = -1.6 - f * 0.5; sr.rotation.z = 1.6 + f * 0.5;
          inner.position.y = Math.abs(Math.sin(t * 8)) * 5;
          neck.rotation.x = -0.4;
          break;
        }
        case 'sad': {
          neck.rotation.x = 0.6;
          sl.rotation.z = 0.2; sr.rotation.z = -0.2;
          break;
        }
        case 'run': {
          const f = Math.sin(t * 22);
          inner.position.y = Math.abs(f) * 3;
          inner.rotation.x = 0.25;
          neck.rotation.x = 0.2 + f * 0.1;
          sl.rotation.z = -0.8 - f * 0.5; sr.rotation.z = 0.8 + f * 0.5;
          break;
        }
      }
    },
  };
}

export function makeChicken(def: ChickenDef): ChickenRig {
  return makeChickenRig(def.colors, def.look, def.id);
}

/** The angry mother hen who chases egg-breakers. */
export function makeHen(): ChickenRig {
  return makeChickenRig({ body: 0x8a4b22, comb: 0xd8322b, accent: 0x5a2e14 }, { angry: true, legs: true, tail: true }, 'angryHen');
}

export { torus };
