// Alev: her parça kendi gürültüsüyle dalgalanan, ısısı düştükçe beyazdan kızıla, sonra ise dönen bir ateş topağı
import * as THREE from 'three';
import { rand, randDir } from './util.js';

const up = new THREE.Vector3(), r = new THREE.Vector3();
export class Flames {
  constructor(scene, gfx, planet) {
    this.planet = planet; const N = (this.N = 620), g = new THREE.BufferGeometry(), A = (n, s) => { const a = new THREE.BufferAttribute(new Float32Array(N * s), s).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.pos = A('position', 3); this.k = A('k', 4); this.i = 0; this.p = Array.from({ length: N }, () => ({ life: 0, max: 1, x: new THREE.Vector3(), v: new THREE.Vector3(), a: 0, b: 0, seed: 0, blue: 0, drag: 2, rise: 4 }));
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uH: gfx.mu.uH }, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 k; uniform float uH; varying vec4 vk; void main(){ vk = k; vec4 v = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * v; gl_PointSize = min(uH * .95, uH * k.x * projectionMatrix[1][1] * .5 / max(-v.z, .25)); }`,
      fragmentShader: `varying vec4 vk; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        void main(){ vec2 c = gl_PointCoord * 2. - 1.; float a = vk.z * 6.283 + vk.y * 1.6, s = sin(a), o = cos(a); c = mat2(o, -s, s, o) * c; float d = length(c); if (d > 1.) discard;
          vec2 q = c * 1.7 + vk.z * 91.; float f = n(q + vk.y * 1.5) * .6 + n(q * 2.3 - vk.y * 3.) * .4, t = vk.y;
          float m = smoothstep(0., .45, (1. - d) * 1.25 + (f - .5) * 1.5 - t * .75) * smoothstep(1., .62, d), hot = clamp(m * (1.25 - t * 1.15) * (.6 + f * .7), 0., 1.);
          vec3 w = mix(mix(vec3(.5, .045, .008), vec3(2.6, .5, .035), smoothstep(.15, .6, hot)), vec3(4.4, 2.1, .4), smoothstep(.62, 1., hot));
          vec3 b = mix(mix(vec3(.04, .08, .6), vec3(.12, .75, 2.6), smoothstep(.12, .5, hot)), vec3(1.3, 2.6, 4.4), smoothstep(.62, 1., hot));
          float fade = smoothstep(0., .08, t) * smoothstep(1., .6, t), al = m * fade; gl_FragColor = vec4(mix(w, b, vk.w) * al * .22 * (1. - t * .35), al * mix(.42, .6, t)); }` }));
    this.m.frustumCulled = false; this.m.renderOrder = 3; scene.add(this.m);
  }
  // a: doğuştaki, b: sönerkenki çap (metre)
  puff(x, v, { life = 0.45, a = 0.1, b = 1, spread = 0, blue = 0, drag = 1.6, rise = 4 } = {}) {
    const p = this.p[(this.i = (this.i + 1) % this.N)]; p.x.copy(x); p.v.copy(v); if (spread) p.v.addScaledVector(randDir(r), spread); p.life = p.max = life * rand(0.75, 1.2); p.a = a; p.b = b * rand(0.75, 1.25); p.seed = Math.random(); p.blue = blue; p.drag = drag; p.rise = rise;
  }
  update(dt) {
    const P = this.pos.array, K = this.k.array; let n = 0;
    for (const p of this.p) {
      if (p.life <= 0) continue; p.life -= dt; if (p.life <= 0) continue; up.copy(p.x).normalize(); p.v.multiplyScalar(Math.exp(-p.drag * dt)).addScaledVector(up, p.rise * dt); p.x.addScaledVector(p.v, dt);
      const g = this.planet.surf(up) + 0.12; if (p.x.length() < g) { p.x.setLength(g); const vn = p.v.dot(up); if (vn < 0) p.v.addScaledVector(up, -vn); }
      const t = 1 - p.life / p.max; P[n * 3] = p.x.x; P[n * 3 + 1] = p.x.y; P[n * 3 + 2] = p.x.z; K[n * 4] = p.a + (p.b - p.a) * Math.sqrt(t); K[n * 4 + 1] = t; K[n * 4 + 2] = p.seed; K[n * 4 + 3] = p.blue; n++;
    }
    this.m.geometry.setDrawRange(0, n); this.pos.needsUpdate = this.k.needsUpdate = true;
  }
  clear() { for (const p of this.p) p.life = 0; }
}