import { Music } from './music';
import { SFX, type SfxName } from './sfx';

export type { SfxName };
const VKEY = 'cc.vol', MKEY = 'cc.mute';

function read(key: string, def: string): string {
  try { return localStorage.getItem(key) ?? def; } catch { return def; }
}
function write(key: string, v: string): void {
  try { localStorage.setItem(key, v); } catch { /* storage blocked */ }
}

type Engine = { osc: OscillatorNode; sub: OscillatorNode; lfo: OscillatorNode; gain: GainNode; filter: BiquadFilterNode };

/**
 * All game sound, made with the Web Audio API (no audio files). The context is created on the
 * first user gesture (browsers block sound before that); until then every call is silently ignored.
 */
export class Audio {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  sfxBus: GainNode | null = null;
  musicBus: GainNode | null = null;
  readonly music: Music;
  private _volume: number;
  private _muted: boolean;
  private noise: AudioBuffer | null = null;
  private engines = new Map<number, Engine>();
  private failed = false;
  private listening: EventTarget | null = null;

  constructor(private ctxFactory: () => AudioContext = () => new (window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()) {
    this._volume = Math.min(1, Math.max(0, parseFloat(read(VKEY, '0.7')) || 0));
    this._muted = read(MKEY, '0') === '1';
    this.music = new Music(this);
  }

  get volume(): number { return this._volume; }
  set volume(v: number) { this._volume = Math.min(1, Math.max(0, v)); write(VKEY, String(this._volume)); this.applyGain(); }
  get muted(): boolean { return this._muted; }
  set muted(m: boolean) { this._muted = m; write(MKEY, m ? '1' : '0'); this.applyGain(); }

  private applyGain(): void {
    if (!this.ctx || !this.master) return;
    this.master.gain.setTargetAtTime(this._muted ? 0 : this._volume, this.ctx.currentTime, 0.03);
  }

  /** Start sound on the first pointer or key press on `target`. */
  listen(target: EventTarget): void {
    if (this.listening) return;
    this.listening = target;
    const once = () => {
      target.removeEventListener('pointerdown', once);
      target.removeEventListener('keydown', once);
      target.removeEventListener('touchend', once);
      this.unlock();
    };
    target.addEventListener('pointerdown', once);
    // iOS only lets sound start from a touch that ends
    target.addEventListener('touchend', once);
    target.addEventListener('keydown', once);
  }

  unlock(): void {
    if (this.failed) return;
    if (!this.ctx) {
      try {
        this.ctx = this.ctxFactory();
      } catch {
        this.failed = true;
        return;
      }
      const c = this.ctx;
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 4;
      this.master = c.createGain();
      this.master.gain.value = this._muted ? 0 : this._volume;
      this.sfxBus = c.createGain(); this.sfxBus.gain.value = 0.9;
      this.musicBus = c.createGain(); this.musicBus.gain.value = 0.42;
      this.sfxBus.connect(this.master);
      this.musicBus.connect(this.master);
      this.master.connect(comp);
      comp.connect(c.destination);
      this.music.attach();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
  }

  /** A shared second of white noise (cracks, splats, buzz texture). */
  noiseBuffer(): AudioBuffer | null {
    if (!this.ctx) return null;
    if (!this.noise) {
      const n = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, n, n);
      const d = this.noise.getChannelData(0);
      let s = 12345;
      for (let i = 0; i < n; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = (s / 0x3fffffff) - 1; }
    }
    return this.noise;
  }

  playSfx(name: SfxName): void {
    if (!this.ctx || !this.sfxBus) return;
    try { SFX[name](this.ctx, this.sfxBus, this); } catch { /* never let a sound break the game */ }
  }

  /** Putt-putt cart engine for a human kart; pitch follows speed (cm/s). */
  engine(racer: number, speed: number): void {
    if (!this.ctx || !this.sfxBus) return;
    const c = this.ctx;
    let e = this.engines.get(racer);
    if (!e) {
      const osc = c.createOscillator(); osc.type = 'sawtooth';
      const sub = c.createOscillator(); sub.type = 'square';
      const filter = c.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 500; filter.Q.value = 4;
      const gain = c.createGain(); gain.gain.value = 0;
      const lfo = c.createOscillator(); lfo.type = 'square';
      const lfoGain = c.createGain(); lfoGain.gain.value = 0.035;
      lfo.connect(lfoGain); lfoGain.connect(gain.gain);
      osc.connect(filter); sub.connect(filter); filter.connect(gain); gain.connect(this.sfxBus);
      osc.start(); sub.start(); lfo.start();
      e = { osc, sub, lfo, gain, filter };
      this.engines.set(racer, e);
    }
    const s = Math.min(1, Math.abs(speed) / 900);
    const t = c.currentTime;
    e.osc.frequency.setTargetAtTime(48 + s * 70, t, 0.08);
    e.sub.frequency.setTargetAtTime(24 + s * 35, t, 0.08);
    e.lfo.frequency.setTargetAtTime(7 + s * 22, t, 0.08); // the putt-putt rate
    e.filter.frequency.setTargetAtTime(320 + s * 900, t, 0.1);
    e.gain.gain.setTargetAtTime(0.03 + s * 0.035, t, 0.1);
  }

  /** Rain on the roof and the road: a looping filtered noise bed (0 silent … 1 full shower). */
  rainLevel = 0;
  private rainNode: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  rain(level: number): void {
    this.rainLevel = Math.max(0, Math.min(1, level));
    if (!this.ctx || !this.sfxBus) return;
    const c = this.ctx;
    if (!this.rainNode && this.rainLevel > 0) {
      const buf = this.noiseBuffer();
      if (!buf) return;
      const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;
      const gain = c.createGain(); gain.gain.value = 0;
      src.connect(hp); hp.connect(lp); lp.connect(gain); gain.connect(this.sfxBus);
      src.start();
      this.rainNode = { src, gain };
    }
    this.rainNode?.gain.gain.setTargetAtTime(0.11 * this.rainLevel, c.currentTime, 0.4);
  }

  stopRain(): void {
    this.rainLevel = 0;
    if (!this.rainNode) return;
    try { this.rainNode.src.stop(); this.rainNode.gain.disconnect(); } catch { /* already stopped */ }
    this.rainNode = null;
  }

  stopEngines(): void {
    for (const e of this.engines.values()) {
      try { e.osc.stop(); e.sub.stop(); e.lfo.stop(); e.gain.disconnect(); } catch { /* already stopped */ }
    }
    this.engines.clear();
  }
}

/** The game's one sound system. */
export const audio = new Audio();

export function getVolume(): number { return audio.volume; }
export function isMuted(): boolean { return audio.muted; }
export function setVolume(v: number): void { audio.volume = v; }
export function setMuted(m: boolean): void { audio.muted = m; }
