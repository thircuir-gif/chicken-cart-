import * as THREE from 'three';
import { vertexClay } from './clay';
import { merge, part, sphere } from './geo';
import type { Vec3 } from '../sim/trackDef';

export type FxKind = 'feather' | 'dust' | 'muck' | 'yolk' | 'spark' | 'water' | 'drift0' | 'drift1' | 'drift2';
const COLORS: Record<FxKind, number[]> = {
  feather: [0xffffff, 0xf2e6d0, 0xd8a070],
  dust: [0xd9c3a0, 0xcbb08a],
  muck: [0x5a3b1e, 0x6b4726],
  yolk: [0xf7b21c, 0xfff2d0],
  spark: [0xffe680, 0xf6c21c],
  water: [0x8fd0f0, 0x6fc0ea],
  // drift dust by mini-boost level: chalk white, then orange, then pink
  drift0: [0xfaf3e6, 0xebe0cc],
  drift1: [0xffb347, 0xff9a2a],
  drift2: [0xff8fc8, 0xff6fb0],
};
const DUSTY = new Set<FxKind>(['dust', 'drift0', 'drift1', 'drift2']);
const MAX = 160;

type P = { kind: FxKind; pos: THREE.Vector3; vel: THREE.Vector3; life: number; max: number; size: number; spin: number; rot: number; ci: number };

/** Little clay particle bursts (feathers, dust, muck, yolk). */
export class Fx {
  readonly group = new THREE.Group();
  private meshes = new Map<string, THREE.InstancedMesh>();
  private parts: P[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();

  constructor() {
    const mat = vertexClay();
    for (const kind of Object.keys(COLORS) as FxKind[]) {
      COLORS[kind].forEach((c, ci) => {
        const geo = kind === 'feather' ? merge([part(sphere(3, 8, 6), c, { s: [1, 0.25, 2.2] }, 0.2)]) : merge([part(sphere(3, 8, 6), c, {}, 0.3)]);
        const im = new THREE.InstancedMesh(geo, mat, MAX);
        im.count = 0;
        im.frustumCulled = false;
        this.meshes.set(`${kind}${ci}`, im);
        this.group.add(im);
      });
    }
  }

  burst(kind: FxKind, at: Vec3, n: number, spread = 120, up = 160, size = 1): void {
    for (let i = 0; i < n; i++) {
      if (this.parts.length > MAX * 4) this.parts.shift();
      const a = Math.random() * Math.PI * 2, r = Math.random() * spread;
      this.parts.push({ kind, pos: new THREE.Vector3(at.x, at.y + 15, at.z), vel: new THREE.Vector3(Math.cos(a) * r, up * (0.5 + Math.random()), Math.sin(a) * r),
        life: 0, max: 0.6 + Math.random() * (kind === 'feather' ? 1.2 : 0.5), size: size * (0.6 + Math.random() * 0.8), spin: (Math.random() - 0.5) * 10, rot: Math.random() * 6, ci: Math.floor(Math.random() * COLORS[kind].length) });
    }
  }

  update(dt: number): void {
    for (const im of this.meshes.values()) im.count = 0;
    const alive: P[] = [];
    for (const p of this.parts) {
      p.life += dt;
      if (p.life >= p.max) continue;
      alive.push(p);
      const g = p.kind === 'feather' ? 120 : DUSTY.has(p.kind) ? -10 : 600;
      p.vel.y -= g * dt;
      if (p.kind === 'feather') { p.vel.multiplyScalar(Math.exp(-2.5 * dt)); p.vel.x += Math.sin(p.life * 6 + p.rot) * 30 * dt; }
      p.pos.addScaledVector(p.vel, dt);
      p.rot += p.spin * dt;
      const im = this.meshes.get(`${p.kind}${p.ci}`)!;
      if (im.count >= MAX) continue;
      const k = 1 - p.life / p.max;
      const s = p.size * (DUSTY.has(p.kind) ? 1 + (1 - k) * 2.5 : Math.min(1, k * 3));
      this.e.set(p.rot, p.rot * 0.7, 0);
      this.q.setFromEuler(this.e);
      this.m.compose(p.pos, this.q, new THREE.Vector3(s, s, s));
      im.setMatrixAt(im.count++, this.m);
    }
    this.parts = alive;
    for (const im of this.meshes.values()) im.instanceMatrix.needsUpdate = true;
  }
}
