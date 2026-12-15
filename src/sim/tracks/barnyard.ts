import type { TrackDef } from '../trackDef';
import { TrackPath } from '../trackPath';
import { lineProps, propAt } from './builder';
import { BARN_FLAT, BARN_RAMP, LANE_GAP, LOFT_Y, barnyardBuilder } from './barnyardLayout';

const WIDTH = 300, BARN_WIDTH = 270;
/** Stalls along the ground lane: how far in from the doors the cow and the goat stand. */
export const COW_AT = 450, GOAT_AT = 950;
/** Barn size (cm): depth along the lanes, full width, measured from the front gable. */
export const BARN_DEPTH = BARN_FLAT + BARN_RAMP + LANE_GAP + 420;
export const BARN_HALF_W = LANE_GAP + BARN_WIDTH / 2 + 260;

/** Barnyard Run — through the barn and up to the hayloft, round the pig pen, over the hills, down the field lane. */
export function buildBarnyard(): TrackDef {
  const b = barnyardBuilder();
  const points = b.close();
  const near = (p: { x: number; z: number }) => points.reduce((bi, q, i) => ((q.x - p.x) ** 2 + (q.z - p.z) ** 2 < (points[bi].x - p.x) ** 2 + (points[bi].z - p.z) ** 2 ? i : bi), 0);
  // narrower lanes inside the barn
  const widths = points.map(() => WIDTH);
  const i0 = near(b.marks['barnIn']), i1 = near(b.marks['loftDoor']);
  for (let i = i0; i !== (i1 + 1) % points.length; i = (i + 1) % points.length) widths[i] = BARN_WIDTH;
  const def: TrackDef = {
    id: 'barnyard', nameKey: 'trackBarnyard', musicTheme: 'barnyard',
    points, width: widths, zones: [], walls: [], shortcuts: [], jumps: [], props: [],
    worms: [], beetlePaths: [], grasshoppers: [], eggClutches: [], seedBoxRows: [],
    sky: 0xf2cfa0, ground: 0xa3b259, embank: true,
  };
  const path = new TrackPath(def);
  const T = (k: string) => path.project(b.marks[k]).t;
  const off = (t: number, d: number) => (t + d / path.length + 1) % 1;
  const marks: Record<string, number> = {};
  for (const k of Object.keys(b.marks)) marks[k] = T(k);
  // project() of a loft-height mark with y = loft height picks the loft, but make sure of the stacked ones
  marks.loftLane = path.project({ ...b.marks['loftLane'] }).t;
  def.marks = marks;
  const { barnIn, rampStart, rampTop, loftLane, loftDoor, hayEnd, pen, penEnd, crossing, crest2, jump, landing, field, fieldEnd, home, farmhouse } = marks;

  // the barn: railings keep karts on the ramp and the loft, a funnel into the doors
  def.walls.push({ from: off(barnIn, -250), to: loftDoor });
  def.zones.push({ from: loftLane, to: hayEnd, surface: 'straw' });
  def.jumps.push({ t: loftDoor, boost: 260 }, { t: jump, boost: 330 });

  // pig-pen shortcut straight across the U-turn
  const a = b.marks['pen'], c = b.marks['penEnd'];
  def.shortcuts.push({ path: [a, { x: (a.x + c.x) / 2, y: 0, z: (a.z + c.z) / 2 }, c], width: 240, surface: 'mud' });

  def.seedBoxRows.push(off(0, 1100), off(barnIn, 600), off(hayEnd, 500), off(landing, 500), off(fieldEnd, 500));
  def.worms.push(
    { t: off(0, 2000), lateral: 80 }, { t: off(barnIn, 1000), lateral: -60 }, { t: off(rampTop, -500), lateral: 50 },
    { t: off(loftLane, 900), lateral: 0 }, { t: off(loftLane, 2000), lateral: -60 }, { t: off(pen, 300), lateral: 90 },
    { t: off(crossing, 500), lateral: -70 }, { t: off(field, 900), lateral: 60 }, { t: off(field, 3200), lateral: -50 },
    { t: off(home, 600), lateral: 0 },
  );
  def.beetlePaths.push({ t: off(barnIn, 300), period: 7 }, { t: off(penEnd, 400), period: 10 }, { t: off(field, 2200), period: 9 }, { t: off(home, 1300), period: 8 });
  def.grasshoppers.push({ t: off(hayEnd, 900), lateral: 0 }, { t: off(crest2, 700), lateral: 50 }, { t: off(field, 4200), lateral: -40 }, { t: off(farmhouse, 600), lateral: 30 });
  def.eggClutches.push(
    { t: off(barnIn, 1100), lateral: 80, count: 2 }, { t: off(loftLane, 1500), lateral: 80, count: 3 },
    { t: off(penEnd, 900), lateral: -90, count: 2 }, { t: off(fieldEnd, 1600), lateral: -90, count: 2 },
  );

  const P = def.props;
  // the barn sits over both lanes: front gable through the door marks, lanes at ∓LANE_GAP
  {
    const d = b.marks['barnIn'], l = b.marks['loftDoor'];
    const tg = path.tangentAt(barnIn);
    const fx = (d.x + l.x) / 2, fz = (d.z + l.z) / 2;
    P.push({ kind: 'bigBarn', x: fx + tg.x * BARN_DEPTH / 2, z: fz + tg.z * BARN_DEPTH / 2, y: 0, rot: Math.atan2(tg.x, tg.z) });
    // bales stacked against the outside walls stop karts driving through them
    const lx = tg.z, lz = -tg.x; // left of the ground lane = towards the loft lane
    for (const side of [-1, 1]) for (let s = 300; s < BARN_DEPTH; s += 260) {
      const w = side * (BARN_HALF_W + 90);
      P.push({ kind: 'hayBale', x: fx + lx * w + tg.x * s, z: fz + lz * w + tg.z * s, y: 0, rot: Math.atan2(tg.x, tg.z) + Math.PI / 2, solidRadius: 80 });
    }
  }
  P.push(propAt(path, off(loftDoor, 500), 0, 'hayPile', {}));
  // pig pen fence around the inside of the U, the pig's mud wallow
  const ctr = { x: (a.x + c.x) / 2, z: (a.z + c.z) / 2 };
  P.push({ kind: 'pigpenFence', x: ctr.x, z: ctr.z, y: 0, rot: Math.atan2(c.x - a.x, c.z - a.z) });
  P.push({ kind: 'mudPuddle', x: ctr.x, z: ctr.z, y: 0, rot: Math.atan2(c.x - a.x, c.z - a.z), scale: 1 });
  P.push(propAt(path, off(pen, -500), 330, 'trough', { solidRadius: 110 }));
  P.push(propAt(path, off(pen, -500), -320, 'bucket', { solidRadius: 60 }));
  // the farm lane the tractor uses: a gate either side
  for (const s of [-1, 1]) P.push(propAt(path, crossing, s * 700, 'gate', { rot: Math.atan2(path.tangentAt(crossing).x, path.tangentAt(crossing).z) + Math.PI / 2 }));
  P.push(propAt(path, crossing, 520, 'padlock', {}));
  P.push(propAt(path, off(crossing, -500), -420, 'tyre', { solidRadius: 105 }));
  P.push(propAt(path, off(crossing, 350), 430, 'tyre', { solidRadius: 105 }));
  // hay bales lining the run up to the big jump, a scarecrow watching the field
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) P.push(propAt(path, off(jump, -150 - i * 220), s * 230, 'hayBale', { solidRadius: 55 }));
  P.push(propAt(path, off(field, 1800), -700, 'scarecrow', {}));
  P.push(propAt(path, off(field, 500), 450, 'kennel', { solidRadius: 90 }));
  P.push(propAt(path, off(farmhouse, 500), -1100, 'farmhouse', { solidRadius: 700 }));
  P.push(propAt(path, off(home, 300), 300, 'pitchfork', {}));
  P.push(propAt(path, off(fieldEnd, 400), -300, 'boot', { solidRadius: 70 }));
  P.push(propAt(path, off(0, 2100), -290, 'gate', {}));
  P.push(propAt(path, off(0, 2100), -250, 'padlock', {}));
  P.push(propAt(path, off(0, -300), 0, 'banner', {}));
  P.push(propAt(path, off(0, -350), -260, 'seedSack', { solidRadius: 60 }));
  P.push(propAt(path, off(0, -350), 260, 'bucket', { solidRadius: 60 }));
  P.push(...lineProps(path, home, 0.999, 600, ['fencePost'], { minOff: 420, maxOff: 460, sides: 1, scale: [1, 1], seed: 22 }));
  P.push(...lineProps(path, field, fieldEnd, 700, ['hayBale', 'strawPile', 'rock'], { minOff: 220, maxOff: 900, seed: 23 }));
  P.push(...lineProps(path, landing, field, 500, ['fencePost'], { minOff: 380, maxOff: 420, scale: [1, 1], seed: 25 }));
  P.push(...lineProps(path, 0, 0.999, 2500, ['tree'], { minOff: 2600, maxOff: 4200, scale: [1.5, 2.3], seed: 24 }));
  def.farm = { tractor: { t: crossing, period: 14 }, pig: { t: off(pen, -900), period: 11 }, spreader: { from: off(field, 300), to: off(fieldEnd, -300) }, rain: { lap: 2, duration: 25 },
    dog: { from: field, to: fieldEnd, home: off(field, 500) },
    crows: [{ t: off(field, 1500), lateral: 650 }, { t: off(field, 3600), lateral: -600 }, { t: off(landing, 300), lateral: 520 }, { t: off(home, 900), lateral: -520 }, { t: off(penEnd, 300), lateral: 600 }],
    cow: { t: off(barnIn, COW_AT) } };
  void rampStart; void LOFT_Y;
  return def;
}
