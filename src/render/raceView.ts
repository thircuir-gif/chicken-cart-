import * as THREE from 'three';
import { chickenById } from '../data/chickens';
import type { RaceSim } from '../sim/setup';
import type { Racer } from '../sim/race';
import { clayMaterial, ensureFam, setMaterialDetail, vertexClay } from './clay';
import { makeCart, type CartRig } from './models/carts';
import { makeChicken, makeHen, type ChickenRig } from './models/chicken';
import { critterGeo } from './models/critters';
import { propGeo, propScale } from './models/props';
import { buildTrackMesh } from './trackMesh';
import { Fx } from './fx';
import { merge, part, sphere } from './geo';
import { PostFx, getQuality, skyEnvironment, type Quality } from './post';
import type { PropKind } from '../sim/trackDef';
import { Shake, cameraLayers, cameraPose, headLayer, overlayLayer, type ViewMode } from './cameras';
import { Suspension } from './suspension';
import { FarmView } from './farmView';
import type { TrackId } from '../sim/trackDef';

/** Sun per track: colour, strength and where it sits relative to the kart (low and warm = late afternoon). */
const LIGHT: Record<TrackId, { color: number; power: number; off: [number, number, number]; hemi: number }> = {
  garden: { color: 0xffe6c0, power: 2.6, off: [1500, 3000, 900], hemi: 0.55 },
  coop: { color: 0xffe6c0, power: 2.6, off: [1500, 3000, 900], hemi: 0.55 },
  barnyard: { color: 0xffb46e, power: 3.1, off: [-2600, 1500, 1500], hemi: 0.5 },
};

type KartView = {
  root: THREE.Group; body: THREE.Group; cart: CartRig; chicken: ChickenRig; hand: THREE.Mesh; shadow: THREE.Mesh;
  susp: Suspension; wasAir: boolean; lastVy: number; dustT: number; lookT: number; driftYaw: number;
};
type Cam = {
  racer: number; post: PostFx | null; cam: THREE.PerspectiveCamera; pos: THREE.Vector3; look: THREE.Vector3; heading: number;
  ready: boolean; lookBack: boolean; view: ViewMode; shake: Shake; overlay: THREE.Group; viewport: number;
};

/** Camera shake per race event for the racer's own camera (full in first person). */
const TMP = new THREE.Vector3();
const GREY = new THREE.Color(0x8a9098);
const SHAKE: Partial<Record<string, number>> = { land: 0.6, bump: 0.5, hit: 1, beeHit: 1, henPeck: 0.6, eggCrack: 0.8, wall: 0.4, farmHit: 0.7 };

const BIG_SHADOW: Set<PropKind> = new Set(['cabbage', 'tomatoPlant', 'sunflower', 'wateringCan', 'tractor', 'tyre', 'hayBale', 'barn', 'silo', 'cornStalk', 'tree', 'pumpkin', 'boot', 'bucket', 'coop', 'fencePost', 'banner', 'seedSack', 'trough', 'lettuce']);

/** Draws a running race into one or two stacked viewports. */
export class RaceView {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  private karts: KartView[] = [];
  private cams: Cam[] = [];
  private sun: THREE.DirectionalLight;
  private fx = new Fx();
  private time = 0;
  private worms = new Map<number, THREE.Mesh>();
  private beetles: THREE.Mesh[] = [];
  private hoppers: THREE.Mesh[] = [];
  private eggs = new Map<number, THREE.Mesh>();
  private boxes = new Map<number, THREE.Mesh>();
  private hens = new Map<number, ChickenRig>();
  private shots = new Map<number, THREE.Mesh>();
  private w = 1; private h = 1;
  readonly quality: Quality;
  private skyDome!: THREE.Mesh;
  private hemi!: THREE.HemisphereLight;
  private light: (typeof LIGHT)[TrackId];
  private farmView: FarmView | null = null;
  private fogBase = new THREE.Color();

  constructor(canvas: HTMLCanvasElement, private sim: RaceSim, humanRacers: number[], quality: Quality = getQuality()) {
    // two viewports cost twice as much: split-screen steps high down to medium
    this.quality = humanRacers.length > 1 && quality === 'high' ? 'medium' : quality;
    setMaterialDetail(this.quality !== 'low');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = this.quality === 'low' ? THREE.PCFShadowMap : THREE.VSMShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.autoClear = false;

    const def = sim.def;
    this.light = LIGHT[def.id];
    this.scene.background = new THREE.Color(def.sky);
    {
      // painted sky dome: warm haze at the horizon, deeper blue overhead
      const geo = new THREE.SphereGeometry(20000, 48, 24);
      const col = new Float32Array(geo.attributes.position.count * 3);
      const top = new THREE.Color(def.sky).offsetHSL(0.01, 0.1, -0.12), hor = new THREE.Color(def.sky).lerp(new THREE.Color(0xfff2d8), 0.55), c = new THREE.Color();
      for (let i = 0; i < geo.attributes.position.count; i++) {
        const y = Math.max(0, geo.attributes.position.getY(i) / 20000);
        c.copy(hor).lerp(top, Math.pow(y, 0.55));
        col.set([c.r, c.g, c.b], i * 3);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      this.skyDome = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
      this.skyDome.renderOrder = -1;
      this.scene.add(this.skyDome);
    }
    this.scene.fog = new THREE.Fog(new THREE.Color(def.sky).lerp(new THREE.Color(0xfff2d8), 0.5), 5000, 19000);
    this.fogBase.copy((this.scene.fog as THREE.Fog).color);
    this.scene.environment = skyEnvironment(this.renderer, def.sky, def.ground);
    this.scene.environmentIntensity = 0.9;
    this.hemi = new THREE.HemisphereLight(0xfff4e0, 0x6a5a40, this.light.hemi);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(this.light.color, this.light.power);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -1400; sc.right = 1400; sc.top = 1400; sc.bottom = -1400; sc.near = 10; sc.far = 6000;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 1.5;
    this.sun.shadow.radius = 7;
    this.sun.shadow.blurSamples = 16;
    this.scene.add(this.sun, this.sun.target);

    this.scene.add(buildTrackMesh(def, sim.path));
    this.addProps();
    this.addClouds();
    if (sim.farm || def.props.some((p) => p.kind === 'bigBarn')) this.farmView = new FarmView(this.scene, sim, this.quality, new THREE.Vector3(...this.light.off));
    this.scene.add(this.fx.group);

    for (const r of sim.race.racers) this.karts.push(this.makeKart(r));
    this.cams = humanRacers.map((id, i) => {
      const cam = new THREE.PerspectiveCamera(62, 1, 5, 22000);
      const overlay = this.makeOverlay(sim.race.racers[id], i);
      cam.add(overlay);
      this.scene.add(cam);
      // this player's own head lives on its own layer so their first-person camera can skip it
      this.karts[id].chicken.head.traverse((o) => o.layers.set(headLayer(i)));
      const c: Cam = { racer: id, post: null, cam, pos: new THREE.Vector3(), look: new THREE.Vector3(), heading: 0, ready: false, lookBack: false,
        view: 'chase', shake: new Shake(), overlay, viewport: i };
      this.applyLayers(c);
      return c;
    });

    const ents = sim.entities;
    const mat = vertexClay();
    for (const w of ents.worms) { const m = new THREE.Mesh(critterGeo('worm'), mat); m.castShadow = true; this.worms.set(w.id, m); this.scene.add(m); }
    for (let i = 0; i < ents.beetles.length; i++) { const m = new THREE.Mesh(critterGeo('beetle'), mat); m.castShadow = true; this.beetles.push(m); this.scene.add(m); }
    for (let i = 0; i < ents.hoppers.length; i++) { const m = new THREE.Mesh(critterGeo('grasshopper'), mat); m.castShadow = true; this.hoppers.push(m); this.scene.add(m); }
    for (const e of ents.eggs) { const m = new THREE.Mesh(critterGeo('egg'), mat); m.castShadow = true; m.position.set(e.pos.x, e.pos.y, e.pos.z); m.rotation.y = e.id; this.eggs.set(e.id, m); this.scene.add(m); }
    for (const b of ents.boxes) { const m = new THREE.Mesh(critterGeo('seedBox'), mat); m.castShadow = true; m.position.set(b.pos.x, b.pos.y, b.pos.z); this.boxes.set(b.id, m); this.scene.add(m); }
    ensureFam(this.scene);
  }

  /** Switch viewport i to a camera view. */
  setView(viewport: number, v: ViewMode): void {
    const c = this.cams[viewport];
    if (!c || c.view === v) return;
    c.view = v;
    c.ready = false;
    this.applyLayers(c);
  }

  viewOf(viewport: number): ViewMode { return this.cams[viewport]?.view ?? 'chase'; }

  private applyLayers(c: Cam): void {
    c.cam.layers.disableAll();
    for (const l of cameraLayers(c.viewport, c.view)) c.cam.layers.enable(l);
    c.overlay.visible = c.view === 'eyes';
    const near = c.view === 'eyes' ? 2 : 5;
    if (c.cam.near !== near) { c.cam.near = near; c.cam.updateProjectionMatrix(); }
  }

  /** First-person beak (bottom of the view) and comb tips (top edge), in the chicken's own colours. */
  private makeOverlay(r: Racer, viewport: number): THREE.Group {
    const def = chickenById(r.chicken);
    const g = new THREE.Group();
    // the beak runs forward from below the eyes: from behind it reads as a wedge pointing at the road
    const beak = new THREE.Mesh(new THREE.ConeGeometry(1, 9, 20), clayMaterial(0xf0a640, { roughness: 0.55 }));
    beak.rotation.x = -Math.PI / 2 + 0.1;
    beak.scale.set(1.9, 1, 0.45);
    beak.position.set(0, -5, -13);
    g.add(beak);
    // just the tips of the comb, peeking down from the top edge
    const combMat = clayMaterial(def.colors.comb, { roughness: 0.6 });
    for (let i = -1; i <= 1; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), combMat);
      m.position.set(i * 1.5, 7.4 - Math.abs(i) * 0.3, -10);
      m.scale.set(0.8, 1.2, 0.6);
      g.add(m);
    }
    // wing tips gripping the wheel at the bottom corners
    const wingMat = clayMaterial(def.colors.body, { roughness: 0.7, fam: 'feather' });
    for (const side of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.SphereGeometry(2.4, 20, 14), wingMat);
      w.position.set(side * 8.5, -6.8, -11);
      w.scale.set(1, 0.55, 1.6);
      w.rotation.set(0.3, side * 0.5, side * 0.35);
      g.add(w);
    }
    g.traverse((o) => o.layers.set(overlayLayer(viewport)));
    g.visible = false;
    return g;
  }

  /** Camera for viewport i (exposed for HUD projection / tests). */
  camera(i: number): THREE.PerspectiveCamera { return this.cams[i].cam; }

  private addProps(): void {
    const byKind = new Map<PropKind, THREE.Matrix4[]>();
    for (const p of this.sim.def.props) {
      const m = new THREE.Matrix4();
      m.compose(new THREE.Vector3(p.x, p.y ?? 0, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.rot ?? 0), new THREE.Vector3(...propScale(p.kind, p.scale ?? 1)));
      if (!byKind.has(p.kind)) byKind.set(p.kind, []);
      byKind.get(p.kind)!.push(m);
    }
    const mat = vertexClay().clone();
    mat.side = THREE.DoubleSide;
    for (const [kind, list] of byKind) {
      const im = new THREE.InstancedMesh(propGeo(kind), mat, list.length);
      list.forEach((m, i) => im.setMatrixAt(i, m));
      im.castShadow = BIG_SHADOW.has(kind);
      im.receiveShadow = true;
      im.computeBoundingSphere();
      this.scene.add(im);
    }
  }

  private addClouds(): void {
    const P: THREE.BufferGeometry[] = [];
    const path = this.sim.path;
    const c = path.pointAt(0);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2, r = 9000 + (i % 3) * 2500;
      const x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, y = 3200 + (i % 4) * 500;
      for (let k = 0; k < 4; k++) P.push(part(sphere(500 + k * 120, 10, 8), 0xffffff, { p: [x + k * 450 - 700, y + (k % 2) * 200, z], s: [1, 0.6, 0.8] }, 80));
    }
    const m = new THREE.Mesh(merge(P), clayMaterial(-1, { roughness: 1 }));
    this.scene.add(m);
  }

  private makeKart(r: Racer): KartView {
    const def = chickenById(r.chicken);
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);
    const cart = makeCart(def.cart, def.colors.cart, def.colors.accent);
    const chicken = makeChicken(def);
    chicken.group.position.set(0, cart.seatY, -2);
    body.add(cart.group, chicken.group);
    const hand = new THREE.Mesh(critterGeo('hand'), vertexClay());
    hand.visible = false;
    hand.castShadow = true;
    root.add(hand);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(22, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    this.scene.add(shadow);
    this.scene.add(root);
    return { root, body, cart, chicken, hand, shadow, susp: new Suspension(), wasAir: false, lastVy: 0, dustT: 0, lookT: 0, driftYaw: 0 };
  }

  resize(w: number, h: number): void {
    this.w = w; this.h = h;
    this.renderer.setSize(w, h, false);
    const vh = this.cams.length === 2 ? h / 2 : h;
    for (const c of this.cams) {
      c.cam.aspect = w / Math.max(1, vh); c.cam.updateProjectionMatrix();
      if (!c.post) c.post = new PostFx(this.renderer, this.scene, c.cam, this.quality, w, vh);
      else c.post.setSize(w, vh);
    }
  }

  setLookBack(viewport: number, on: boolean): void { if (this.cams[viewport]) this.cams[viewport].lookBack = on; }

  /** Turn race events into effects. */
  handleEvents(): void {
    const race = this.sim.race;
    for (const e of race.events) {
      const r = race.racers[e.racer];
      if (!r) continue;
      const p = r.kart.pos;
      switch (e.type) {
        case 'hit': case 'beeHit': case 'henPeck': case 'bump': this.fx.burst('feather', p, e.type === 'bump' ? 4 : 12); break;
        case 'eggCrack': this.fx.burst('yolk', p, 10, 80, 120); this.fx.burst('feather', p, 6); break;
        case 'worm': this.fx.burst('spark', p, 6, 60, 120); break;
        case 'boost': this.fx.burst('dust', p, 10, 60, 40, 2); break;
        case 'slip': this.fx.burst('muck', p, 12, 90, 140); break;
        case 'land': this.fx.burst('dust', p, 8, 80, 30, 2); break;
        case 'itemGot': this.fx.burst('spark', p, 8, 70, 160); break;
        case 'farmHit': this.fx.burst('feather', p, 8); this.fx.burst('dust', p, 8, 90, 50, 2); break;
        case 'splash': this.fx.burst('muck', p, 14, 110, 150); break;
      }
      const kick = SHAKE[e.type];
      if (kick) for (const c of this.cams) {
        if (c.racer !== e.racer) continue;
        if (c.view === 'eyes') c.shake.kick(kick);
        else if (e.type === 'land') c.shake.kick(kick * 0.3);
      }
    }
  }

  render(dt: number): void {
    this.time += dt;
    const sim = this.sim, race = sim.race, ents = sim.entities;

    // karts
    for (const r of race.racers) {
      const kv = this.karts[r.id], k = r.kart;
      kv.root.position.set(k.pos.x, k.pos.y, k.pos.z);
      kv.root.rotation.y = k.heading;
      const tg = sim.path.tangentAt(r.t);
      const pitch = k.airborne ? -k.vy * 0.0006 : -Math.atan(tg.y) * Math.cos(k.heading - Math.atan2(tg.x, tg.z));
      // springs: dip, squat, lean and bounce (looks only)
      const landing = kv.wasAir && !k.airborne ? Math.min(0, kv.lastVy) : 0;
      kv.susp.step(k.lonAcc, k.latAcc, landing, dt);
      kv.wasAir = k.airborne; kv.lastVy = k.vy;
      // drifting: the back steps out, nose points into the turn
      kv.driftYaw += (-k.driftDir * 0.28 - kv.driftYaw) * (1 - Math.exp(-10 * dt));
      kv.body.rotation.set(pitch + kv.susp.pitch, kv.driftYaw, kv.susp.roll);
      if (k.driftDir !== 0 && !k.airborne && r.respawnTimer <= 0) {
        kv.dustT += dt;
        const fx = Math.sin(k.heading), fz = Math.cos(k.heading);
        while (kv.dustT > 0.035) {
          kv.dustT -= 0.035;
          for (const side of [-1, 1]) this.fx.burst(`drift${k.driftLevel}` as const, { x: k.pos.x - fx * 14 - fz * 12 * side, y: k.pos.y - 13, z: k.pos.z - fz * 14 + fx * 12 * side }, 1, 30, 30, 1.3);
        }
      } else kv.dustT = 0;
      // look-back turns the chicken's head
      const lb = this.cams.some((c) => c.racer === r.id && c.lookBack);
      kv.lookT += ((lb ? 1 : 0) - kv.lookT) * (1 - Math.exp(-20 * dt));
      for (const w of kv.cart.wheels) w.rotation.x += (k.speed * dt) / kv.cart.wheelRadius;
      let pose: Parameters<ChickenRig['setPose']>[0] = 'drive';
      if (k.spinTimer > 0 || k.stunTimer > 0 || k.slipTimer > 0) pose = 'hit';
      else if (k.boostTimer > 0) pose = 'boost';
      if (r.finished) pose = race.positionOf(r.id) <= 3 ? 'cheer' : 'sad';
      kv.chicken.setPose(pose, this.time + r.id * 0.37);
      kv.chicken.head.rotation.y = kv.lookT * Math.PI * 0.95;
      // the farmer's hand lifts karts back onto the road
      if (r.respawnTimer > 0) {
        const u = 1 - r.respawnTimer / 1.2;
        kv.body.position.y = Math.sin(u * Math.PI) * 120;
        kv.hand.visible = true;
        kv.hand.position.set(0, kv.body.position.y + 70, -10);
      } else { kv.body.position.y = kv.susp.heave; kv.hand.visible = false; }
      const ground = sim.path.project(k.pos, r.t).groundY;
      kv.shadow.position.set(k.pos.x, ground + 1.2, k.pos.z);
      (kv.shadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0.05, 0.28 - (k.pos.y - ground) * 0.002);
    }

    // critters
    const frame12 = Math.floor(this.time * 12) / 12;
    for (const w of ents.worms) {
      const m = this.worms.get(w.id)!;
      m.visible = w.alive;
      m.position.set(w.pos.x, w.pos.y, w.pos.z);
      m.rotation.y = Math.sin(frame12 * 2 + w.id) * 0.8;
      m.scale.set(1, 1 + Math.sin(frame12 * 9 + w.id) * 0.15, 1 - Math.sin(frame12 * 9 + w.id) * 0.1);
    }
    ents.beetles.forEach((b, i) => { const m = this.beetles[i]; m.position.set(b.pos.x, b.pos.y, b.pos.z); m.rotation.y = b.heading; m.position.y += Math.abs(Math.sin(frame12 * 14)) * 1.5; });
    ents.hoppers.forEach((g, i) => { const m = this.hoppers[i]; m.position.set(g.pos.x, g.pos.y, g.pos.z); if (g.airborne) m.rotation.y = Math.atan2(g.vel.x, g.vel.z); m.rotation.x = g.airborne ? -0.4 : 0; });
    for (const e of ents.eggs) {
      const m = this.eggs.get(e.id)!;
      if (e.cracked && m.geometry !== critterGeo('eggCracked')) m.geometry = critterGeo('eggCracked');
    }
    for (const b of ents.boxes) {
      const m = this.boxes.get(b.id)!;
      m.visible = b.respawn <= 0;
      m.rotation.y = this.time * 1.5 + b.id;
      m.position.y = b.pos.y + 6 + Math.sin(this.time * 3 + b.id) * 4;
    }
    // hens
    const seen = new Set<number>();
    for (const h of ents.hens) {
      seen.add(h.id);
      let rig = this.hens.get(h.id);
      if (!rig) { rig = makeHen(); rig.group.scale.setScalar(1.3); this.hens.set(h.id, rig); this.scene.add(rig.group); }
      rig.group.position.set(h.pos.x, h.pos.y + 24, h.pos.z);
      rig.group.rotation.y = h.heading;
      rig.setPose('run', this.time + h.id);
    }
    for (const [id, rig] of this.hens) if (!seen.has(id)) { this.scene.remove(rig.group); this.hens.delete(id); }
    // projectiles
    const live = new Set<number>();
    for (const p of sim.items.projectiles) {
      live.add(p.id);
      let m = this.shots.get(p.id);
      if (!m) { m = new THREE.Mesh(critterGeo(p.kind === 'bee' ? 'bee' : 'muck'), vertexClay()); m.castShadow = true; this.shots.set(p.id, m); this.scene.add(m); }
      m.position.set(p.pos.x, p.pos.y + (p.kind === 'bee' ? Math.sin(frame12 * 20) * 3 : 0), p.pos.z);
      if (p.kind === 'bee') m.rotation.y = Math.atan2(p.vel.x, p.vel.z);
    }
    for (const [id, m] of this.shots) if (!live.has(id)) { this.scene.remove(m); this.shots.delete(id); }

    this.handleEvents();
    this.fx.update(dt);
    this.farmView?.update(dt);
    const rain = sim.farm?.raining ?? 0;

    // cameras & viewports
    this.renderer.setScissorTest(true);
    this.renderer.clear();
    const n = this.cams.length;
    this.cams.forEach((c, i) => {
      this.updateCam(c, dt);
      const vh = n === 2 ? Math.floor(this.h / 2) : this.h;
      const y = n === 2 && i === 0 ? this.h - vh : 0;
      this.renderer.setViewport(0, y, this.w, vh);
      this.renderer.setScissor(0, y, this.w, vh);
      const k = race.racers[c.racer].kart;
      const [ox, oy, oz] = this.light.off;
      this.sun.position.set(k.pos.x + ox, k.pos.y + oy, k.pos.z + oz);
      this.sun.target.position.set(k.pos.x, k.pos.y, k.pos.z);
      // dim inside the barn, grey under the rain
      const inside = this.farmView?.insideBarn(c.cam.position) ?? 0;
      this.sun.intensity = this.light.power * (1 - 0.55 * rain);
      this.hemi.intensity = this.light.hemi * (1 - 0.5 * inside) * (1 - 0.2 * rain);
      this.scene.environmentIntensity = 0.9 * (1 - 0.6 * inside) * (1 - 0.3 * rain);
      (this.scene.fog as THREE.Fog).color.copy(this.fogBase).lerp(GREY, 0.5 * rain);
      (this.scene.fog as THREE.Fog).near = 5000 - 3000 * rain;
      this.farmView?.beforeRender(c.cam, i === 0 ? dt : 0);
      this.skyDome.position.copy(c.cam.position);
      if (c.post) { c.post.setFocus(c.cam.position.distanceTo(new THREE.Vector3(k.pos.x, k.pos.y + 20, k.pos.z))); c.post.render(dt, this.time); }
      else this.renderer.render(this.scene, c.cam);
    });
    this.renderer.setScissorTest(false);
  }

  private updateCam(c: Cam, dt: number): void {
    const r = this.sim.race.racers[c.racer], k = r.kart;
    // follow travel direction, not the spinning nose
    let target = k.heading;
    if (k.spinTimer > 0 || Math.hypot(k.vel.x, k.vel.z) < 30) target = c.ready ? c.heading : k.heading;
    else if (k.speed < -30) target = k.heading;
    let d = target - c.heading;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    c.heading = c.ready ? c.heading + d * (1 - Math.exp(-5 * dt)) : target;
    const eyes = c.view === 'eyes';
    let headY = 40;
    if (eyes) {
      // the camera sits in the chicken's head, wherever the springs and bounces put it
      this.karts[c.racer].chicken.head.getWorldPosition(TMP);
      headY = TMP.y - k.pos.y + 3;
    }
    const pose = cameraPose(c.view, { x: k.pos.x, y: k.pos.y, z: k.pos.z, heading: eyes ? k.heading : c.heading }, c.lookBack, headY);
    const want = new THREE.Vector3(pose.pos.x, pose.pos.y, pose.pos.z);
    if (!eyes) {
      const ground = this.sim.path.project({ x: want.x, y: want.y, z: want.z }, r.t).groundY;
      want.y = Math.max(want.y, ground + 12);
    }
    const look = new THREE.Vector3(pose.look.x, pose.look.y, pose.look.z);
    if (!c.ready || c.lookBack) { c.pos.copy(want); c.look.copy(look); c.ready = true; }
    else if (eyes) { c.pos.copy(want); c.look.lerp(look, 1 - Math.exp(-30 * dt)); }
    else { c.pos.lerp(want, 1 - Math.exp(-10 * dt)); c.look.lerp(look, 1 - Math.exp(-14 * dt)); }
    const fov = (k.boostTimer > 0 ? 72 : 62) + (eyes ? 6 : 0);
    if (Math.abs(c.cam.fov - fov) > 0.1) { c.cam.fov += (fov - c.cam.fov) * (1 - Math.exp(-6 * dt)); c.cam.updateProjectionMatrix(); }
    if (!eyes) this.farmView?.clampCamera(c.pos, k.pos);
    c.cam.position.copy(c.pos);
    c.cam.lookAt(c.look);
    const sh = c.shake.step(dt);
    if (sh.x || sh.y || sh.roll) { c.cam.translateX(sh.x * (eyes ? 0.5 : 1)); c.cam.translateY(sh.y * (eyes ? 0.5 : 1)); c.cam.rotateZ(sh.roll); }
  }

  dispose(): void {
    for (const c of this.cams) c.post?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
