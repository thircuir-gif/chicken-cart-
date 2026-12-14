import { describe, it, expect } from 'vitest';
import { gpPoints, gpStandings } from '../src/sim/grandPrix';

describe('grand prix', () => {
  it('points table 10,8,6,4,2,1', () => {
    expect([1, 2, 3, 4, 5, 6].map(gpPoints)).toEqual([10, 8, 6, 4, 2, 1]);
  });
  it('sums points across races', () => {
    const s = gpStandings([[0, 1, 2, 3, 4, 5], [0, 1, 2, 3, 4, 5]]);
    expect(s[0]).toEqual({ racer: 0, points: 20 });
    expect(s[5]).toEqual({ racer: 5, points: 2 });
  });
  it('tie broken by last race', () => {
    // racer 0: 10 + 8 = 18 ; racer 1: 8 + 10 = 18 → racer 1 won the last race
    const s = gpStandings([[0, 1, 2, 3, 4, 5], [1, 0, 2, 3, 4, 5]]);
    expect(s[0].racer).toBe(1);
    expect(s[1].racer).toBe(0);
    expect(s[0].points).toBe(18);
  });
});
