import type { PlayerInput } from '../core/input';
import type { Stats } from '../data/chickens';
import type { Surface, Vec3 } from './trackDef';

export type KartState = {
  pos: Vec3; vel: Vec3; heading: number; speed: number; vy: number; airborne: boolean;
  spinTimer: number; stunTimer: number; boostTimer: number; boostPower: number; slipTimer: number;
  /** Multiplier on top speed (AI catch-up). */
  topMul: number;
  /** Visual-only lean/wobble state, -1..1. */
  steerVis: number;
  /** Current turn rate (rad/s); builds toward the stick with yaw inertia. */
  yawRate: number;
  /** Last step's acceleration along / across the kart (cm/s²), for the suspension look. */
  lonAcc: number; latAcc: number;
  /** Drift: direction (-1 left, 1 right, 0 none), time charged, mini-boost level reached. */
  driftDir: -1 | 0 | 1; driftTime: number; driftLevel: 0 | 1 | 2;
};

export const DRIFT_MIN_FRAC = 0.4;
/** Seconds of drifting to reach boost level 1 and 2. */
export const DRIFT_LEVELS = [0.7, 1.4];
/** [seconds, power] of the boost fired on release, per level 1 and 2. */
export const DRIFT_BOOST: [number, number][] = [[0.4, 1.15], [0.8, 1.25]];

/** Per-racer handling modifiers (difficulty). */
export type KartOpts = { gripMul?: number; driftChargeMul?: number };

export const KART_RADIUS = 18;
const GRAVITY = 980;
/** Cap on the vertical speed a grounded kart takes from the road (steps and seams are not ramps). */
const MAX_RIDE_VY = 350;
const SURFACE_TOP: Record<Surface, number> = { road: 1, straw: 0.9, water: 0.8, mud: 0.7, grass: 0.45 };
const SURFACE_GRIP: Record<Surface, number> = { road: 10, straw: 8, water: 5, mud: 3.3, grass: 6 };

/** How heavy a chicken + cart feels: weight 1 → 0.95, 5 → 1.35. */
export function massFor(s: Stats): number { return 0.85 + 0.1 * s.weight; }

export function topSpeedFor(s: Stats): number { return 600 + 60 * s.speed; }
export function time90For(s: Stats): number { return 2.6 - 0.3 * s.accel; }

export function newKart(pos: Vec3, heading: number): KartState {
  return { pos: { ...pos }, vel: { x: 0, y: 0, z: 0 }, heading, speed: 0, vy: 0, airborne: false,
    spinTimer: 0, stunTimer: 0, boostTimer: 0, boostPower: 1, slipTimer: 0, topMul: 1, steerVis: 0, yawRate: 0, lonAcc: 0, latAcc: 0, driftDir: 0, driftTime: 0, driftLevel: 0 };
}

export function applyBoost(k: KartState, seconds: number, power: number): void {
  k.boostTimer = Math.max(k.boostTimer, seconds);
  k.boostPower = Math.max(power, k.boostTimer > seconds ? k.boostPower : power);
  k.speed = Math.max(k.speed, 0) + 120;
}

/** Drop a drift and its charge without a boost (hit, bump, respawn). */
export function cancelDrift(k: KartState): void {
  k.driftDir = 0; k.driftTime = 0; k.driftLevel = 0;
}

function endDrift(k: KartState): void {
  const lvl = k.driftLevel;
  cancelDrift(k);
  if (lvl > 0) applyBoost(k, DRIFT_BOOST[lvl - 1][0], DRIFT_BOOST[lvl - 1][1]);
}

export function spinOut(k: KartState, seconds: number): void {
  cancelDrift(k);
  k.spinTimer = Math.max(k.spinTimer, seconds);
  k.boostTimer = 0;
}

/** One physics step on flat ground of the given surface. Vertical motion is in `stepVertical`. */
export function stepKart(k: KartState, input: PlayerInput, stats: Stats, surface: Surface, dt: number, opts: KartOpts = {}): void {
  const m = massFor(stats);
  const v0x = k.vel.x, v0z = k.vel.z;
  const spinning = k.spinTimer > 0;
  const inp = spinning ? { steer: 0, throttle: 0, brake: 0 } : input;
  let top = topSpeedFor(stats) * k.topMul;
  if (!k.airborne) top *= SURFACE_TOP[surface];
  if (k.boostTimer > 0) top *= k.boostPower;
  if (k.stunTimer > 0) top *= 0.5;
  const kAcc = Math.LN10 / time90For(stats) / m;

  if (spinning) {
    k.speed *= Math.exp(-3 * dt);
    k.heading += 11 * dt;
    k.yawRate = 0;
  } else if (!k.airborne) {
    if (inp.brake > 0 && k.speed > 1) {
      k.speed = Math.max(0, k.speed - (1300 / m) * inp.brake * dt);
    } else if (inp.brake > 0) {
      const target = -top * 0.35 * inp.brake;
      k.speed += (target - k.speed) * (1 - Math.exp(-kAcc * dt));
    } else if (inp.throttle > 0) {
      const target = top * inp.throttle;
      const rate = k.speed > target ? kAcc * 1.5 : kAcc;
      k.speed += (target - k.speed) * (1 - Math.exp(-rate * dt));
    } else {
      k.speed *= Math.exp((-0.9 / m) * dt);
      if (k.speed > top) k.speed += (top - k.speed) * (1 - Math.exp(-kAcc * dt));
    }
  }

  if (!spinning) {
    const baseTop = topSpeedFor(stats);
    const frac = Math.min(1, Math.abs(k.speed) / baseTop);
    let turn = (1.6 + 0.25 * stats.handling) * (1 - 0.3 * frac) * Math.min(1, Math.abs(k.speed) / 150);
    if (k.airborne) turn *= 0.4;
    let steer = inp.steer;
    const baseTopAbs = Math.abs(k.speed) / baseTop;
    if (k.driftDir === 0 && input.drift && Math.abs(steer) > 0.3 && baseTopAbs > DRIFT_MIN_FRAC && !k.airborne) k.driftDir = steer > 0 ? 1 : -1;
    else if (k.driftDir !== 0 && (!input.drift || baseTopAbs < 0.3)) endDrift(k);
    if (k.driftDir !== 0) {
      turn *= 1.25;
      steer = k.driftDir * Math.max(0.4, 0.75 + 0.35 * steer * k.driftDir);
      k.driftTime += dt * (opts.driftChargeMul ?? 1);
      k.driftLevel = k.driftTime >= DRIFT_LEVELS[1] ? 2 : k.driftTime >= DRIFT_LEVELS[0] ? 1 : 0;
    }
    if (k.slipTimer > 0) steer = steer * 0.4 + Math.sin(k.slipTimer * 14) * 0.6;
    const targetYaw = turn * steer * Math.sign(k.speed || 1);
    k.yawRate += (targetYaw - k.yawRate) * (1 - Math.exp(-(7 / m) * dt));
    k.heading -= k.yawRate * dt;
    k.steerVis += (steer - k.steerVis) * Math.min(1, 8 * dt);
  }

  // grip: velocity follows the nose; low grip = slide
  const frac = Math.min(1.2, Math.abs(k.speed) / topSpeedFor(stats));
  let grip = Math.max(2, (SURFACE_GRIP[surface] * (opts.gripMul ?? 1) * (1 - 0.7 * frac * frac)) / m);
  if (k.driftDir !== 0) grip = 2.5;
  if (k.slipTimer > 0) grip = 1.5;
  if (k.airborne) grip = 0.3;
  const fx = Math.sin(k.heading) * k.speed, fz = Math.cos(k.heading) * k.speed;
  const g = 1 - Math.exp(-grip * dt);
  k.vel.x += (fx - k.vel.x) * g;
  k.vel.z += (fz - k.vel.z) * g;
  k.pos.x += k.vel.x * dt;
  k.pos.z += k.vel.z * dt;
  const ax = (k.vel.x - v0x) / dt, az = (k.vel.z - v0z) / dt;
  const sh = Math.sin(k.heading), ch = Math.cos(k.heading);
  k.lonAcc = ax * sh + az * ch;
  k.latAcc = -ax * ch + az * sh;

  k.spinTimer = Math.max(0, k.spinTimer - dt);
  k.stunTimer = Math.max(0, k.stunTimer - dt);
  k.slipTimer = Math.max(0, k.slipTimer - dt);
  k.boostTimer = Math.max(0, k.boostTimer - dt);
}

/** Gravity and ground contact. Returns true on the frame it lands.
 * On the ground the kart rides the road's vertical speed; where the road falls away faster than
 * gravity can pull the kart down (a crest), it leaves the ground carrying that speed. */
export function stepVertical(k: KartState, groundY: number, dt: number): boolean {
  if (k.airborne) {
    k.vy -= GRAVITY * dt;
    k.pos.y += k.vy * dt;
    if (k.pos.y <= groundY) {
      k.pos.y = groundY; k.vy = 0; k.airborne = false;
      return true;
    }
    return false;
  }
  // ballistic next height vs the road: below it by more than a hair means the road dropped away
  const ballistic = k.pos.y + k.vy * dt - GRAVITY * dt * dt;
  if (groundY < ballistic - 0.5) {
    k.airborne = true;
    k.vy -= GRAVITY * dt;
    k.pos.y += k.vy * dt;
    return false;
  }
  k.vy = Math.max(-MAX_RIDE_VY, Math.min(MAX_RIDE_VY, (groundY - k.pos.y) / dt));
  k.pos.y = groundY;
  return false;
}

export function launch(k: KartState, vy: number): void {
  k.vy = vy; k.airborne = true; k.pos.y += 1;
}

/** Push two overlapping karts apart; the heavier one moves less. Returns true on contact. */
export function collideKarts(a: KartState, wa: number, b: KartState, wb: number): boolean {
  const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
  if (Math.abs(a.pos.y - b.pos.y) > 40) return false;
  const d = Math.hypot(dx, dz), min = KART_RADIUS * 2;
  if (d >= min) return false;
  const nx = d > 1e-6 ? dx / d : 1, nz = d > 1e-6 ? dz / d : 0;
  const overlap = min - d;
  const sa = wb / (wa + wb), sb = wa / (wa + wb);
  a.pos.x -= nx * overlap * sa; a.pos.z -= nz * overlap * sa;
  b.pos.x += nx * overlap * sb; b.pos.z += nz * overlap * sb;
  // bump: exchange momentum along the normal, weighted
  const va = a.vel.x * nx + a.vel.z * nz, vb = b.vel.x * nx + b.vel.z * nz;
  const rel = va - vb;
  if (rel > 0) {
    const imp = rel * 1.3;
    a.vel.x -= nx * imp * sa; a.vel.z -= nz * imp * sa;
    b.vel.x += nx * imp * sb; b.vel.z += nz * imp * sb;
    a.speed *= 1 - 0.25 * sa; b.speed *= 1 - 0.25 * sb;
  }
  return true;
}

/** Push a kart out of a solid circle. Returns true on contact. */
export function collideCircle(k: KartState, cx: number, cz: number, r: number): boolean {
  const dx = k.pos.x - cx, dz = k.pos.z - cz;
  const d = Math.hypot(dx, dz), min = r + KART_RADIUS;
  if (d >= min) return false;
  const nx = d > 1e-6 ? dx / d : 1, nz = d > 1e-6 ? dz / d : 0;
  k.pos.x = cx + nx * min; k.pos.z = cz + nz * min;
  const vn = k.vel.x * nx + k.vel.z * nz;
  if (vn < 0) { k.vel.x -= nx * vn * 1.4; k.vel.z -= nz * vn * 1.4; }
  k.speed *= 0.6;
  return true;
}
