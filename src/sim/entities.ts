import { DIFF } from './difficulty';
import { applyBoost, spinOut, topSpeedFor } from './kart';
import type { ItemKind } from './items';
import type { Race, RaceSystem, Racer } from './race';
import type { TrackDef, Vec3 } from './trackDef';
import type { TrackPath } from './trackPath';

export type Worm = { id: number; pos: Vec3; alive: boolean; respawn: number };
export type Beetle = { id: number; pos: Vec3; t: number; period: number; phase: number; heading: number };
export type Grasshopper = { id: number; home: Vec3; pos: Vec3; vel: Vec3; hopTimer: number; airborne: boolean };
export type Egg = { id: number; pos: Vec3; cracked: boolean };
export type Hen = { id: number; pos: Vec3; target: number; timer: number; delay: number; speed: number; heading: number; done: boolean };
export type SeedBox = { id: number; pos: Vec3; respawn: number };

const WORM_R = 30, BEETLE_R = 28, EGG_R = 24, BOX_R = 32, HOPPER_KNOCK_R = 40;
const WORM_RESPAWN = 8, BOX_RESPAWN = 3, HEN_TIME = 4;

function at(path: TrackPath, t: number, lateral: number): Vec3 {
  const c = path.pointAt(t), tg = path.tangentAt(t);
  return { x: c.x - tg.z * lateral, y: c.y, z: c.z + tg.x * lateral };
}
/** Egg touch radius for a racer: humans by difficulty, computer chickens normal. */
export function eggRadiusFor(r: Racer): number {
  return EGG_R * (r.difficulty ? DIFF[r.difficulty].eggMul : 1);
}

function near(a: Vec3, b: Vec3, r: number): boolean {
  return Math.abs(a.y - b.y) < 45 && (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < r * r;
}

/** All critters, eggs and seed boxes on a track. */
export class Entities implements RaceSystem {
  worms: Worm[] = [];
  beetles: Beetle[] = [];
  hoppers: Grasshopper[] = [];
  eggs: Egg[] = [];
  hens: Hen[] = [];
  boxes: SeedBox[] = [];
  private time = 0;
  private hitCooldown = new Map<number, number>();
  private nextId = 1;

  constructor(def: TrackDef, private path: TrackPath, private rng: () => number,
    private roll: (position: number, rng: () => number) => ItemKind) {
    for (const w of def.worms) this.worms.push({ id: this.nextId++, pos: at(path, w.t, w.lateral), alive: true, respawn: 0 });
    def.beetlePaths.forEach((b, i) => this.beetles.push({ id: this.nextId++, pos: at(path, b.t, 0), t: b.t, period: b.period, phase: i * 0.37, heading: 0 }));
    for (const g of def.grasshoppers) {
      const p = at(path, g.t, g.lateral);
      this.hoppers.push({ id: this.nextId++, home: p, pos: { ...p }, vel: { x: 0, y: 0, z: 0 }, hopTimer: 1 + rng() * 2, airborne: false });
    }
    for (const c of def.eggClutches) {
      for (let i = 0; i < c.count; i++) {
        const a = (i / c.count) * Math.PI * 2, r = c.count > 1 ? 28 : 0;
        const p = at(path, c.t, c.lateral);
        const tg = path.tangentAt(c.t);
        this.eggs.push({ id: this.nextId++, pos: { x: p.x + Math.cos(a) * r * tg.x - Math.sin(a) * r * tg.z, y: p.y, z: p.z + Math.cos(a) * r * tg.z + Math.sin(a) * r * tg.x }, cracked: false });
      }
    }
    for (const t of def.seedBoxRows) {
      const w = path.widthAt(t);
      for (const f of [-0.3, -0.1, 0.1, 0.3]) this.boxes.push({ id: this.nextId++, pos: at(path, t, f * w), respawn: 0 });
    }
  }

  step(race: Race, dt: number): void {
    if (race.phase !== 'racing') return;
    this.time += dt;
    for (const [id, c] of this.hitCooldown) this.hitCooldown.set(id, c - dt);
    const active = race.racers.filter((r) => r.respawnTimer <= 0);

    // worms
    for (const w of this.worms) {
      if (!w.alive) { w.respawn -= dt; if (w.respawn <= 0) { w.alive = true; w.respawn = 0; } continue; }
      for (const r of active) if (near(r.kart.pos, w.pos, WORM_R)) {
        w.alive = false; w.respawn = WORM_RESPAWN;
        applyBoost(r.kart, 0.8, 1.3);
        race.emit('worm', r.id);
        break;
      }
    }

    // beetles walk across the road and back (triangle wave)
    for (const b of this.beetles) {
      const half = this.path.widthAt(b.t) / 2 + 40;
      const ph = ((this.time / b.period + b.phase) % 1 + 1) % 1;
      const tri = ph < 0.5 ? ph * 4 - 1 : 3 - ph * 4; // -1..1..-1
      const prev = b.pos;
      b.pos = at(this.path, b.t, tri * half);
      if (prev.x !== b.pos.x || prev.z !== b.pos.z) b.heading = Math.atan2(b.pos.x - prev.x, b.pos.z - prev.z);
      for (const r of active) if (this.ready(r) && near(r.kart.pos, b.pos, BEETLE_R)) {
        const k = r.kart;
        k.speed = Math.min(k.speed, 0) - 120;
        k.vel.x *= -0.3; k.vel.z *= -0.3;
        k.stunTimer = Math.max(k.stunTimer, 0.6);
        this.hitCooldown.set(r.id, 1);
        race.emit('hit', r.id, 'beetle');
      }
    }

    // grasshoppers hop around their home spot
    for (const g of this.hoppers) {
      if (g.airborne) {
        g.vel.y -= 980 * dt;
        g.pos.x += g.vel.x * dt; g.pos.y += g.vel.y * dt; g.pos.z += g.vel.z * dt;
        const ground = this.path.project(g.pos).groundY;
        if (g.pos.y <= ground) {
          g.pos.y = ground; g.airborne = false; g.vel = { x: 0, y: 0, z: 0 };
          g.hopTimer = 1.5 + this.rng() * 1.5;
          for (const r of active) if (near(r.kart.pos, g.pos, HOPPER_KNOCK_R)) this.knock(race, r, g.pos);
        }
      } else {
        g.hopTimer -= dt;
        const startled = active.some((r) => near(r.kart.pos, g.pos, 90));
        if (g.hopTimer <= 0 || startled) {
          const a = this.rng() * Math.PI * 2;
          const toHome = { x: g.home.x - g.pos.x, z: g.home.z - g.pos.z };
          const dist = Math.hypot(toHome.x, toHome.z);
          const hx = dist > 150 ? toHome.x / dist : Math.cos(a), hz = dist > 150 ? toHome.z / dist : Math.sin(a);
          const sp = 150 + this.rng() * 120;
          g.vel = { x: hx * sp, y: 420, z: hz * sp };
          g.airborne = true;
          g.pos.y += 1;
        }
      }
    }

    // eggs
    for (const e of this.eggs) {
      if (e.cracked) continue;
      for (const r of active) if (!r.kart.airborne && near(r.kart.pos, e.pos, eggRadiusFor(r))) {
        e.cracked = true;
        r.eggsBroken++;
        spinOut(r.kart, 0.8);
        race.emit('eggCrack', r.id, e.id);
        if (!this.hens.some((h) => h.target === r.id && !h.done)) {
          const back = { x: e.pos.x - Math.sin(r.kart.heading) * 250, y: e.pos.y, z: e.pos.z - Math.cos(r.kart.heading) * 250 };
          this.hens.push({ id: this.nextId++, pos: back, target: r.id, timer: HEN_TIME, delay: 0.5, speed: 0.95 * topSpeedFor(r.stats), heading: r.kart.heading, done: false });
          race.emit('henChase', r.id);
        }
        break;
      }
    }

    // angry hens
    for (const h of this.hens) {
      h.timer -= dt;
      const r = race.racers[h.target];
      if (h.delay > 0) { h.delay -= dt; continue; }
      if (h.timer <= 0 || h.done) { h.done = true; continue; }
      const dx = r.kart.pos.x - h.pos.x, dz = r.kart.pos.z - h.pos.z, d = Math.hypot(dx, dz);
      if (d < 30 && Math.abs(r.kart.pos.y - h.pos.y) < 60 && r.respawnTimer <= 0) {
        r.kart.stunTimer = Math.max(r.kart.stunTimer, 0.8);
        r.kart.speed *= 0.6;
        race.emit('henPeck', r.id);
        h.done = true;
        continue;
      }
      if (d > 1) {
        const step = Math.min(d, h.speed * dt);
        h.pos.x += (dx / d) * step; h.pos.z += (dz / d) * step;
        h.heading = Math.atan2(dx, dz);
      }
      h.pos.y += (r.kart.pos.y - h.pos.y) * Math.min(1, 6 * dt);
    }
    this.hens = this.hens.filter((h) => !h.done);

    // seed boxes
    for (const b of this.boxes) {
      if (b.respawn > 0) { b.respawn = Math.max(0, b.respawn - dt); continue; }
      for (const r of active) if (near(r.kart.pos, b.pos, BOX_R)) {
        b.respawn = BOX_RESPAWN;
        if (r.heldItem === null && r.goldenCharges === 0) {
          r.heldItem = this.roll(race.positionOf(r.id), this.rng);
          race.emit('itemGot', r.id, r.heldItem);
        }
        break;
      }
    }
  }

  private ready(r: Racer): boolean {
    return (this.hitCooldown.get(r.id) ?? 0) <= 0;
  }

  private knock(race: Race, r: Racer, from: Vec3): void {
    const k = r.kart;
    const rx = -Math.cos(k.heading), rz = Math.sin(k.heading); // right-hand vector
    const side = (k.pos.x - from.x) * rx + (k.pos.z - from.z) * rz >= 0 ? 1 : -1;
    k.vel.x += rx * side * 150 * 1.6;
    k.vel.z += rz * side * 150 * 1.6;
    k.stunTimer = Math.max(k.stunTimer, 0.2);
    race.emit('hit', r.id, 'grasshopper');
  }
}
