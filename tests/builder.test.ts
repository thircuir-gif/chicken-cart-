import { describe, it, expect } from 'vitest';
import { TRACKS } from '../src/sim/tracks';
import { TrackPath } from '../src/sim/trackPath';

describe('track closure', () => {
  for (const def of TRACKS) it(`${def.id} has no kink where the loop closes`, () => {
    const p = new TrackPath(def);
    // tangent direction should change smoothly everywhere (no cusp)
    for (let t = 0; t < 1; t += 0.002) {
      const a = p.tangentAt(t), b = p.tangentAt(t + 0.002);
      expect(a.x * b.x + a.z * b.z, `t=${t.toFixed(3)}`).toBeGreaterThan(0.9);
    }
  });
});
