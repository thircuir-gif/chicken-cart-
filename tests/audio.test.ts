// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Audio } from '../src/audio/audio';

/** Just enough of an AudioContext to run the synth graph without a sound card. */
function fakeCtx() {
  const param = () => ({ value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), setTargetAtTime: vi.fn(), cancelScheduledValues: vi.fn() });
  const node = () => ({ connect: vi.fn(), disconnect: vi.fn() });
  const ctx = {
    state: 'suspended' as 'suspended' | 'running',
    currentTime: 0,
    sampleRate: 44100,
    destination: node(),
    resume: vi.fn(async () => { ctx.state = 'running'; }),
    createGain: () => ({ ...node(), gain: param() }),
    createOscillator: () => ({ ...node(), type: 'sine', frequency: param(), detune: param(), start: vi.fn(), stop: vi.fn(), onended: null }),
    createBiquadFilter: () => ({ ...node(), type: 'lowpass', frequency: param(), Q: param(), gain: param() }),
    createBuffer: (_c: number, n: number) => ({ getChannelData: () => new Float32Array(n) }),
    createBufferSource: () => ({ ...node(), buffer: null, loop: false, playbackRate: param(), start: vi.fn(), stop: vi.fn(), onended: null }),
    createDynamicsCompressor: () => ({ ...node(), threshold: param(), ratio: param(), knee: param(), attack: param(), release: param() }),
  };
  return ctx;
}

describe('Audio', () => {
  beforeEach(() => localStorage.clear());

  it('resumes on first gesture', () => {
    const ctx = fakeCtx();
    const a = new Audio(() => ctx as unknown as AudioContext);
    a.listen(window);
    expect(ctx.resume).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('pointerdown'));
    expect(ctx.resume).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new Event('keydown'));
    expect(ctx.resume).toHaveBeenCalledTimes(1); // only once
  });

  it('mute persists', () => {
    const a = new Audio(() => fakeCtx() as unknown as AudioContext);
    a.muted = true;
    a.volume = 0.3;
    const b = new Audio(() => fakeCtx() as unknown as AudioContext);
    expect(b.muted).toBe(true);
    expect(b.volume).toBeCloseTo(0.3);
    expect(localStorage.getItem('cc.mute')).toBe('1');
  });

  it('sfx before unlock does not throw', () => {
    const a = new Audio(() => fakeCtx() as unknown as AudioContext);
    for (const n of ['cluck', 'squawk', 'eggCrack', 'henScreech', 'buzz', 'boing', 'splat', 'cowbell', 'countBeep', 'go', 'pickup', 'worm'] as const) expect(() => a.playSfx(n)).not.toThrow();
    expect(() => a.engine(0, 400)).not.toThrow();
  });

  it('sfx and music build a graph once unlocked', () => {
    const ctx = fakeCtx();
    const a = new Audio(() => ctx as unknown as AudioContext);
    a.unlock();
    expect(() => { a.playSfx('cluck'); a.playSfx('eggCrack'); a.music.play('garden'); a.music.tick(); a.music.stop(); }).not.toThrow();
  });

  it('works with no AudioContext at all', () => {
    const a = new Audio(() => { throw new Error('no audio'); });
    a.unlock();
    expect(() => { a.playSfx('cluck'); a.music.play('menu'); a.engine(0, 100); }).not.toThrow();
  });

  it('farm sounds play once unlocked, and the rain loop fades in and out', () => {
    const ctx = fakeCtx();
    const a = new Audio(() => ctx as unknown as AudioContext);
    a.unlock();
    for (const n of ['honk', 'oink', 'moo', 'bark', 'caw', 'thunk'] as const) expect(() => a.playSfx(n)).not.toThrow();
    expect(() => { a.rain(1); a.rain(0.5); a.rain(0); a.stopRain(); }).not.toThrow();
    expect(a.rainLevel).toBe(0);
    a.rain(0.8);
    expect(a.rainLevel).toBeCloseTo(0.8);
  });
});
