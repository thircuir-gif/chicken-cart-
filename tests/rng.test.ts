import { describe, it, expect } from 'vitest';
import { createRng } from '../src/core/rng';

describe('rng', () => {
  it('rng same seed same sequence', () => {
    const a = createRng(42), b = createRng(42);
    const sa = [a(), a(), a()], sb = [b(), b(), b()];
    expect(sa).toEqual(sb);
    for (const v of sa) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1); }
  });
  it('different seeds differ', () => {
    expect(createRng(1)()).not.toBe(createRng(2)());
  });
});
