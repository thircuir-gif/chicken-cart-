import * as THREE from 'three';
import type { ChickenDef } from '../../data/chickens';
import { vertexClay } from '../clay';
import { cone, merge, part, sphere, capsule, cyl, torus } from '../geo';
import { seeded } from '../noise';

export type Pose = 'drive' | 'boost' | 'hit' | 'cheer' | 'sad' | 'run';
export const POSE_RATE = 12; // stop-motion: poses change 12 times a second

export type ChickenRig = {
  group: THREE.Group;
  setPose(p: Pose, time: number): void;
};

type Look = ChickenDef['look'] & { angry?: boolean; legs?: boolean };
type Colors = { body: number; comb: number; accent: number };

const BEAK = 0xf2a03d, EYE_W = 0xffffff, EYE_B = 0x1b1b1b, LEG = 0xf0a030;

function bodyGeo(c: Colors, look: Look): THREE.BufferGeometry {
  const rnd = seeded(look.big ? 3 : look.fluffy ? 5 : 9);
  const parts: THREE.BufferGeometry[] = [];
  parts.push(part(sphere(12), c.body, { p: [0, 0, 0], s: [1, 0.9, 1.2] }, 0.9));
  // chest puff
  parts.push(part(sphere(8), c.body, { p: [0, 2, 7], s: [1, 1, 0.9] }, 0.6));
  if (look.tail || look.big) {
    const tc = look.big ? 0x1f6f4a : c.body;
    for (let i = 0; i < 3; i++) parts.push(part(capsule(2.4, 14), i === 1 ? c.accent : tc, { p: [(i - 1) * 3, 9, -12], r: [-0.6 - i * 0.15, 0, (i - 1) * 0.35] }, 0.3));
  } else {
    parts.push(part(cone(6, 10), c.body, { p: [0, 7, -11], r: [-1.0, 0, 0] }, 0.5));
  }
  if (look.fluffy) for (let i = 0; i < 14; i++) {
    const a = rnd() * Math.PI * 2, b = rnd() * Math.PI - Math.PI / 2;
    parts.push(part(sphere(4.5, 8, 6), c.body, { p: [Math.cos(a) * Math.cos(b) * 11, Math.sin(b) * 9 + 1, Math.sin(a) * Math.cos(b) * 13] }, 0.6));
  }
  if (look.speckled) for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2, b = rnd() * 1.2 - 0.3;
    parts.push(part(sphere(1.3, 6, 4), c.accent, { p: [Math.cos(a) * Math.cos(b) * 12.2, Math.sin(b) * 10.8, Math.sin(a) * Math.cos(b) * 14.4], s: [1, 1, 0.5] }));
  }
  if (look.bald) for (let i = 0; i < 5; i++) parts.push(part(cone(1.5, 6, 6), 0xffffff, { p: [-4 + i * 2, 10, -4 + rnd() * 4], r: [rnd() - 0.5, 0, rnd() - 0.5] }));
  if (look.rosette) {
    parts.push(part(cyl(4.5, 4.5, 1, 16), 0x2b59c3, { p: [0, 3, 13.5], r: [Math.PI / 2, 0, 0] }, 0.2));
    parts.push(part(cyl(2.2, 2.2, 1.4, 12), 0xf2c84b, { p: [0, 3, 14.2], r: [Math.PI / 2, 0, 0] }));
    parts.push(part(capsule(1.2, 5), 0x2b59c3, { p: [-1.5, -3, 13.5], r: [0, 0, 0.3] }));
    parts.push(part(capsule(1.2, 5), 0x2b59c3, { p: [1.5, -3, 13.5], r: [0, 0, -0.3] }));
  }
  if (look.legs) for (const sx of [-1, 1]) {
    parts.push(part(capsule(1.2, 9), LEG, { p: [sx * 4, -13, 0] }));
    parts.push(part(capsule(1, 4), LEG, { p: [sx * 4, -18, 2], r: [Math.PI / 2, 0, 0] }));
  }
  return merge(parts);
}

function headGeo(c: Colors, look: Look): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(part(sphere(7.5), look.bald ? 0xf0b9a0 : c.body, { p: [0, 0, 0], s: [0.95, 1.05, 1] }, 0.5));
  parts.push(part(cone(2.6, 6, 10), BEAK, { p: [0, -0.5, 8.5], r: [Math.PI / 2, 0, 0] }, 0.2));
  // comb: three bumps (rooster: five, bigger)
  const n = look.big ? 5 : 3, cr = look.big ? 3.4 : 2.6;
  for (let i = 0; i < n; i++) parts.push(part(sphere(cr, 10, 8), c.comb, { p: [0, 7 + (i === Math.floor(n / 2) ? 1.5 : 0), 3 - i * (8 / n) ], s: [0.7, 1.2, 1] }, 0.3));
  parts.push(part(sphere(2.2, 10, 8), c.comb, { p: [0, -5, 6.5], s: [0.8, 1.4, 0.8] }, 0.2));
  for (const sx of [-1, 1]) {
    parts.push(part(sphere(2.3, 10, 8), EYE_W, { p: [sx * 4.6, 1.8, 5] }));
    parts.push(part(sphere(1.2, 8, 6), EYE_B, { p: [sx * 5.4, 2, 6.3] }));
    if (look.angry) parts.push(part(capsule(0.8, 4), 0x3a2414, { p: [sx * 4.2, 4.8, 5.6], r: [0, 0, sx * 0.6 + Math.PI / 2] }));
  }
  if (look.fluffy) for (let i = 0; i < 6; i++) parts.push(part(sphere(3.2, 8, 6), c.body, { p: [Math.cos(i) * 4, 6.5, Math.sin(i) * 4 - 1] }, 0.4));
  return merge(parts);
}

function wingGeo(c: Colors, look: Look): THREE.BufferGeometry {
  const col = look.bald ? 0xf0b9a0 : c.body;
  const parts = [part(sphere(7, 12, 10), col, { p: [0, -2, -2], s: [0.35, 0.8, 1.2] }, 0.4)];
  parts.push(part(cone(3, 7, 8), look.speckled ? c.accent : col, { p: [0, -5, -10], r: [-1.9, 0, 0], s: [0.6, 1, 1] }, 0.2));
  return merge(parts);
}

const cache = new Map<string, { body: THREE.BufferGeometry; head: THREE.BufferGeometry; wing: THREE.BufferGeometry }>();

/** Build a chicken (sitting height ~45 cm with comb), facing +z, origin at seat. */
export function makeChickenRig(colors: Colors, look: Look, key: string): ChickenRig {
  let g = cache.get(key);
  if (!g) { g = { body: bodyGeo(colors, look), head: headGeo(colors, look), wing: wingGeo(colors, look) }; cache.set(key, g); }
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
  return {
    group,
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
          inner.position.y = Math.abs(Math.sin(t * 8)) * 8;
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
