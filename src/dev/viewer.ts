import * as THREE from 'three';
import { CHICKENS } from '../data/chickens';
import { vertexClay } from '../render/clay';
import { makeCart } from '../render/models/carts';
import { makeChicken, makeHen } from '../render/models/chicken';
import { critterGeo, type CritterKind } from '../render/models/critters';
import { ALL_PROPS, propGeo } from '../render/models/props';
import { skyEnvironment } from '../render/post';
import { ensureFam } from '../render/clay';

/** `?view=models` (chickens, critters) or `?view=props`: a turntable line-up of every model. */
export function startViewer(root: HTMLElement, which: string): void {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  root.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf6e7c8);
  scene.environment = skyEnvironment(renderer, 0x9fd0f0, 0x7a9a50);
  scene.add(new THREE.HemisphereLight(0xfff4e0, 0x6a5a40, 0.5));
  const sun = new THREE.DirectionalLight(0xfff0d0, 2.4);
  sun.position.set(300, 800, 600);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -2000, right: 2000, top: 2000, bottom: -2000, far: 5000 });
  scene.add(sun);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20000, 20000), new THREE.MeshStandardMaterial({ color: 0xe8d4ae }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const spin: THREE.Object3D[] = [];
  const cam = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 1, 50000);
  const rigs: ReturnType<typeof makeChicken>[] = [];
  if (which === 'props') {
    ALL_PROPS.forEach((k, i) => {
      const m = new THREE.Mesh(propGeo(k), vertexClay()); m.castShadow = true;
      const g = new THREE.Group(); g.add(m);
      const s = ['barn', 'silo', 'tree', 'coop', 'tractor', 'mudPuddle', 'pigpenFence'].includes(k) ? 0.25 : 1;
      g.scale.setScalar(s);
      g.position.set((i % 9) * 450 - 1800, 0, Math.floor(i / 9) * 600 - 900);
      scene.add(g); spin.push(g);
    });
    cam.position.set(0, 2400, 3800); cam.lookAt(0, 0, 0);
  } else {
    CHICKENS.forEach((c, i) => {
      const g = new THREE.Group();
      const cart = makeCart(c.cart, c.colors.cart, c.colors.accent);
      const ch = makeChicken(c);
      ch.group.position.set(0, cart.seatY, -2);
      g.add(cart.group, ch.group);
      g.position.set(i * 70 - 175, 0, 0);
      scene.add(g); spin.push(g); rigs.push(ch);
    });
    const hen = makeHen(); hen.group.position.set(-175, 24, 110); scene.add(hen.group); spin.push(hen.group); rigs.push(hen);
    (['worm', 'goldenWorm', 'beetle', 'grasshopper', 'egg', 'eggCracked', 'bee', 'muck', 'seedBox', 'hand'] as CritterKind[]).forEach((k, i) => {
      const m = new THREE.Mesh(critterGeo(k), vertexClay()); m.castShadow = true;
      m.position.set(-110 + i * 45, k === 'bee' ? 25 : 0, 110); if (k === 'hand') { m.scale.setScalar(0.5); m.position.y = 30; }
      scene.add(m); spin.push(m);
    });
    cam.position.set(0, 160, 420); cam.lookAt(0, 20, 40);
    // ?focus=N: close-up of chicken N (6 = the hen, 7+ = critters)
    const f = new URLSearchParams(location.search).get('focus');
    if (f !== null) {
      const o = spin[+f];
      const p = o.position;
      cam.position.set(p.x + 25, p.y + 45, p.z + 85); cam.lookAt(p.x, p.y + 22, p.z);
    }
  }
  ensureFam(scene);
  let t = 0;
  const tick = () => {
    t += 1 / 60;
    for (const o of spin) o.rotation.y = 0.5 + Math.sin(t * 0.5) * 0.6;
    ensureFam(scene);
    rigs.forEach((r, i) => r.setPose((['drive', 'boost', 'hit', 'cheer', 'sad', 'drive', 'run'] as const)[i], t));
    renderer.render(scene, cam);
    requestAnimationFrame(tick);
  };
  tick();
}
