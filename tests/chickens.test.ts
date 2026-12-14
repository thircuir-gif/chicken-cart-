import { describe, it, expect } from 'vitest';
import { CHICKENS } from '../src/data/chickens';
import { STRINGS } from '../src/i18n/strings';

describe('chickens', () => {
  it('six chickens with stats 1..5', () => {
    expect(CHICKENS).toHaveLength(6);
    for (const c of CHICKENS) for (const v of Object.values(c.stats)) {
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(1); expect(v).toBeLessThanOrEqual(5);
    }
  });
  it('stat totals within 12..15', () => {
    for (const c of CHICKENS) {
      const s = c.stats.speed + c.stats.accel + c.stats.handling + c.stats.weight;
      expect(s, c.id).toBeGreaterThanOrEqual(12); expect(s, c.id).toBeLessThanOrEqual(15);
    }
  });
  it('ids unique', () => {
    expect(new Set(CHICKENS.map((c) => c.id)).size).toBe(6);
  });
  it('spec stats', () => {
    const h = CHICKENS.find((c) => c.id === 'henrietta')!;
    expect(h.stats).toEqual({ speed: 5, accel: 3, handling: 3, weight: 3 });
    const d = CHICKENS.find((c) => c.id === 'duchess')!;
    expect(d.stats).toEqual({ speed: 4, accel: 3, handling: 4, weight: 1 });
  });
  it('names exist as strings', () => {
    for (const c of CHICKENS) { expect(STRINGS.en[c.nameKey]).toBeTruthy(); expect(STRINGS.en[c.cartKey]).toBeTruthy(); }
  });
});
