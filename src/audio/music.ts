import type { Audio } from './audio';

export type Theme = 'menu' | 'garden' | 'barnyard' | 'coop';

/** A tune: tempo, a root note and 2-bar patterns (in 8th notes; null = rest; numbers = scale steps). */
type Tune = { bpm: number; root: number; bass: (number | null)[]; melody: (number | null)[]; wood: number[]; lead: OscillatorType };

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const TUNES: Record<Theme, Tune> = {
  // gentle oom-pah stroll for the menus
  menu: { bpm: 112, root: 55, lead: 'triangle', bass: [0, null, 4, null, 0, null, 4, null, 3, null, 0, null, 4, null, 0, null], melody: [4, null, 5, 4, 2, null, 0, null, 2, 4, 5, null, 4, 2, 0, null], wood: [0, 4, 8, 12] },
  // perky plucky veg-patch jig
  garden: { bpm: 138, root: 57, lead: 'square', bass: [0, null, 4, null, 0, null, 4, null, 3, null, 0, null, 4, null, 4, null], melody: [0, 2, 4, 2, 4, 5, 7, null, 5, 4, 2, 4, 2, 1, 0, null], wood: [0, 3, 4, 8, 11, 12] },
  // stompy barn dance
  barnyard: { bpm: 128, root: 53, lead: 'sawtooth', bass: [0, null, 0, 4, 0, null, 0, 4, 3, null, 3, 5, 4, null, 4, null], melody: [7, null, 7, 5, 4, null, 2, null, 4, 5, 7, 9, 7, null, null, null], wood: [2, 6, 10, 14] },
  // hurried tiptoe through the eggs
  coop: { bpm: 146, root: 60, lead: 'triangle', bass: [0, 4, 0, 4, 3, 5, 3, 5, 4, 6, 4, 6, 0, 4, 0, null], melody: [4, 4, 5, null, 7, null, 4, null, 2, 2, 4, null, 0, null, null, null], wood: [0, 2, 4, 6, 8, 10, 12, 14] },
};

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
const note = (root: number, step: number) => root + MAJOR[((step % 7) + 7) % 7] + 12 * Math.floor(step / 7);

/** Looping music built from oscillators and a look-ahead scheduler. */
export class Music {
  private theme: Theme | null = null;
  private wanted: Theme | null = null;
  private step = 0;
  private nextTime = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  tempoMul = 1;

  constructor(private audio: Audio) {}

  /** Called once the audio context exists; starts whatever was asked for before the first click. */
  attach(): void { if (this.wanted) this.play(this.wanted); }

  play(theme: Theme): void {
    this.wanted = theme;
    this.tempoMul = 1;
    const c = this.audio.ctx;
    if (!c) return;
    if (this.theme === theme && this.timer) return;
    this.theme = theme;
    this.step = 0;
    this.nextTime = c.currentTime + 0.08;
    if (!this.timer && typeof setInterval !== 'undefined') this.timer = setInterval(() => this.tick(), 25);
  }

  stop(): void {
    this.wanted = null;
    this.theme = null;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
  }

  /** Schedule notes up to 120 ms ahead. */
  tick(): void {
    const c = this.audio.ctx, out = this.audio.musicBus;
    if (!c || !out || !this.theme) return;
    const tune = TUNES[this.theme];
    const eighth = 60 / (tune.bpm * this.tempoMul) / 2;
    while (this.nextTime < c.currentTime + 0.12) {
      const i = this.step % 16, t = this.nextTime;
      const b = tune.bass[i];
      if (b !== null) this.pluck(c, out, 'triangle', midi(note(tune.root - 24, b)), t, eighth * 0.9, 0.22, 900);
      const m = tune.melody[i];
      if (m !== null) this.pluck(c, out, tune.lead, midi(note(tune.root, m)), t, eighth * 0.75, tune.lead === 'triangle' ? 0.14 : 0.06, 2600);
      if (tune.wood.includes(i)) this.wood(c, out, t, i % 4 === 0 ? 1 : 0.6);
      this.nextTime += eighth;
      this.step++;
    }
  }

  private pluck(c: AudioContext, out: AudioNode, type: OscillatorType, f: number, t: number, dur: number, peak: number, cutoff: number): void {
    const o = c.createOscillator(), g = c.createGain(), flt = c.createBiquadFilter();
    o.type = type; o.frequency.setValueAtTime(f, t);
    flt.type = 'lowpass'; flt.frequency.setValueAtTime(cutoff, t); flt.frequency.exponentialRampToValueAtTime(cutoff * 0.3, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(flt); flt.connect(g); g.connect(out);
    o.start(t); o.stop(t + dur + 0.02);
  }

  /** Woodblock tick: a very short, high, resonant blip. */
  private wood(c: AudioContext, out: AudioNode, t: number, v: number): void {
    const o = c.createOscillator(), g = c.createGain(), flt = c.createBiquadFilter();
    o.type = 'sine'; o.frequency.setValueAtTime(1250, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.04);
    flt.type = 'bandpass'; flt.frequency.value = 1100; flt.Q.value = 8;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18 * v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    o.connect(flt); flt.connect(g); g.connect(out);
    o.start(t); o.stop(t + 0.08);
  }
}
