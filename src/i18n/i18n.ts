import { STRINGS, type StringKey } from './strings';

export type Lang = 'en' | 'zh';
export type { StringKey };

const KEY = 'cc.lang';
let current: Lang | null = null;
const listeners = new Set<() => void>();

function storage(): Storage | null {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
}

function detect(): Lang {
  const saved = storage()?.getItem(KEY);
  if (saved === 'en' || saved === 'zh') return saved;
  const nav = typeof navigator !== 'undefined' ? navigator.language : '';
  return nav && nav.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

export function getLang(): Lang {
  if (current === null) current = detect();
  return current;
}

export function setLang(l: Lang): void {
  current = l;
  try { storage()?.setItem(KEY, l); } catch { /* private mode */ }
  if (typeof document !== 'undefined') document.documentElement.lang = l === 'zh' ? 'zh-CN' : 'en';
  for (const cb of [...listeners]) cb();
}

export function onLangChange(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function t(key: StringKey, vars?: Record<string, string | number>): string {
  let s: string = STRINGS[getLang()][key] ?? STRINGS.en[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

/** Test helper: forget the cached language so it is detected again. */
export function _resetLangForTests(): void {
  current = null;
  listeners.clear();
}
