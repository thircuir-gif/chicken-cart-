import * as THREE from 'three';
import type { RaceSim } from '../sim/setup';
import type { Quality } from './post';
import { BARN_DEPTH, BARN_HALF_W, COW_AT, GOAT_AT } from '../sim/tracks/barnyard';
import { LANE_GAP } from '../sim/tracks/barnyardLayout';
import { makeCat, makeCow, makeCrow, makeDog, makeFarmer, makeGoat, makeLamp, makePig, makeTractor, type Crow, type Tractor, type Walker } from './models/farm';
import { merge, part, rbox, sphere } from './geo';
import { vertexClay } from './clay';

const CROW_FLY = 8;
const V = new THREE.Vector3();

/** Draws the farm around the race: machines, animals, the barn's lamps and sun shafts, the rain. */
export class FarmView {
  readonly group = new THREE.Group();
  private barn: { x: number; z: number; rot: number } | null = null;
  private tractor: Tractor | null = null;
  private spreader: Tractor | null = null;
  private spreaderT = 0;
  private spreaderDir = 1;
  private pig: Walker | null = null;
  private dog: Walker | null = null;
  private crows: { birds: Crow[]; offs: THREE.Vector3[] }[] = [];
  private farmer: ReturnType<typeof makeFarmer> | null = null;
  private cat: ReturnType<typeof makeCat> | null = null;
  private stalls: { head: THREE.Object3D; base: THREE.Vector3; poke: number }[] = [];
  private mud: THREE.Mesh[] = [];
  private rain: THREE.InstancedMesh | null = null;
  private rainDrops: THREE.Vector3[] = [];
  private lastTractor = new THREE.Vector3();
  private lastPig = new THREE.Vector3();
  private time = 0;

  constructor(scene: THREE.Scene, private sim: RaceSim, private quality: Quality, sunOffset: THREE.Vector3) {
    const def = sim.def, farm = sim.farm, path = sim.path;
    scene.add(this.group);
    const b = def.props.find((p) => p.kind === 'bigBarn');
    if (b) { this.barn = { x: b.x, z: b.z, rot: b.rot ?? 0 }; this.buildBarnLife(sunOffset); }
    if (!farm) return;
    const fd = farm.def;
    if (fd.tractor) { this.tractor = makeTractor(false); this.group.add(this.tractor.group); }
    if (fd.spreader) {
      this.spreader = makeTractor(true); this.group.add(this.spreader.group);
      this.spreaderT = fd.spreader.from;
    }
    if (fd.pig) { this.pig = makePig(); this.group.add(this.pig.group); }
    if (fd.dog) { this.dog = makeDog(); this.group.add(this.dog.group); }
    const perFlock = quality === 'low' ? 1 : 3;
    for (const c of farm.crows) {
      const birds: Crow[] = [], offs: THREE.Vector3[] = [];
      for (let i = 0; i < perFlock; i++) {
        const cr = makeCrow(); birds.push(cr); this.group.add(cr.group);
        offs.push(new THREE.Vector3(Math.cos(i * 2.3) * 60 * i, 0, Math.sin(i * 2.3) * 60 * i));
      }
      this.crows.push({ birds, offs });
      void c;
    }
    // the farmer stands in the farmhouse yard, the cat sits on a post by the start
    const m = def.marks ?? {};
    if (m.farmhouse !== undefined) {
      const t = (m.farmhouse + 500 / path.length) % 1;
      const c = path.pointAt(t), tg = path.tangentAt(t), lat = -(path.widthAt(t) / 2 + 380);
      this.farmer = makeFarmer();
      this.farmer.group.position.set(c.x - tg.z * lat, 0, c.z + tg.x * lat);
      this.farmer.group.rotation.y = Math.atan2(tg.z, -tg.x); // facing the road
      this.group.add(this.farmer.group);
    }
    {
      const t = 1 - 1500 / path.length;
      const c = path.pointAt(t), tg = path.tangentAt(t), lat = path.widthAt(t) / 2 + 140;
      const x = c.x - tg.z * lat, z = c.z + tg.x * lat;
      const post = new THREE.Mesh(merge([part(rbox(22, 150, 22, 5), 0x9c6b3f, { p: [0, 75, 0], f: 'wood' }, 1)]), vertexClay());
      post.position.set(x, 0, z); post.castShadow = true;
      this.cat = makeCat();
      this.cat.group.position.set(x, 150, z);
      this.cat.group.rotation.y = Math.atan2(tg.z, -tg.x) + Math.PI;
      this.group.add(post, this.cat.group);
    }
    if (fd.rain) {
      const n = quality === 'low' ? 450 : quality === 'medium' ? 1100 : 1800;
      const geo = new THREE.BoxGeometry(0.8, 46, 0.8);
      this.rain = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xcfe0ee, transparent: true, opacity: 0, depthWrite: false }), n);
      this.rain.frustumCulled = false;
      for (let i = 0; i < n; i++) this.rainDrops.push(new THREE.Vector3((Math.random() - 0.5) * 2400, Math.random() * 1400, (Math.random() - 0.5) * 2400));
      this.rain.visible = false;
      scene.add(this.rain);
    }
  }

  /** Barn local (x across, z along the lanes from the middle) to world. */
  private barnToWorld(x: number, y: number, z: number): THREE.Vector3 {
    const b = this.barn!, c = Math.cos(b.rot), s = Math.sin(b.rot);
    return new THREE.Vector3(b.x + x * c + z * s, y, b.z - x * s + z * c);
  }

  private worldToBarn(p: { x: number; y: number; z: number }): THREE.Vector3 {
    const b = this.barn!, c = Math.cos(b.rot), s = Math.sin(b.rot);
    const dx = p.x - b.x, dz = p.z - b.z;
    return new THREE.Vector3(dx * c - dz * s, p.y, dx * s + dz * c);
  }

  /** 0 outside the barn … 1 well inside (for dimming the light). */
  insideBarn(p: THREE.Vector3): number {
    if (!this.barn) return 0;
    const l = this.worldToBarn(p);
    const ex = BARN_HALF_W - Math.abs(l.x), ez = BARN_DEPTH / 2 - Math.abs(l.z);
    if (l.y > 1000) return 0;
    return Math.max(0, Math.min(1, Math.min(ex, ez) / 250));
  }

  /** Keep a chase camera inside the barn walls (and under the roof) while its kart is inside. */
  clampCamera(cam: THREE.Vector3, kart: { x: number; y: number; z: number }): void {
    if (!this.barn) return;
    const k = this.worldToBarn(kart);
    if (Math.abs(k.x) > BARN_HALF_W || Math.abs(k.z) > BARN_DEPTH / 2) return;
    const l = this.worldToBarn(cam);
    l.x = Math.max(-BARN_HALF_W + 50, Math.min(BARN_HALF_W - 50, l.x));
    // the doors are in the front wall: the camera may trail out of them, nowhere else
    l.z = Math.min(BARN_DEPTH / 2 - 50, l.z);
    l.y = Math.min(l.y, 860);
    const w = this.barnToWorld(l.x, l.y, l.z);
    cam.set(w.x, w.y, w.z);
  }

  private buildBarnLife(sunOffset: THREE.Vector3): void {
    const D = BARN_DEPTH, HW = BARN_HALF_W;
    // cow and goat at their stalls under the loft, looking out over the ground lane
    const face = this.barn!.rot - Math.PI / 2; // local -x
    for (const [mk, at] of [[makeCow, COW_AT], [makeGoat, GOAT_AT]] as const) {
      const a = mk();
      const p = this.barnToWorld(-150, 0, -D / 2 + at);
      a.group.position.copy(p);
      a.group.rotation.y = face;
      this.group.add(a.group);
      this.stalls.push({ head: a.head, base: a.head.position.clone(), poke: 0 });
    }
    // lamps over the ground lane and the loft
    const glow = this.quality !== 'low';
    const lamps: [number, number, number][] = [[-LANE_GAP, 640, -D / 2 + 500], [-LANE_GAP, 680, -D / 2 + 1300], [LANE_GAP, 760, -D / 2 + 800], [LANE_GAP, 760, -D / 2 + 2000], [0, 760, D / 2 - 500]];
    lamps.forEach(([x, y, z], i) => {
      const l = makeLamp(880 - y);
      l.group.position.copy(this.barnToWorld(x, y, z));
      this.group.add(l.group);
      if (glow && i % 2 === 0) {
        const pl = new THREE.PointLight(0xffc070, 60000, 900, 2);
        pl.position.copy(this.barnToWorld(x, y - 30, z));
        this.group.add(pl);
      }
    });
    // sun shafts through the windows on the sunny side
    if (this.quality === 'low') return;
    const c = Math.cos(this.barn!.rot), s = Math.sin(this.barn!.rot);
    const sunL = new THREE.Vector3(sunOffset.x * c - sunOffset.z * s, sunOffset.y, sunOffset.x * s + sunOffset.z * c).normalize();
    const side = Math.sign(sunL.x) || 1;
    const mat = new THREE.MeshBasicMaterial({ color: 0xffd8a0, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const L = 1300;
    for (let z = -D / 2 + 350; z < D / 2 - 100; z += 700) {
      const geo = new THREE.BoxGeometry(200, 190, L);
      geo.translate(0, 0, L / 2);
      const m = new THREE.Mesh(geo, mat);
      const from = this.barnToWorld(side * (HW - 10), 620, z);
      m.position.copy(from);
      const dirL = sunL.clone().multiplyScalar(-1);
      const dirW = new THREE.Vector3(dirL.x * c + dirL.z * s, dirL.y, -dirL.x * s + dirL.z * c);
      m.lookAt(from.clone().add(dirW));
      this.group.add(m);
    }
    // a little floating dust in the light
    const P: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 60; i++) P.push(part(sphere(1.2, 4, 3), 0xfff0c8, { p: [(Math.random() - 0.5) * HW * 1.6, 100 + Math.random() * 600, (Math.random() - 0.5) * D * 0.9] }));
    const dust = new THREE.Mesh(merge(P), new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0.6 }));
    dust.position.copy(this.barnToWorld(0, 0, 0));
    dust.rotation.y = this.barn!.rot;
    dust.name = 'barnDust';
    this.group.add(dust);
  }

  update(dt: number): void {
    this.time += dt;
    const sim = this.sim, farm = sim.farm, path = sim.path, race = sim.race;
    const t12 = Math.floor(this.time * 12) / 12; // stop-motion steps
    const karts = race.racers.map((r) => r.kart.pos);
    const nearest = (p: THREE.Vector3) => { let best = karts[0], bd = Infinity; for (const k of karts) { const d = Math.hypot(k.x - p.x, k.z - p.z); if (d < bd) { bd = d; best = k; } } return { k: best, d: bd }; };

    for (const st of this.stalls) {
      const w = st.head.getWorldPosition(V);
      const n = nearest(w);
      st.poke += ((n.d < 700 ? 1 : 0) - st.poke) * Math.min(1, 4 * dt);
      st.head.position.copy(st.base).add(new THREE.Vector3(0, Math.sin(t12 * 3) * 3 * st.poke, 40 * st.poke));
      st.head.rotation.set(0.25 * st.poke * Math.sin(t12 * 1.7), Math.sin(t12 * 0.9) * 0.3, 0);
    }
    const dust = this.group.getObjectByName('barnDust');
    if (dust) dust.position.y = Math.sin(this.time * 0.3) * 20;
    if (!farm) return;

    if (this.tractor) {
      const tr = this.tractor, p = farm.tractor.pos;
      tr.group.position.set(p.x, p.y, p.z);
      tr.group.rotation.y = farm.tractor.heading;
      const moved = Math.hypot(p.x - this.lastTractor.x, p.z - this.lastTractor.z);
      this.lastTractor.set(p.x, p.y, p.z);
      tr.wheels.forEach((w, i) => { w.rotation.x += moved / tr.radii[i]; });
      tr.body.position.y = farm.tractor.moving ? Math.abs(Math.sin(t12 * 9)) * 2 : 0;
    }
    if (this.spreader && farm.def.spreader) {
      // trundles up and down its stretch of field, beside the road
      const sp = farm.def.spreader, span = ((sp.to - sp.from + 1) % 1) || 1;
      let u = ((this.spreaderT - sp.from + 1) % 1) / span + (this.spreaderDir * 220 * dt) / (span * path.length);
      if (u > 1) { u = 1; this.spreaderDir = -1; } else if (u < 0) { u = 0; this.spreaderDir = 1; }
      this.spreaderT = (sp.from + u * span) % 1;
      const c = path.pointAt(this.spreaderT), tg = path.tangentAt(this.spreaderT), lat = -(path.widthAt(this.spreaderT) / 2 + 650);
      const x = c.x - tg.z * lat, z = c.z + tg.x * lat;
      const gy = path.project({ x, y: c.y, z }, this.spreaderT).groundY;
      const s = this.spreader;
      s.group.position.set(x, gy, z);
      s.group.rotation.y = Math.atan2(tg.x, tg.z) + (this.spreaderDir < 0 ? Math.PI : 0);
      s.wheels.forEach((w, i) => { w.rotation.x += (220 * dt) / s.radii[i]; });
    }
    if (this.pig) {
      const pg = this.pig, p = farm.pig.pos;
      const moving = Math.hypot(p.x - this.lastPig.x, p.z - this.lastPig.z) > 0.05;
      this.lastPig.set(p.x, p.y, p.z);
      pg.group.position.set(p.x, p.y, p.z);
      pg.group.rotation.y = farm.pig.heading;
      pg.legs.forEach((l, i) => { l.rotation.x = moving ? Math.sin(t12 * 10 + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * 0.5 : 0; });
      pg.head.rotation.x = moving ? 0 : Math.sin(t12 * 4) * 0.25 + 0.2; // snuffling when it stops
      if (pg.tail) pg.tail.rotation.z = Math.sin(t12 * 8) * 0.4;
    }
    if (this.dog) {
      const d = this.dog, f = farm.dog;
      d.group.position.set(f.pos.x, f.pos.y, f.pos.z);
      d.group.rotation.y = f.heading;
      const gallop = f.running ? 1 : 0.4;
      d.legs.forEach((l, i) => { l.rotation.x = Math.sin(t12 * 14 * gallop + (i < 2 ? 0 : 1.2)) * 0.7 * gallop; });
      d.group.children[0].position.y = Math.abs(Math.sin(t12 * 14 * gallop)) * 8 * gallop;
      if (d.tail) d.tail.rotation.y = Math.sin(t12 * 16) * 0.6;
      d.head.rotation.x = f.running ? -0.2 + Math.sin(t12 * 7) * 0.15 : 0;
    }
    farm.crows.forEach((c, i) => {
      const fl = this.crows[i];
      if (!fl) return;
      const age = c.fly > 0 ? CROW_FLY - c.fly : 0, up = Math.sin((Math.PI * age) / CROW_FLY);
      fl.birds.forEach((b, j) => {
        const a = age * 0.9 + j * 2.1, r = (250 + j * 80) * up;
        b.group.position.set(c.home.x + fl.offs[j].x + Math.cos(a) * r, c.home.y + 700 * up, c.home.z + fl.offs[j].z + Math.sin(a) * r);
        if (c.fly > 0) {
          b.group.rotation.y = -a;
          b.wings.forEach((w, k) => { w.rotation.z = (k ? -1 : 1) * Math.sin(t12 * 22 + j) * 0.9; });
        } else {
          b.group.rotation.y = j * 1.7;
          b.wings.forEach((w) => { w.rotation.z = 0; });
          b.group.rotation.x = Math.max(0, Math.sin(t12 * 5 + j * 2)) * 0.5; // pecking
        }
      });
    });
    if (this.farmer) {
      const fm = this.farmer, n = nearest(fm.group.position);
      const angry = n.d < 1100;
      fm.arm.rotation.z = angry ? -2.6 + Math.sin(t12 * 16) * 0.35 : -0.5 + Math.sin(this.time * 1.2) * 0.1;
      const want = Math.atan2(n.k.x - fm.group.position.x, n.k.z - fm.group.position.z) - fm.group.rotation.y;
      fm.head.rotation.y = Math.max(-1, Math.min(1, Math.atan2(Math.sin(want), Math.cos(want))));
      fm.group.position.y = angry ? Math.abs(Math.sin(t12 * 8)) * 6 : 0;
    }
    if (this.cat) {
      const ct = this.cat, n = nearest(ct.group.position);
      const want = Math.atan2(n.k.x - ct.group.position.x, n.k.z - ct.group.position.z) - ct.group.rotation.y;
      ct.head.rotation.y = Math.max(-1.3, Math.min(1.3, Math.atan2(Math.sin(want), Math.cos(want))));
      ct.tail.rotation.y = Math.sin(this.time * 2) * 0.5;
    }
    // the spreader's mud on the road
    const patches = race.patches;
    while (this.mud.length < patches.length) {
      const m = new THREE.Mesh(merge([
        part(sphere(1, 16, 8), 0x5e4024, { s: [1, 0.04, 1], f: 'soil' }, 0.05),
        ...[0, 1, 2, 3, 4, 5].map((i) => part(sphere(0.22, 10, 6), 0x4e341c, { p: [Math.cos(i * 1.1) * 0.85, 0.02, Math.sin(i * 1.1) * 0.85], s: [1, 0.3, 1], f: 'soil' })),
      ]), vertexClay());
      m.receiveShadow = true;
      this.group.add(m); this.mud.push(m);
    }
    patches.forEach((p, i) => {
      const m = this.mud[i];
      if (m.position.x !== p.x || m.position.z !== p.z) {
        const y = path.project({ x: p.x, y: 0, z: p.z }).groundY;
        m.position.set(p.x, y + 1.5, p.z); m.scale.setScalar(0.01);
      }
      const s = m.scale.x + (p.r - m.scale.x) * Math.min(1, 6 * dt);
      m.scale.set(s, s, s);
    });
  }

  /** Before drawing a viewport: rain falls around this camera (not inside the barn). */
  beforeRender(cam: THREE.Camera, dt: number): void {
    if (!this.rain || !this.sim.farm) return;
    const r = this.sim.farm.raining;
    const inside = this.insideBarn(cam.position);
    this.rain.visible = r > 0.01 && inside < 0.95;
    if (!this.rain.visible) return;
    (this.rain.material as THREE.MeshBasicMaterial).opacity = 0.45 * r * (1 - inside);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, 0, 0.05));
    const s = new THREE.Vector3(1, 1, 1);
    const c = cam.position;
    this.rainDrops.forEach((d, i) => {
      d.y -= 1600 * dt;
      if (d.y < -200) d.y += 1400;
      const x = ((d.x - c.x) % 2400 + 3600) % 2400 - 1200 + c.x, z = ((d.z - c.z) % 2400 + 3600) % 2400 - 1200 + c.z;
      m.compose(new THREE.Vector3(x, c.y - 500 + d.y, z), q, s);
      this.rain!.setMatrixAt(i, m);
    });
    this.rain.instanceMatrix.needsUpdate = true;
  }
}
