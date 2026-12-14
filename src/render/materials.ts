import * as THREE from 'three';

/** Material families. Each is drawn by the same shader with its own procedural surface detail. */
export const FAMILIES = ['clay', 'wood', 'metal', 'paint', 'rust', 'burlap', 'straw', 'rubber', 'veg', 'feather', 'egg', 'stone', 'soil', 'leaf', 'bark', 'glass'] as const;
export type Fam = (typeof FAMILIES)[number];
export const famId = (f: Fam): number => FAMILIES.indexOf(f);

const NOISE = /* glsl */ `
float ccHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ccNoise(vec3 x){
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(ccHash(i + vec3(0,0,0)), ccHash(i + vec3(1,0,0)), f.x), mix(ccHash(i + vec3(0,1,0)), ccHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(ccHash(i + vec3(0,0,1)), ccHash(i + vec3(1,0,1)), f.x), mix(ccHash(i + vec3(0,1,1)), ccHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float ccFbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * ccNoise(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
// cellular distance (for scales, spangles, cobbles)
float ccCell(vec3 p){
  vec3 i = floor(p); vec3 f = fract(p); float d = 8.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 g = vec3(float(x), float(y), float(z));
    vec3 o = vec3(ccHash(i + g), ccHash(i + g + 31.1), ccHash(i + g + 71.7));
    vec3 r = g + o - f; d = min(d, dot(r, r));
  }
  return sqrt(d);
}
vec3 ccBump(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection){
  vec3 vSigmaX = dFdx(surf_pos); vec3 vSigmaY = dFdy(surf_pos);
  vec3 R1 = cross(vSigmaY, surf_norm); vec3 R2 = cross(surf_norm, vSigmaX);
  float fDet = dot(vSigmaX, R1) * faceDirection;
  vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
  return normalize(abs(fDet) * surf_norm - vGrad);
}
`;

/** Per-family surface: tint (multiplier), height (cm), roughness, metalness. */
const SURFACE = /* glsl */ `
void ccSurface(float fam, vec3 p, vec3 n, inout vec3 col, out float h, out float rough, out float metal){
  float macro = ccFbm(p * 0.02);
  h = 0.0; rough = 0.78; metal = 0.0;
  vec3 an = abs(n);
  int f = int(fam + 0.5);
  if (f == 0) { // clay: hand-pressed lumps and faint finger smears
    h = ccFbm(p * 0.25) * 0.35 + ccNoise(p * vec3(1.6, 0.4, 1.6)) * 0.08;
    col *= 0.93 + 0.14 * macro;
    rough = 0.72 + 0.12 * ccNoise(p * 0.5);
  } else if (f == 1 || f == 14) { // wood / bark: grain elongated along the long axis
    vec3 q = an.y > 0.6 ? p * vec3(0.06, 1.0, 0.9) : p * vec3(0.9, 0.06, 0.9);
    float grain = ccFbm(q * 0.9);
    float rings = sin(grain * 24.0) * 0.5 + 0.5;
    col *= mix(0.72, 1.08, rings) * (0.9 + 0.2 * macro);
    h = rings * 0.25 + ccNoise(q * 3.0) * 0.12;
    if (f == 14) { float c = ccCell(p * vec3(0.25, 0.06, 0.25)); h = c * 1.6; col *= 0.65 + 0.5 * c; }
    rough = 0.85;
  } else if (f == 2) { // galvanised metal: spangle and light scratches
    float sp = ccCell(p * 0.35);
    col *= 0.85 + 0.25 * sp + 0.1 * macro;
    float sc = smoothstep(0.96, 1.0, ccNoise(p * vec3(4.0, 0.2, 4.0)));
    col += sc * 0.1;
    h = sp * 0.06 + sc * 0.05;
    rough = 0.32 + 0.25 * sp; metal = 0.75;
  } else if (f == 3) { // painted wood/metal: glossy with chips
    float chip = smoothstep(0.68, 0.72, ccFbm(p * 0.18));
    col = mix(col, col * 0.35 + vec3(0.12, 0.09, 0.06), chip);
    h = -chip * 0.3 + ccNoise(p * 2.0) * 0.03;
    rough = mix(0.38, 0.9, chip);
  } else if (f == 4) { // rust: blotches over metal
    float r = ccFbm(p * 0.12);
    vec3 rust = vec3(0.45, 0.2, 0.08) * (0.7 + 0.6 * ccNoise(p * 1.5));
    float m = smoothstep(0.35, 0.65, r);
    col = mix(col, rust, m);
    h = m * ccFbm(p * 1.2) * 0.5;
    rough = mix(0.45, 0.95, m); metal = mix(0.6, 0.0, m);
  } else if (f == 5) { // burlap weave
    vec3 q = p * 1.4;
    float wx = sin(q.x * 3.14159 + (an.x > 0.6 ? q.z : 0.0) * 3.14159) ;
    float wy = sin(q.y * 3.14159);
    float weave = 0.5 + 0.5 * (wx * sign(wy));
    col *= 0.8 + 0.3 * weave + 0.1 * macro;
    h = weave * 0.15 + ccNoise(p * 6.0) * 0.06;
    rough = 0.96;
  } else if (f == 6) { // straw: fibres
    float fib = ccNoise(vec3(p.x * 2.5, p.y * 0.15, p.z * 2.5)) * 0.6 + ccNoise(vec3(p.x * 0.15, p.y * 2.5, p.z * 2.5)) * 0.4;
    col *= 0.7 + 0.55 * fib + 0.1 * macro;
    h = fib * 0.5;
    rough = 0.88;
  } else if (f == 7) { // rubber: tread-ish fine bumps
    float b = ccNoise(p * 3.0);
    col *= 0.9 + 0.15 * b;
    h = b * 0.08; rough = 0.92;
  } else if (f == 8) { // glossy veg (pumpkins, cabbages): ribs and pores
    float ribs = ccNoise(p * vec3(0.2, 0.02, 0.2));
    col *= 0.85 + 0.25 * ccFbm(p * 0.08);
    h = ribs * 0.6 + ccNoise(p * 4.0) * 0.03;
    rough = 0.4;
  } else if (f == 9) { // feathers: soft barbs and a velvety sheen (the shapes come from the geometry)
    float barb = ccNoise(p * vec3(5.0, 1.2, 5.0)) * 0.6 + ccNoise(p * vec3(1.2, 5.0, 1.2)) * 0.4;
    col *= 0.9 + 0.12 * barb + 0.1 * (ccFbm(p * 0.12) - 0.5);
    h = barb * 0.1;
    rough = 0.82;
  } else if (f == 10) { // eggshell: speckles and pores
    float sp = smoothstep(0.82, 0.9, ccNoise(p * 1.2)) + smoothstep(0.9, 0.95, ccNoise(p * 3.1 + 7.0)) * 0.7;
    col = mix(col, col * vec3(0.55, 0.42, 0.32), sp * 0.6);
    h = ccNoise(p * 8.0) * 0.015;
    rough = 0.55;
  } else if (f == 11) { // stone / cobbles
    float c = ccCell(p * 0.08);
    col *= 0.75 + 0.35 * ccFbm(p * 0.3) + 0.1 * c;
    h = c * 2.0 + ccFbm(p * 1.2) * 0.4;
    rough = 0.9;
  } else if (f == 12) { // soil: crumbs, pebbles, ruts
    float cr = ccFbm(p * 0.35);
    float grit = ccNoise(p * 2.2);
    float pb = smoothstep(0.16, 0.06, ccCell(p * 0.09)) * step(0.62, ccHash(floor(p * 0.09)));
    float damp = smoothstep(0.45, 0.75, ccFbm(p * 0.006));
    col *= (0.8 + 0.34 * cr + 0.08 * grit) * (1.0 - 0.18 * damp);
    col = mix(col, col * vec3(0.92, 0.88, 0.82) + 0.05, pb * 0.6);
    h = cr * 1.0 + grit * 0.15 + pb * 0.8;
    rough = 0.93;
  } else if (f == 13) { // leaves / grass mass: small leaf lobes
    float c = ccCell(p * 0.18);
    col *= 0.72 + 0.45 * smoothstep(0.0, 0.9, c) + 0.12 * macro;
    h = (1.0 - c) * 2.5;
    rough = 0.6;
  } else if (f == 15) { // glass/water
    h = ccNoise(p * 0.3) * 0.2; rough = 0.08; metal = 0.0;
  }
}
`;

export function patchMaterial(m: THREE.MeshStandardMaterial, attrMode: boolean, baseFam: number, detail: boolean): void {
  m.defines = { ...(m.defines ?? {}), ...(attrMode ? { CC_FAM_ATTR: '' } : {}), ...(detail ? { CC_DETAIL: '' } : {}) };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.ccFam = { value: baseFam };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
#ifdef CC_FAM_ATTR
attribute float fam;
#endif
varying float vFam; varying vec3 vLp; varying vec3 vLn; uniform float ccFam;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef CC_FAM_ATTR
vFam = fam;
#else
vFam = ccFam;
#endif
vLp = position; vLn = normal;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying float vFam; varying vec3 vLp; varying vec3 vLn;
float ccH; float ccR; float ccM;
${NOISE}
${SURFACE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
#ifdef CC_DETAIL
{ vec3 c = diffuseColor.rgb; ccSurface(vFam, vLp, normalize(vLn), c, ccH, ccR, ccM); diffuseColor.rgb = c; }
#else
ccH = 0.0; ccR = 0.78; ccM = 0.0; if (vFam > 1.5 && vFam < 2.5) { ccR = 0.4; ccM = 0.7; } if (vFam > 7.5 && vFam < 8.5) ccR = 0.4;
#endif`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = ccR;`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
metalnessFactor = ccM;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
#ifdef CC_DETAIL
normal = ccBump(-vViewPosition, normal, vec2(dFdx(ccH), dFdy(ccH)), faceDirection);
#endif`);
  };
  m.customProgramCacheKey = () => `cc${attrMode ? 'a' : 'u'}${baseFam}${detail ? 'd' : ''}`;
}
