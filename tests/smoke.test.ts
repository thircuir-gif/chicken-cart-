import { describe, it, expect } from 'vitest';
import { GAME_TITLE } from '../src/meta';

describe('smoke', () => {
  it('has a title', () => {
    expect(GAME_TITLE).toBe('Chicken Cart');
  });
});
