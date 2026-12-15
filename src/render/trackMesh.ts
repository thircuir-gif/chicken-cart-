import * as THREE from 'three';
import type { Surface, TrackDef } from '../sim/trackDef';
import type { TrackPath } from '../sim/trackPath';
import { clayMaterial, vertexClay } from './clay';
import { merge, part, rbox, cyl, sphere } from './geo';
import { fbm3, seeded } from './noise';

const ROAD: Record<TrackDef['id'], number> = { garden: 0xc79a69, barnyard: 0xae8457, coop: 0xc6a274 };
const SURF: Record<Surface, number> = { road: 0, mud: 0x6b4a2a, water: 0x72b9dc, straw: 0xe2c463, grass: 0x6fa84a };
const KERB: Record<TrackDef['id'], [number, number]> = { garden: [0xc8683c, 0xe8d6b5], barnyard: [0x8a5a2e, 0xb08050], coop: [0xe2c463, 0xc9a24a] };

function colorAt(base: number, x: number, z: number, amt = 0.07): THREE.Color {
  const c = new THREE.Color(base);
  const n = fbm3(x * 0.004, 0, z * 0.004, 5, 2) * amt;
  c.offsetHSL(0, 0, n);
  return c;
}

/** Make sure a flat-ish strip's triangles face upwards. */
function faceUp(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const idx = g.index!, pos = g.attributes.position as THREE.BufferAttribute;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  let up = 0;
  for (let i = 0; i < idx.count; i += 3) {
    a.fromBufferAttribute(pos, idx.getX(i)); b.fromBufferAttribute(pos, idx.getX(i + 1)); c.fromBufferAttribute(pos, idx.getX(i + 2));
    up += Math.sign(b.sub(a).cross(c.sub(a)).y);
  }
  if (up < 0) {
    const arr = idx.array as Uint16Array | Uint32Array;
    for (let i = 0; i < arr.length; i += 3) { const t = arr[i + 1]; arr[i + 1] = arr[i + 2]; arr[i + 2] = t; }
    idx.needsUpdate = true;
  }
  g.computeVertexNormals();
  return g;
}

/** Road ribbon following the centreline, with surface colours; optional extra offset for the kerbs. */
function ribbon(path: TrackPath, def: TrackDef, from: number, to: number, y0: number, colorFn: (i: number, side: number) => THREE.Color): THREE.BufferGeometry {
  const n = path.n;
  const pos: number[] = [], col: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let k = 0; k <= n; k++) {
    const i = k % n;
    const w = path.ws[i] / 2;
    const rx = -path.tz[i], rz = path.tx[i];
    for (const side of [-1, 1]) {
      const o1 = side * (w + from), o2 = side * (w + to);
      void o1;
      const x = path.xs[i] + rx * o2, z = path.zs[i] + rz * o2;
      pos.push(x, path.ys[i] + y0, z);
      const c = colorFn(i, side);
      col.push(c.r, c.g, c.b);
      uv.push(side < 0 ? 0 : (2 * (w + to)) / 250, path.s[k] / 250);
    }
  }
  for (let k = 0; k < n; k++) { const a = k * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  void def;
  return faceUp(g);
}

/** A strip between two lateral offsets (for kerbs), raised by `h`. */
function strip(path: TrackPath, side: number, inner: number, outer: number, h: number, colors: [number, number]): THREE.BufferGeometry {
  const n = path.n;
  const pos: number[] = [], col: number[] = [], idx: number[] = [], uv: number[] = [];
  const ca = new THREE.Color(colors[0]), cb = new THREE.Color(colors[1]);
  for (let k = 0; k <= n; k++) {
    const i = k % n;
    const w = path.ws[i] / 2;
    const rx = -path.tz[i], rz = path.tx[i];
    const band = Math.floor(path.s[k] / 90) % 2 === 0 ? ca : cb;
    for (const [off, y] of [[inner, 0.5], [(inner + outer) / 2, h], [outer, 0.5]] as [number, number][]) {
      const o = side * (w + off);
      pos.push(path.xs[i] + rx * o, path.ys[i] + y, path.zs[i] + rz * o);
      col.push(band.r, band.g, band.b);
      uv.push(off / 50, path.s[k] / 50);
    }
  }
  for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) {
    const a = k * 3 + j, b = a + 1, c = a + 3, d = a + 4;
    if (side > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return faceUp(g);
}

export function buildTrackMesh(def: TrackDef, path: TrackPath): THREE.Group {
  const group = new THREE.Group();
  const mat = vertexClay();
  const base = ROAD[def.id];

  // road surface with zones coloured in
  const road = ribbon(path, def, 0, 0, 0.6, (i) => {
    const t = path.s[i] / path.length;
    const s = path.surfaceAt(t);
    // barn floors: planks on the ramp and loft
    if (def.id === 'barnyard' && path.ys[i] > 4 && path.hasWall(t)) return colorAt(0xc89b62, path.xs[i], path.zs[i], 0.05);
    return colorAt(s === 'road' ? base : SURF[s], path.xs[i], path.zs[i]);
  });
  const roadMesh = new THREE.Mesh(road, clayMaterial(-1, { repeat: 1, bumpScale: 0.6, fam: 'soil' }));
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // kerbs both sides (skipped inside the hen house, whose walls are the edge)
  const kerbs = [strip(path, -1, -2, 26, 7, KERB[def.id]), strip(path, 1, -2, 26, 7, KERB[def.id])];
  const kerbMesh = new THREE.Mesh(merge(kerbs.map((g) => g.toNonIndexed())), clayMaterial(-1, { fam: 'paint' }));
  kerbMesh.receiveShadow = true;
  group.add(kerbMesh);

  // start line: chequered stripe across the road
  {
    const P: THREE.BufferGeometry[] = [];
    const c = path.pointAt(0), tg = path.tangentAt(0), w = path.widthAt(0);
    const h = Math.atan2(tg.x, tg.z);
    const cells = 12, cw = w / cells;
    for (let i = 0; i < cells; i++) for (let j = 0; j < 2; j++) {
      const lat = -w / 2 + cw * (i + 0.5);
      const fwd = (j - 0.5) * cw;
      P.push(part(rbox(cw, 1.2, cw, 0.4), (i + j) % 2 ? 0x222222 : 0xf4f0e6, { p: [c.x - tg.z * lat + tg.x * fwd, c.y + 1, c.z + tg.x * lat + tg.z * fwd], r: [0, h, 0] }));
    }
    group.add(new THREE.Mesh(merge(P), mat));
  }

  // shortcut ribbons (mud)
  for (const sc of def.shortcuts) {
    const P: THREE.BufferGeometry[] = [];
    for (let i = 0; i < sc.path.length - 1; i++) {
      const a = sc.path[i], b = sc.path[i + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const n = Math.ceil(len / 120);
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n;
        P.push(part(sphere(sc.width * 0.6, 10, 6), k % 2 ? 0x6b4a2a : 0x5e4024, { p: [a.x + (b.x - a.x) * u, 0.3, a.z + (b.z - a.z) * u], s: [1, 0.01, 0.6], r: [0, Math.atan2(b.x - a.x, b.z - a.z), 0] }));
      }
    }
    group.add(new THREE.Mesh(merge(P), mat));
  }

  // raised road: slab sides, pillars or brackets, and railings where there are walls
  {
    const P: THREE.BufferGeometry[] = [];
    const silo = def.props.find((p) => p.kind === 'silo');
    for (let i = 0; i < path.n; i += 1) {
      const y = path.ys[i];
      if (y < 4) continue;
      const t = path.s[i] / path.length;
      if (def.embank && !path.hasWall(t)) continue; // sits on a bank, not on stilts
      const w = path.ws[i] / 2, rx = -path.tz[i], rz = path.tx[i], h = Math.atan2(path.tx[i], path.tz[i]);
      // slab underside
      const pitch = -Math.atan(path.ty[i]);
      if (i % 2 === 0) P.push(part(rbox(path.ws[i] + 40, 14, 110, 5), def.id === 'barnyard' ? 0x8a6a44 : 0x9a8b78, { p: [path.xs[i], y - 8, path.zs[i]], r: [pitch, h, 0] }, 1));
      if (i % 7 === 0) {
        if (silo && Math.hypot(path.xs[i] - silo.x, path.zs[i] - silo.z) < 1000) {
          const dx = silo.x - path.xs[i], dz = silo.z - path.zs[i], d = Math.hypot(dx, dz);
          const len = d - 380;
          P.push(part(rbox(16, 16, len, 4), 0x6b7b85, { p: [path.xs[i] + (dx / d) * len / 2, y - 18, path.zs[i] + (dz / d) * len / 2], r: [0, Math.atan2(dx, dz), 0] }, 1));
        } else {
          P.push(part(cyl(14, 18, y, 10), 0x8a7a66, { p: [path.xs[i], y / 2 - 8, path.zs[i]] }, 1.5));
        }
      }
      if (path.hasWall(t) && i % 2 === 0) for (const side of [-1, 1]) {
        const o = side * (w + 14);
        P.push(part(rbox(8, 40, 8, 2), def.id === 'barnyard' ? 0x7a5230 : 0x6b7b85, { p: [path.xs[i] + rx * o, y + 20, path.zs[i] + rz * o] }));
        P.push(part(rbox(5, 6, 120, 2), def.id === 'barnyard' ? 0x8a5a2e : 0xd63a2a, { p: [path.xs[i] + rx * o, y + 38, path.zs[i] + rz * o], r: [pitch, h, 0] }));
      }
    }
    if (P.length) { const m = new THREE.Mesh(merge(P), mat); m.castShadow = true; m.receiveShadow = true; group.add(m); }
  }

  // ground: big clay field with colour patches
  {
    let minx = Infinity, maxx = -Infinity, minz = Infinity, maxz = -Infinity;
    for (let i = 0; i < path.n; i++) { minx = Math.min(minx, path.xs[i]); maxx = Math.max(maxx, path.xs[i]); minz = Math.min(minz, path.zs[i]); maxz = Math.max(maxz, path.zs[i]); }
    const pad = 9000;
    const W = maxx - minx + pad * 2, D = maxz - minz + pad * 2;
    const g = new THREE.PlaneGeometry(W, D, 220, 220);
    g.rotateX(-Math.PI / 2);
    g.translate((minx + maxx) / 2, -1, (minz + maxz) / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const gc = new THREE.Color(def.ground), dark = new THREE.Color(def.ground).offsetHSL(0.02, 0, -0.08), earth = new THREE.Color(0x9b7a50);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const pr = path.project({ x, y: 0, z });
      const far = Math.abs(pr.lateral) - pr.width / 2;
      if (far > 900) pos.setY(i, -1 + Math.max(0, fbm3(x * 0.0006, 0, z * 0.0006, 9, 3)) * Math.min(1, (far - 900) / 3000) * 900);
      // hilly tracks: the field rises to meet the road (a touch below it so the road sits on top)
      if (def.embank) {
        if (pr.onRoad) pos.setY(i, pr.groundY - 7); // also where the road dips a touch below zero
        else if (pr.groundY > 0) pos.setY(i, Math.max(pos.getY(i), pr.groundY - 2));
        else pos.setY(i, Math.min(pos.getY(i), pr.groundY - 2));
      }
      const n = fbm3(x * 0.0012, 1, z * 0.0012, 4, 3);
      const c = gc.clone().lerp(dark, Math.max(0, n * 1.6));
      if (def.id === 'garden' && fbm3(x * 0.0009, 3, z * 0.0009, 2, 2) > 0.25 && far > 150) c.lerp(earth, 0.7);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    const uvs = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uvs.count; i++) uvs.setXY(i, uvs.getX(i) * W / 400, uvs.getY(i) * D / 400);
    const ground = new THREE.Mesh(g, clayMaterial(-1, { bumpScale: 0.5, fam: 'leaf' }));
    ground.receiveShadow = true;
    group.add(ground);
  }

  // dressing near the road edges: grass tufts, clover, daisies and pebbles (instanced)
  {
    const rnd = seeded(def.id.length * 11);
    const blade = (h: number, lean: number, yaw: number, c: number, x: number, z: number) => {
      const g = new THREE.ConeGeometry(1.6, h, 4, 3);
      g.translate(0, h / 2, 0);
      const pos = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / h; pos.setX(i, pos.getX(i) * (1.6 - y) + y * y * lean); pos.setZ(i, pos.getZ(i) * 0.35); }
      g.computeVertexNormals();
      return part(g, c, { p: [x, 0, z], r: [0, yaw, 0], f: 'veg' });
    };
    const greens = [0x6aaa3f, 0x5c9a35, 0x7cbc4a, 0x4f8a2e, 0x8cc456];
    const tuft = merge(Array.from({ length: 7 }, (_, k) => blade(14 + (k % 4) * 6, (k % 2 ? 1 : -1) * (4 + (k % 3) * 3), k * 0.57, greens[k % 5], Math.cos(k * 2.4) * (2 + k % 3), Math.sin(k * 2.4) * (2 + k % 3))));
    const clover = merge([
      ...[0, 1, 2].map((k) => part(sphere(2.6, 5, 3), 0x5f9f3a, { p: [Math.cos(k * 2.1) * 2.6, 1.4, Math.sin(k * 2.1) * 2.6], s: [1, 0.2, 1], f: 'veg' })),
      ...[0, 1, 2].map((k) => part(sphere(2.4, 5, 3), 0x6aa843, { p: [9 + Math.cos(k * 2.1 + 1) * 2.4, 1.2, 4 + Math.sin(k * 2.1 + 1) * 2.4], s: [1, 0.2, 1], f: 'veg' })),
    ]);
    const daisy = merge([
      part(cyl(0.35, 0.45, 12, 6), 0x5f9f3a, { p: [0, 6, 0], f: 'veg' }),
      ...Array.from({ length: 10 }, (_, k) => part(rbox(1.6, 0.5, 4.4, 0.25, 1), 0xfbf7ee, { p: [Math.cos(k * 0.628) * 2.6, 12.2, Math.sin(k * 0.628) * 2.6], r: [0, -k * 0.628 + Math.PI / 2, 0], f: 'egg' })),
      part(sphere(1.4, 12, 8), 0xf2c21c, { p: [0, 12.6, 0], s: [1, 0.6, 1], f: 'veg' }),
      part(sphere(3, 10, 6), 0x5f9f3a, { p: [3, 1, 2], s: [1, 0.2, 0.5], f: 'veg' }),
    ]);
    const pebble = merge([part(sphere(3, 6, 4), 0xa8a196, { p: [0, 0.8, 0], s: [1.3, 0.6, 1], f: 'stone' }, 0.6), part(sphere(2, 5, 3), 0x8c857a, { p: [5, 0.5, 2], s: [1, 0.6, 1.2], f: 'stone' }, 0.4)]);
    const scatter = (geo: THREE.BufferGeometry, perCm: number, near: number, far: number, smin: number, smax: number, onRoadOk = false) => {
      const count = Math.floor(path.length * perCm);
      const inst = new THREE.InstancedMesh(geo, mat, count);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3();
      let used = 0;
      for (let k = 0; k < count; k++) {
        const t = rnd();
        const c = path.pointAt(t), tg = path.tangentAt(t), w = path.widthAt(t) / 2;
        if (c.y > 4 && !def.embank) continue;
        const side = rnd() < 0.5 ? -1 : 1;
        const lat = onRoadOk ? (rnd() - 0.5) * 2 * (w - 20) : side * (w + near + Math.pow(rnd(), 1.6) * (far - near));
        p.set(c.x - tg.z * lat, 0, c.z + tg.x * lat);
        const pr = path.project({ x: p.x, y: c.y, z: p.z }, t);
        if (!onRoadOk && (pr.onRoad || Math.abs(pr.lateral) < pr.width / 2 + near - 5)) continue;
        if (def.embank && path.hasWall(pr.t)) continue;
        p.y = pr.groundY;
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6.28);
        sc.setScalar(smin + rnd() * (smax - smin));
        m.compose(p, q, sc);
        inst.setMatrixAt(used++, m);
      }
      inst.count = used;
      inst.receiveShadow = true;
      group.add(inst);
    };
    scatter(tuft, 1 / 12, 30, 900, 0.8, 2.2);
    scatter(clover, 1 / 30, 30, 500, 0.8, 1.5);
    scatter(daisy, 1 / 45, 35, 600, 0.8, 1.4);
    scatter(pebble, 1 / 40, 28, 300, 0.6, 1.6);
    scatter(pebble, 1 / 60, 0, 0, 0.4, 0.9, true);
  }
  return group;
}
