import { applyBoost } from './kart';
import type { Race, RaceSystem, Racer } from './race';
import type { Vec3 } from './trackDef';

export type ItemKind = 'bee' | 'muck' | 'rocket' | 'goldenWorm';
export const ITEM_KINDS: ItemKind[] = ['bee', 'muck', 'rocket', 'goldenWorm'];

// weights for bee, muck, rocket, goldenWorm by race position bucket
const ODDS: Record<'front' | 'middle' | 'back', number[]> = {
  front: [35, 55, 10, 0],
  middle: [40, 25, 30, 5],
  back: [35, 5, 40, 20],
};

export function rollItem(position: number, rng: () => number): ItemKind {
  const w = position <= 2 ? ODDS.front : position <= 4 ? ODDS.middle : ODDS.back;
  const total = w.reduce((a, b) => a + b, 0);
  let x = rng() * total;
  for (let i = 0; i < w.length; i++) { if (x < w[i]) return ITEM_KINDS[i]; x -= w[i]; }
  return 'bee';
}

export type Projectile = { id: number; kind: 'bee' | 'muck'; pos: Vec3; vel: Vec3; owner: number; target: number | null; life: number; age: number };

const BEE_SPEED = 900, BEE_TURN = 2, BEE_LIFE = 4, BEE_R = 30;
const MUCK_LIFE = 20, MUCK_R = 30, OWNER_GRACE = 0.5;

/** Owns thrown/dropped items; hooks itself into a race. */
export class Items implements RaceSystem {
  projectiles: Projectile[] = [];
  private nextId = 1;

  use(race: Race, r: Racer): void {
    const item = r.heldItem;
    if (!item) return;
    const k = r.kart;
    const fx = Math.sin(k.heading), fz = Math.cos(k.heading);
    if (item === 'goldenWorm') {
      if (r.goldenCharges === 0) r.goldenCharges = 3;
      applyBoost(k, 0.8, 1.3);
      race.emit('boost', r.id, 'goldenWorm');
      r.goldenCharges--;
      if (r.goldenCharges === 0) r.heldItem = null;
      return;
    }
    r.heldItem = null;
    race.emit('itemUse', r.id, item);
    if (item === 'rocket') {
      applyBoost(k, 1.5, 1.6);
      race.emit('boost', r.id, 'rocket');
    } else if (item === 'bee') {
      const order = race.positions();
      const idx = order.indexOf(r.id);
      const target = idx > 0 ? order[idx - 1] : null;
      this.projectiles.push({ id: this.nextId++, kind: 'bee', owner: r.id, target, life: BEE_LIFE, age: 0,
        pos: { x: k.pos.x + fx * 40, y: k.pos.y + 25, z: k.pos.z + fz * 40 },
        vel: { x: fx * BEE_SPEED, y: 0, z: fz * BEE_SPEED } });
    } else if (item === 'muck') {
      this.projectiles.push({ id: this.nextId++, kind: 'muck', owner: r.id, target: null, life: MUCK_LIFE, age: 0,
        pos: { x: k.pos.x - fx * 60, y: k.pos.y, z: k.pos.z - fz * 60 }, vel: { x: 0, y: 0, z: 0 } });
    }
  }

  step(race: Race, dt: number): void {
    for (const p of this.projectiles) {
      p.life -= dt; p.age += dt;
      if (p.kind === 'bee') {
        if (p.target !== null) {
          const tk = race.racers[p.target].kart;
          const want = Math.atan2(tk.pos.x - p.pos.x, tk.pos.z - p.pos.z);
          let cur = Math.atan2(p.vel.x, p.vel.z);
          let d = want - cur;
          while (d > Math.PI) d -= 2 * Math.PI;
          while (d < -Math.PI) d += 2 * Math.PI;
          cur += Math.max(-BEE_TURN * dt, Math.min(BEE_TURN * dt, d));
          p.vel.x = Math.sin(cur) * BEE_SPEED; p.vel.z = Math.cos(cur) * BEE_SPEED;
          p.pos.y += (tk.pos.y + 25 - p.pos.y) * Math.min(1, 4 * dt);
        }
        p.pos.x += p.vel.x * dt; p.pos.z += p.vel.z * dt;
        for (const r of race.racers) {
          if (r.id === p.owner || r.respawnTimer > 0) continue;
          const k = r.kart;
          if (Math.abs(k.pos.y + 25 - p.pos.y) < 60 && Math.hypot(k.pos.x - p.pos.x, k.pos.z - p.pos.z) < BEE_R) {
            k.stunTimer = Math.max(k.stunTimer, 1.2);
            k.speed *= 0.7;
            race.emit('beeHit', r.id, p.owner);
            p.life = 0;
            break;
          }
        }
      } else {
        for (const r of race.racers) {
          if (r.respawnTimer > 0 || r.kart.airborne) continue;
          if (r.id === p.owner && p.age < OWNER_GRACE) continue;
          const k = r.kart;
          if (Math.abs(k.pos.y - p.pos.y) < 40 && Math.hypot(k.pos.x - p.pos.x, k.pos.z - p.pos.z) < MUCK_R) {
            k.slipTimer = Math.max(k.slipTimer, 1.0);
            race.emit('slip', r.id);
            p.life = 0;
            break;
          }
        }
      }
    }
    this.projectiles = this.projectiles.filter((p) => p.life > 0);
  }
}

export function attachItems(race: Race): Items {
  const items = new Items();
  race.systems.push(items);
  race.onUseItem = (rc, r) => items.use(rc, r);
  return items;
}
