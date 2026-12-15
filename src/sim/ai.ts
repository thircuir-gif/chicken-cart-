import type { PlayerInput } from '../core/input';
import { topSpeedFor } from './kart';
import type { Driver, Race, Racer } from './race';
import type { Entities } from './entities';
import type { Farm } from './farm';
import type { TrackPath } from './trackPath';

type Obstacle = { t: number; lateral: number; r: number };

function wrap(a: number): number {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

/** Solid props near the road, as (t, lateral, radius), for avoidance. */
export function roadObstacles(path: TrackPath): Obstacle[] {
  const out: Obstacle[] = [];
  for (const p of path.def.props) {
    if (!p.solidRadius) continue;
    const pr = path.project({ x: p.x, y: p.y ?? 0, z: p.z });
    if (Math.abs(pr.lateral) - p.solidRadius < pr.width / 2 + 10) out.push({ t: pr.t, lateral: pr.lateral, r: p.solidRadius });
  }
  return out;
}

/** A computer chicken: follows the road with a wandering line, dodges eggs and props, uses items. */
/** Tuning for the computer drivers on the weighty karts. */
export const AI_TUNE = { eggSpeed: 0.6, driftIn: 0.7, driftOut: 0.3 };

export class AiDriver implements Driver {
  private phase: number;
  private itemHeld = 0;
  private drifting = false;
  private obstacles: Obstacle[];
  /** The farm, when the track has one: the tractor and the pig are dodged too. */
  farm: Farm | null = null;

  constructor(private racerId: number, readonly skill: number, private rng: () => number, private path: TrackPath, private entities: Entities | null) {
    this.phase = rng() * 100;
    this.obstacles = roadObstacles(path);
  }

  input(race: Race, r: Racer): PlayerInput {
    const k = r.kart, path = this.path, len = path.length;
    const top = topSpeedFor(r.stats);
    const ahead = (d: number) => (r.t + d / len) % 1;
    const tdist = (t: number) => { let d = t - r.t; if (d < -0.5) d += 1; if (d > 0.5) d -= 1; return d * len; };

    // catch-up and skill
    const leader = race.racers.reduce((m, o) => Math.max(m, o.progress), -10);
    const base = race.aiLevel === 'hard' ? 0.95 + 0.07 * this.skill : 0.88 + 0.06 * this.skill;
    k.topMul = base * (leader - r.progress > 0.5 ? 1.06 : 1);

    // hazards coming up: eggs and solid props within reach, as lateral danger bands
    const hazards: { d: number; lat: number; r: number }[] = [];
    if (this.entities) for (const e of this.entities.eggs) {
      if (e.cracked || Math.abs(e.pos.y - k.pos.y) > 60) continue;
      const pr = path.project(e.pos, r.t);
      const d = tdist(pr.t);
      if (d > -30 && d < 900) hazards.push({ d, lat: pr.lateral, r: 24 + 22 });
    }
    for (const o of this.obstacles) { const d = tdist(o.t); if (d > -30 && d < 1000) hazards.push({ d, lat: o.lateral, r: o.r + 18 + 25 }); }
    // the pig is a moving hazard; the tractor is waited for (below)
    let tractorStop = false, pigSlow = false;
    if (this.farm) {
      const f = this.farm, fd = f.def;
      if (fd.pig) {
        const pr = path.project(f.pig.pos, r.t); const d = tdist(pr.t);
        if (d > -30 && d < 900) hazards.push({ d, lat: pr.lateral, r: 50 + 60 });
        // ease off for the pig when it is close and in the way
        if (d > 0 && d < 500 && Math.abs(pr.lateral - path.project(k.pos, r.t).lateral) < 160) pigSlow = true;
      }
      if (fd.tractor) {
        const d = tdist(fd.tractor.t);
        const tl = path.project(f.tractor.pos, fd.tractor.t).lateral;
        const blocking = Math.abs(tl) < path.widthAt(fd.tractor.t) / 2 + 170 + 60;
        // stopping distance at this speed, plus room for the tractor's bulk
        if (blocking && d > 0 && d < 260 + Math.abs(k.speed) * 0.55) tractorStop = true;
      }
    }
    const eggsNear = hazards.some((h) => h.r < 50 && h.d < 900);
    const look = eggsNear ? 260 + 0.2 * Math.abs(k.speed) : 380 + 0.4 * Math.abs(k.speed);
    const tt = ahead(look);
    const half = path.widthAt(tt) / 2;
    const curLat = path.project(k.pos, r.t).lateral;
    let lat = Math.sin(race.time * 0.23 + this.phase) * half * 0.3 * (1.2 - this.skill);
    if (hazards.length) {
      // score candidate lanes: stay clear of every hazard ahead, prefer staying put
      let best = lat, bestCost = Infinity;
      for (let c = -half + 35; c <= half - 35; c += 10) {
        let cost = Math.abs(c - curLat) * 0.15 + Math.abs(c - lat) * 0.05;
        for (const h of hazards) {
          const gap = Math.abs(c - h.lat) - h.r;
          if (gap < 0) cost += (1000 - Math.max(0, h.d)) * (1 - gap / 50);
        }
        if (cost < bestCost) { bestCost = cost; best = c; }
      }
      lat = best;
    }
    lat = Math.max(-half + 40, Math.min(half - 40, lat));

    const c = path.pointAt(tt), tg = path.tangentAt(tt);
    const tx = c.x - tg.z * lat, tz = c.z + tg.x * lat;
    const want = Math.atan2(tx - k.pos.x, tz - k.pos.z);
    const diff = wrap(want - k.heading);
    const steer = Math.max(-1, Math.min(1, -diff * 2.6));

    // corner speed
    const t1 = path.tangentAt(r.t), t2 = path.tangentAt(ahead(900));
    const bend = Math.acos(Math.max(-1, Math.min(1, t1.x * t2.x + t1.z * t2.z)));
    let throttle = 1, brake = 0;
    if (bend > 0.9 && k.speed > top * 0.78) throttle = 0;
    if (bend > 1.4 && k.speed > top * 0.65) { throttle = 0; brake = 0.4; }
    if (Math.abs(diff) > 1.6) { throttle = 0.6; }
    if (eggsNear && k.speed > top * AI_TUNE.eggSpeed) throttle = 0;
    if (pigSlow && k.speed > top * 0.5) throttle = 0;
    if (tractorStop) { throttle = 0; brake = k.speed > 60 ? 1 : 0; }

    // drift through long corners (never near eggs)
    if (!this.drifting && !eggsNear && bend > AI_TUNE.driftIn && k.speed > top * 0.6 && Math.abs(steer) > 0.4) this.drifting = true;
    else if (this.drifting && (bend < AI_TUNE.driftOut || eggsNear || k.driftDir * steer < -0.2)) this.drifting = false;

    // items
    let item = false;
    if (r.heldItem) {
      this.itemHeld += 1 / 60;
      const pos = race.positions();
      const idx = pos.indexOf(r.id);
      const near = (other: number | undefined, maxD: number) => {
        if (other === undefined) return false;
        const o = race.racers[other].kart;
        return Math.hypot(o.pos.x - k.pos.x, o.pos.z - k.pos.z) < maxD;
      };
      if (r.heldItem === 'bee') item = near(pos[idx - 1], 1500);
      else if (r.heldItem === 'muck') item = near(pos[idx + 1], 800);
      else item = bend < 0.35 && !k.airborne && k.boostTimer <= 0;
      if (this.itemHeld > 6 + this.rng() * 3) item = true;
      if (item) this.itemHeld = 0;
    } else {
      this.itemHeld = 0;
    }
    void this.racerId;
    return { steer, throttle, brake, item, lookBack: false, drift: this.drifting, view: false };
  }
}
