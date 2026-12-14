import { t, type StringKey } from '../i18n/i18n';

/** Small DOM helpers for the clay menus. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}

export function button(label: string, onClick: () => void, opts: { sub?: string; cls?: string; disabled?: boolean } = {}): HTMLButtonElement {
  const b = el('button', `cc-btn ${opts.cls ?? ''}`.trim());
  b.type = 'button';
  b.innerHTML = escape(label) + (opts.sub ? `<small>${escape(opts.sub)}</small>` : '');
  b.disabled = !!opts.disabled;
  b.addEventListener('click', onClick);
  return b;
}

export function heading(key: StringKey, vars?: Record<string, string | number>, cls = 'cc-h cc-clay'): HTMLElement {
  return el('h2', cls, escape(t(key, vars)));
}

export function escape(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

/**
 * Arrow keys move focus between the enabled buttons inside `root`; Enter/Space press them (native).
 * Escape calls `onBack`. Returns a function that removes the handler.
 */
export function keyNav(root: HTMLElement, onBack?: () => void, grid = 1): () => void {
  const h = (e: KeyboardEvent) => {
    const btns = [...root.querySelectorAll<HTMLButtonElement>('button.cc-btn:not([disabled])')];
    if (!btns.length) return;
    const i = btns.indexOf(document.activeElement as HTMLButtonElement);
    let j = -1;
    if (e.key === 'ArrowDown') j = i < 0 ? 0 : Math.min(btns.length - 1, i + grid);
    else if (e.key === 'ArrowUp') j = i < 0 ? 0 : Math.max(0, i - grid);
    else if (e.key === 'ArrowRight') j = i < 0 ? 0 : (i + 1) % btns.length;
    else if (e.key === 'ArrowLeft') j = i < 0 ? 0 : (i - 1 + btns.length) % btns.length;
    else if (e.key === 'Escape' && onBack) { e.preventDefault(); onBack(); return; }
    else if ((e.key === 'Enter' || e.key === ' ') && i < 0) { e.preventDefault(); btns[0].click(); return; }
    if (j >= 0) { e.preventDefault(); btns[j].focus(); }
  };
  window.addEventListener('keydown', h);
  return () => window.removeEventListener('keydown', h);
}

/** Stats as a row of eggs (filled = points out of 5). */
export function eggStat(label: string, n: number): HTMLElement {
  const row = el('div', 'cc-stat');
  row.append(el('span', '', escape(label)));
  const eggs = el('span', 'cc-eggs');
  for (let i = 1; i <= 5; i++) eggs.append(el('span', `cc-egg${i <= n ? ' on' : ''}`));
  row.append(eggs);
  return row;
}

export function formatTime(s: number): string {
  const m = Math.floor(s / 60), r = s - m * 60;
  return `${m}:${r < 10 ? '0' : ''}${r.toFixed(2)}`;
}
