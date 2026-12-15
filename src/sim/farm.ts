import { collideCircle } from './kart';
import type { Race, RaceSystem, Racer } from './race';
import type { FarmDef, TrackDef, Vec3 } from './trackDef';
import type { TrackPath } from './trackPath';

/** Seconds the tractor takes to drive from one side of the farm lane to the other. */
export const TRACTOR_CROSS = 6;
const TRACTOR_REACH = 900, TRACTOR_R = 170, TRACTOR_STUN = 0.4;
const PIG_R = 50, PIG_STUN = 0.3, OINK_NEAR = 500, OINK_GAP = 4;
const MUD_R = 160;
const RAIN_RAMP = 3, RAIN_GRIP = 0.8;
const HIT_GAP = 1;

/** The farm going about its business around the race. Pure sim: positions, effects, events. */
export class Farm implements RaceSystem {
  readonly def: FarmDef;
  tractor = { pos: { x: 0, y: 0, z: 0 } as Vec3, heading: 0, moving: false };
  pig = { pos: { x: 0, y: 0, z: 0 } as Vec3, heading: 0 };
  /** 0 dry … 1 full shower. */
  raining = 0;
  /** Where along the lap the spreader dropped the current mud (render follows it). */
  mudT = -1;
  private time = 0;
  private period = -1;
  private oinkCd = 0;
  private cooldown = new Map<number, number>();
  private leaderLap = 1;
  private rainLeft = -1;
  private inMud = new Set<number>();

  constructor(track: TrackDef, private path: TrackPath, private rng: () => number) {
    this.def = track.farm ?? {};
    this.placeTractor(0);
    this.placePig();
  }

  step(race: Race, dt: number): void {
    if (this.def.spreader && race.patches.length === 0) this.spread(race);
    if (race.phase !== 'racing') return;
    this.time += dt;
    this.oinkCd -= dt;
    for (const [id, c] of this.cooldown) this.cooldown.set(id, c - dt);
    const active = race.racers.filter((r) => r.respawnTimer <= 0);

    if (this.def.tractor) {
      const n = Math.floor(this.time / this.def.tractor.period);
      if (n !== this.period) { this.period = n; race.emit('honk', -1); }
      this.placeTractor(this.time - n * this.def.tractor.period, n);
      for (const r of active) {
        if (Math.abs(r.kart.pos.y - this.tractor.pos.y) > 150) continue;
        const fast = Math.abs(r.kart.speed) > 120;
        if (collideCircle(r.kart, this.tractor.pos.x, this.tractor.pos.z, TRACTOR_R)) {
          r.stuckTime = 0; // waiting for the tractor is not being stuck
          if (fast) this.hit(race, r, TRACTOR_STUN, 'tractor');
        } else if (Math.hypot(r.kart.pos.x - this.tractor.pos.x, r.kart.pos.z - this.tractor.pos.z) < TRACTOR_R + 80) r.stuckTime = 0;
      }
    }

    if (this.def.pig) {
      this.placePig();
      let nearest: Racer | null = null, nd = Infinity;
      for (const r of active) {
        const d = Math.hypot(r.kart.pos.x - this.pig.pos.x, r.kart.pos.z - this.pig.pos.z);
        if (d < nd) { nd = d; nearest = r; }
        if (Math.abs(r.kart.pos.y - this.pig.pos.y) > 80) continue;
        const fast = Math.abs(r.kart.speed) > 100;
        if (collideCircle(r.kart, this.pig.pos.x, this.pig.pos.z, PIG_R) && fast) this.hit(race, r, PIG_STUN, 'pig');
      }
      if (nearest && nd < OINK_NEAR && this.oinkCd <= 0) { this.oinkCd = OINK_GAP; race.emit('oink', nearest.id); }
    }

    const lead = Math.max(...race.racers.map((r) => r.lap));
    if (lead > this.leaderLap) {
      this.leaderLap = lead;
      if (this.def.spreader) this.spread(race);
      if (this.def.rain && lead === this.def.rain.lap && this.rainLeft < 0) { this.rainLeft = this.def.rain.duration; race.emit('rainStart', -1); }
    }
    if (this.def.spreader) for (const r of active) {
      const inside = race.patches.some((p) => (r.kart.pos.x - p.x) ** 2 + (r.kart.pos.z - p.z) ** 2 < p.r * p.r) && !r.kart.airborne;
      if (inside && !this.inMud.has(r.id)) race.emit('splash', r.id);
      if (inside) this.inMud.add(r.id); else this.inMud.delete(r.id);
    }

    if (this.rainLeft > 0) {
      this.rainLeft -= dt;
      this.raining = Math.min(1, this.raining + dt / RAIN_RAMP);
    } else if (this.raining > 0) {
      this.raining = Math.max(0, this.raining - dt / RAIN_RAMP);
      if (this.raining === 0) race.emit('rainEnd', -1);
    }
    race.weatherGrip = 1 - (1 - RAIN_GRIP) * this.raining;
  }

  private hit(race: Race, r: Racer, stun: number, what: string): void {
    if ((this.cooldown.get(r.id) ?? 0) > 0) return;
    this.cooldown.set(r.id, HIT_GAP);
    r.kart.stunTimer = Math.max(r.kart.stunTimer, stun);
    race.emit('farmHit', r.id, what);
  }

  /** Tractor `tau` seconds into its period: drives across, then waits at the far side. Alternates direction. */
  private placeTractor(tau: number, n = 0): void {
    const tr = this.def.tractor;
    if (!tr) return;
    const dir = n % 2 === 0 ? 1 : -1;
    const u = Math.min(1, tau / TRACTOR_CROSS);
    const lat = dir * (-TRACTOR_REACH + 2 * TRACTOR_REACH * u);
    const c = this.path.pointAt(tr.t), tg = this.path.tangentAt(tr.t);
    this.tractor.pos = { x: c.x - tg.z * lat, y: c.y, z: c.z + tg.x * lat };
    this.tractor.heading = Math.atan2(-tg.z * dir, tg.x * dir);
    this.tractor.moving = u < 1;
  }

  /** Pig ambles across the road and back, pausing on the verges. */
  private placePig(): void {
    const pg = this.def.pig;
    if (!pg) return;
    const half = this.path.widthAt(pg.t) / 2 + 120;
    const ph = ((this.time / pg.period) % 1 + 1) % 1;
    // 0–0.4 across, 0.4–0.5 rest, 0.5–0.9 back, 0.9–1 rest
    const s = ph < 0.4 ? ph / 0.4 : ph < 0.5 ? 1 : ph < 0.9 ? 1 - (ph - 0.5) / 0.4 : 0;
    const lat = -half + 2 * half * (0.5 - 0.5 * Math.cos(Math.PI * s));
    const c = this.path.pointAt(pg.t), tg = this.path.tangentAt(pg.t);
    const prev = this.pig.pos;
    this.pig.pos = { x: c.x - tg.z * lat, y: c.y, z: c.z + tg.x * lat };
    if (Math.hypot(this.pig.pos.x - prev.x, this.pig.pos.z - prev.z) > 0.01) this.pig.heading = Math.atan2(this.pig.pos.x - prev.x, this.pig.pos.z - prev.z);
  }

  /** The spreader drops a fresh mud patch somewhere along its stretch. */
  private spread(race: Race): void {
    const sp = this.def.spreader!;
    const span = ((sp.to - sp.from + 1) % 1) || 1;
    let t = (sp.from + this.rng() * span) % 1;
    // somewhere new: at least a tenth of the stretch from the old patch
    if (this.mudT >= 0) for (let i = 0; i < 5 && Math.abs(t - this.mudT) < span * 0.15; i++) t = (sp.from + this.rng() * span) % 1;
    const w = this.path.widthAt(t);
    const lat = (this.rng() - 0.5) * (w - MUD_R * 1.4);
    const c = this.path.pointAt(t), tg = this.path.tangentAt(t);
    this.mudT = t;
    race.patches.length = 0;
    race.patches.push({ x: c.x - tg.z * lat, z: c.z + tg.x * lat, r: MUD_R, surface: 'mud' });
  }
}
