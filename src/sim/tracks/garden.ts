import type { TrackDef } from '../trackDef';
import { TrackPath } from '../trackPath';
import { TrackBuilder, lineProps, propAt } from './builder';

/** Vegetable Garden Grand Prix — the easy one. */
export function buildGarden(): TrackDef {
  const b = new TrackBuilder({ x: 0, y: 0, z: 0 }, 0)
    .straight(2800).mark('turn1')
    .left(1000, 90).straight(600).mark('chicane')
    .right(650, 50).left(650, 100).right(650, 50).mark('chicaneEnd')
    .straight(1400).mark('turn2')
    .left(1300, 90).mark('waterfall').straight(1800).mark('waterfallEnd')
    .left(900, 45).mark('hose').straight(1300).mark('hoseEnd')
    .left(900, 45).straight(1200).mark('pots')
    .right(800, 60).left(800, 60).mark('potsEnd')
    .straight(900)
    .left(1100, 90).straight(1500);
  const points = b.close();
  const def: TrackDef = {
    id: 'garden', nameKey: 'trackGarden', musicTheme: 'garden',
    points, width: 340, zones: [], walls: [], shortcuts: [], jumps: [], props: [],
    worms: [], beetlePaths: [], grasshoppers: [], eggClutches: [], seedBoxRows: [],
    sky: 0xa8dcf5, ground: 0x7cb342,
  };
  const path = new TrackPath(def);
  const T = (m: string) => path.project(b.marks[m]).t;
  const off = (t: number, d: number) => (t + d / path.length + 1) % 1;

  const wf = T('waterfall'), hose = T('hose'), ch = T('chicane'), chEnd = T('chicaneEnd'), pots = T('pots'), potsEnd = T('potsEnd');
  def.zones.push({ from: off(wf, 700), to: off(wf, 1200), surface: 'water' });
  def.jumps.push({ t: off(hose, 600), boost: 420 });
  def.seedBoxRows.push(off(0, 1200), off(T('turn2'), 300), off(T('hoseEnd'), 400));
  def.worms.push(
    { t: off(0, 2000), lateral: -60 }, { t: off(ch, 500), lateral: 80 }, { t: off(chEnd, 300), lateral: -90 },
    { t: off(wf, 300), lateral: 100 }, { t: off(wf, 1500), lateral: -100 }, { t: off(hose, 1000), lateral: 0 },
    { t: off(pots, 400), lateral: 90 }, { t: off(potsEnd, 500), lateral: -70 },
  );
  def.beetlePaths.push({ t: off(T('turn1'), 900), period: 9 }, { t: off(wf, 1700), period: 11 });
  def.grasshoppers.push({ t: off(chEnd, 700), lateral: 60 }, { t: off(pots, 900), lateral: -40 });
  def.eggClutches.push({ t: off(T('turn2'), 1500), lateral: 110, count: 3 }, { t: off(potsEnd, 1100), lateral: -110, count: 2 });

  const P = def.props;
  // cabbage chicanes: giant cabbages hugging the inside of each bend
  P.push(...lineProps(path, ch, chEnd, 300, ['cabbage'], { minOff: 40, maxOff: 120, scale: [1, 1.4], solid: 110, seed: 3 }));
  // the watering can pouring over the road, raised on a stone
  P.push(propAt(path, off(wf, 950), 330, 'wateringCan', { scale: 1.6, solidRadius: 120 }));
  // hose coil and its run along the road
  P.push(propAt(path, off(hose, 600), 0, 'hose', { scale: 1 }));
  // flowerpot tunnels
  for (let i = 0; i < 3; i++) P.push(propAt(path, off(pots, 400 + i * 500), 0, 'flowerpot', { scale: 1.8 }));
  // vegetable beds and scale props
  P.push(...lineProps(path, 0, T('turn1'), 500, ['lettuce', 'carrot', 'cabbage'], { minOff: 120, maxOff: 500, seed: 11 }));
  P.push(...lineProps(path, T('turn2'), wf, 450, ['tomatoPlant', 'sunflower'], { minOff: 120, maxOff: 450, scale: [1, 1.5], seed: 12 }));
  P.push(...lineProps(path, T('hoseEnd'), pots, 500, ['pumpkin', 'lettuce', 'carrot'], { minOff: 120, maxOff: 500, seed: 13 }));
  P.push(...lineProps(path, potsEnd, 0.999, 450, ['tomatoPlant', 'cabbage', 'sunflower'], { minOff: 120, maxOff: 500, seed: 14 }));
  P.push(...lineProps(path, 0, 0.999, 700, ['fencePost'], { minOff: 700, maxOff: 760, sides: 1, scale: [1, 1], seed: 15 }));
  P.push(propAt(path, off(0, 600), -330, 'boot', { scale: 1, solidRadius: 70 }));
  P.push(propAt(path, off(T('turn1'), 200), 520, 'bucket', { solidRadius: 60 }));
  P.push(propAt(path, off(T('hoseEnd'), 200), -300, 'shovel', {}));
  P.push(propAt(path, off(wf, 1500), -320, 'bucket', { solidRadius: 60 }));
  P.push(propAt(path, off(0, -300), 0, 'banner', {}));
  P.push(...lineProps(path, 0, 0.999, 2500, ['tree'], { minOff: 2600, maxOff: 4000, scale: [1.5, 2.2], seed: 16 }));
  return def;
}
