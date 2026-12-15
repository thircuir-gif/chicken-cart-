import type { ChickenId } from '../data/chickens';
import type { Difficulty } from './difficulty';
import { createRng } from '../core/rng';
import { AiDriver } from './ai';
import { Entities } from './entities';
import { Farm } from './farm';
import { Items, attachItems, rollItem } from './items';
import { Race } from './race';
import type { TrackDef } from './trackDef';
import { TrackPath } from './trackPath';

export type RaceSim = { race: Race; path: TrackPath; def: TrackDef; entities: Entities; farm: Farm | null; items: Items; ai: Map<number, AiDriver> };

const pathCache = new Map<TrackDef, TrackPath>();
export function pathFor(def: TrackDef): TrackPath {
  let p = pathCache.get(def);
  if (!p) { p = new TrackPath(def); pathCache.set(def, p); }
  return p;
}

/**
 * Builds a ready-to-run race: track, critters, items and computer drivers.
 * `autoHumans` lets the computer drive the human karts too (demo / fast test mode).
 */
export function createRaceSim(def: TrackDef, chickens: ChickenId[], humans: (0 | 1 | null)[], seed: number, autoHumans = false, diffs: Difficulty[] = []): RaceSim {
  const path = pathFor(def);
  const race = new Race(path, def, chickens, humans, seed, diffs);
  const entities = new Entities(def, path, createRng(seed * 31 + 1), rollItem);
  race.systems.push(entities);
  const farm = def.farm ? new Farm(def, path, createRng(seed * 53 + 7)) : null;
  if (farm) race.systems.push(farm);
  const items = attachItems(race);
  race.autoDrive = autoHumans;
  const ai = new Map<number, AiDriver>();
  const rng = createRng(seed * 17 + 3);
  let k = 0;
  for (const r of race.racers) {
    if (r.human !== null && !autoHumans) { ai.set(r.id, new AiDriver(r.id, 0.9, rng, path, entities)); continue; }
    const skill = 0.55 + (0.3 * k++) / 5;
    const d = new AiDriver(r.id, skill, rng, path, entities);
    ai.set(r.id, d);
    race.drivers.set(r.id, d);
  }
  if (farm) for (const d of ai.values()) d.farm = farm;
  // finished humans are driven home by the computer
  for (const r of race.racers) if (!race.drivers.has(r.id)) race.drivers.set(r.id, ai.get(r.id)!);
  return { race, path, def, entities, farm, items, ai };
}
