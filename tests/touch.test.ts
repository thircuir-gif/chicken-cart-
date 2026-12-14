// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { Input } from '../src/core/input';
import { isTouchDevice, vibrate } from '../src/core/touch';
import { TouchPad } from '../src/ui/touchPad';

function ptr(target: Element, type: string, id = 1) {
  const e = new MouseEvent(type, { bubbles: true, cancelable: true });
  Object.defineProperty(e, 'pointerId', { value: id });
  target.dispatchEvent(e);
}

function setup() {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const pad = new TouchPad(root);
  const input = new Input(new EventTarget(), () => []);
  input.attachTouch(pad);
  const btn = (k: string) => root.querySelector(`[data-k="${k}"]`)!;
  return { pad, input, btn, root };
}

describe('touch controls', () => {
  it('steer buttons steer player 1', () => {
    const { input, btn } = setup();
    ptr(btn('left'), 'pointerdown');
    expect(input.read(0).steer).toBe(-1);
    ptr(btn('left'), 'pointerup');
    expect(input.read(0).steer).toBe(0);
    ptr(btn('right'), 'pointerdown');
    expect(input.read(0).steer).toBe(1);
  });
  it('auto-gas unless braking', () => {
    const { input, btn } = setup();
    expect(input.read(0)).toMatchObject({ throttle: 1, brake: 0 });
    ptr(btn('brake'), 'pointerdown');
    expect(input.read(0)).toMatchObject({ throttle: 0, brake: 1 });
  });
  it('item and view are one-shot', () => {
    const { input, btn } = setup();
    ptr(btn('item'), 'pointerdown'); ptr(btn('item'), 'pointerup');
    expect(input.read(0).item).toBe(true);
    expect(input.read(0).item).toBe(false);
    ptr(btn('view'), 'pointerdown');
    expect(input.read(0).view).toBe(true);
    expect(input.read(0).view).toBe(false);
  });
  it('drift is held', () => {
    const { input, btn } = setup();
    ptr(btn('drift'), 'pointerdown');
    expect(input.read(0).drift).toBe(true);
    expect(input.read(0).drift).toBe(true);
    ptr(btn('drift'), 'pointercancel');
    expect(input.read(0).drift).toBe(false);
  });
  it('two thumbs at once', () => {
    const { input, btn } = setup();
    ptr(btn('left'), 'pointerdown', 1);
    ptr(btn('drift'), 'pointerdown', 2);
    expect(input.read(0)).toMatchObject({ steer: -1, drift: true });
    ptr(btn('left'), 'pointerup', 1);
    expect(input.read(0)).toMatchObject({ steer: 0, drift: true });
  });
  it('look back is held, pause is one-shot', () => {
    const { input, pad, btn } = setup();
    ptr(btn('look'), 'pointerdown');
    expect(input.read(0).lookBack).toBe(true);
    ptr(btn('pause'), 'pointerdown');
    expect(pad.takePause()).toBe(true);
    expect(pad.takePause()).toBe(false);
  });
  it('touch never affects player 2', () => {
    const { input, btn } = setup();
    ptr(btn('right'), 'pointerdown'); ptr(btn('drift'), 'pointerdown', 2);
    expect(input.read(1)).toMatchObject({ steer: 0, throttle: 0, drift: false });
  });
  it('detaching stops auto-gas', () => {
    const { input, pad } = setup();
    input.attachTouch(null);
    pad.dispose();
    expect(input.read(0).throttle).toBe(0);
  });
  it('isTouchDevice honours ?touch=', () => {
    expect(isTouchDevice('?touch=1', () => false)).toBe(true);
    expect(isTouchDevice('?touch=0', () => true)).toBe(false);
    expect(isTouchDevice('', () => true)).toBe(true);
    expect(isTouchDevice('', () => false)).toBe(false);
  });
  it('vibrate is safe without navigator.vibrate', () => {
    expect(() => vibrate(30)).not.toThrow();
  });
});
