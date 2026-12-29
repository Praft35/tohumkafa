import * as THREE from 'three';
import { rand, randDir, tangent, uniforms, pick } from './util.js';

const Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);
const q = new THREE.Quaternion(), m = new THREE.Matrix4(), s = new THREE.Vector3(), v = new THREE.Vector3(), up = new THREE.Vector3(), c = new THREE.Color();
export const PETALS = ['#c8702a', '#a8482a', '#d8a03a', '#8a7a34', '#b88a4a'];
// Yumuşak ışık lekesi ve namlu alevi: çokgen top yerine sönümlü doku
const canvasTex = (n, fn) => { const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), d = x.createImageData(n, n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * 2 - 1, v = (j + 0.5) / n * 2 - 1, k = Math.max(0, Math.min(1, fn(u, v))) * 255, o = (j * n + i) * 4; d.data[o] = d.data[o + 1] = d.data[o + 2] = 255; d.data[o + 3] = k; } x.putImageData(d, 0, 0); return new THREE.CanvasTexture(c); };
export const glowTex = () => canvasTex(128, (u, v) => { const r = Math.hypot(u, v); return Math.max(0, 1 - r) ** 2.4; });
export const flareTex = () => canvasTex(256, (u, v) => { const r = Math.hypot(u, v), a = Math.atan2(v, u), s = Math.abs(Math.sin(a * 2.5 + 0.4)) ** 7 * 0.55 + Math.abs(Math.sin(a * 5.5 + 2)) ** 12 * 0.35; return Math.max(0, 1 - r / (0.3 + s)) ** 1.5 * Math.max(0, 1 - r) + Math.max(0, 1 - r * 2.6) ** 1.2; });

const shardMat = () => { const m = new THREE.MeshStandardMaterial({ roughness: 0.75, flatShading: true }); // 1'den parlak renk = kıvılcım, gerisi ışık alan parça
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', 'float hi = max(vColor.r, max(vColor.g, vColor.b)); if (hi > 1.15) { totalEmissiveRadiance += vColor.rgb; diffuseColor.rgb *= 0.; }'); }; return m; };
export class FX {
  constructor(scene, planet) {
    this.scene = scene; this.planet = planet;
    this.N = 1400; this.i = 0;
    this.shards = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.8, 0).scale(1, 0.7, 1.2), shardMat(), this.N);
    this.shards.frustumCulled = false;
    this.shards.setColorAt(0, c.set('#fff'));
    this.p = Array.from({ length: this.N }, () => ({ life: 0, pos: new THREE.Vector3(), vel: new THREE.Vector3(), ax: randDir(), spin: rand(4, 16), size: 0, max: 1, petal: false }));
    m.makeScale(0, 0, 0); for (let i = 0; i < this.N; i++) this.shards.setMatrixAt(i, m);
    scene.add(this.shards);

    const add = (color, o = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
    this.tracers = Array.from({ length: 24 }, () => { const x = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.25, 1, 5, 1, true).rotateX(Math.PI / 2), add('#ffe6a0')); x.visible = false; scene.add(x); return { x, t: 0 }; });
    this.rings = Array.from({ length: 18 }, () => { const x = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 5, 96), add('#fff')); x.visible = false; x.frustumCulled = false; scene.add(x); return { x, t: 0, dur: 1, dir: new THREE.Vector3() }; });
    this.flashes = Array.from({ length: 12 }, () => { const x = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.gt ||= glowTex(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); x.visible = false; scene.add(x); return { x, t: 0, dur: 0.1, size: 1 }; });
    this.bolts = Array.from({ length: 14 }, () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9 * 6 * 3), 3)); const x = new THREE.Mesh(g, add('#9fd8ff')); x.visible = false; x.frustumCulled = false; scene.add(x); return { x, t: 0 }; });
    this.light = new THREE.PointLight('#ffb15a', 0, 16, 1.6); scene.add(this.light);
  }
  // Parçacık patlaması
  burst(pos, { n = 12, color = '#fff', speed = 6, size = 0.09, dir, spread = 1, life = 0.8, glow = 1, petal = false } = {}) {
    for (let k = 0; k < n; k++) {
      const i = this.i = (this.i + 1) % this.N, p = this.p[i];
      p.pos.copy(pos); randDir(p.vel).multiplyScalar(spread); if (dir) p.vel.add(dir);
      p.vel.multiplyScalar(speed * rand(0.4, 1.25));
      p.life = p.max = life * rand(0.6, 1.3); p.size = size * rand(0.5, 1.5) * (petal ? 0.42 : 1); p.petal = petal;
      this.shards.setColorAt(i, c.set(Array.isArray(color) ? pick(color) : color).multiplyScalar(glow));
    }
    this.shards.instanceColor.needsUpdate = true;
  }
  flash(pos, size, color, dur = 0.1) { const f = this.flashes.reduce((a, b) => (a.t < b.t ? a : b)); f.t = f.dur = dur; f.size = size; f.x.position.copy(pos); f.x.material.color.set(color).multiplyScalar(3.2); f.x.visible = true; }
  tracer(a, b, w = 0.022) {
    const t = this.tracers.reduce((x, y) => (x.t < y.t ? x : y)), d = v.copy(b).sub(a), L = d.length();
    t.t = 0.07; t.w = w; t.x.visible = true; t.x.position.copy(a).addScaledVector(d, 0.5); t.x.quaternion.setFromUnitVectors(Z, d.normalize()); t.x.scale.set(w, w, L);
  }
  // Yüzeyi saran halka: yay uzunluğu r0 -> r1 (metre)
  ring(dir, r1, dur, color, { r0 = 0, h = 0.3, th = 1, linear = false } = {}) {
    const r = this.rings.reduce((a, b) => (a.t < b.t ? a : b));
    Object.assign(r, { t: dur, dur, r0, r1, h, th, linear }); r.dir.copy(dir); r.x.material.color.set(color).multiplyScalar(1.3); r.x.visible = true;
    return r;
  }
  bolt(a, b, color = '#9fd8ff') {
    const L = this.bolts.reduce((x, y) => (x.t < y.t ? x : y)), arr = L.x.geometry.attributes.position.array;
    const pts = []; const len = a.distanceTo(b);
    for (let i = 0; i <= 9; i++) { const p = a.clone().lerp(b, i / 9); if (i && i < 9) p.addScaledVector(randDir(v), len * 0.06 + 0.12); pts.push(p); }
    up.copy(a).normalize().multiplyScalar(0.05); let k = 0;
    for (let i = 0; i < 9; i++) { const p = pts[i], n = pts[i + 1];
      for (const [x, sg] of [[p, 1], [p, -1], [n, 1], [n, 1], [p, -1], [n, -1]]) { arr[k++] = x.x + up.x * sg; arr[k++] = x.y + up.y * sg; arr[k++] = x.z + up.z * sg; } }
    L.x.geometry.attributes.position.needsUpdate = true; L.x.material.color.set(color).multiplyScalar(2); L.t = 0.16; L.x.visible = true;
  }
  muzzle(pos) { this.light.position.copy(pos); this.light.color.set('#ffb15a'); this.light.intensity = 13; }

  update(dt) {
    const P = this.planet;
    for (let i = 0; i < this.N; i++) {
      const p = this.p[i]; if (p.life <= 0) continue;
      p.life -= dt; up.copy(p.pos).normalize();
      p.vel.addScaledVector(up, -(p.petal ? 3.2 : 17) * dt); if (p.petal) p.vel.multiplyScalar(Math.exp(-1.8 * dt));
      p.pos.addScaledVector(p.vel, dt);
      const g = P.surf(up) + 0.06, r = p.pos.length();
      if (r < g) { p.pos.setLength(g); const vn = p.vel.dot(up); p.vel.addScaledVector(up, -vn * 1.4).multiplyScalar(0.55); }
      const k = p.life <= 0 ? 0 : p.size * Math.min(1, (p.life / p.max) * 2.5);
      q.setFromAxisAngle(p.ax, p.life * p.spin); s.set(k, p.petal ? k * 0.12 : k, k);
      this.shards.setMatrixAt(i, m.compose(p.pos, q, s));
    }
    this.shards.instanceMatrix.needsUpdate = true;
    for (const t of this.tracers) if (t.t > 0) { t.t -= dt; const k = Math.max(0, t.t / 0.07); t.x.scale.x = t.x.scale.y = t.w * k; t.x.visible = t.t > 0; }
    for (const f of this.flashes) if (f.t > 0) { f.t -= dt; const k = Math.max(0, f.t / f.dur); f.x.scale.setScalar(f.size * 2.6 * (1.25 - k * 0.6)); f.x.material.opacity = k; f.x.visible = f.t > 0; }
    for (const b of this.bolts) if (b.t > 0) { b.t -= dt; b.x.material.opacity = Math.max(0, b.t / 0.16); b.x.visible = b.t > 0; }
    for (const r of this.rings) if (r.t > 0) {
      r.t -= dt; const k = 1 - Math.max(0, r.t / r.dur), e = r.linear ? k : 1 - (1 - k) ** 3;
      const arc = r.r0 + (r.r1 - r.r0) * e, a = Math.min(3.1, arc / P.R), rad = P.surf(r.dir) + r.h, R = Math.max(0.01, Math.sin(a) * rad);
      r.x.position.copy(r.dir).multiplyScalar(Math.cos(a) * rad); r.x.quaternion.setFromUnitVectors(Z, r.dir); r.x.scale.set(R, R, 6 * r.th);
      r.x.material.opacity = r.linear ? 1 : 1 - k; r.x.visible = r.t > 0;
    }
    this.light.intensity *= Math.exp(-28 * dt);
  }
  clear() { for (const p of this.p) if (p.life > 0) p.life = 0.001; for (const r of this.rings) { r.t = 0; r.x.visible = false; } }
}

// Gökyüzü: ufka doğru ısınan hava, güneş pusu, ışığı süzen bulutlar, gece yıldızları
export function makeSky(scene) {
  const u = { uUp: { value: new THREE.Vector3(0, 1, 0) }, uSun: { value: new THREE.Vector3(1, 0, 0) }, uMix: { value: 0 }, uDip: { value: 0.3 }, uTime: uniforms.uTime, uR: uniforms.uR, uCam: { value: new THREE.Vector3(0, 42, 0) }, uCloud: { value: 1 }, uNight: { value: 0 }, uStar: { value: 0 }, uCl: { value: 0.5 }, uHor: { value: new THREE.Color('#e0b080') }, uZen: { value: new THREE.Color('#4a6a90') }, uSunC: { value: new THREE.Color('#ffc07a') } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(800, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: u,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 uUp, uSun, uHor, uZen, uSunC, uCam; uniform float uMix, uDip, uTime, uR, uCloud, uNight, uStar, uCl;
      float h(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float fbm(vec3 p){ float a = 0., w = .5; for (int i = 0; i < 6; i++) { a += w * n(p); p = p * 2.03 + 1.7; w *= .5; } return a; }
      void main(){
        vec3 r = normalize(d); float el = asin(clamp(dot(r, uUp), -1., 1.)) + uDip, s = max(dot(r, uSun), 0.), e = max(el, 0.), day = 1. - uNight;
        vec3 zen = uZen * mix(vec3(1.), vec3(.05, .07, .13), uNight), hor = uHor * mix(vec3(1.), vec3(.08, .1, .17), uNight);
        vec3 col = mix(hor, zen, 1. - exp(-e * 3.4)); col = mix(col, hor * vec3(1.35, 1.0, .72), pow(s, 3.) * exp(-e * 3.) * .8);
        col += uSunC * (pow(s, 6.) * .12 + pow(s, 40.) * .35 + pow(s, 300.) * 1.2) * (day * .9 + .1);
        float star = max(uNight, uStar); if (star > .02) { vec3 g = r * 210., id = floor(g); float st = h(id); col += smoothstep(.36, 0., length(fract(g) - .5)) * step(.993, st) * (.4 + .6 * fract(st * 913.)) * mix(vec3(.75,.85,1.), vec3(1.,.88,.7), fract(st * 77.)) * star * smoothstep(.05, .4, el) * 1.3; float mw = exp(-pow(dot(r, normalize(vec3(.4,.7,-.6))) * 3.2, 2.)); col += vec3(.05,.055,.075) * mw * fbm(r * 6.) * star * smoothstep(.0, .5, el); }
        col += uSunC * mix(vec3(14., 12., 9.), vec3(1.6, 1.8, 2.2), max(uNight, uStar)) * smoothstep(.99885, .99925, s);
        if (uCloud > .1 && el > 0.) { float b2 = dot(uCam, r), Rc = uR + 26., D = b2 * b2 - dot(uCam, uCam) + Rc * Rc;
          if (D > 0. && dot(uCam, uCam) < Rc * Rc) { vec3 q = (uCam + r * (-b2 + sqrt(D))) * .042 + vec3(uTime * .006, 0., uTime * .004); q += (vec3(n(q * 2.1), n(q * 2.1 + 9.), n(q * 2.1 + 17.)) - .5) * .5; float c1 = fbm(q), th = .66 - uCl * .3 + uMix * .05, cv = smoothstep(th, th + .2, c1) * smoothstep(.0, .22, el);
            if (cv > .003) { float c2 = fbm(q + uSun * .22), l = clamp(.5 + (c1 - c2) * 3.4, 0., 1.), thick = smoothstep(th, th + .42, c1); vec3 lit = uSunC * (.55 + .3 * uMix) + hor * .25, dk = mix(zen, hor, .5) * .42; lit = mix(lit, vec3(.05,.06,.09), max(uNight, uStar) * .9); dk *= mix(1., .35, uNight);
              vec3 cc = mix(dk, lit, l * (1. - thick * .55)); cc += uSunC * pow(s, 10.) * (1. - thick) * 1.1 * day; col = mix(col, cc, cv * .93); } } }
        col *= mix(.84, 1., uMix); col *= mix(.5, 1., smoothstep(-.16, -.0, el)); gl_FragColor = vec4(col, 1.);
      }` }));
  sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky); return { sky, u };
}
export { tangent };
