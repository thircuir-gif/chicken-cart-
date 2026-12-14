import { isTouchDevice } from '../core/touch';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export type Quality = 'high' | 'medium' | 'low';
const KEY = 'cc.quality';

export function getQuality(): Quality {
  const u = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('quality') : null;
  if (u === 'high' || u === 'medium' || u === 'low') return u;
  try { const q = localStorage.getItem(KEY); if (q === 'high' || q === 'medium' || q === 'low') return q; } catch { /* */ }
  // phones start on Low until the player picks something else
  return isTouchDevice() ? 'low' : 'high';
}
export function setQuality(q: Quality): void { try { localStorage.setItem(KEY, q); } catch { /* */ } }

/** Film look: warm grade, gentle S-curve, vignette and animated grain. Runs in linear space before output. */
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, vignette: { value: 0.32 }, grain: { value: 0.035 }, warmth: { value: 0.06 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time; uniform float vignette; uniform float grain; uniform float warmth;
    varying vec2 vUv;
    float rand(vec2 c){ return fract(sin(dot(c, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = c.rgb;
      // warm highlights, slightly cool shadows
      float l = dot(col, vec3(0.2126,0.7152,0.0722));
      col += vec3(warmth, warmth*0.45, -warmth*0.6) * smoothstep(0.15, 1.0, l);
      col += vec3(-0.01, 0.0, 0.015) * (1.0 - smoothstep(0.0, 0.3, l));
      // saturation boost like printed film stock
      col = mix(vec3(l), col, 1.1);
      // vignette
      vec2 d = vUv - 0.5;
      col *= 1.0 - vignette * smoothstep(0.25, 0.85, length(d * vec2(1.15, 1.0)));
      // grain (stop-motion films have it)
      float g = rand(vUv * 731.0 + fract(time * 12.0)) - 0.5;
      col += g * grain * (0.6 + l);
      gl_FragColor = vec4(max(col, 0.0), c.a);
    }`,
};

/** Post-processing chain for one viewport. */
export class PostFx {
  readonly composer: EffectComposer;
  private bokeh: BokehPass | null = null;
  private grade: ShaderPass;
  private gtao: GTAOPass | null = null;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, quality: Quality, w: number, h: number) {
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: quality === 'low' ? 0 : 4 });
    this.composer = new EffectComposer(renderer, rt);
    this.composer.renderToScreen = true;
    this.composer.addPass(new RenderPass(scene, camera));
    if (quality === 'high') {
      this.gtao = new GTAOPass(scene, camera, w, h);
      this.gtao.blendIntensity = 0.85;
      this.gtao.updateGtaoMaterial({ radius: 45, distanceExponent: 1.4, thickness: 30, scale: 1.0, samples: 12 });
      this.composer.addPass(this.gtao);
    }
    if (quality !== 'low') {
      this.bokeh = new BokehPass(scene, camera, { focus: 110, aperture: 0.000008, maxblur: 0.004 });
      this.composer.addPass(this.bokeh);
      this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), 0.18, 0.6, 0.92));
    }
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());
    this.setSize(w, h);
  }

  setSize(w: number, h: number): void {
    this.composer.setSize(w, h);
  }

  /** Keep the chicken sharp and the far world softly blurred, like a miniature set. */
  setFocus(distance: number): void {
    if (this.bokeh) (this.bokeh.uniforms as Record<string, { value: number }>)['focus'].value = distance;
  }

  render(dt: number, time: number): void {
    this.grade.uniforms['time'].value = time;
    this.composer.render(dt);
  }

  dispose(): void { this.composer.dispose(); }
}

/** A soft sky-and-ground environment for image-based fill light (no external HDR files). */
export function skyEnvironment(renderer: THREE.WebGLRenderer, sky: number, ground: number): THREE.Texture {
  const scene = new THREE.Scene();
  const geo = new THREE.SphereGeometry(100, 48, 24);
  const col = new Float32Array(geo.attributes.position.count * 3);
  const top = new THREE.Color(sky).multiplyScalar(1.15), horizon = new THREE.Color(0xfff1d6), bottom = new THREE.Color(ground).multiplyScalar(0.6);
  const c = new THREE.Color();
  for (let i = 0; i < geo.attributes.position.count; i++) {
    const y = geo.attributes.position.getY(i) / 100;
    if (y > 0) c.copy(horizon).lerp(top, Math.pow(y, 0.6)); else c.copy(horizon).lerp(bottom, Math.pow(-y, 0.4));
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  // a warm sun blob for a soft key reflection
  const sun = new THREE.Mesh(new THREE.SphereGeometry(12, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff0d0).multiplyScalar(6) }));
  sun.position.set(55, 70, 35);
  scene.add(sun);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(scene, 0.04).texture;
  pmrem.dispose();
  return env;
}
