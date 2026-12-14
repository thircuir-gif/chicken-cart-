export const STEP = 1 / 60;
const MAX_STEPS = 5;
const MAX_GAP = 0.25;

/** Fixed-timestep game loop: simulation at 60 Hz, rendering every animation frame. */
export class Loop {
  paused = false;
  private last: number | null = null;
  private acc = 0;
  private raf = 0;
  private running = false;

  constructor(
    private step: (dt: number) => void,
    private render: (alpha: number) => void,
    private now: () => number = () => performance.now(),
  ) {}

  tick(): void {
    const t = this.now();
    let gap = this.last === null ? 0 : (t - this.last) / 1000;
    this.last = t;
    if (gap > MAX_GAP) gap = MAX_GAP;
    if (!this.paused) {
      this.acc += gap;
      let n = 0;
      while (this.acc >= STEP - 1e-9 && n < MAX_STEPS) {
        this.step(STEP);
        this.acc -= STEP;
        n++;
      }
      if (n === MAX_STEPS) this.acc = 0;
    } else {
      this.acc = 0;
    }
    this.render(this.paused ? 0 : this.acc / STEP);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = null;
    const frame = () => {
      if (!this.running) return;
      this.tick();
      this.raf = requestAnimationFrame(frame);
    };
    this.raf = requestAnimationFrame(frame);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }
}
