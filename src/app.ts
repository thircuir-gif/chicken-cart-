import { Input } from './core/input';
import { Loop } from './core/loop';
import { CHICKENS, chickenById, type ChickenId } from './data/chickens';
import { getLang, onLangChange, setLang, t, type Lang, type StringKey } from './i18n/i18n';
import { audio, getVolume, isMuted, setMuted, setVolume, type SfxName } from './audio/audio';
import type { RaceEvent } from './sim/race';
import { MenuStage } from './render/menuStage';
import { getQuality, setQuality, type Quality } from './render/post';
import { RaceView } from './render/raceView';
import { gpPoints, gpStandings } from './sim/grandPrix';
import { createRaceSim, type RaceSim } from './sim/setup';
import { loadDiff, loadView, saveDiff, saveView } from './ui/prefs';
import { isTouchDevice, vibrate } from './core/touch';
import { TouchPad } from './ui/touchPad';
import { nextView, type ViewMode } from './render/cameras';
import type { Difficulty } from './sim/difficulty';
import { TRACKS } from './sim/tracks';
import { Hud } from './ui/hud';
import { button, eggStat, el, escape, formatTime, heading, keyNav } from './ui/screens';
import './ui/style.css';

export type Screen = 'title' | 'players' | 'mode' | 'track' | 'select' | 'race' | 'results' | 'podium';

type RaceRun = { sim: RaceSim; view: RaceView; hud: Hud; input: Input; loop: Loop; canvas: HTMLCanvasElement; doneAt: number; humans: number[]; pad: TouchPad | null };

/** Race events that buzz the phone of the player they happen to. */
const BUZZ = new Set(['bump', 'hit', 'beeHit', 'henPeck', 'eggCrack', 'farmHit']);
/** Farm noises are heard when a player is close enough to the animal or machine making them (cm). */
const EARSHOT = 2600;

const TRACK_KEYS: [StringKey, StringKey][] = [['trackGarden', 'trackGardenDesc'], ['trackBarnyard', 'trackBarnyardDesc'], ['trackCoop', 'trackCoopDesc']];

/** The game: a screen state machine from the title to the podium. */
export class App {
  screen: Screen = 'title';
  state: { players: 1 | 2; mode: 'single' | 'gp'; track: number; picks: ChickenId[]; gpResults: number[][] } = { players: 1, mode: 'single', track: 0, picks: [], gpResults: [] };
  private ui: HTMLElement;
  private stage: MenuStage | null = null;
  private stageCanvas: HTMLCanvasElement | null = null;
  private run: RaceRun | null = null;
  private touch = false;
  private portrait: () => boolean = () => false;
  private unNav: (() => void) | null = null;
  private pauseEl: HTMLElement | null = null;
  private readonly fast: boolean;
  private seed = 1;

  constructor(private root: HTMLElement) {
    const params = new URLSearchParams(location.search);
    this.fast = params.get('fast') === '1';
    const lang = params.get('lang');
    if (lang === 'en' || lang === 'zh') setLang(lang);
    this.seed = this.fast ? 7 : (Date.now() % 100000);
    root.style.cssText = 'position:fixed;inset:0;overflow:hidden';
    this.touch = isTouchDevice();
    if (this.touch) {
      root.classList.add('cc-touchdev');
      this.state.players = 1;
      // phones are raced sideways: a clay card covers the screen upright, and pauses a running race
      const rot = el('div', 'cc-rotate cc-clay', escape(t('rotatePhone')));
      root.appendChild(rot);
      onLangChange(() => { rot.textContent = t('rotatePhone'); });
      const mq = typeof matchMedia !== 'undefined' ? matchMedia('(orientation: portrait)') : null;
      mq?.addEventListener?.('change', () => { if (mq.matches && this.run && !this.run.loop.paused) this.pause(); });
      this.portrait = () => !!mq?.matches;
    }
    this.ui = el('div');
    root.appendChild(this.ui);
    onLangChange(() => { document.title = t('title'); if (this.screen !== 'race') this.go(this.screen); else if (this.pauseEl) this.showPause(); });
    document.title = t('title');
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.run && !this.run.loop.paused) this.pause(); });
    window.addEventListener('resize', () => this.fit());
    audio.listen(window);
    this.expose();
    this.go('title');
  }

  /** Turn race events into sound: only what matters to the players is heard. */
  private eventSounds(events: RaceEvent[], humans: number[], sim?: RaceSim): void {
    const mine = (e: RaceEvent) => humans.includes(e.racer);
    const heard = (p: { x: number; z: number } | undefined) => !!p && !!sim && humans.some((id) => { const k = sim.race.racers[id].kart.pos; return Math.hypot(k.x - p.x, k.z - p.z) < EARSHOT; });
    const farmSound: Partial<Record<RaceEvent['type'], SfxName>> = { oink: 'oink', bark: 'bark', caw: 'caw', moo: 'moo' };
    const map: Partial<Record<RaceEvent['type'], SfxName>> = {
      boost: 'cluck', hit: 'squawk', beeHit: 'squawk', henPeck: 'squawk', eggCrack: 'eggCrack', henChase: 'henScreech',
      itemGot: 'pickup', worm: 'worm', jump: 'boing', slip: 'splat', bump: 'boing', finalLap: 'cowbell', finish: 'go',
    };
    let played = 0;
    for (const e of events) {
      if (e.type === 'count') { audio.playSfx('countBeep'); continue; }
      if (e.type === 'go') { audio.playSfx('go'); continue; }
      if (e.type === 'itemUse' && mine(e)) { const k = e.data as string; audio.playSfx(k === 'bee' ? 'buzz' : k === 'muck' ? 'splat' : 'cluck'); continue; }
      if (e.type === 'honk') { if (heard(sim?.farm?.tractor.pos)) audio.playSfx('honk'); continue; }
      const fs = farmSound[e.type];
      if (fs) { if (heard(sim?.race.racers[e.racer]?.kart.pos)) audio.playSfx(fs); continue; }
      if (e.type === 'farmHit' && mine(e)) { audio.playSfx('thunk'); if (e.data === 'pig') audio.playSfx('oink'); continue; }
      if (e.type === 'splash' && mine(e)) { audio.playSfx('splat'); continue; }
      if (e.type === 'finalLap' && mine(e)) audio.music.tempoMul = 1.1;
      const n = map[e.type];
      if (n && mine(e) && played++ < 3) audio.playSfx(n);
    }
  }

  // ---------- screen plumbing ----------

  go(s: Screen): void {
    this.screen = s;
    this.unNav?.(); this.unNav = null;
    this.ui.replaceChildren();
    if (s !== 'race') { this.ensureStage(); audio.music.play('menu'); }
    switch (s) {
      case 'title': return this.title();
      case 'players': return this.players();
      case 'mode': return this.modeScreen();
      case 'track': return this.trackScreen();
      case 'select': return this.select(this.state.picks.length);
      case 'race': return this.startRace();
      case 'results': return this.results();
      case 'podium': return this.podium();
    }
  }

  private ensureStage(): void {
    if (this.stage) return;
    this.stageCanvas = el('canvas', 'cc-stage');
    this.root.prepend(this.stageCanvas);
    this.stage = new MenuStage(this.stageCanvas);
    this.fit();
  }

  private dropStage(): void {
    this.stage?.dispose(); this.stage = null;
    this.stageCanvas?.remove(); this.stageCanvas = null;
  }

  private fit(): void {
    this.stage?.resize(window.innerWidth, window.innerHeight);
    this.run?.view.resize(window.innerWidth, window.innerHeight);
  }

  private screenEl(cls = ''): HTMLElement {
    const s = el('div', `cc-screen ${cls}`.trim());
    this.ui.appendChild(s);
    return s;
  }

  private nav(root: HTMLElement, back?: () => void, grid = 1): void {
    this.unNav = keyNav(root, back, grid);
    const first = root.querySelector<HTMLButtonElement>('button.cc-sel:not([disabled])') ?? root.querySelector<HTMLButtonElement>('button.cc-btn:not([disabled])');
    first?.focus();
  }

  private langToggle(parent: HTMLElement): void {
    const box = el('div', 'cc-lang');
    const mk = (l: Lang, label: string) => button(label, () => setLang(l), { cls: `cc-small${getLang() === l ? ' cc-sel' : ''}` });
    box.append(mk('en', 'English'), mk('zh', '中文'));
    parent.appendChild(box);
  }

  // ---------- menus ----------

  private title(): void {
    this.stage!.showTitle();
    const s = this.screenEl();
    s.style.justifyContent = 'flex-start';
    s.style.paddingTop = '6vh';
    s.append(el('h1', 'cc-title cc-clay', escape(t('title'))), el('p', 'cc-sub cc-clay', escape(t('tagline'))));
    const spacer = el('div'); spacer.style.flex = '1'; s.append(spacer);
    s.append(el('p', 'cc-hint cc-clay', escape(t('pressStart'))));
    const ctl = el('p', 'cc-sub cc-clay', `${escape(t('controlsP1'))}<br>${escape(t('controlsP2'))} · ${escape(t('controlsPause'))}`);
    ctl.style.fontSize = '2.2vmin'; ctl.style.textAlign = 'center'; ctl.style.marginBottom = '4vh';
    s.append(ctl);
    this.langToggle(s);
    const goOn = () => this.go('players');
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goOn(); } };
    const onClick = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('.cc-lang')) goOn(); };
    window.addEventListener('keydown', onKey);
    s.addEventListener('click', onClick);
    s.style.pointerEvents = 'auto';
    this.unNav = () => window.removeEventListener('keydown', onKey);
  }

  private players(): void {
    this.stage!.showTitle();
    const s = this.screenEl();
    const col = el('div', 'cc-col');
    col.append(
      button(t('onePlayer'), () => { this.state.players = 1; this.go('mode'); }, { cls: this.state.players === 1 ? 'cc-sel' : '' }),
      button(t('twoPlayers'), () => { this.state.players = 2; this.go('mode'); }, { cls: this.state.players === 2 ? 'cc-sel' : '', disabled: this.touch, sub: this.touch ? t('onePlayerPerPhone') : undefined }),
      button(t('back'), () => this.go('title'), { cls: 'cc-small' }),
    );
    s.append(heading('players'), col);
    this.nav(s, () => this.go('title'));
  }

  private modeScreen(): void {
    const s = this.screenEl();
    const col = el('div', 'cc-col');
    col.append(
      button(t('singleRace'), () => { this.state.mode = 'single'; this.go('track'); }, { sub: t('singleRaceDesc') }),
      button(t('grandPrix'), () => { this.state.mode = 'gp'; this.state.track = 0; this.state.gpResults = []; this.state.picks = []; this.go('select'); }, { sub: t('grandPrixDesc') }),
      button(t('back'), () => this.go('players'), { cls: 'cc-small' }),
    );
    s.append(heading('mode'), col);
    this.nav(s, () => this.go('players'));
  }

  private trackScreen(): void {
    const s = this.screenEl();
    const col = el('div', 'cc-col');
    TRACK_KEYS.forEach(([name, desc], i) => col.append(button(t(name), () => { this.state.track = i; this.state.picks = []; this.go('select'); }, { sub: t(desc), cls: i === this.state.track ? 'cc-sel' : '' })));
    col.append(button(t('back'), () => this.go('mode'), { cls: 'cc-small' }));
    s.append(heading('chooseTrack'), col);
    this.nav(s, () => this.go('mode'));
  }

  /** Chicken select for player `p` (0 or 1). Taken chickens are greyed out. */
  private select(p: number): void {
    if (p >= this.state.players) { this.go('race'); return; }
    const taken = this.state.picks.slice(0, p);
    let cur = CHICKENS.findIndex((c) => !taken.includes(c.id));
    const s = this.screenEl();
    const panel = el('div', 'cc-panel cc-select');
    const head = heading('chooseChicken', { n: p + 1 }, 'cc-h');
    head.style.fontSize = '3.4vmin';
    const grid = el('div', 'cc-chooser');
    const info = el('div');
    const show = (i: number) => {
      cur = i;
      const c = CHICKENS[i];
      this.stage!.showChicken(c.id);
      info.replaceChildren(
        el('h3', 'cc-h', escape(t(c.nameKey))),
        el('p', 'cc-bio', `<b>${escape(t(c.cartKey))}</b> — ${escape(t(c.bioKey))}`),
        eggStat(t('statSpeed'), c.stats.speed), eggStat(t('statAccel'), c.stats.accel), eggStat(t('statHandling'), c.stats.handling), eggStat(t('statWeight'), c.stats.weight),
      );
      (info.firstChild as HTMLElement).style.fontSize = '4vmin';
      grid.querySelectorAll('.cc-btn').forEach((b, k) => b.classList.toggle('cc-sel', k === i));
    };
    const pick = (i: number) => {
      this.state.picks = [...taken, CHICKENS[i].id];
      this.select(p + 1 === this.state.players ? p + 1 : p + 1);
    };
    CHICKENS.forEach((c, i) => {
      const isTaken = taken.includes(c.id);
      const b = button(t(c.nameKey), () => pick(i), { disabled: isTaken, sub: isTaken ? t('taken') : undefined });
      b.addEventListener('focus', () => show(i));
      b.addEventListener('mouseenter', () => { if (!isTaken) show(i); });
      grid.append(b);
    });
    // Easy / Hard for this player, remembered
    const diffRow = el('div', 'cc-diff');
    const diffDesc = el('p', 'cc-diff-desc');
    const setDiff = (d: Difficulty) => {
      saveDiff(p, d);
      diffRow.querySelectorAll('.cc-btn').forEach((b, k) => b.classList.toggle('cc-sel', (k === 0) === (d === 'easy')));
      diffDesc.textContent = t(d === 'easy' ? 'easyDesc' : 'hardDesc');
    };
    for (const d of ['easy', 'hard'] as Difficulty[]) diffRow.append(button(t(d), () => setDiff(d), { cls: 'cc-small' }));
    setDiff(loadDiff(p));
    const back = button(t('back'), () => { if (p > 0) { this.state.picks = taken.slice(0, p - 1); this.ui.replaceChildren(); this.unNav?.(); this.select(p - 1); } else this.go(this.state.mode === 'gp' ? 'mode' : 'track'); }, { cls: 'cc-small' });
    panel.append(head, grid, info, el('h4', 'cc-h', escape(t('difficulty'))), diffRow, diffDesc, back);
    s.append(panel);
    if (p > 0) { this.ui.replaceChildren(s); }
    this.unNav?.();
    this.unNav = keyNav(panel, () => back.click(), 3);
    show(cur);
    (grid.children[cur] as HTMLButtonElement).focus();
  }

  // ---------- race ----------

  private startRace(): void {
    this.dropStage();
    const { picks, players } = this.state;
    const humans: (0 | 1 | null)[] = CHICKENS.map((c) => { const k = picks.indexOf(c.id); return k >= 0 && k < players ? (k as 0 | 1) : null; });
    const diffs = [loadDiff(0), loadDiff(1)].slice(0, players);
    const sim = createRaceSim(TRACKS[this.state.track], CHICKENS.map((c) => c.id), humans, this.seed++, this.fast, diffs);
    if (this.fast) sim.race.laps = 1;
    const humanIds = picks.slice(0, players).map((id) => CHICKENS.findIndex((c) => c.id === id));
    const canvas = el('canvas', 'cc-stage');
    this.root.prepend(canvas);
    const view = new RaceView(canvas, sim, humanIds);
    const hud = new Hud(this.ui, sim.race, humanIds);
    humanIds.forEach((_, p) => view.setView(p, loadView(p)));
    const input = new Input(window);
    const pad = this.touch ? new TouchPad(this.ui) : null;
    input.attachTouch(pad);
    const sub = this.fast ? 6 : 1;
    let last = performance.now();
    const loop = new Loop((dt) => {
      const inputs = new Map();
      humanIds.forEach((id, p) => {
        const i = input.read(p as 0 | 1);
        inputs.set(id, i);
        view.setLookBack(p, i.lookBack);
        if (i.view) {
          const v = nextView(view.viewOf(p));
          view.setView(p, v); saveView(p, v);
          hud.flashView(p, t(VIEW_NAME[v]));
        }
      });
      for (let k = 0; k < sub; k++) sim.race.step(inputs, dt);
    }, () => {
      const now = performance.now();
      if (input.pausePressed() || pad?.takePause()) { if (loop.paused) this.resume(); else this.pause(); }
      if (pad) for (const e of sim.race.events) if (e.racer === humanIds[0] && BUZZ.has(e.type)) { vibrate(30); break; }
      view.render(loop.paused ? 0 : Math.min(0.1, (now - last) / 1000));
      hud.update();
      last = now;
      this.eventSounds(sim.race.events, humanIds, sim);
      if (!loop.paused) for (const id of humanIds) audio.engine(id, sim.race.racers[id].kart.speed);
      if (sim.farm) audio.rain(loop.paused ? 0 : sim.farm.raining);
      sim.race.events.length = 0;
      if (sim.race.phase === 'done' && this.run) {
        if (this.run.doneAt < 0) this.run.doneAt = now;
        else if (now - this.run.doneAt > (this.fast ? 300 : 1500)) this.finishRace();
      }
    });
    this.run = { sim, view, hud, input, loop, canvas, doneAt: -1, humans: humanIds, pad };
    audio.music.play((['garden', 'barnyard', 'coop'] as const)[this.state.track]);
    this.fit();
    if (this.portrait()) this.pause();
    loop.start();
    this.expose();
  }

  private pause(): void {
    if (!this.run) return;
    this.run.loop.paused = true;
    this.run.input.releaseAll();
    this.run.pad?.releaseAll();
    audio.stopEngines();
    this.showPause();
  }

  private resume(): void {
    if (!this.run) return;
    this.pauseEl?.remove(); this.pauseEl = null;
    this.unNav?.(); this.unNav = null;
    this.run.input.releaseAll();
    this.run.pad?.releaseAll();
    this.run.loop.paused = false;
  }

  private showPause(): void {
    this.pauseEl?.remove();
    this.unNav?.();
    const s = el('div', 'cc-screen cc-pause');
    const panel = el('div', 'cc-panel cc-col');
    const vol = el('input', 'cc-volume') as HTMLInputElement;
    vol.type = 'range'; vol.min = '0'; vol.max = '1'; vol.step = '0.05'; vol.value = String(getVolume());
    vol.setAttribute('aria-label', t('volume'));
    vol.addEventListener('input', () => setVolume(parseFloat(vol.value)));
    const volRow = el('label', 'cc-stat', escape(t('volume')));
    volRow.append(vol);
    const muteBtn = button(isMuted() ? t('unmute') : t('mute'), () => { setMuted(!isMuted()); muteBtn.firstChild!.textContent = isMuted() ? t('unmute') : t('mute'); }, { cls: 'cc-small' });
    const langs = el('div', 'cc-row');
    langs.append(button('English', () => setLang('en'), { cls: `cc-small${getLang() === 'en' ? ' cc-sel' : ''}` }), button('中文', () => setLang('zh'), { cls: `cc-small${getLang() === 'zh' ? ' cc-sel' : ''}` }));
    const qual = el('div', 'cc-row');
    const qk: Record<Quality, StringKey> = { high: 'qualityHigh', medium: 'qualityMedium', low: 'qualityLow' };
    (['high', 'medium', 'low'] as Quality[]).forEach((q) => qual.append(button(t(qk[q]), () => { setQuality(q); qual.querySelectorAll('.cc-btn').forEach((b, i) => b.classList.toggle('cc-sel', i === ['high', 'medium', 'low'].indexOf(q))); }, { cls: `cc-small${getQuality() === q ? ' cc-sel' : ''}` })));
    const qualRow = el('div', 'cc-stat', escape(t('quality')));
    qualRow.append(qual);
    qualRow.title = t('qualityNote');
    panel.append(heading('paused', undefined, 'cc-h'), button(t('resume'), () => this.resume()), volRow, muteBtn, langs, qualRow, button(t('quit'), () => this.quitRace(), { cls: 'cc-small' }));
    s.append(panel);
    this.ui.append(s);
    this.pauseEl = s;
    this.unNav = keyNav(panel); // Esc is handled by the race input (toggles pause)
    (panel.querySelector('button') as HTMLButtonElement).focus();
  }

  private endRun(): void {
    if (!this.run) return;
    this.run.loop.stop();
    audio.stopEngines();
    audio.stopRain();
    this.run.input.dispose();
    this.run.pad?.dispose();
    this.run.hud.dispose();
    this.run.view.dispose();
    this.run.canvas.remove();
    this.pauseEl?.remove(); this.pauseEl = null;
  }

  private quitRace(): void {
    this.endRun();
    this.run = null;
    this.go('title');
  }

  private lastOrder: number[] = [];
  private lastRace: RaceSim | null = null;

  private finishRace(): void {
    if (!this.run) return;
    const sim = this.run.sim;
    this.lastOrder = sim.race.positions();
    this.lastRace = sim;
    if (this.state.mode === 'gp') this.state.gpResults.push(this.lastOrder);
    this.endRun();
    const humans = this.run.humans;
    this.run = null;
    this.lastHumans = humans;
    this.go('results');
  }

  private lastHumans: number[] = [];

  // ---------- results & podium ----------

  private results(): void {
    const sim = this.lastRace!;
    const gp = this.state.mode === 'gp';
    const raceNo = this.state.gpResults.length;
    const totals = gp ? gpStandings(this.state.gpResults) : [];
    this.stage!.showPodium(this.lastOrder.slice(0, 3).map((id) => sim.race.racers[id].chicken));
    const s = this.screenEl('cc-results');
    const panel = el('div', 'cc-panel');
    const title = gp ? `${t('results')} — ${t('raceOf', { n: raceNo })}` : `${t('results')} — ${t(TRACK_KEYS[this.state.track][0])}`;
    panel.append(el('h2', 'cc-h', escape(title)));
    const tbl = el('table');
    const head = ['#', '', '', t('time'), '🥚'].concat(gp ? [t('points'), t('total')] : []);
    tbl.append(el('tr', '', head.map((h) => `<th>${escape(h)}</th>`).join('')));
    this.lastOrder.forEach((id, i) => {
      const r = sim.race.racers[id];
      const who = r.human !== null ? t('player', { n: r.human + 1 }) : t('cpu');
      const cells = [t(`pos${i + 1}` as StringKey), t(chickenById(r.chicken).nameKey), who, formatTime(r.finishTime), String(r.eggsBroken)];
      if (gp) cells.push(`+${gpPoints(i + 1)}`, String(totals.find((x) => x.racer === id)?.points ?? 0));
      const tr = el('tr', r.human !== null ? 'me' : '', cells.map((c) => `<td>${escape(c)}</td>`).join(''));
      tbl.append(tr);
    });
    panel.append(tbl);
    for (const id of this.lastHumans) {
      const r = sim.race.racers[id];
      const line = r.eggsBroken === 0 ? `${t('player', { n: (r.human ?? 0) + 1 })}: ${t('eggcellent')}` : `${t('player', { n: (r.human ?? 0) + 1 })}: ${t('eggsBroken', { n: r.eggsBroken })}`;
      panel.append(el('p', 'cc-praise', escape(line)));
    }
    const row = el('div', 'cc-row');
    row.style.marginTop = '2vmin';
    if (gp && raceNo < 3) row.append(button(t('nextRace'), () => { this.state.track = raceNo; this.go('race'); }));
    else if (gp) row.append(button(t('seePodium'), () => this.go('podium')));
    else row.append(button(t('playAgain'), () => this.go('race')));
    row.append(button(t('mainMenu'), () => this.go('title'), { cls: 'cc-small' }));
    panel.append(row);
    s.append(panel);
    this.nav(s, () => this.go('title'));
  }

  private podium(): void {
    const sim = this.lastRace!;
    const top = gpStandings(this.state.gpResults).map((x) => sim.race.racers[x.racer].chicken);
    this.stage!.showPodium(top);
    const s = this.screenEl('cc-podium');
    s.append(heading('podiumTitle'), el('p', 'cc-sub cc-clay', escape(t('winnerIs', { name: t(chickenById(top[0]).nameKey) }))));
    const row = el('div', 'cc-row');
    row.append(button(t('mainMenu'), () => { this.state.gpResults = []; this.go('title'); }));
    s.append(row);
    this.nav(s, () => this.go('title'));
  }

  /** Dev/test handle: window.__cc. */
  private expose(): void {
    (window as unknown as { __cc: unknown }).__cc = { app: this, sim: this.run?.sim, view: this.run?.view, hud: this.run?.hud, loop: this.run?.loop };
  }
}

const VIEW_NAME: Record<ViewMode, StringKey> = { chase: 'viewChase', far: 'viewFar', high: 'viewHigh', eyes: 'viewEyes' };
