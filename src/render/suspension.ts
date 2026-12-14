/**
 * Render-only cart springs: the body dips under braking, squats when accelerating, leans out in corners
 * and bounces after a landing. Never touches the race simulation.
 * Signs follow the kart body's rotation: pitch > 0 = nose down, roll < 0 = leaning to the left (outside of a right turn).
 */
const LIMIT = 0.15, HEAVE_LIMIT = 8;

class Spring {
  x = 0; v = 0;
  constructor(private w: number, private zeta: number) {}
  step(target: number, dt: number): void {
    // semi-implicit Euler, two sub-steps for stability at 60 Hz
    const h = dt / 2;
    for (let i = 0; i < 2; i++) {
      this.v += (this.w * this.w * (target - this.x) - 2 * this.zeta * this.w * this.v) * h;
      this.x += this.v * h;
    }
  }
}

const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v));

export class Suspension {
  private p = new Spring(14, 0.35);
  private r = new Spring(14, 0.35);
  private hv = new Spring(12, 0.3);

  get pitch(): number { return clamp(this.p.x, LIMIT); }
  get roll(): number { return clamp(this.r.x, LIMIT); }
  get heave(): number { return clamp(this.hv.x, HEAVE_LIMIT); }

  /** lonAcc / latAcc in cm/s² (forward / to the right); landingVy = vertical speed at touchdown (negative), else 0. */
  step(lonAcc: number, latAcc: number, landingVy: number, dt: number): void {
    if (landingVy < 0) this.hv.v += Math.max(-400, landingVy * 0.15);
    this.p.step(clamp(-lonAcc * 0.00008, 0.12), dt);
    this.r.step(clamp(-latAcc * 0.00006, 0.12), dt);
    this.hv.step(0, dt);
    this.p.x = clamp(this.p.x, LIMIT); this.r.x = clamp(this.r.x, LIMIT); this.hv.x = clamp(this.hv.x, HEAVE_LIMIT);
  }
}
