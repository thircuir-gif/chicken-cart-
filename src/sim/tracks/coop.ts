import type { TrackDef } from '../trackDef';
import { TrackPath } from '../trackPath';
import { TrackBuilder, lineProps, propAt } from './builder';

const SPIRAL_R = 620;
const RISE = 400;

/** Coop & Silo Circuit — eggs everywhere, a spiral up the silo, a drop into the corn. */
export function buildCoop(): TrackDef {
  const b = new TrackBuilder({ x: 0, y: 0, z: 0 }, 0)
    .straight(1600).mark('turn1')
    .left(750, 90).mark('coop').straight(2400).mark('coopEnd')
    .left(650, 90).straight(1100).mark('silo')
    .setRigid(true).right(SPIRAL_R, 540, RISE).mark('siloTop').setRigid(false)
    .straight(1000).mark('drop').straight(1500, -RISE).mark('corn').straight(700).mark('cornEnd')
    .right(900, 90).straight(3000)
    .right(900, 90).straight(4600)
    .right(1000, 90).right(1000, 90).straight(1000);
  const points = b.close();
  const n = points.length;
  const widths = points.map(() => 280);
  const def: TrackDef = {
    id: 'coop', nameKey: 'trackCoop', musicTheme: 'coop',
    points, width: widths, zones: [], walls: [], shortcuts: [], jumps: [], props: [],
    worms: [], beetlePaths: [], grasshoppers: [], eggClutches: [], seedBoxRows: [],
    sky: 0xf6d7a7, ground: 0xa7b558,
  };
  // narrower inside the hen house
  const coopPt = b.marks['coop'], coopEndPt = b.marks['coopEnd'];
  const near = (p: { x: number; z: number }) => points.reduce((bi, q, i) => ((q.x - p.x) ** 2 + (q.z - p.z) ** 2 < (points[bi].x - p.x) ** 2 + (points[bi].z - p.z) ** 2 ? i : bi), 0);
  const i0 = near(coopPt), i1 = near(coopEndPt);
  for (let i = i0; i !== (i1 + 1) % n; i = (i + 1) % n) widths[i] = 240;

  const path = new TrackPath(def);
  const T = (m: string) => path.project(b.marks[m]).t;
  const off = (t: number, d: number) => (t + d / path.length + 1) % 1;
  const coop = T('coop'), coopEnd = T('coopEnd'), silo = T('silo'), top = T('siloTop'), corn = T('corn'), cornEnd = T('cornEnd');

  def.zones.push({ from: coop, to: coopEnd, surface: 'straw' });
  def.walls.push({ from: coop, to: coopEnd });
  // railings up the silo, with two gaps you can fall through
  const spiralLen = ((top - silo + 1) % 1);
  def.walls.push({ from: silo, to: off(silo, spiralLen * path.length * 0.35) });
  def.walls.push({ from: off(silo, spiralLen * path.length * 0.42), to: off(silo, spiralLen * path.length * 0.75) });
  def.walls.push({ from: off(silo, spiralLen * path.length * 0.82), to: top });

  def.seedBoxRows.push(off(0, 1100), off(coopEnd, 700), off(T('drop'), -200), off(cornEnd, 900));
  def.worms.push(
    { t: off(0, 1700), lateral: 70 }, { t: off(coop, 1300), lateral: 0 }, { t: off(coopEnd, 1300), lateral: -80 },
    { t: off(silo, -600), lateral: 80 }, { t: off(silo, 1800), lateral: -60 }, { t: off(silo, 3600), lateral: 60 },
    { t: off(corn, 700), lateral: 0 }, { t: off(cornEnd, 1800), lateral: -80 },
  );
  def.beetlePaths.push({ t: off(T('turn1'), 500), period: 8 }, { t: off(corn, 1000), period: 7 }, { t: off(cornEnd, 2600), period: 9 });
  def.grasshoppers.push({ t: off(corn, 300), lateral: 60 }, { t: off(cornEnd, 400), lateral: -50 }, { t: off(silo, -900), lateral: 0 });
  // the hen house is full of eggs
  const coopLen = ((coopEnd - coop + 1) % 1) * path.length;
  for (let i = 0; i < 6; i++) def.eggClutches.push({ t: off(coop, 250 + (i * (coopLen - 500)) / 5), lateral: (i % 2 ? 1 : -1) * 70, count: i % 3 === 0 ? 3 : 2 });
  def.eggClutches.push({ t: off(cornEnd, 1300), lateral: 90, count: 2 });

  const P = def.props;
  P.push(propAt(path, off(coop, coopLen / 2), 0, 'coop', { scale: coopLen / 2600 }));
  for (let i = 0; i < 8; i++) P.push(propAt(path, off(coop, 200 + i * ((coopLen - 400) / 7)), (i % 2 ? 1 : -1) * 150, 'nestBox', {}));
  const sc = path.pointAt(off(silo, (spiralLen * path.length) / 6));
  // silo stands at the centre of the spiral: find it from the spiral geometry
  const s0 = b.marks['silo'], st = b.marks['siloTop'];
  const centre = { x: (s0.x + st.x) / 2, z: (s0.z + st.z) / 2 };
  void sc;
  P.push({ kind: 'silo', x: centre.x, z: centre.z, y: 0, rot: 0, scale: 1, solidRadius: SPIRAL_R - 230 });
  P.push(...lineProps(path, T('drop'), off(cornEnd, 800), 160, ['cornStalk'], { minOff: 30, maxOff: 400, scale: [0.9, 1.3], seed: 31 }));
  P.push(propAt(path, off(0, -250), 0, 'banner', {}));
  P.push(propAt(path, off(0, -250), -260, 'seedSack', { solidRadius: 60 }));
  P.push(propAt(path, off(0, -250), 260, 'seedSack', { solidRadius: 60 }));
  P.push(propAt(path, off(0, 900), 300, 'bucket', { solidRadius: 60 }));
  P.push(propAt(path, off(T('turn1'), 300), -330, 'fencePost', {}));
  P.push(propAt(path, off(cornEnd, 1500), 300, 'boot', { solidRadius: 70 }));
  P.push(propAt(path, off(cornEnd, 2500), -300, 'shovel', {}));
  P.push(propAt(path, off(silo, -400), -300, 'seedSack', { solidRadius: 60 }));
  P.push(...lineProps(path, 0, coop, 700, ['fencePost'], { minOff: 450, maxOff: 500, sides: 1, scale: [1, 1], seed: 32 }));
  P.push(...lineProps(path, cornEnd, 0.999, 800, ['fencePost', 'strawPile', 'rock'], { minOff: 250, maxOff: 700, seed: 33 }));
  P.push(...lineProps(path, 0, 0.999, 2600, ['tree'], { minOff: 2600, maxOff: 4000, scale: [1.5, 2.2], seed: 34 }));
  return def;
}
