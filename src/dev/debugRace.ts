import { Input } from '../core/input';
import { Loop } from '../core/loop';
import { CHICKENS } from '../data/chickens';
import { RaceView } from '../render/raceView';
import { createRaceSim } from '../sim/setup';
import { TRACKS } from '../sim/tracks';
import { Hud } from '../ui/hud';

/** `?debug=race&track=garden&players=2[&auto=1]` jumps straight into a race (dev + tests). */
export function startDebugRace(root: HTMLElement, params: URLSearchParams): void {
  const ti = Math.max(0, TRACKS.findIndex((t) => t.id === params.get('track')));
  const players = params.get('players') === '2' ? 2 : 1;
  const humans: (0 | 1 | null)[] = CHICKENS.map((_, i) => (i < players ? (i as 0 | 1) : null));
  const sim = createRaceSim(TRACKS[ti], CHICKENS.map((c) => c.id), humans, 1, params.get('auto') === '1');
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'display:block;width:100vw;height:100vh';
  root.appendChild(canvas);
  const humanIds = humans.flatMap((h, i) => (h === null ? [] : [i]));
  const view = new RaceView(canvas, sim, humanIds);
  root.style.cssText = 'position:relative;width:100vw;height:100vh';
  const hud = new Hud(root, sim.race, humanIds);
  const fit = () => view.resize(window.innerWidth, window.innerHeight);
  fit();
  window.addEventListener('resize', fit);
  const input = new Input(window);
  let last = performance.now();
  const loop = new Loop((dt) => {
    const inputs = new Map();
    for (let p = 0; p < players; p++) { const i = input.read(p as 0 | 1); inputs.set(p, i); view.setLookBack(p, i.lookBack); }
    sim.race.step(inputs, dt);
  }, () => {
    const now = performance.now();
    view.render(Math.min(0.1, (now - last) / 1000));
    hud.update();
    last = now;
    sim.race.events.length = 0;
  });
  loop.start();
  (window as unknown as { __cc: unknown }).__cc = { sim, view, loop, hud };
}
