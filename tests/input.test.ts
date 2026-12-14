import { describe, it, expect } from 'vitest';
import { Input } from '../src/core/input';

class FakeTarget extends EventTarget {}
function key(t: EventTarget, type: 'keydown' | 'keyup', code: string) {
  const e = new Event(type) as Event & { code: string };
  (e as any).code = code;
  t.dispatchEvent(e);
}

function pad(axes: number[], buttons: Record<number, number> = {}): Gamepad {
  const b = Array.from({ length: 16 }, (_, i) => ({ pressed: (buttons[i] ?? 0) > 0.5, value: buttons[i] ?? 0, touched: false }));
  return { axes, buttons: b, connected: true, id: 'fake', index: 0, mapping: 'standard', timestamp: 0 } as unknown as Gamepad;
}

describe('input', () => {
  it('P1 W gives throttle 1', () => {
    const t = new FakeTarget(); const inp = new Input(t, () => []);
    key(t, 'keydown', 'KeyW');
    expect(inp.read(0).throttle).toBe(1);
    expect(inp.read(1).throttle).toBe(0);
  });
  it('P2 ArrowLeft gives steer -1', () => {
    const t = new FakeTarget(); const inp = new Input(t, () => []);
    key(t, 'keydown', 'ArrowLeft');
    expect(inp.read(1).steer).toBe(-1);
    expect(inp.read(0).steer).toBe(0);
  });
  it('simultaneous keys stay per-player', () => {
    const t = new FakeTarget(); const inp = new Input(t, () => []);
    for (const c of ['KeyW', 'KeyD', 'Space', 'ArrowUp', 'ArrowLeft', 'Enter']) key(t, 'keydown', c);
    const p1 = inp.read(0), p2 = inp.read(1);
    expect(p1).toMatchObject({ steer: 1, throttle: 1, item: true });
    expect(p2).toMatchObject({ steer: -1, throttle: 1, item: true });
  });
  it('item is edge-triggered', () => {
    const t = new FakeTarget(); const inp = new Input(t, () => []);
    key(t, 'keydown', 'Space');
    expect(inp.read(0).item).toBe(true);
    expect(inp.read(0).item).toBe(false);
    key(t, 'keyup', 'Space'); key(t, 'keydown', 'Space');
    expect(inp.read(0).item).toBe(true);
  });
  it('ShiftRight is P2 item too', () => {
    const t = new FakeTarget(); const inp = new Input(t, () => []);
    key(t, 'keydown', 'ShiftRight');
    expect(inp.read(1).item).toBe(true);
  });
  it('look back keys', () => {
    const t = new FakeTarget(); const inp = new Input(t, () => []);
    key(t, 'keydown', 'KeyQ'); key(t, 'keydown', 'Slash');
    expect(inp.read(0).lookBack).toBe(true);
    expect(inp.read(1).lookBack).toBe(true);
  });
  it('blur releases keys', () => {
    const t = new FakeTarget(); const inp = new Input(t, () => []);
    key(t, 'keydown', 'KeyW');
    t.dispatchEvent(new Event('blur'));
    expect(inp.read(0).throttle).toBe(0);
  });
  it('gamepad 1 drives P2', () => {
    const t = new FakeTarget();
    const inp = new Input(t, () => [pad([0, 0]), pad([-0.8, 0], { 7: 1 })]);
    const p2 = inp.read(1);
    expect(p2.steer).toBeCloseTo(-0.8, 1);
    expect(p2.throttle).toBe(1);
    expect(inp.read(0).steer).toBe(0);
  });
  it('gamepad dead zone 0.15', () => {
    const t = new FakeTarget();
    const inp = new Input(t, () => [pad([0.1, 0])]);
    expect(inp.read(0).steer).toBe(0);
  });
  it('Escape reports pause once', () => {
    const t = new FakeTarget(); const inp = new Input(t, () => []);
    key(t, 'keydown', 'Escape');
    expect(inp.pausePressed()).toBe(true);
    expect(inp.pausePressed()).toBe(false);
  });
  it('view press latches once per player', () => {
    const t = new FakeTarget(); const inp = new Input(t, () => []);
    key(t, 'keydown', 'KeyE');
    expect(inp.read(0).view).toBe(true);
    expect(inp.read(0).view).toBe(false);
    expect(inp.read(1).view).toBe(false);
    key(t, 'keydown', 'Period');
    expect(inp.read(1).view).toBe(true);
    expect(inp.read(0).view).toBe(false);
  });
  it('drift is held per player', () => {
    const t = new FakeTarget(); const inp = new Input(t, () => []);
    key(t, 'keydown', 'ShiftLeft');
    expect(inp.read(0).drift).toBe(true);
    expect(inp.read(0).drift).toBe(true);
    expect(inp.read(1).drift).toBe(false);
    key(t, 'keyup', 'ShiftLeft');
    expect(inp.read(0).drift).toBe(false);
    key(t, 'keydown', 'AltRight');
    expect(inp.read(1).drift).toBe(true);
    expect(inp.read(0).drift).toBe(false);
  });
  it('gamepad button 3 cycles view, button 5 drifts, button 2 is item', () => {
    const t = new FakeTarget();
    let btn: Record<number, number> = { 3: 1 };
    const inp = new Input(t, () => [pad([0, 0], btn)]);
    expect(inp.read(0).view).toBe(true);
    expect(inp.read(0).view).toBe(false);
    btn = { 5: 1 };
    const r = inp.read(0);
    expect(r.drift).toBe(true);
    expect(r.item).toBe(false);
    btn = { 2: 1 };
    expect(inp.read(0).item).toBe(true);
  });
});
