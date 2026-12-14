import type { TrackDef } from '../trackDef';
import { TrackPath } from '../trackPath';
import { TrackBuilder, lineProps, propAt } from './builder';

/** Barnyard Run — under the tractor, through the pig pen, over the hay. */
export function buildBarnyard(): TrackDef {
  const b = new TrackBuilder({ x: 0, y: 0, z: 0 }, 0)
    .straight(2600).mark('turn1')
    .right(900, 90).mark('tractor').straight(2400).mark('pen')
    .left(1050, 180).mark('penEnd')
    .straight(500).mark('hay').straight(1400).mark('hayEnd')
    .right(750, 90).mark('trough').straight(1200)
    .left(800, 90).straight(900)
    .left(1000, 90).straight(4200).mark('back').straight(4200)
    .left(1000, 90).straight(1000)
    .left(1050, 90).straight(1000);
  const points = b.close();
  const def: TrackDef = {
    id: 'barnyard', nameKey: 'trackBarnyard', musicTheme: 'barnyard',
    points, width: 300, zones: [], walls: [], shortcuts: [], jumps: [], props: [],
    worms: [], beetlePaths: [], grasshoppers: [], eggClutches: [], seedBoxRows: [],
    sky: 0xb7e0f2, ground: 0x9bb45a,
  };
  const path = new TrackPath(def);
  const T = (m: string) => path.project(b.marks[m]).t;
  const off = (t: number, d: number) => (t + d / path.length + 1) % 1;
  const tractor = T('tractor'), pen = T('pen'), penEnd = T('penEnd'), hay = T('hay'), hayEnd = T('hayEnd'), trough = T('trough');

  // pig-pen shortcut straight across the U-turn
  const a = b.marks['pen'], c = b.marks['penEnd'];
  def.shortcuts.push({ path: [a, { x: (a.x + c.x) / 2, y: 0, z: (a.z + c.z) / 2 }, c], width: 240, surface: 'mud' });

  def.seedBoxRows.push(off(0, 1300), off(pen, -400), off(hayEnd, 500));
  def.worms.push(
    { t: off(0, 2000), lateral: 80 }, { t: off(tractor, 400), lateral: -80 }, { t: off(tractor, 1600), lateral: 70 },
    { t: off(pen, 900), lateral: 90 }, { t: off(hay, 800), lateral: 0 }, { t: off(trough, 700), lateral: -70 },
    { t: off(T('back'), -900), lateral: 60 }, { t: off(T('back'), 600), lateral: -50 },
  );
  def.beetlePaths.push({ t: off(T('turn1'), 600), period: 8 }, { t: off(penEnd, 300), period: 10 }, { t: off(T('back'), -400), period: 9 });
  def.grasshoppers.push({ t: off(tractor, 1000), lateral: 0 }, { t: off(trough, 1000), lateral: 50 }, { t: off(T('back'), 1000), lateral: -40 });
  def.eggClutches.push({ t: off(hayEnd, 200), lateral: -90, count: 3 }, { t: off(trough, 1100), lateral: 90, count: 2 }, { t: off(0, 2400), lateral: -100, count: 2 });

  const P = def.props;
  // the big barn beside the start
  P.push(propAt(path, off(0, 900), 1150, 'barn', { scale: 1, solidRadius: 500 }));
  // tractor parked over the road: wheels either side
  P.push(propAt(path, off(tractor, 1000), 0, 'tractor', {}));
  for (const s of [-1, 1]) for (const d of [600, 1400]) P.push(propAt(path, off(tractor, d), s * 260, 'tyre', { solidRadius: 105 }));
  // pig pen fence around the inside of the U (gaps where the shortcut enters)
  const ctr = { x: (a.x + c.x) / 2, z: (a.z + c.z) / 2 };
  P.push({ kind: 'pigpenFence', x: ctr.x, z: ctr.z, y: 0, rot: Math.atan2(c.x - a.x, c.z - a.z) });
  P.push({ kind: 'mudPuddle', x: ctr.x, z: ctr.z, y: 0, rot: Math.atan2(c.x - a.x, c.z - a.z), scale: 1 });
  // hay bale slalom
  for (let i = 0; i < 4; i++) P.push(propAt(path, off(hay, 250 + i * 400), (i % 2 ? 1 : -1) * 95, 'hayBale', { solidRadius: 50 }));
  P.push(...lineProps(path, hay, hayEnd, 400, ['hayBale'], { minOff: 80, maxOff: 260, solid: 60, seed: 21 }));
  P.push(propAt(path, off(trough, 600), 290, 'trough', { solidRadius: 110 }));
  P.push(propAt(path, off(trough, 1200), -280, 'bucket', { solidRadius: 60 }));
  P.push(propAt(path, off(0, 2200), 290, 'gate', {}));
  P.push(propAt(path, off(0, 2200), 250, 'padlock', {}));
  P.push(propAt(path, off(T('back'), 0), -300, 'pitchfork', {}));
  P.push(propAt(path, off(T('back'), 1200), 300, 'boot', { solidRadius: 70 }));
  P.push(...lineProps(path, 0, 0.999, 600, ['fencePost'], { minOff: 500, maxOff: 560, sides: -1, scale: [1, 1], seed: 22 }));
  P.push(...lineProps(path, trough, 0.999, 900, ['hayBale', 'strawPile', 'rock'], { minOff: 200, maxOff: 700, seed: 23 }));
  P.push(propAt(path, off(0, -300), 0, 'banner', {}));
  P.push(...lineProps(path, 0, 0.999, 2500, ['tree'], { minOff: 2600, maxOff: 4000, scale: [1.5, 2.2], seed: 24 }));
  return def;
}
