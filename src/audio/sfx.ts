import type { Audio } from './audio';

export type SfxName = 'cluck' | 'squawk' | 'eggCrack' | 'henScreech' | 'buzz' | 'boing' | 'splat' | 'cowbell' | 'countBeep' | 'go' | 'pickup' | 'worm'
  | 'honk' | 'oink' | 'moo' | 'bark' | 'caw' | 'thunk';
type Play = (c: AudioContext, out: AudioNode, a: Audio) => void;

/** One enveloped oscillator with an optional pitch path [time, freq][]. */
function tone(c: AudioContext, out: AudioNode, type: OscillatorType, path: [number, number][], peak: number, dur: number, opts: { at?: number; filter?: [BiquadFilterType, number, number]; vib?: [number, number] } = {}): void {
  const t0 = c.currentTime + (opts.at ?? 0);
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(path[0][1], t0);
  for (const [t, f] of path.slice(1)) o.frequency.exponentialRampToValueAtTime(f, t0 + t);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + Math.min(0.012, dur * 0.2));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  let node: AudioNode = o;
  if (opts.filter) {
    const f = c.createBiquadFilter();
    f.type = opts.filter[0]; f.frequency.value = opts.filter[1]; f.Q.value = opts.filter[2];
    node.connect(f); node = f;
  }
  if (opts.vib) {
    const l = c.createOscillator(), lg = c.createGain();
    l.frequency.value = opts.vib[0]; lg.gain.value = opts.vib[1];
    l.connect(lg); lg.connect(o.frequency);
    l.start(t0); l.stop(t0 + dur + 0.05);
  }
  node.connect(g); g.connect(out);
  o.start(t0); o.stop(t0 + dur + 0.05);
}

/** A burst of filtered noise. */
function noise(c: AudioContext, out: AudioNode, a: Audio, type: BiquadFilterType, f0: number, f1: number, peak: number, dur: number, at = 0, q = 1): void {
  const buf = a.noiseBuffer();
  if (!buf) return;
  const t0 = c.currentTime + at;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t0);
  f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f); f.connect(g); g.connect(out);
  src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.05);
}

export const SFX: Record<SfxName, Play> = {
  // "buk-buk": two throaty pitched blips
  cluck: (c, o) => {
    for (const [at, f] of [[0, 620], [0.11, 540]] as const) tone(c, o, 'square', [[0, f], [0.07, f * 0.55]], 0.16, 0.09, { at, filter: ['bandpass', 1100, 3] });
  },
  // indignant squawk: rising-falling saw with a wobble
  squawk: (c, o) => tone(c, o, 'sawtooth', [[0, 700], [0.08, 1500], [0.32, 650]], 0.18, 0.36, { filter: ['bandpass', 1500, 2], vib: [32, 90] }),
  // crunchy shell: three cracks then a soft squelch
  eggCrack: (c, o, a) => {
    for (const at of [0, 0.045, 0.1]) noise(c, o, a, 'highpass', 3500, 1800, 0.35, 0.05, at, 0.7);
    noise(c, o, a, 'lowpass', 900, 200, 0.25, 0.25, 0.12);
  },
  // furious mother hen
  henScreech: (c, o) => tone(c, o, 'sawtooth', [[0, 1100], [0.15, 1900], [0.6, 1300]], 0.16, 0.62, { filter: ['bandpass', 1800, 1.5], vib: [18, 160] }),
  buzz: (c, o) => tone(c, o, 'sawtooth', [[0, 190], [0.5, 230]], 0.12, 0.55, { filter: ['lowpass', 1400, 1], vib: [60, 18] }),
  boing: (c, o) => tone(c, o, 'sine', [[0, 180], [0.08, 620], [0.35, 260]], 0.3, 0.4, { vib: [14, 40] }),
  splat: (c, o, a) => { noise(c, o, a, 'lowpass', 2400, 120, 0.45, 0.3); tone(c, o, 'sine', [[0, 160], [0.2, 50]], 0.25, 0.22); },
  // cowbell: two detuned squares through a resonant bandpass
  cowbell: (c, o) => { for (const f of [540, 800]) tone(c, o, 'square', [[0, f], [0.7, f * 0.99]], 0.12, 0.75, { filter: ['bandpass', 800, 4] }); },
  countBeep: (c, o) => tone(c, o, 'triangle', [[0, 660], [0.15, 660]], 0.25, 0.18),
  go: (c, o, a) => { tone(c, o, 'triangle', [[0, 990], [0.4, 990]], 0.28, 0.45); SFX.cluck(c, o, a); },
  pickup: (c, o) => { [523, 659, 784, 1047].forEach((f, i) => tone(c, o, 'triangle', [[0, f], [0.1, f]], 0.18, 0.12, { at: i * 0.055 })); },
  worm: (c, o) => tone(c, o, 'sine', [[0, 380], [0.14, 980]], 0.25, 0.18),
  // old tractor horn: two flat honks
  honk: (c, o) => { for (const at of [0, 0.32]) for (const f of [330, 415]) tone(c, o, 'sawtooth', [[0, f], [0.24, f * 0.97]], 0.09, 0.26, { at, filter: ['lowpass', 1500, 2] }); },
  // snorty pig: noisy grunts with a pitch drop
  oink: (c, o, a) => { for (const at of [0, 0.18]) { tone(c, o, 'sawtooth', [[0, 260], [0.12, 160]], 0.12, 0.14, { at, filter: ['bandpass', 700, 3], vib: [40, 30] }); noise(c, o, a, 'bandpass', 900, 500, 0.12, 0.12, at, 4); } },
  // long low moo
  moo: (c, o) => tone(c, o, 'sawtooth', [[0, 150], [0.25, 170], [1.1, 115]], 0.14, 1.2, { filter: ['lowpass', 600, 5], vib: [5, 4] }),
  // two quick woofs
  bark: (c, o, a) => { for (const at of [0, 0.2]) { tone(c, o, 'square', [[0, 420], [0.09, 240]], 0.12, 0.11, { at, filter: ['bandpass', 900, 2] }); noise(c, o, a, 'bandpass', 1500, 600, 0.1, 0.08, at, 2); } },
  // crows: raspy caws
  caw: (c, o, a) => { for (const at of [0, 0.3, 0.55]) { tone(c, o, 'sawtooth', [[0, 820], [0.18, 600]], 0.06, 0.2, { at, filter: ['bandpass', 1200, 3], vib: [70, 60] }); noise(c, o, a, 'bandpass', 1600, 1000, 0.05, 0.18, at, 3); } },
  // bumping into something big and soft (tractor tyre, pig)
  thunk: (c, o, a) => { tone(c, o, 'sine', [[0, 120], [0.18, 55]], 0.35, 0.22); noise(c, o, a, 'lowpass', 600, 150, 0.2, 0.15); },
};
