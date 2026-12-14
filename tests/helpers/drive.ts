import type { Race } from '../../src/sim/race';

/** Teleport racer `id` to progress t (centre of road) and tick the race once. */
export function placeAt(race: Race, id: number, t: number, lateral = 0) {
  const path = race.path;
  const p = path.pointAt(t), tg = path.tangentAt(t);
  const k = race.racers[id].kart;
  k.pos = { x: p.x - tg.z * lateral, y: p.y, z: p.z + tg.x * lateral };
  k.heading = Math.atan2(tg.x, tg.z);
  k.speed = 0; k.vel = { x: 0, y: 0, z: 0 };
}

export function stepN(race: Race, secs: number, inputs = new Map()) {
  for (let i = 0; i < Math.round(secs * 60); i++) race.step(inputs, 1 / 60);
}

/** Walk racer `id` forward from t0 by `amount` (can exceed 1) in small teleports. */
export function walk(race: Race, id: number, t0: number, amount: number, stepSize = 0.01) {
  const n = Math.ceil(Math.abs(amount) / stepSize);
  for (let i = 1; i <= n; i++) {
    placeAt(race, id, t0 + (amount * i) / n);
    race.step(new Map(), 1 / 60);
  }
}
