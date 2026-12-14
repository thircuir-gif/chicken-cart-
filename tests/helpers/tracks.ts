import type { TrackDef, Vec3 } from '../../src/sim/trackDef';

export function circlePoints(r: number, n = 24, y = 0): Vec3[] {
  const pts: Vec3[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push({ x: Math.cos(a) * r, y, z: Math.sin(a) * r });
  }
  return pts;
}

export function baseDef(points: Vec3[], width = 300): TrackDef {
  return {
    id: 'garden', nameKey: 'trackGarden', musicTheme: 'garden',
    points, width, zones: [], walls: [], shortcuts: [], jumps: [], props: [],
    worms: [], beetlePaths: [], grasshoppers: [], eggClutches: [], seedBoxRows: [],
    sky: 0x9fd4f0, ground: 0x6fa84a,
  };
}

export function circleDef(r = 1000, width = 300): TrackDef {
  return baseDef(circlePoints(r), width);
}
