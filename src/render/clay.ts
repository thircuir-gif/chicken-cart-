import * as THREE from 'three';
import { fbm3, seeded } from './noise';
import { famId, patchMaterial, type Fam } from './materials';

let detail = true;
/** Turn procedural surface detail on or off (set before building materials). */
export function setMaterialDetail(on: boolean): void { if (on !== detail) { detail = on; mats.clear(); } }

let normalTex: THREE.Texture | null = null;

/** Procedural normal map: soft lumps plus thumbprint ridges, like hand-pressed plasticine. */
export function clayNormalMap(): THREE.Texture {
  if (normalTex) return normalTex;
  const N = 512;
  const h = new Float32Array(N * N);
  const rnd = seeded(42);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N;
    // tileable lumps: sample noise on a torus
    const a = u * Math.PI * 2, b = v * Math.PI * 2;
    h[y * N + x] = fbm3(Math.cos(a) * 1.6, Math.sin(a) * 1.6, Math.cos(b) * 1.6 + Math.sin(b) * 0.7, 3, 4) * 0.8;
  }
  // thumbprints: concentric ridges in small ellipses
  for (let k = 0; k < 26; k++) {
    const cx = rnd() * N, cy = rnd() * N, rx = 18 + rnd() * 26, ry = rx * (0.6 + rnd() * 0.3), rot = rnd() * Math.PI;
    const cs = Math.cos(rot), sn = Math.sin(rot), str = 0.18 + rnd() * 0.18;
    const R = Math.ceil(rx * 1.2);
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const lx = (dx * cs + dy * sn) / rx, ly = (-dx * sn + dy * cs) / ry;
      const d = Math.hypot(lx, ly);
      if (d > 1) continue;
      const x = ((Math.round(cx) + dx) % N + N) % N, y = ((Math.round(cy) + dy) % N + N) % N;
      h[y * N + x] += Math.sin(d * 26) * str * (1 - d) - 0.25 * str * (1 - d * d);
    }
  }
  const data = new Uint8Array(N * N * 4);
  const s = 2.2;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const l = h[y * N + ((x - 1 + N) % N)], r = h[y * N + ((x + 1) % N)];
    const d = h[((y - 1 + N) % N) * N + x], u = h[((y + 1) % N) * N + x];
    let nx = (l - r) * s, ny = (d - u) * s, nz = 1;
    const len = Math.hypot(nx, ny, nz); nx /= len; ny /= len; nz /= len;
    const i = (y * N + x) * 4;
    data[i] = (nx * 0.5 + 0.5) * 255; data[i + 1] = (ny * 0.5 + 0.5) * 255; data[i + 2] = (nz * 0.5 + 0.5) * 255; data[i + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  normalTex = tex;
  return tex;
}

const mats = new Map<string, THREE.MeshStandardMaterial>();

/** Matte clay material in one colour (or vertex colours when color = -1). */
export function clayMaterial(color: number, opts: { roughness?: number; bumpScale?: number; repeat?: number; transparent?: boolean; opacity?: number; fam?: Fam; attr?: boolean } = {}): THREE.MeshStandardMaterial {
  const key = `${color}|${opts.roughness ?? ''}|${opts.bumpScale ?? ''}|${opts.repeat ?? ''}|${opts.opacity ?? ''}|${opts.fam ?? ''}|${opts.attr ?? ''}|${detail}`;
  let m = mats.get(key);
  if (m) return m;
  let nm = clayNormalMap();
  if (opts.repeat && opts.repeat !== 1) { nm = nm.clone(); nm.repeat.set(opts.repeat, opts.repeat); nm.needsUpdate = true; }
  m = new THREE.MeshStandardMaterial({
    color: color < 0 ? 0xffffff : color,
    vertexColors: color < 0,
    roughness: opts.roughness ?? 0.78,
    metalness: 0,
    normalMap: nm,
    normalScale: new THREE.Vector2((opts.bumpScale ?? 0.7) * 0.45, (opts.bumpScale ?? 0.7) * 0.45),
    transparent: !!opts.transparent,
    opacity: opts.opacity ?? 1,
  });
  patchMaterial(m, !!opts.attr, famId(opts.fam ?? 'clay'), detail);
  mats.set(key, m);
  return m;
}

/** The shared vertex-coloured clay material used for merged models. */
export function vertexClay(): THREE.MeshStandardMaterial {
  const m = clayMaterial(-1, { attr: true });
  m.side = THREE.DoubleSide; // open shapes (tunnels, buckets, pans) show their insides
  return m;
}

/** Give every mesh drawn with a per-vertex-family material a family attribute (clay when absent). */
export function ensureFam(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.geometry) return;
    const mat = m.material as THREE.Material;
    if (!mat?.defines || !('CC_FAM_ATTR' in mat.defines)) return;
    if (!m.geometry.attributes.fam) m.geometry.setAttribute('fam', new THREE.BufferAttribute(new Float32Array(m.geometry.attributes.position.count), 1));
  });
}

/** Push vertices in or out with smooth noise so shapes look hand-squished. Deterministic per seed. */
export function clayify(geo: THREE.BufferGeometry, amount: number, seed: number, freq = 0.06): THREE.BufferGeometry {
  geo.computeBoundingBox();
  const c = new THREE.Vector3();
  geo.boundingBox!.getCenter(c);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const dir = v.clone().sub(c);
    const len = dir.length();
    if (len < 1e-6) continue;
    dir.divideScalar(len);
    const n = fbm3(v.x * freq, v.y * freq, v.z * freq, seed, 2);
    v.addScaledVector(dir, n * amount);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}
