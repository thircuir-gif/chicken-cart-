// @vitest-environment jsdom
import { describe, expect, it, beforeEach } from 'vitest';
import { loadView, saveView, loadDiff, saveDiff } from '../src/ui/prefs';
import { STRINGS } from '../src/i18n/strings';

describe('player preferences', () => {
  beforeEach(() => localStorage.clear());
  it('defaults: chase view, easy', () => {
    expect(loadView(0)).toBe('chase');
    expect(loadView(1)).toBe('chase');
    expect(loadDiff(0)).toBe('easy');
  });
  it('view and difficulty are remembered per player', () => {
    saveView(0, 'eyes'); saveView(1, 'high'); saveDiff(1, 'hard');
    expect(localStorage.getItem('cc.view.p1')).toBe('eyes');
    expect(localStorage.getItem('cc.view.p2')).toBe('high');
    expect(localStorage.getItem('cc.diff.p2')).toBe('hard');
    expect(loadView(0)).toBe('eyes');
    expect(loadView(1)).toBe('high');
    expect(loadDiff(0)).toBe('easy');
    expect(loadDiff(1)).toBe('hard');
  });
  it('ignores junk in storage', () => {
    localStorage.setItem('cc.view.p1', 'sideways'); localStorage.setItem('cc.diff.p1', 'insane');
    expect(loadView(0)).toBe('chase');
    expect(loadDiff(0)).toBe('easy');
  });
  it('new strings exist in both languages', () => {
    for (const k of ['difficulty', 'easy', 'hard', 'easyDesc', 'hardDesc', 'viewChase', 'viewFar', 'viewHigh', 'viewEyes', 'controlsP1', 'controlsP2']) {
      expect((STRINGS.en as Record<string, string>)[k], k).toBeTruthy();
      expect((STRINGS.zh as Record<string, string>)[k], k).toBeTruthy();
    }
  });
});
