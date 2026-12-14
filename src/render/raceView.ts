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

type KartView = { root: THREE.Group; body: THREE.Group; cart: CartRig; chicken: ChickenRig; hand: THREE.Mesh; shadow: THREE.Mesh };
type Cam = { racer: number; post: PostFx | null; cam: THREE.PerspectiveCamera; pos: THREE.Vector3; look: THREE.Vector3; heading: number; ready: boolean; lookBack: boolean };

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
    this.scene.environment = skyEnvironment(this.renderer, def.sky, def.ground);
    this.scene.environmentIntensity = 0.9;
    this.scene.add(new THREE.HemisphereLight(0xfff4e0, 0x6a5a40, 0.55));
    this.sun = new THREE.DirectionalLight(0xffe6c0, 2.6);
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
    this.scene.add(this.fx.group);

    for (const r of sim.race.racers) this.karts.push(this.makeKart(r));
    this.cams = humanRacers.map((id) => ({ racer: id, post: null, cam: new THREE.PerspectiveCamera(62, 1, 3, 22000), pos: new THREE.Vector3(), look: new THREE.Vector3(), heading: 0, ready: false, lookBack: false, drift: false, view: false }));

    const ents = sim.entities;
    const mat = vertexClay();
    for (const w of ents.worms) { const m = new THREE.Mesh(critterGeo('worm'), mat); m.castShadow = true; this.worms.set(w.id, m); this.scene.add(m); }
    for (let i = 0; i < ents.beetles.length; i++) { const m = new THREE.Mesh(critterGeo('beetle'), mat); m.castShadow = true; this.beetles.push(m); this.scene.add(m); }
    for (let i = 0; i < ents.hoppers.length; i++) { const m = new THREE.Mesh(critterGeo('grasshopper'), mat); m.castShadow = true; this.hoppers.push(m); this.scene.add(m); }
    for (const e of ents.eggs) { const m = new THREE.Mesh(critterGeo('egg'), mat); m.castShadow = true; m.position.set(e.pos.x, e.pos.y, e.pos.z); m.rotation.y = e.id; this.eggs.set(e.id, m); this.scene.add(m); }
    for (const b of ents.boxes) { const m = new THREE.Mesh(critterGeo('seedBox'), mat); m.castShadow = true; m.position.set(b.pos.x, b.pos.y, b.pos.z); this.boxes.set(b.id, m); this.scene.add(m); }
    ensureFam(this.scene);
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
    return { root, body, cart, chicken, hand, shadow };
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
      kv.body.rotation.set(pitch, 0, -k.steerVis * 0.12 * Math.min(1, Math.abs(k.speed) / 500));
      for (const w of kv.cart.wheels) w.rotation.x += (k.speed * dt) / kv.cart.wheelRadius;
      let pose: Parameters<ChickenRig['setPose']>[0] = 'drive';
      if (k.spinTimer > 0 || k.stunTimer > 0 || k.slipTimer > 0) pose = 'hit';
      else if (k.boostTimer > 0) pose = 'boost';
      if (r.finished) pose = race.positionOf(r.id) <= 3 ? 'cheer' : 'sad';
      kv.chicken.setPose(pose, this.time + r.id * 0.37);
      // the farmer's hand lifts karts back onto the road
      if (r.respawnTimer > 0) {
        const u = 1 - r.respawnTimer / 1.2;
        kv.body.position.y = Math.sin(u * Math.PI) * 120;
        kv.hand.visible = true;
        kv.hand.position.set(0, kv.body.position.y + 70, -10);
      } else { kv.body.position.y = 0; kv.hand.visible = false; }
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
      this.sun.position.set(k.pos.x + 1500, k.pos.y + 3000, k.pos.z + 900);
      this.sun.target.position.set(k.pos.x, k.pos.y, k.pos.z);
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
    const dir = c.lookBack ? -1 : 1;
    const fx = Math.sin(c.heading) * dir, fz = Math.cos(c.heading) * dir;
    const want = new THREE.Vector3(k.pos.x - fx * 95, k.pos.y + 38, k.pos.z - fz * 95);
    const ground = this.sim.path.project({ x: want.x, y: want.y, z: want.z }, r.t).groundY;
    want.y = Math.max(want.y, ground + 12);
    const look = new THREE.Vector3(k.pos.x + fx * 70, k.pos.y + 20, k.pos.z + fz * 70);
    if (!c.ready || c.lookBack) { c.pos.copy(want); c.look.copy(look); c.ready = true; }
    else { c.pos.lerp(want, 1 - Math.exp(-10 * dt)); c.look.lerp(look, 1 - Math.exp(-14 * dt)); }
    const fov = k.boostTimer > 0 ? 72 : 62;
    if (Math.abs(c.cam.fov - fov) > 0.1) { c.cam.fov += (fov - c.cam.fov) * (1 - Math.exp(-6 * dt)); c.cam.updateProjectionMatrix(); }
    c.cam.position.copy(c.pos);
    c.cam.lookAt(c.look);
  }

  dispose(): void {
    for (const c of this.cams) c.post?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
