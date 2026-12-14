/** Camera views for the race. Pure maths (no three.js) so it can be tested in node. */
export type ViewMode = 'chase' | 'far' | 'high' | 'eyes';
export const VIEWS: ViewMode[] = ['chase', 'far', 'high', 'eyes'];

export function nextView(v: ViewMode): ViewMode {
  return VIEWS[(VIEWS.indexOf(v) + 1) % VIEWS.length];
}

export function isView(v: unknown): v is ViewMode {
  return typeof v === 'string' && (VIEWS as string[]).includes(v);
}

type V3 = { x: number; y: number; z: number };
export type Pose = { pos: V3; look: V3; near: number };

/** back = distance behind, up = height, ahead / lookUp = the point looked at. */
const OFFSETS: Record<Exclude<ViewMode, 'eyes'>, { back: number; up: number; ahead: number; lookUp: number }> = {
  chase: { back: 95, up: 38, ahead: 70, lookUp: 20 },
  far: { back: 170, up: 70, ahead: 90, lookUp: 20 },
  high: { back: 150, up: 220, ahead: 120, lookUp: 0 },
};

/** Where the camera sits and what it looks at, for a kart at (x,y,z) facing `heading` (forward = sin, cos). */
export function cameraPose(view: ViewMode, kart: V3 & { heading: number }, lookBack: boolean, headY: number): Pose {
  const dir = lookBack ? -1 : 1;
  const fx = Math.sin(kart.heading), fz = Math.cos(kart.heading);
  if (view === 'eyes') {
    return {
      pos: { x: kart.x + fx * 6, y: kart.y + headY, z: kart.z + fz * 6 },
      look: { x: kart.x + fx * 200 * dir, y: kart.y + headY - 12, z: kart.z + fz * 200 * dir },
      near: 2,
    };
  }
  const o = OFFSETS[view];
  return {
    pos: { x: kart.x - fx * o.back * dir, y: kart.y + o.up, z: kart.z - fz * o.back * dir },
    look: { x: kart.x + fx * o.ahead * dir, y: kart.y + o.lookUp, z: kart.z + fz * o.ahead * dir },
    near: 5,
  };
}

/** Camera shake: kick it on bumps and landings; it wobbles and dies away (half-life 0.08 s). */
export class Shake {
  amount = 0;
  private t = 0;

  kick(amount: number): void { this.amount = Math.min(1.5, this.amount + amount); }

  step(dt: number): { x: number; y: number; roll: number } {
    this.t += dt;
    if (this.amount < 1e-3) { this.amount = 0; return { x: 0, y: 0, roll: 0 }; }
    const a = this.amount;
    this.amount *= Math.pow(0.5, dt / 0.08);
    const t = this.t;
    return {
      x: a * 3 * Math.sin(t * 61 + 1.3),
      y: a * 3 * Math.sin(t * 73),
      roll: a * 0.03 * Math.sin(t * 53 + 0.7),
    };
  }
}

/** three.js layer holding player p's own chicken head (so their eyes camera can skip it). */
export const headLayer = (p: number): number => 10 + p;
/** Layer for player p's first-person beak/comb overlay, seen only by their own camera. */
export const overlayLayer = (p: number): number => 20 + p;

/** Layers camera `viewport` renders: the world, both heads (except its own in eyes view), its own overlay in eyes view. */
export function cameraLayers(viewport: number, view: ViewMode): number[] {
  const out = [0];
  for (const p of [0, 1]) if (!(p === viewport && view === 'eyes')) out.push(headLayer(p));
  if (view === 'eyes') out.push(overlayLayer(viewport));
  return out;
}
