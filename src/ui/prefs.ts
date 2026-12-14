import { isView, type ViewMode } from '../render/cameras';
import type { Difficulty } from '../sim/difficulty';

/** Per-player choices remembered between visits (player 0 → "p1"). */
const key = (kind: 'view' | 'diff', p: number) => `cc.${kind}.p${p + 1}`;

function get(k: string): string | null {
  try { return localStorage.getItem(k); } catch { return null; }
}
function set(k: string, v: string): void {
  try { localStorage.setItem(k, v); } catch { /* private mode: not remembered */ }
}

export function loadView(p: number): ViewMode { const v = get(key('view', p)); return isView(v) ? v : 'chase'; }
export function saveView(p: number, v: ViewMode): void { set(key('view', p), v); }
export function loadDiff(p: number): Difficulty { return get(key('diff', p)) === 'hard' ? 'hard' : 'easy'; }
export function saveDiff(p: number, d: Difficulty): void { set(key('diff', p), d); }
