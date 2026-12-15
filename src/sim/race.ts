import { NO_INPUT, type PlayerInput } from '../core/input';
import { createRng } from '../core/rng';
import { chickenById, type ChickenId, type Stats } from '../data/chickens';
import { cancelDrift, collideCircle, collideKarts, launch, newKart, stepKart, stepVertical, KART_RADIUS, type KartState } from './kart';
import { DIFF, type Difficulty } from './difficulty';
import type { ItemKind } from './items';
import type { Surface, TrackDef } from './trackDef';
import type { Projection, TrackPath } from './trackPath';

export const LAPS = 3;
export const COUNTDOWN = 3;
const RESPAWN_TIME = 1.2;
const DONE_DELAY = 4;
/** Easy steering help: starts at this fraction of the half-width; gain on heading error. */
const ASSIST_TUNE = { from: 0.3, gain: 6 };

export type RaceEventType = 'count' | 'go' | 'lap' | 'finalLap' | 'finish' | 'respawn' | 'boost' | 'hit' | 'eggCrack'
  | 'henChase' | 'henPeck' | 'itemGot' | 'itemUse' | 'worm' | 'bump' | 'wall' | 'jump' | 'land' | 'slip' | 'beeHit'
  | 'honk' | 'oink' | 'farmHit' | 'splash' | 'rainStart' | 'rainEnd' | 'bark' | 'caw' | 'moo';
export type RaceEvent = { type: RaceEventType; racer: number; data?: unknown };

export type Racer = {
  id: number; chicken: ChickenId; stats: Stats; human: 0 | 1 | null; kart: KartState;
  lap: number; t: number; lastT: number; progress: number; finished: boolean; finishTime: number;
  eggsBroken: number; heldItem: ItemKind | null; goldenCharges: number; respawnTimer: number; stuckTime: number;
  lastRoadT: number; onRoad: boolean; finalLapAnnounced: boolean; surface: string;
  /** Human player's difficulty; null for computer chickens. */
  difficulty: Difficulty | null;
};

export interface Driver { input(race: Race, racer: Racer): PlayerInput }
export interface RaceSystem { step(race: Race, dt: number): void }

export class Race {
  racers: Racer[] = [];
  time = 0;
  phase: 'countdown' | 'racing' | 'done' = 'countdown';
  countdown = COUNTDOWN;
  /** Laps to finish (3; fast test mode uses 1). */
  laps = LAPS;
  events: RaceEvent[] = [];
  drivers = new Map<number, Driver>();
  systems: RaceSystem[] = [];
  /** Hook for item use (set by the items module). */
  onUseItem: ((race: Race, r: Racer) => void) | null = null;
  rng: () => number;
  /** When true the computer drives everyone, humans included (demo / fast mode). */
  autoDrive = false;
  /** How hard the computer chickens race: the harder of the human players' settings. */
  aiLevel: Difficulty = 'easy';
  /** Surface patches dropped on the road (the muck spreader's mud). */
  patches: { x: number; z: number; r: number; surface: Surface }[] = [];
  /** Road grip multiplier from the weather (1 = dry). */
  weatherGrip = 1;
  private allHumansDoneAt = -1;
  private lastCount = 4;

  constructor(readonly path: TrackPath, readonly def: TrackDef, chickens: ChickenId[], humans: (0 | 1 | null)[], seed: number, diffs: Difficulty[] = []) {
    this.rng = createRng(seed);
    // computer chickens on the front rows, humans start at the back
    const order = chickens.map((_, i) => i).sort((a, b) => (humans[a] === null ? 0 : 1) - (humans[b] === null ? 0 : 1));
    chickens.forEach((chicken, i) => {
      const slot = order.indexOf(i);
      const g = path.startGrid(slot);
      const pr = path.project(g.pos);
      this.racers.push({
        id: i, chicken, stats: chickenById(chicken).stats, human: humans[i] ?? null, kart: newKart(g.pos, g.heading),
        lap: 1, t: pr.t, lastT: pr.t, progress: pr.t - 1, finished: false, finishTime: 0,
        eggsBroken: 0, heldItem: null, goldenCharges: 0, respawnTimer: 0, stuckTime: 0,
        lastRoadT: pr.t, onRoad: true, finalLapAnnounced: false, surface: 'road',
        difficulty: humans[i] == null ? null : (diffs[humans[i] as number] ?? 'easy'),
      });
    });
    if (this.racers.some((r) => r.difficulty === 'hard')) this.aiLevel = 'hard';
  }

  emit(type: RaceEventType, racer: number, data?: unknown): void {
    this.events.push({ type, racer, data });
  }

  /** Weather grip for a racer: Easy players are spared the slippery road. */
  gripFor(r: Racer): number {
    return r.human !== null && r.difficulty === 'easy' && !this.autoDrive ? 1 : this.weatherGrip;
  }

  humans(): Racer[] { return this.racers.filter((r) => r.human !== null); }

  step(inputs: Map<number, PlayerInput>, dt: number): void {
    this.time += dt;
    if (this.phase === 'countdown') {
      this.countdown -= dt;
      const n = Math.ceil(this.countdown);
      if (n < this.lastCount && n > 0) { this.lastCount = n; this.emit('count', -1, n); }
      if (this.countdown <= 0) { this.phase = 'racing'; this.emit('go', -1); }
      return;
    }

    for (const r of this.racers) this.stepRacer(r, inputs, dt);

    // kart-kart bumps
    for (let i = 0; i < this.racers.length; i++) for (let j = i + 1; j < this.racers.length; j++) {
      const a = this.racers[i], b = this.racers[j];
      if (a.respawnTimer > 0 || b.respawnTimer > 0) continue;
      const fast = Math.abs(a.kart.speed - b.kart.speed);
      if (collideKarts(a.kart, a.stats.weight, b.kart, b.stats.weight) && fast > 150) {
        cancelDrift(a.kart); cancelDrift(b.kart);
        this.emit('bump', a.id, b.id);
      }
    }

    for (const s of this.systems) s.step(this, dt);

    if (this.phase === 'racing') this.checkDone();
  }

  private stepRacer(r: Racer, inputs: Map<number, PlayerInput>, dt: number): void {
    const k = r.kart;
    if (r.respawnTimer > 0) {
      r.respawnTimer -= dt;
      if (r.respawnTimer <= 0) this.placeOnRoad(r);
      return;
    }
    let input: PlayerInput;
    const driver = this.drivers.get(r.id);
    if (r.human !== null && !r.finished && !this.autoDrive) input = inputs.get(r.id) ?? NO_INPUT;
    else input = driver ? driver.input(this, r) : (inputs.get(r.id) ?? NO_INPUT);

    if (input.item && this.onUseItem && !r.finished) this.onUseItem(this, r);

    const pr0 = this.path.project(k.pos, r.t);
    let surface: Surface = pr0.onRoad ? pr0.surface : 'grass';
    if (pr0.onRoad) for (const p of this.patches) if ((k.pos.x - p.x) ** 2 + (k.pos.z - p.z) ** 2 < p.r * p.r) surface = p.surface;
    r.surface = surface;
    const diff = r.difficulty && r.human !== null && !this.autoDrive ? DIFF[r.difficulty] : null;
    if (diff && diff.assist > 0 && !pr0.shortcut) input = this.assist(r, input, pr0, diff.assist);
    const grip = (diff?.gripMul ?? 1) * this.gripFor(r);
    stepKart(k, input, r.stats, surface, dt, { gripMul: grip, driftChargeMul: diff?.driftChargeMul ?? 1 });

    // props
    for (const p of this.def.props) {
      if (p.solidRadius && Math.abs((p.y ?? 0) - k.pos.y) < 150 && collideCircle(k, p.x, p.z, p.solidRadius)) {
        if (Math.abs(k.speed) > 200) this.emit('wall', r.id);
      }
    }

    const pr = this.path.project(k.pos, r.t);
    // railings
    if (this.path.hasWall(pr.t) && !pr.shortcut) {
      const lim = pr.width / 2 - KART_RADIUS;
      if (Math.abs(pr.lateral) > lim) {
        const tg = this.path.tangentAt(pr.t), c = this.path.pointAt(pr.t);
        const lat = Math.sign(pr.lateral) * lim;
        k.pos.x = c.x - tg.z * lat; k.pos.z = c.z + tg.x * lat;
        const vt = k.vel.x * tg.x + k.vel.z * tg.z;
        k.vel.x = tg.x * vt; k.vel.z = tg.z * vt;
        k.speed *= 0.985;
      }
    }

    const wasAir = k.airborne;
    const landed = stepVertical(k, pr.groundY, dt);
    if (landed && wasAir) this.emit('land', r.id);

    // jumps
    for (const j of this.def.jumps) {
      if (pr.onRoad && !k.airborne && crossed(r.t, pr.t, j.t) && k.speed > 200) {
        launch(k, j.boost * Math.min(1, k.speed / 800));
        this.emit('jump', r.id);
      }
    }

    // progress
    let d = pr.t - r.t;
    if (d > 0.5) d -= 1; else if (d < -0.5) d += 1;
    if (!pr.onRoad && d > 0.05) d = 0; // no cutting across the fields
    r.lastT = r.t;
    r.t = pr.t;
    r.progress += d;
    r.onRoad = pr.onRoad;
    if (pr.onRoad && !k.airborne) r.lastRoadT = pr.t;
    const newLap = Math.min(this.laps, Math.max(1, Math.floor(r.progress) + 1));
    if (!r.finished && newLap > r.lap) {
      r.lap = newLap;
      this.emit('lap', r.id, newLap);
      if (newLap === this.laps && this.laps > 1 && !r.finalLapAnnounced) { r.finalLapAnnounced = true; this.emit('finalLap', r.id); }
    }
    if (!r.finished && r.progress >= this.laps) {
      r.finished = true;
      r.finishTime = this.time - COUNTDOWN;
      this.emit('finish', r.id);
    }

    // stuck / off-course detection
    const pushing = input.throttle > 0.5 || input.brake > 0.5;
    if (pushing && Math.abs(k.speed) < 60 && k.spinTimer <= 0 && !k.airborne) r.stuckTime += dt; else r.stuckTime = 0;
    const farOff = !pr.onRoad && Math.abs(pr.lateral) > pr.width / 2 + 500;
    const fell = !k.airborne && pr.groundY < 1 && this.path.pointAt(pr.t).y > 80 && !pr.onRoad;
    if (farOff || fell || r.stuckTime > 2 || k.pos.y < -500) this.startRespawn(r);
  }

  /** Easy mode: near or past the road edge, blend the stick toward a heading back onto the road. */
  private assist(r: Racer, input: PlayerInput, pr: Projection, strength: number): PlayerInput {
    const half = pr.width / 2;
    const excess = Math.min(1, Math.max(0, (Math.abs(pr.lateral) - ASSIST_TUNE.from * half) / ((1 - ASSIST_TUNE.from) * half)));
    if (excess <= 0) return input;
    const k = r.kart;
    const t = (pr.t + 350 / this.path.length) % 1;
    const c = this.path.pointAt(t), tg = this.path.tangentAt(t);
    const lat = pr.lateral * 0.3;
    const tx = c.x - tg.z * lat, tz = c.z + tg.x * lat;
    let d = Math.atan2(tx - k.pos.x, tz - k.pos.z) - k.heading;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    const want = Math.max(-1, Math.min(1, -d * ASSIST_TUNE.gain));
    const a = Math.min(1, strength * (pr.onRoad ? excess : 1.5));
    return { ...input, steer: input.steer * (1 - a) + want * a };
  }

  startRespawn(r: Racer): void {
    cancelDrift(r.kart);
    r.respawnTimer = RESPAWN_TIME;
    r.stuckTime = 0;
    r.kart.speed = 0; r.kart.vel = { x: 0, y: 0, z: 0 };
    this.emit('respawn', r.id);
  }

  private placeOnRoad(r: Racer): void {
    const t = (r.lastRoadT + 250 / this.path.length) % 1;
    const c = this.path.pointAt(t), tg = this.path.tangentAt(t);
    const k = r.kart;
    k.pos = { x: c.x, y: c.y, z: c.z };
    k.heading = Math.atan2(tg.x, tg.z);
    k.speed = 0; k.vel = { x: 0, y: 0, z: 0 }; k.vy = 0; k.airborne = false;
    k.spinTimer = 0; k.slipTimer = 0;
    let d = t - r.t; if (d > 0.5) d -= 1; else if (d < -0.5) d += 1;
    if (d > 0) r.progress += d;
    r.t = t; r.lastT = t;
  }

  private checkDone(): void {
    const humans = this.humans();
    const allDone = this.racers.every((r) => r.finished);
    if (humans.length > 0 && humans.every((r) => r.finished) && this.allHumansDoneAt < 0) this.allHumansDoneAt = this.time;
    if (allDone || (this.allHumansDoneAt >= 0 && this.time - this.allHumansDoneAt >= DONE_DELAY)) {
      // estimate times for anyone still racing
      for (const r of this.racers) if (!r.finished) {
        const raced = this.time - COUNTDOWN;
        const frac = Math.max(0.05, (r.progress + 0.05) / this.laps);
        r.finishTime = Math.max(raced + 0.5, raced / frac);
        r.finished = true;
      }
      this.phase = 'done';
    }
  }

  /** Racer ids, first place first. */
  positions(): number[] {
    return [...this.racers].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    }).map((r) => r.id);
  }

  positionOf(id: number): number { return this.positions().indexOf(id) + 1; }
}

function crossed(from: number, to: number, mark: number): boolean {
  if (from <= to) return from < mark && to >= mark && to - from < 0.2;
  return (from < mark || to >= mark) && from - to > 0.8;
}
