import { t } from '../i18n/i18n';
import type { TouchSource, TouchState } from '../core/touch';

type Key = 'left' | 'right' | 'brake' | 'item' | 'drift' | 'view' | 'look' | 'pause';

/**
 * On-screen clay buttons for phones. Left thumb steers; right thumb brakes, drifts, uses items and changes view.
 * Multi-touch: every finger is tracked by its pointer id, so steering and drifting work at the same time.
 */
export class TouchPad implements TouchSource {
  readonly el: HTMLElement;
  private down = new Map<number, Key>();
  private pending = { item: false, view: false, pause: false };

  constructor(parent: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'cc-touch';
    const mk = (k: Key, label: string, cls: string) => {
      const b = document.createElement('div');
      b.className = `cc-tbtn cc-clay ${cls}`;
      b.dataset.k = k;
      b.innerHTML = label;
      b.addEventListener('pointerdown', (e) => this.press(e as PointerEvent, b, k));
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(type, (e) => this.release(e as PointerEvent));
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      return b;
    };
    const left = document.createElement('div');
    left.className = 'cc-tleft';
    left.append(mk('left', '◀', 'cc-tbig'), mk('right', '▶', 'cc-tbig'));
    const right = document.createElement('div');
    right.className = 'cc-tright';
    right.append(mk('item', t('touchItem'), 'cc-tmid'), mk('brake', t('touchBrake'), 'cc-tmid'), mk('drift', t('touchDrift'), 'cc-tbig cc-tdrift'));
    const top = document.createElement('div');
    top.className = 'cc-ttop';
    top.append(mk('pause', '❚❚', 'cc-tsmall'), mk('look', '↺', 'cc-tsmall'), mk('view', t('touchView'), 'cc-tsmall'));
    this.el.append(left, right, top);
    parent.appendChild(this.el);
  }

  private press(e: PointerEvent, b: HTMLElement, k: Key): void {
    e.preventDefault();
    try { b.setPointerCapture?.(e.pointerId); } catch { /* synthetic events */ }
    this.down.set(e.pointerId, k);
    b.classList.add('down');
    if (k === 'item' || k === 'view' || k === 'pause') this.pending[k] = true;
  }

  private release(e: PointerEvent): void {
    const k = this.down.get(e.pointerId);
    if (k === undefined) return;
    this.down.delete(e.pointerId);
    if (![...this.down.values()].includes(k)) this.el.querySelector(`[data-k="${k}"]`)?.classList.remove('down');
  }

  get state(): TouchState {
    const held = new Set(this.down.values());
    return { left: held.has('left'), right: held.has('right'), brake: held.has('brake'), drift: held.has('drift'), look: held.has('look') };
  }

  takeItem(): boolean { const v = this.pending.item; this.pending.item = false; return v; }
  takeView(): boolean { const v = this.pending.view; this.pending.view = false; return v; }
  takePause(): boolean { const v = this.pending.pause; this.pending.pause = false; return v; }

  /** Let go of everything (pause, tab hidden). */
  releaseAll(): void {
    this.down.clear();
    this.el.querySelectorAll('.down').forEach((b) => b.classList.remove('down'));
  }

  dispose(): void { this.el.remove(); this.down.clear(); }
}
