import { describe, it, expect, beforeEach } from 'vitest';
import { STRINGS } from '../src/i18n/strings';
import { t, setLang, getLang, onLangChange, _resetLangForTests } from '../src/i18n/i18n';

const store: Record<string, string> = {};
(globalThis as any).localStorage = {
  getItem: (k: string) => (k in store ? store[k] : null),
  setItem: (k: string, v: string) => { store[k] = v; },
  removeItem: (k: string) => { delete store[k]; },
};

describe('i18n', () => {
  beforeEach(() => { for (const k of Object.keys(store)) delete store[k]; _resetLangForTests(); });

  it('every en key exists in zh and is non-empty', () => {
    const en = Object.keys(STRINGS.en), zh = STRINGS.zh as Record<string, string>;
    expect(en.length).toBeGreaterThan(40);
    for (const k of en) {
      expect(zh[k], k).toBeTruthy();
      expect((STRINGS.en as Record<string, string>)[k], k).toBeTruthy();
    }
    expect(Object.keys(zh).sort()).toEqual(en.sort());
  });
  it('t interpolates vars', () => {
    setLang('en');
    expect(t('lapOf', { n: 2, of: 3 })).toBe('Lap 2/3');
    setLang('zh');
    expect(t('lapOf', { n: 2 })).toContain('2');
    expect(t('lapOf', { n: 2 })).toContain('圈');
  });
  it('setLang persists and notifies', () => {
    let called = 0;
    const off = onLangChange(() => called++);
    setLang('zh');
    expect(store['cc.lang']).toBe('zh');
    expect(getLang()).toBe('zh');
    expect(called).toBe(1);
    off();
    setLang('en');
    expect(called).toBe(1);
  });
  it('reads persisted language', () => {
    store['cc.lang'] = 'zh';
    _resetLangForTests();
    expect(getLang()).toBe('zh');
  });
});
