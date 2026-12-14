import './style.css';
import { chickenById } from '../data/chickens';
import { t, type StringKey } from '../i18n/i18n';
import type { Race } from '../sim/race';
import { COUNTDOWN } from '../sim/race';
import type { ItemKind } from '../sim/items';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Small hand-drawn item icons (inline SVG, no image files). */
const ICONS: Record<ItemKind, string> = {
  bee: `<svg viewBox="0 0 40 40"><ellipse cx="13" cy="12" rx="7" ry="5" fill="#dff4ff" stroke="#3b2414" stroke-width="2"/><ellipse cx="24" cy="11" rx="7" ry="5" fill="#dff4ff" stroke="#3b2414" stroke-width="2"/><ellipse cx="20" cy="24" rx="13" ry="10" fill="#f6c21c" stroke="#3b2414" stroke-width="2.5"/><path d="M15 15v18M22 14v20" stroke="#2a2a2a" stroke-width="4"/><circle cx="29" cy="21" r="2.5" fill="#fff"/><circle cx="30" cy="21" r="1.2" fill="#000"/></svg>`,
  muck: `<svg viewBox="0 0 40 40"><path d="M5 33c0-6 6-8 8-8 0-6 4-9 7-9 0-5 4-8 7-6-2 3 1 5 2 8 4 0 6 4 5 7 3 1 3 6 0 8z" fill="#6b4726" stroke="#3b2414" stroke-width="2.5"/><path d="M14 9c2-2 4 0 2 2M24 5c2-2 4 0 2 2" stroke="#7a6a50" stroke-width="2" fill="none"/></svg>`,
  rocket: `<svg viewBox="0 0 40 40"><path d="M8 32 28 12c4-4 8-4 8-4s0 4-4 8L12 36z" fill="#f2c84b" stroke="#3b2414" stroke-width="2.5"/><path d="M16 22l3 3M20 18l3 3M24 14l3 3" stroke="#d99a20" stroke-width="2.5"/><path d="M10 30c-4 0-6 2-7 7 5-1 7-3 7-7z" fill="#e8761e" stroke="#3b2414" stroke-width="2"/><path d="M22 24c3 3 9 2 9 2s-4 2-4 7c-3-3-6-5-5-9zM16 18c-3-3-2-9-2-9s2 4 7 4c-3 3-5 6-5 5z" fill="#7cbf45" stroke="#3b2414" stroke-width="2"/></svg>`,
  goldenWorm: `<svg viewBox="0 0 40 40"><path d="M6 28c4-10 10 2 14-6s10 2 14-8" fill="none" stroke="#3b2414" stroke-width="10" stroke-linecap="round"/><path d="M6 28c4-10 10 2 14-6s10 2 14-8" fill="none" stroke="#f2c230" stroke-width="6" stroke-linecap="round"/><circle cx="33" cy="13" r="1.4" fill="#000"/><path d="M8 8l2 4M30 30l3 2M18 6l-1 4" stroke="#fff3a0" stroke-width="2.5" stroke-linecap="round"/></svg>`,
};

type Vp = {
  racer: number; el: HTMLElement; pos: HTMLElement; lap: HTMLElement; item: HTMLElement; count: HTMLElement; banner: HTMLElement; wrong: HTMLElement; viewName: HTMLElement; viewAt: number;
  dots: SVGCircleElement[]; last: { pos: string; lap: string; item: string }; reversedSince: number; lapShownAt: number; lapSeen: number;
};

/** Per-player heads-up display drawn over each viewport. */
export class Hud {
  private root: HTMLElement;
  private vps: Vp[] = [];

  constructor(parent: HTMLElement, private race: Race, humans: number[]) {
    this.root = document.createElement('div');
    this.root.className = 'cc-hud';
    parent.appendChild(this.root);
    const n = humans.length;
    humans.forEach((racer, i) => {
      const el = div('cc-vp');
      el.style.top = n === 2 ? (i === 0 ? '0' : '50%') : '0';
      el.style.height = n === 2 ? '50%' : '100%';
      const pos = div('cc-pos cc-clay'), lap = div('cc-lap cc-clay'), item = div('cc-item');
      const count = div('cc-center cc-clay'), banner = div('cc-center cc-banner cc-clay'), wrong = div('cc-center cc-wrongway cc-clay');
      const viewName = div('cc-viewname cc-clay');
      el.append(pos, lap, item, count, banner, wrong, viewName);
      const dots = this.buildMap(el, racer);
      this.root.appendChild(el);
      this.vps.push({ racer, el, pos, lap, item, count, banner, wrong, viewName, viewAt: -10, dots, last: { pos: '', lap: '', item: '' }, reversedSince: -1, lapShownAt: -10, lapSeen: 1 });
    });
  }

  private buildMap(el: HTMLElement, me: number): SVGCircleElement[] {
    const path = this.race.path;
    let minx = Infinity, maxx = -Infinity, minz = Infinity, maxz = -Infinity;
    for (let i = 0; i < path.n; i++) { minx = Math.min(minx, path.xs[i]); maxx = Math.max(maxx, path.xs[i]); minz = Math.min(minz, path.zs[i]); maxz = Math.max(maxz, path.zs[i]); }
    const span = Math.max(maxx - minx, maxz - minz) * 1.12;
    const cx = (minx + maxx) / 2, cz = (minz + maxz) / 2;
    // world → map: x to the right, z up the screen (flip so the map matches the start-line view)
    this.toMap = (x: number, z: number) => [50 - ((x - cx) / span) * 100, 50 - ((z - cz) / span) * 100];
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('class', 'cc-map');
    const pts: string[] = [];
    for (let i = 0; i < path.n; i += 6) { const [u, v] = this.toMap(path.xs[i], path.zs[i]); pts.push(`${u.toFixed(1)},${v.toFixed(1)}`); }
    for (const [w, c] of [[9, '#3b2414'], [5.5, '#f0d9a8']] as const) {
      const pl = document.createElementNS(SVG_NS, 'polygon');
      pl.setAttribute('points', pts.join(' '));
      pl.setAttribute('fill', 'none'); pl.setAttribute('stroke', c); pl.setAttribute('stroke-width', String(w)); pl.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(pl);
    }
    const [sx, sz] = this.toMap(path.xs[0], path.zs[0]);
    const flag = document.createElementNS(SVG_NS, 'rect');
    Object.entries({ x: sx - 3, y: sz - 3, width: 6, height: 6, fill: '#fff', stroke: '#3b2414', 'stroke-width': 1.5 }).forEach(([k, v]) => flag.setAttribute(k, String(v)));
    svg.appendChild(flag);
    // others first so "me" is drawn on top
    const order = this.race.racers.map((r) => r.id).sort((a, b) => (a === me ? 1 : 0) - (b === me ? 1 : 0));
    const dots: SVGCircleElement[] = [];
    for (const id of order) {
      const c = document.createElementNS(SVG_NS, 'circle');
      const col = '#' + chickenById(this.race.racers[id].chicken).colors.body.toString(16).padStart(6, '0');
      c.setAttribute('r', id === me ? '5' : '3.6');
      c.setAttribute('fill', col);
      c.setAttribute('stroke', id === me ? '#d8432f' : '#3b2414');
      c.setAttribute('stroke-width', id === me ? '2.4' : '1.4');
      c.dataset.id = String(id);
      svg.appendChild(c);
      dots[id] = c;
    }
    el.appendChild(svg);
    return dots;
  }

  private toMap: (x: number, z: number) => [number, number] = () => [0, 0];

  /** Show the camera view's name in viewport i's corner for a second. */
  flashView(i: number, text: string, at = this.race.time): void {
    const vp = this.vps[i];
    if (!vp) return;
    vp.viewName.textContent = text;
    vp.viewAt = at;
  }

  update(): void {
    const race = this.race;
    const now = race.time;
    const order = race.positions();
    for (const vp of this.vps) {
      const r = race.racers[vp.racer];
      const p = order.indexOf(vp.racer) + 1;
      // position and lap (numbers wobble when they change)
      const posTxt = `${t(`pos${p}` as StringKey)}<small>${t('ofSix')}</small>`;
      setText(vp.pos, posTxt, vp.last, 'pos', true);
      const lapTxt = r.finished ? t('finished') : t('lapOf', { n: Math.min(race.laps, r.lap), of: race.laps });
      setText(vp.lap, lapTxt, vp.last, 'lap');
      // item slot
      const it = r.heldItem ?? (r.goldenCharges > 0 ? 'goldenWorm' : null);
      const itemKey = it ? `${it}${r.goldenCharges}` : '';
      if (itemKey !== vp.last.item) {
        vp.last.item = itemKey;
        vp.item.innerHTML = it ? ICONS[it] + (r.goldenCharges > 1 ? `<span class="cc-charges cc-clay">×${r.goldenCharges}</span>` : '') : '';
        vp.item.title = it ? t(itemName(it)) : '';
        wobble(vp.item);
      }
      // countdown, then "CLUCK!" for a moment
      let countTxt = '';
      if (race.phase === 'countdown') countTxt = race.countdown > 1.5 ? t('ready') : t('steady');
      else if (now < COUNTDOWN + 0.9) countTxt = t('go');
      vp.count.textContent = countTxt;
      vp.count.classList.toggle('show', countTxt !== '');
      // final lap banner for 2 s
      if (r.lap > vp.lapSeen) { vp.lapSeen = r.lap; if (r.lap === race.laps && race.laps > 1 && !r.finished) vp.lapShownAt = now; }
      vp.banner.textContent = t('finalLap');
      vp.banner.classList.toggle('show', now - vp.lapShownAt < 2);
      vp.viewName.classList.toggle('show', now - vp.viewAt < 1);
      // wrong way: facing against the track for more than a second while moving
      const tg = race.path.tangentAt(r.t);
      const k = r.kart;
      const facing = Math.sin(k.heading) * tg.x + Math.cos(k.heading) * tg.z;
      const reversed = race.phase === 'racing' && !r.finished && r.respawnTimer <= 0 && facing < -0.3 && Math.abs(k.speed) > 30;
      if (!reversed) vp.reversedSince = -1;
      else if (vp.reversedSince < 0) vp.reversedSince = now;
      vp.wrong.textContent = t('wrongWay');
      vp.wrong.classList.toggle('show', vp.reversedSince >= 0 && now - vp.reversedSince > 1);
      // minimap dots
      for (const o of race.racers) {
        const [u, v] = this.toMap(o.kart.pos.x, o.kart.pos.z);
        const d = vp.dots[o.id];
        d.setAttribute('cx', u.toFixed(1));
        d.setAttribute('cy', v.toFixed(1));
      }
    }
  }

  dispose(): void {
    this.root.remove();
    this.vps = [];
  }
}

function div(cls: string): HTMLElement {
  const d = document.createElement('div');
  d.className = cls;
  return d;
}

function setText(el: HTMLElement, txt: string, last: Record<string, string>, key: string, html = false): void {
  if (last[key] === txt) return;
  const changed = last[key] !== '';
  last[key] = txt;
  if (html) el.innerHTML = txt; else el.textContent = txt;
  if (changed) wobble(el);
}

function wobble(el: HTMLElement): void {
  el.classList.remove('cc-wob');
  void el.offsetWidth; // restart the animation
  el.classList.add('cc-wob');
}

function itemName(k: ItemKind): StringKey {
  return ({ bee: 'itemBee', muck: 'itemMuck', rocket: 'itemRocket', goldenWorm: 'itemGoldenWorm' } as const)[k];
}
