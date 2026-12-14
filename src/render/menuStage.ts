import * as THREE from 'three';
import { CHICKENS, chickenById, type ChickenId } from '../data/chickens';
import { ensureFam, setMaterialDetail, vertexClay } from './clay';
import { merge, part, rbox, sphere, cyl } from './geo';
import { makeCart } from './models/carts';
import { makeChicken, type ChickenRig, type Pose } from './models/chicken';
import { propGeo } from './models/props';
import { PostFx, getQuality, skyEnvironment } from './post';

type Figure = { group: THREE.Group; rig: ChickenRig; pose: Pose; bob: number };

/** The 3D backdrop behind the menus: a little farm-yard stage with chickens on it. */
export class MenuStage {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(32, 1, 5, 20000);
  private post: PostFx | null = null;
  private figures: Figure[] = [];
  private cast = new THREE.Group();
  private confetti: THREE.InstancedMesh;
  private flakes: { p: THREE.Vector3; v: THREE.Vector3; r: number; s: number }[] = [];
  private time = 0;
  private raf = 0;
  private last = 0;
  private mode: 'title' | 'select' | 'podium' = 'title';
  private w = 1; private h = 1;
  private readonly quality = getQuality();

  constructor(canvas: HTMLCanvasElement) {
    setMaterialDetail(this.quality !== 'low');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.VSMShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    const s = this.scene;
    s.background = new THREE.Color(0xf3d9a8);
    s.fog = new THREE.Fog(0xf3d9a8, 900, 2600);
    s.environment = skyEnvironment(this.renderer, 0x9fd0f0, 0x8aa050);
    s.environmentIntensity = 0.85;
    s.add(new THREE.HemisphereLight(0xfff4e0, 0x6a5a40, 0.5));
    const sun = new THREE.DirectionalLight(0xffe6c0, 2.6);
    sun.position.set(220, 520, 380);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 6; sun.shadow.blurSamples = 16;
    Object.assign(sun.shadow.camera, { left: -400, right: 400, top: 400, bottom: -400, near: 10, far: 1500 });
    s.add(sun);
    // a round patch of straw-strewn yard, with a fence, hay and a sunflower behind
    const mat = vertexClay();
    const ground = new THREE.Mesh(merge([part(cyl(1600, 1600, 4, 96), 0xb7a26a, { p: [0, -2, 0], f: 'soil' }, 3), part(cyl(260, 270, 6, 64), 0xd9b24c, { p: [0, 0, 0], f: 'straw' }, 2)]), mat);
    ground.receiveShadow = true;
    s.add(ground);
    const deco: [string, number, number, number, number][] = [['hayBale', -230, -160, 0.6, 1.2], ['hayBale', -160, -230, 0.25, 1], ['fence', 40, -300, 0, 1], ['fence', 360, -300, 0, 1], ['sunflower', 230, -230, 0, 0.6], ['pumpkin', 260, -90, 0.3, 0.8], ['bucket', -260, 40, 0.5, 1], ['seedSack', 300, 60, -0.5, 0.9]];
    for (const [k, x, z, r, sc] of deco) {
      const m = new THREE.Mesh(propGeo(k as never), mat);
      m.position.set(x, 0, z); m.rotation.y = r; m.scale.setScalar(sc);
      m.castShadow = true; m.receiveShadow = true;
      s.add(m);
    }
    s.add(this.cast);
    // feather confetti for the podium
    const feather = merge([part(sphere(3, 10, 8), 0xffffff, { s: [1, 0.15, 2.4], f: 'feather' })]);
    this.confetti = new THREE.InstancedMesh(feather, mat, 160);
    this.confetti.count = 0;
    this.confetti.frustumCulled = false;
    this.confetti.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(160 * 3), 3);
    s.add(this.confetti);
    ensureFam(s);
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  resize(w: number, h: number): void {
    this.w = w; this.h = h;
    this.renderer.setSize(w, h, false);
    this.cam.aspect = w / Math.max(1, h);
    this.cam.updateProjectionMatrix();
    if (this.quality !== 'low') {
      if (!this.post) this.post = new PostFx(this.renderer, this.scene, this.cam, this.quality, w, h);
      else this.post.setSize(w, h);
    }
  }

  private clearCast(): void {
    this.cast.clear();
    this.figures = [];
    this.confetti.count = 0;
    this.flakes = [];
  }

  private figure(id: ChickenId, x: number, y: number, z: number, rot: number, pose: Pose, withCart = true): Figure {
    const def = chickenById(id);
    const g = new THREE.Group();
    const rig = makeChicken(def);
    if (withCart) {
      const cart = makeCart(def.cart, def.colors.cart, def.colors.accent);
      g.add(cart.group);
      rig.group.position.set(0, cart.seatY, -2);
    } else rig.group.position.set(0, -1.5, 0);
    g.add(rig.group);
    g.position.set(x, y, z);
    g.rotation.y = rot;
    g.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
    this.cast.add(g);
    const f = { group: g, rig, pose, bob: Math.random() * 6 };
    this.figures.push(f);
    ensureFam(g);
    return f;
  }

  /** Title: the whole flock lined up, the hero bobbing at the front. */
  showTitle(): void {
    this.mode = 'title';
    this.clearCast();
    CHICKENS.forEach((c, i) => {
      const a = -0.9 + (i / 5) * 1.8;
      this.figure(c.id, Math.sin(a) * 150, 0, -Math.cos(a) * 60 - 40, -a * 0.6, i === 0 ? 'cheer' : 'drive');
    });
    this.cam.position.set(0, 95, 330);
    this.cam.lookAt(0, 22, -20);
  }

  /** Chicken select: one chicken on the turntable. */
  showChicken(id: ChickenId): void {
    this.mode = 'select';
    this.clearCast();
    this.figure(id, 0, 0, 0, 0.6, 'drive');
    this.cam.position.set(38, 52, 150);
    this.cam.lookAt(38, 22, 0);
  }

  /** Podium: winners on wooden blocks, feathers raining down. */
  showPodium(top: ChickenId[]): void {
    this.mode = 'podium';
    this.clearCast();
    const mat = vertexClay();
    const blocks = [[0, 30], [-46, 20], [46, 12]] as const;
    const P: THREE.BufferGeometry[] = [];
    blocks.forEach(([x, h], i) => {
      P.push(part(rbox(42, h, 40, 3, 3), 0xc89b62, { p: [x, h / 2, 0], f: 'wood' }, 0.4));
      P.push(part(cyl(6, 6, 1, 40), [0xf2c84b, 0xc8ced3, 0xc98a4a][i], { p: [x, h * 0.5, 20.4], r: [Math.PI / 2, 0, 0], f: 'metal' }));
    });
    const m = new THREE.Mesh(merge(P), mat);
    m.castShadow = true; m.receiveShadow = true;
    this.cast.add(m);
    ensureFam(m);
    top.slice(0, 3).forEach((id, i) => this.figure(id, blocks[i][0], blocks[i][1], 0, 0, 'cheer', false));
    const cols = [0xffffff, 0xf2c84b, 0xd8432f, 0x9fd66e, 0x7fb6e8, 0xf0a6b4];
    for (let i = 0; i < 160; i++) {
      this.flakes.push({ p: new THREE.Vector3((Math.random() - 0.5) * 220, Math.random() * 160, (Math.random() - 0.5) * 120), v: new THREE.Vector3((Math.random() - 0.5) * 10, -18 - Math.random() * 18, 0), r: Math.random() * 6, s: 0.35 + Math.random() * 0.3 });
      this.confetti.setColorAt(i, new THREE.Color(cols[i % cols.length]));
    }
    this.confetti.count = 160;
    this.confetti.instanceColor!.needsUpdate = true;
    this.cam.position.set(0, 62, 190);
    this.cam.lookAt(0, 34, 0);
  }

  private loop(now: number): void {
    const dt = Math.min(0.1, this.last ? (now - this.last) / 1000 : 0.016);
    this.last = now;
    this.time += dt;
    for (const f of this.figures) {
      f.rig.setPose(f.pose, this.time + f.bob);
      if (this.mode === 'select') f.group.rotation.y += dt * 0.6;
      if (this.mode === 'title') f.group.position.y = Math.abs(Math.sin(this.time * 2.2 + f.bob)) * (f.pose === 'cheer' ? 8 : 2);
    }
    if (this.confetti.count) {
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
      this.flakes.forEach((fl, i) => {
        fl.p.addScaledVector(fl.v, dt);
        fl.p.x += Math.sin(this.time * 2 + i) * dt * 25;
        if (fl.p.y < 0) fl.p.y += 160;
        e.set(this.time * 2 + fl.r, fl.r, Math.sin(this.time * 3 + i));
        m.compose(fl.p, q.setFromEuler(e), new THREE.Vector3(fl.s, fl.s, fl.s));
        this.confetti.setMatrixAt(i, m);
      });
      this.confetti.instanceMatrix.needsUpdate = true;
    }
    this.renderer.setViewport(0, 0, this.w, this.h);
    if (this.post) {
      this.post.setFocus(this.cam.position.distanceTo(this.figures[0]?.group.position ?? new THREE.Vector3()));
      this.post.render(dt, this.time);
    } else this.renderer.render(this.scene, this.cam);
    this.raf = requestAnimationFrame(this.loop);
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.post?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
