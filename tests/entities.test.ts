import { describe, it, expect } from 'vitest';
import { Race } from '../src/sim/race';
import { TrackPath } from '../src/sim/trackPath';
import { Entities } from '../src/sim/entities';
import { topSpeedFor } from '../src/sim/kart';
import { circleDef } from './helpers/tracks';
import { placeAt, stepN } from './helpers/drive';
import type { ChickenId } from '../src/data/chickens';
import type { TrackDef } from '../src/sim/trackDef';

const SIX: ChickenId[] = ['henrietta', 'rooster', 'fluffy', 'speckles', 'fred', 'duchess'];

function setup(mut: (d: TrackDef) => void) {
  const def = circleDef(1000, 300);
  mut(def);
  const path = new TrackPath(def);
  const race = new Race(path, def, SIX, [0, null, null, null, null, null], 3);
  const ents = new Entities(def, path, race.rng, () => 'bee');
  race.systems.push(ents);
  stepN(race, 3.1);
  // park everyone except racer 0 far down the track
  for (let i = 1; i < 6; i++) placeAt(race, i, 0.6 + i * 0.05);
  race.events.length = 0;
  return { race, ents, path };
}

function moveTo(race: Race, id: number, pos: { x: number; y: number; z: number }) {
  race.racers[id].kart.pos = { ...pos };
}

describe('entities', () => {
  it('eating worm boosts and worm respawns after 8 s', () => {
    const { race, ents } = setup((d) => { d.worms = [{ t: 0.2, lateral: 0 }]; });
    const w = ents.worms[0];
    placeAt(race, 0, 0.2);
    moveTo(race, 0, w.pos);
    race.step(new Map(), 1 / 60);
    expect(w.alive).toBe(false);
    expect(race.racers[0].kart.boostTimer).toBeGreaterThan(0.5);
    expect(race.events.some((e) => e.type === 'worm')).toBe(true);
    placeAt(race, 0, 0.5);
    stepN(race, 8.1);
    expect(w.alive).toBe(true);
  });
  it('beetle crosses and returns', () => {
    const { race, ents, path } = setup((d) => { d.beetlePaths = [{ t: 0.4, period: 8 }]; });
    const lats: number[] = [];
    for (let i = 0; i < 8 * 60; i++) { race.step(new Map(), 1 / 60); if (i % 30 === 0) lats.push(path.project(ents.beetles[0].pos).lateral); }
    expect(Math.min(...lats)).toBeLessThan(-140);
    expect(Math.max(...lats)).toBeGreaterThan(140);
    const end = path.project(ents.beetles[0].pos).lateral;
    expect(Math.abs(end - lats[0])).toBeLessThan(40);
  });
  it('beetle hit slows', () => {
    const { race, ents } = setup((d) => { d.beetlePaths = [{ t: 0.4, period: 8 }]; });
    placeAt(race, 0, 0.4);
    moveTo(race, 0, ents.beetles[0].pos);
    race.racers[0].kart.speed = 700;
    race.step(new Map(), 1 / 60);
    expect(race.racers[0].kart.stunTimer).toBeGreaterThan(0.4);
    expect(race.racers[0].kart.speed).toBeLessThan(300);
    expect(race.events.some((e) => e.type === 'hit')).toBe(true);
  });
  it('grasshopper knock is sideways not backwards', () => {
    const { race, ents } = setup((d) => { d.grasshoppers = [{ t: 0.3, lateral: 0 }]; });
    placeAt(race, 0, 0.3);
    const k = race.racers[0].kart;
    const g = ents.hoppers[0];
    // make it land right next to the kart this frame
    g.pos = { x: k.pos.x + 10, y: k.pos.y + 1, z: k.pos.z };
    g.vel = { x: 0, y: -100, z: 0 };
    g.airborne = true;
    const fx = Math.sin(k.heading), fz = Math.cos(k.heading);
    race.step(new Map(), 1 / 60);
    const side = Math.abs(k.vel.x * -fz + k.vel.z * fx);
    const fwd = k.vel.x * fx + k.vel.z * fz;
    expect(side).toBeGreaterThan(100);
    expect(Math.abs(fwd)).toBeLessThan(side);
  });
  it('egg crack spins out, counts eggsBroken, spawns hen', () => {
    const { race, ents } = setup((d) => { d.eggClutches = [{ t: 0.3, lateral: 0, count: 3 }]; });
    placeAt(race, 0, 0.29);
    moveTo(race, 0, ents.eggs[0].pos);
    race.step(new Map(), 1 / 60);
    expect(ents.eggs[0].cracked).toBe(true);
    expect(race.racers[0].eggsBroken).toBe(1);
    expect(race.racers[0].kart.spinTimer).toBeGreaterThan(0.5);
    expect(ents.hens).toHaveLength(1);
    expect(race.events.some((e) => e.type === 'eggCrack')).toBe(true);
  });
  it('hen gives up after 4 s', () => {
    const { race, ents } = setup((d) => { d.eggClutches = [{ t: 0.3, lateral: 0, count: 1 }]; });
    placeAt(race, 0, 0.29);
    moveTo(race, 0, ents.eggs[0].pos);
    race.step(new Map(), 1 / 60);
    placeAt(race, 0, 0.8); // far away, and the hen is too slow to catch up
    ents.hens[0].speed = 0;
    race.racers[0].kart.spinTimer = 0;
    stepN(race, 4.2);
    expect(ents.hens).toHaveLength(0);
    expect(race.racers[0].kart.stunTimer).toBe(0);
  });
  it('hen catch pecks once', () => {
    const { race, ents } = setup((d) => { d.eggClutches = [{ t: 0.3, lateral: 0, count: 1 }]; });
    placeAt(race, 0, 0.29);
    moveTo(race, 0, ents.eggs[0].pos);
    race.step(new Map(), 1 / 60);
    const hen = ents.hens[0];
    const k = race.racers[0].kart;
    hen.delay = 0;
    hen.pos = { x: k.pos.x + 5, y: k.pos.y, z: k.pos.z };
    race.step(new Map(), 1 / 60);
    expect(race.events.filter((e) => e.type === 'henPeck')).toHaveLength(1);
    expect(k.stunTimer).toBeGreaterThan(0.6);
    stepN(race, 0.5);
    expect(race.events.filter((e) => e.type === 'henPeck')).toHaveLength(1);
  });
  it('hen runs at 95% of the racer top speed', () => {
    const { race, ents } = setup((d) => { d.eggClutches = [{ t: 0.3, lateral: 0, count: 1 }]; });
    placeAt(race, 0, 0.29);
    moveTo(race, 0, ents.eggs[0].pos);
    race.step(new Map(), 1 / 60);
    expect(ents.hens[0].speed).toBeCloseTo(0.95 * topSpeedFor(race.racers[0].stats), 0);
  });
  it('seed box gives item only if hand empty', () => {
    const { race, ents } = setup((d) => { d.seedBoxRows = [0.3]; });
    const box = ents.boxes[0];
    placeAt(race, 0, 0.3);
    race.racers[0].heldItem = 'muck';
    moveTo(race, 0, box.pos);
    race.step(new Map(), 1 / 60);
    expect(race.racers[0].heldItem).toBe('muck');
    expect(box.respawn).toBeGreaterThan(0);
    race.racers[0].heldItem = null;
    const box2 = ents.boxes[1];
    moveTo(race, 0, box2.pos);
    race.step(new Map(), 1 / 60);
    expect(race.racers[0].heldItem).toBe('bee');
    expect(race.events.some((e) => e.type === 'itemGot')).toBe(true);
  });
  it('seed boxes come back after 3 s', () => {
    const { race, ents } = setup((d) => { d.seedBoxRows = [0.3]; });
    placeAt(race, 0, 0.3);
    moveTo(race, 0, ents.boxes[0].pos);
    race.step(new Map(), 1 / 60);
    placeAt(race, 0, 0.6);
    stepN(race, 3.1);
    expect(ents.boxes[0].respawn).toBe(0);
  });
  it('cracked egg stays cracked for the race', () => {
    const { race, ents } = setup((d) => { d.eggClutches = [{ t: 0.3, lateral: 0, count: 1 }]; });
    placeAt(race, 0, 0.29);
    moveTo(race, 0, ents.eggs[0].pos);
    race.step(new Map(), 1 / 60);
    placeAt(race, 0, 0.8);
    stepN(race, 30);
    expect(ents.eggs[0].cracked).toBe(true);
    moveTo(race, 0, ents.eggs[0].pos);
    race.step(new Map(), 1 / 60);
    expect(race.racers[0].eggsBroken).toBe(1);
  });
});
