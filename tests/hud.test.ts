// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { Hud } from '../src/ui/hud';
import { createRaceSim } from '../src/sim/setup';
import { TRACKS } from '../src/sim/tracks';
import { CHICKENS } from '../src/data/chickens';

function setup(players = 1) {
  const humans = CHICKENS.map((_, i) => (i < players ? (i as 0 | 1) : null));
  const sim = createRaceSim(TRACKS[0], CHICKENS.map((c) => c.id), humans, 1);
  const root = document.createElement('div');
  document.body.appendChild(root);
  const hud = new Hud(root, sim.race, humans.flatMap((h, i) => (h === null ? [] : [i])));
  // run through the countdown
  while (sim.race.phase === 'countdown') sim.race.step(new Map(), 1 / 60);
  return { sim, root, hud };
}

describe('Hud', () => {
  it('shows position and lap for each player', () => {
    const { root, hud } = setup(2);
    hud.update();
    const text = root.textContent ?? '';
    expect(text.match(/\/ 6/g)?.length).toBe(2);
    expect(text.match(/1\/3/g)?.length).toBe(2);
  });

  it('wrong-way after 1 s reversed', () => {
    const { sim, root, hud } = setup(1);
    const r = sim.race.racers[0];
    const tg = sim.path.tangentAt(r.t);
    r.kart.heading = Math.atan2(tg.x, tg.z) + Math.PI;
    r.kart.speed = 200;
    hud.update();
    sim.race.time += 0.6; hud.update();
    expect(root.querySelector('.cc-wrongway')?.classList.contains('show')).toBe(false);
    sim.race.time += 0.6; hud.update();
    expect(root.querySelector('.cc-wrongway')?.classList.contains('show')).toBe(true);
    // turning round clears it
    r.kart.heading -= Math.PI;
    sim.race.time += 0.1; hud.update();
    expect(root.querySelector('.cc-wrongway')?.classList.contains('show')).toBe(false);
  });

  it('dispose removes the overlay', () => {
    const { root, hud } = setup(1);
    hud.dispose();
    expect(root.querySelector('.cc-hud')).toBeNull();
  });
  it('flashes the view name for about a second', () => {
    const { sim, root, hud } = setup(1);
    hud.flashView(0, 'Far chase');
    hud.update();
    const el = root.querySelector('.cc-viewname') as HTMLElement;
    expect(el.textContent).toBe('Far chase');
    expect(el.classList.contains('show')).toBe(true);
    hud.flashView(0, 'Far chase', sim.race.time - 1.2);
    hud.update();
    expect(el.classList.contains('show')).toBe(false);
  });
});
