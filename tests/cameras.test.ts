import { describe, it, expect } from 'vitest';
import { VIEWS, nextView, cameraPose, Shake, cameraLayers, headLayer, overlayLayer } from '../src/render/cameras';

const kart = { x: 0, y: 0, z: 0, heading: 0 }; // facing +z
const HEAD = 40;

describe('camera views', () => {
  it('nextView cycles through all four and wraps', () => {
    expect(VIEWS).toEqual(['chase', 'far', 'high', 'eyes']);
    expect(nextView('chase')).toBe('far');
    expect(nextView('far')).toBe('high');
    expect(nextView('high')).toBe('eyes');
    expect(nextView('eyes')).toBe('chase');
  });
  it('far is further and higher than chase', () => {
    const c = cameraPose('chase', kart, false, HEAD), f = cameraPose('far', kart, false, HEAD);
    expect(f.pos.z).toBeLessThan(c.pos.z);
    expect(f.pos.y).toBeGreaterThan(c.pos.y);
  });
  it('high is above far', () => {
    expect(cameraPose('high', kart, false, HEAD).pos.y).toBeGreaterThan(cameraPose('far', kart, false, HEAD).pos.y + 100);
  });
  it('eyes sits at the head and looks forward', () => {
    const e = cameraPose('eyes', kart, false, HEAD);
    expect(e.pos.y).toBeCloseTo(HEAD);
    expect(Math.hypot(e.pos.x, e.pos.z)).toBeLessThan(15);
    expect(e.look.z).toBeGreaterThan(100);
    expect(e.near).toBeLessThan(cameraPose('chase', kart, false, HEAD).near);
  });
  it('eyes lookBack looks behind', () => {
    expect(cameraPose('eyes', kart, true, HEAD).look.z).toBeLessThan(-100);
  });
  it('poses follow the kart heading', () => {
    const turned = cameraPose('chase', { ...kart, heading: Math.PI / 2 }, false, HEAD); // facing +x
    expect(turned.pos.x).toBeLessThan(-50);
    expect(turned.look.x).toBeGreaterThan(0);
  });
  it('shake decays below 5% within 0.5 s', () => {
    const s = new Shake();
    s.kick(1);
    let o = s.step(1 / 60);
    const first = Math.hypot(o.x, o.y) + Math.abs(o.roll);
    let peak = first;
    for (let i = 0; i < 30; i++) { o = s.step(1 / 60); peak = Math.max(peak, s.amount); }
    expect(s.amount).toBeLessThan(0.05);
    expect(peak).toBeGreaterThan(0);
  });
  it('shake is zero with no kick', () => {
    const o = new Shake().step(1 / 60);
    expect(o).toEqual({ x: 0, y: 0, roll: 0 });
  });
  it('head hidden only from own eyes camera', () => {
    const p0eyes = cameraLayers(0, 'eyes'), p1chase = cameraLayers(1, 'chase'), p0chase = cameraLayers(0, 'chase');
    expect(p0eyes).toContain(0);
    expect(p0eyes).not.toContain(headLayer(0));
    expect(p0eyes).toContain(headLayer(1));
    expect(p0eyes).toContain(overlayLayer(0));
    expect(p1chase).toContain(headLayer(0));
    expect(p1chase).not.toContain(overlayLayer(0));
    expect(p1chase).not.toContain(overlayLayer(1));
    expect(p0chase).toContain(headLayer(0));
    expect(p0chase).not.toContain(overlayLayer(0));
  });
});
