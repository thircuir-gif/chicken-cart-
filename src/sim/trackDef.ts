import type { StringKey } from '../i18n/strings';

/** World units are centimetres at chicken scale; y is up; forward = (sin h, 0, cos h). */
export type Vec3 = { x: number; y: number; z: number };
export type Surface = 'road' | 'mud' | 'grass' | 'water' | 'straw';
/** A stretch of the track by progress (0..1); `from > to` wraps past the line. */
export type Zone = { from: number; to: number; surface: Surface };

export type PropKind =
  | 'cabbage' | 'tomatoPlant' | 'carrot' | 'lettuce' | 'pumpkin' | 'sunflower'
  | 'hose' | 'wateringCan' | 'flowerpot' | 'fencePost' | 'fence' | 'boot' | 'bucket' | 'rock'
  | 'tyre' | 'tractor' | 'hayBale' | 'trough' | 'barn' | 'gate' | 'padlock' | 'pigpenFence' | 'mudPuddle'
  | 'nestBox' | 'coop' | 'silo' | 'cornStalk' | 'seedSack' | 'strawPile' | 'banner' | 'pitchfork' | 'shovel' | 'tree'
  | 'bigBarn' | 'hayPile' | 'farmhouse' | 'kennel' | 'scarecrow';

export type PropPlacement = { kind: PropKind; x: number; z: number; y?: number; rot?: number; scale?: number; solidRadius?: number };
export type Spawn = { t: number; lateral: number };

/** Life around the race (barnyard): a tractor crossing, a wandering pig, the muck spreader's mud, a shower. */
export type FarmDef = {
  tractor?: { t: number; period: number };
  pig?: { t: number; period: number };
  spreader?: { from: number; to: number };
  rain?: { lap: number; duration: number };
  /** Sheepdog that runs beside karts between `from` and `to`, kennel at `home`. */
  dog?: { from: number; to: number; home: number };
  /** Crows perched beside the road. */
  crows?: { t: number; lateral: number }[];
  /** The cow's stall in the barn. */
  cow?: { t: number };
};

export type TrackId = 'garden' | 'barnyard' | 'coop';

export type TrackDef = {
  id: TrackId;
  nameKey: StringKey;
  musicTheme: TrackId;
  points: Vec3[];
  width: number | number[];
  zones: Zone[];
  /** Stretches where railings stop karts leaving the road (e.g. silo ramp). */
  walls: { from: number; to: number }[];
  shortcuts: { path: Vec3[]; width: number; surface: Surface }[];
  jumps: { t: number; boost: number }[];
  props: PropPlacement[];
  worms: Spawn[];
  beetlePaths: { t: number; period: number }[];
  grasshoppers: Spawn[];
  eggClutches: { t: number; lateral: number; count: number }[];
  seedBoxRows: number[];
  sky: number;
  ground: number;
  /** Hilly track: the field slopes up to meet a raised road (except where it has railings). */
  embank?: boolean;
  /** Named places along the lap (progress 0..1) for scenery and farm events. */
  marks?: Record<string, number>;
  farm?: FarmDef;
};

export function inRange(t: number, from: number, to: number): boolean {
  return from <= to ? t >= from && t <= to : t >= from || t <= to;
}
