import type { TouchSource } from './touch';

export type PlayerInput = {
  steer: number;    // -1 left .. 1 right
  throttle: number; // 0..1
  brake: number;    // 0..1
  item: boolean;    // true only on the read after it was pressed
  lookBack: boolean;
  drift: boolean;    // held
  view: boolean;     // true only on the read after the view key was pressed
};

export const NO_INPUT: PlayerInput = { steer: 0, throttle: 0, brake: 0, item: false, lookBack: false, drift: false, view: false };

type KeyMap = { up: string; down: string; left: string; right: string; item: string[]; look: string; view: string; drift: string };
const KEYS: KeyMap[] = [
  { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', item: ['Space'], look: 'KeyQ', view: 'KeyE', drift: 'ShiftLeft' },
  { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', item: ['Enter', 'ShiftRight', 'NumpadEnter'], look: 'Slash', view: 'Period', drift: 'AltRight' },
];
const DEAD = 0.15;
const GAME_KEYS = new Set(KEYS.flatMap((k) => [k.up, k.down, k.left, k.right, k.look, k.view, k.drift, ...k.item]));

/** Reads keyboard (codes, so any layout works) and gamepads for two players. */
export class Input {
  private down = new Set<string>();
  private itemPending = [false, false];
  private padItemLatched = [false, false];
  private viewPending = [false, false];
  private padViewLatched = [false, false];
  private pauseLatched = false;
  private pauseQueued = false;
  private touch: TouchSource | null = null;
  private onDown = (e: Event) => {
    const code = (e as KeyboardEvent).code;
    if (GAME_KEYS.has(code) && (e as KeyboardEvent).preventDefault) (e as KeyboardEvent).preventDefault();
    if (code === 'Escape' && !this.down.has('Escape')) this.pauseQueued = true;
    if (!this.down.has(code)) KEYS.forEach((k, i) => { if (k.item.includes(code)) this.itemPending[i] = true; if (k.view === code) this.viewPending[i] = true; });
    this.down.add(code);
  };
  private onUp = (e: Event) => { this.down.delete((e as KeyboardEvent).code); };
  private onBlur = () => this.releaseAll();

  constructor(
    private target: EventTarget,
    private getGamepads: () => (Gamepad | null)[] = () => (typeof navigator !== 'undefined' && navigator.getGamepads ? Array.from(navigator.getGamepads()) : []),
  ) {
    target.addEventListener('keydown', this.onDown);
    target.addEventListener('keyup', this.onUp);
    target.addEventListener('blur', this.onBlur);
  }

  read(player: 0 | 1): PlayerInput {
    const k = KEYS[player];
    const d = this.down;
    let steer = (d.has(k.right) ? 1 : 0) - (d.has(k.left) ? 1 : 0);
    let throttle = d.has(k.up) ? 1 : 0;
    let brake = d.has(k.down) ? 1 : 0;
    let lookBack = d.has(k.look);
    let item = this.itemPending[player];
    this.itemPending[player] = false;
    let view = this.viewPending[player];
    this.viewPending[player] = false;
    let drift = d.has(k.drift);

    const pad = this.getGamepads()[player];
    if (pad && pad.connected) {
      const ax = pad.axes[0] ?? 0;
      if (Math.abs(ax) > DEAD) steer = Math.max(-1, Math.min(1, steer + ax));
      const b = (i: number) => pad.buttons[i]?.value ?? 0;
      throttle = Math.max(throttle, b(7), b(0));
      brake = Math.max(brake, b(6), b(1));
      if (b(12) > 0.5) throttle = 1;
      if (b(14) > 0.5) steer = -1;
      if (b(15) > 0.5) steer = 1;
      const padItem = b(2) > 0.5;
      if (padItem && !this.padItemLatched[player]) item = true;
      this.padItemLatched[player] = padItem;
      lookBack = lookBack || b(4) > 0.5;
      drift = drift || b(5) > 0.5;
      const padView = b(3) > 0.5;
      if (padView && !this.padViewLatched[player]) view = true;
      this.padViewLatched[player] = padView;
      const pause = b(9) > 0.5;
      if (pause && !this.pauseLatched) this.pauseQueued = true;
      this.pauseLatched = pause;
    }
    if (this.touch && player === 0) {
      const ts = this.touch.state;
      steer = Math.max(-1, Math.min(1, steer + (ts.right ? 1 : 0) - (ts.left ? 1 : 0)));
      if (ts.brake) { brake = 1; throttle = 0; } else throttle = Math.max(throttle, 1);
      drift = drift || ts.drift;
      lookBack = lookBack || ts.look;
      if (this.touch.takeItem()) item = true;
      if (this.touch.takeView()) view = true;
    }
    return { steer, throttle, brake, item, lookBack, drift, view };
  }

  /** Phone buttons drive player 1, with auto-gas. Pass null to detach. */
  attachTouch(pad: TouchSource | null): void { this.touch = pad; }

  pausePressed(): boolean {
    const p = this.pauseQueued;
    this.pauseQueued = false;
    return p;
  }

  /** True while a key code is held (used by menus). */
  isDown(code: string): boolean { return this.down.has(code); }

  releaseAll(): void {
    this.down.clear();
    this.itemPending = [false, false];
    this.viewPending = [false, false];
  }

  dispose(): void {
    this.target.removeEventListener('keydown', this.onDown);
    this.target.removeEventListener('keyup', this.onUp);
    this.target.removeEventListener('blur', this.onBlur);
  }
}
