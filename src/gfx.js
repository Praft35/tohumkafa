// "Shader paketi": ortam gölgesi, hacimsel ışık, su/buz/lav, yansıma, yumuşak gölge, toz zerreleri
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { uniforms, rand, TOUCH } from './util.js';
import { WL } from './planet.js';

// Gölge kenarları: 5 yerine 12 örnek, daha geniş ve yumuşak
if (!TOUCH) { const C = THREE.ShaderChunk, a = C.shadowmap_pars_fragment, i = a.indexOf('shadow = ('), j = a.indexOf(') * 0.2;', i);
  if (i > 0 && j > 0) C.shadowmap_pars_fragment = a.slice(0, i) + 'shadow = 0.; for ( int k = 0; k < 12; k ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( k, 12, phi ) * radius, shadowCoord.z ) ); shadow /= 12.;' + a.slice(j + 8); }

export const QUALITY = [
  { name: 'Düşük', ao: 0, vol: 0, ssr: 0, msaa: 2, shadow: TOUCH ? 1024 : 2048, rad: 2 },
  { name: 'Orta', ao: 8, vol: 12, ssr: 14, msaa: 4, shadow: 2048, rad: 2.6 },
  { name: 'Yüksek', ao: 14, vol: 26, ssr: 26, msaa: 4, shadow: 4096, rad: 5 },
];
const LIQ = { // 1 su, 2 buz, 3 lav
  cayir: [1, '#1c2a1e', '#b8bca0', '#ffd8a0'], mantar: [1, '#141e18', '#98a890', '#c8d0b8'], buz: [2, '#4a6a80', '#d0dce4', '#ffffff'], kor: [3, '#200400', '#ffffff', '#ff7a2c'], ay: [1, '#10161e', '#8a94a8', '#a8b4d0'],
};
const VS = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const HEAD = `varying vec2 u; uniform sampler2D tDepth; uniform mat4 uPI, uCW, uP; uniform vec3 uCam, uSun, uSunC, uFogC; uniform float uR, uTime, uFogD;
  vec3 vpos(vec2 q){ vec4 p = uPI * vec4(vec3(q, texture2D(tDepth, q).r) * 2. - 1., 1.); return p.xyz / p.w; }
  float b2(vec2 a){ a = floor(a); return fract(a.x * .5 + a.y * a.y * .75); }
  float b4(vec2 a){ return b2(a * .5) * .25 + b2(a); }`;

export class Gfx {
  constructor(renderer, scene, cam, sun, sky) {
    Object.assign(this, { renderer, scene, cam, sun, sky, q: 2 });
    const T = () => ({ type: THREE.HalfFloatType, depthBuffer: false });
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.h1 = new THREE.WebGLRenderTarget(2, 2, T()); this.h2 = new THREE.WebGLRenderTarget(2, 2, T());
    // Gökyüzünün küçük küp kopyası: su yansıması ve parlak yüzeyler buradan beslenir
    this.cube = new THREE.WebGLCubeRenderTarget(96, { type: THREE.HalfFloatType, generateMipmaps: false }); this.cubeCam = new THREE.CubeCamera(1, 1000, this.cube);
    this.skyScene = new THREE.Scene(); this.skyScene.add(new THREE.Mesh(sky.sky.geometry, sky.sky.material)); this.pm = new THREE.PMREMGenerator(renderer); this.cubeT = 0;
    const s = (this.s = {
      tDepth: { value: this.rt.depthTexture }, tScene: { value: this.rt.texture }, tHalf: { value: null }, tGun: { value: null }, tEnv: { value: this.cube.texture }, tShadow: { value: null }, uSM: { value: sun.shadow.matrix },
      uPI: { value: cam.projectionMatrixInverse }, uP: { value: cam.projectionMatrix }, uCW: { value: cam.matrixWorld }, uVM: { value: cam.matrixWorldInverse }, uCam: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3() }, uSunC: { value: new THREE.Color() }, uFogC: { value: scene.fog.color }, uFogD: { value: 0 },
      uR: uniforms.uR, uTime: uniforms.uTime, uTx: { value: new THREE.Vector2() }, uSunUV: { value: new THREE.Vector3() }, uDeep: { value: new THREE.Color() }, uTint: { value: new THREE.Color() }, uLiq: { value: 1 }, uFeet: { value: new THREE.Vector3() }, uWade: { value: 0 }, uAir: { value: 1 }, uLite: { value: 0 }, uGun: { value: 0 },
    });
    const mat = (fs, defs) => new THREE.ShaderMaterial({ uniforms: s, vertexShader: VS, fragmentShader: fs, defines: defs, depthTest: false, depthWrite: false, toneMapped: false });
    this.half = mat(`${HEAD}
      uniform sampler2DShadow tShadow; uniform mat4 uSM; uniform vec2 uTx; uniform vec3 uSunUV; uniform float uAir;
      void main(){
        float z = texture2D(tDepth, u).r; vec3 P = vpos(u); bool sky = z > .99999; float jit = b4(gl_FragCoord.xy) , ao = 1.;
        #if AO > 0
        if (!sky && -P.z < 70.) {
          vec2 e = uTx * .5; vec3 a = vpos(u + vec2(e.x, 0.)) - P, b = P - vpos(u - vec2(e.x, 0.)), c = vpos(u + vec2(0., e.y)) - P, d = P - vpos(u - vec2(0., e.y));
          vec3 N = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d));
          float rad = 1.1, occ = 0., px = clamp(rad * uP[1][1] * .5 / -P.z, .004, .22); vec2 asp = vec2(uP[0][0] / uP[1][1], 1.);
          for (int i = 0; i < AO; i++) { float k = (float(i) + .5 + jit * .5) / float(AO), t = (float(i) * 2.399 + jit * 6.283); vec3 v = vpos(u + vec2(cos(t), sin(t)) * asp * px * k) - P; float vv = dot(v, v); occ += max(0., dot(v, N) - .02 - .004 * -P.z) / (vv + .06) * smoothstep(rad * rad * 1.6, 0., vv); }
          ao = mix(1. - clamp(occ * 1.15 / float(AO) , 0., .85), 1., smoothstep(45., 70., -P.z));
        }
        #endif
        vec3 wd = normalize((uCW * vec4(P, 0.)).xyz); float s = max(dot(wd, uSun), 0.), len = min(sky ? 60. : length(P), 60.), acc = 0., amb = 0.;
        #if VOL > 0
        float dt = len / float(VOL);
        for (int i = 0; i < VOL; i++) {
          vec3 x = uCam + wd * (float(i) + jit) * dt; float h = max(length(x) - uR, 0.), dn = exp(-h / 6.) * dt; vec4 c = uSM * vec4(x, 1.); c.xyz /= c.w;
          float lit = all(greaterThan(c.xy, vec2(0.))) && all(lessThan(c.xy, vec2(1.))) && c.z < 1. ? texture(tShadow, vec3(c.xy, c.z - .0012)) : 1.;
          float al = dot(x, uSun); if (al < 0.) lit *= smoothstep(uR * .985, uR * 1.02, length(x - uSun * al)); acc += lit * dn; amb += dn;
        }
        // Güneşin önünü kesen her şeyin etrafından süzülen huzmeler
        float sh = 0.; if (uSunUV.z > 0.) { vec2 dl = (uSunUV.xy - u) / 14., q = u + dl * jit; for (int i = 0; i < 14; i++) { q += dl; sh += step(.99999, texture2D(tDepth, clamp(q, 0., 1.)).r); } sh = sh / 14. * pow(s, 14.); }
        #else
        amb = len * .4; acc = amb; float sh = 0.;
        #endif
        vec3 v = (uSunC * acc * (.0005 + .006 * pow(s, 6.)) + uFogC * amb * .003 + uSunC * sh * .05) * uAir;
        gl_FragColor = vec4(v, ao);
      }`, { AO: 14, VOL: 26 });
    this.blur = mat(`${HEAD} uniform sampler2D tHalf; uniform vec2 uTx;
      void main(){ float z = vpos(u).z, w = 0.; vec4 a = vec4(0.);
        for (int x = 0; x < 4; x++) for (int y = 0; y < 4; y++) { vec2 q = u + (vec2(x, y) - 1.5) * uTx; float k = 1. / (.05 + abs(vpos(q).z - z) / (.02 * -z + .02)); a += texture2D(tHalf, q) * k; w += k; }
        gl_FragColor = a / w; }`);
    this.compose = new THREE.ShaderMaterial({ uniforms: s, defines: { SSR: 26 }, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: `varying vec2 u; varying float vFl; uniform sampler2D tDepth; uniform vec3 uSunUV;
        void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); vFl = 0.;
          if (uSunUV.z > 0.) { for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) { vec2 q = uSunUV.xy + vec2(x, y) * .012; if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) vFl += step(.99999, texture2D(tDepth, q).r) / 9.; } } }`,
      fragmentShader: `${HEAD} varying float vFl;
        uniform sampler2D tScene, tHalf, tGun; uniform samplerCube tEnv; uniform mat4 uVM; uniform vec2 uTx; uniform vec3 uSunUV, uDeep, uTint, uFeet; uniform float uLiq, uWade, uAir, uLite, uGun;
        float h1(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float no(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y), mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z); }
        vec4 halfTap(float z){ vec2 g = floor(u / uTx - .5) * uTx + uTx * .5; vec4 a = vec4(0.); float w = 0.; vec2 f = fract(u / uTx - .5);
          for (int x = 0; x < 2; x++) for (int y = 0; y < 2; y++) { vec2 q = g + vec2(x, y) * uTx; float k = (x == 0 ? 1. - f.x : f.x) * (y == 0 ? 1. - f.y : f.y) + .02; k /= .03 + abs(vpos(q).z - z) / (-z * .03 + .02); a += texture2D(tHalf, q) * k; w += k; } return a / w; }
        vec3 wave(vec3 p, float t){ vec3 g = vec3(0.); vec3 k = vec3(.8,.3,.52); float f = 1.3, a = 1.; p += .35 * sin(p.yzx * .7 + t * .3);
          for (int i = 0; i < 6; i++) { g += k * cos(dot(k, p) * f + t * (1.1 + f * .25)) * a; k = normalize(vec3(k.z * 1.1 - k.y, k.x + k.z * .3, k.y - k.x * .9)); f *= 1.62; a *= .74; } return g; }
        vec4 trace(vec3 o, vec3 d){
          #if SSR > 0
          float t = .15, st = .22; for (int i = 0; i < SSR; i++) { t += st; vec3 q = o + d * t; if (q.z > -.1) break; vec4 c = uP * vec4(q, 1.); vec2 s = c.xy / c.w * .5 + .5; if (s.x < 0. || s.x > 1. || s.y < 0. || s.y > 1.) break;
            float dz = vpos(s).z - q.z; if (dz > 0. && dz < st * 1.6 + .4) { for (int j = 0; j < 4; j++) { st *= .5; t += dz > 0. ? -st : st; q = o + d * t; c = uP * vec4(q, 1.); s = c.xy / c.w * .5 + .5; dz = vpos(s).z - q.z; } vec2 e = smoothstep(0., .12, s) * smoothstep(1., .88, s); return vec4(texture2D(tScene, s).rgb, e.x * e.y); } st *= 1.2; }
          #endif
          return vec4(0.); }
        void main(){
          float z = texture2D(tDepth, u).r; vec3 P = vpos(u); bool sky = z > .99999; float dist = sky ? 1e5 : length(P); vec3 wd = normalize((uCW * vec4(P, 0.)).xyz);
          vec4 hf = halfTap(P.z); vec3 col = texture2D(tScene, u).rgb; float ao = sky ? 1. : hf.a;
          // Işıyan yerleri karartma, gölgeyi mora çal
          col *= mix(vec3(ao * ao * .3 + ao * .66), vec3(1.), max(ao, smoothstep(1.2, 3., max(col.r, max(col.g, col.b)))));
          float Rw = uR * (1. + ${WL.toFixed(5)}), b = dot(uCam, wd), D = b * b - dot(uCam, uCam) + Rw * Rw, tw = D > 0. ? -b - sqrt(D) : -1.;
          if (tw > 0. && tw < dist && dist - tw < 40.) {
            vec3 W = uCam + wd * tw, N0 = W / Rw; float dep = (dist - tw) * max(dot(-wd, N0), .12), far = exp(-tw * .035), t = uTime; vec3 o;
            float edge = smoothstep(0., .05, dep);
            if (uLiq > 2.5) { vec3 p = W * .55; float n = no(p + vec3(0., t * .12, 0.)) * .6 + no(p * 2.3 - t * .15) * .4, c = abs(n - .5) * 2.; float hot = smoothstep(.2, 0., c) + smoothstep(.12, .0, dep) * .6; o = mix(vec3(.05, .012, .01) * (.6 + no(W * 3.)), vec3(1.5, .27, .03), clamp(hot, 0., 1.)) + vec3(1.1, .6, .12) * pow(clamp(hot, 0., 1.), 4.); edge = smoothstep(0., .03, dep); }
            else {
              vec3 g = wave(W * (uLiq > 1.5 ? .5 : 1.), t); vec3 fd = W - uFeet; float fr = length(fd); g += fd / (fr + .1) * cos(fr * 7. - t * 11.) * exp(-fr * .9) * uWade * 5.; g -= N0 * dot(g, N0);
              float amp = (uLiq > 1.5 ? .006 : .035) * (.25 + .75 * far); vec3 N = normalize(N0 + g * amp), Nv = (uVM * vec4(N - N0, 0.)).xyz;
              vec2 u2 = clamp(u + Nv.xy * min(dep, .6) * .55 / (1. + tw * .08), .001, .999); if (length(vpos(u2)) < tw) u2 = u; vec3 base = texture2D(tScene, u2).rgb * mix(.7, 1., ao) * uTint;
              float ca = pow(1. - abs(no(W * 2.2 + vec3(t * .5)) - no(W * 2.7 - vec3(t * .4, 0., 0.))), 9.); base *= 1. + ca * .55 * far;
              o = mix(uDeep * (.1 + uSunC * .13), base, exp(-dep * 5.5));
              vec3 R = reflect(wd, N); float up = dot(R, N0); if (up < .03) R = normalize(R + N0 * (.03 - up) * 2.); vec3 env = min(textureCube(tEnv, R).rgb, vec3(4.)); vec4 ss = trace((uVM * vec4(W, 1.)).xyz, normalize((uVM * vec4(R, 0.)).xyz)); env = mix(env, ss.rgb, ss.a);
              float F = .06 + .94 * pow(1. - max(dot(-wd, N), 0.), 4.); o = mix(o, env, clamp(F * (uLiq > 1.5 ? 1.25 : 1.), 0., 1.));
              if (uLiq > 1.5) { float cr = abs(no(W * .9) - .5) + abs(no(W * 2.1 + 5.) - .5) * .5; o += vec3(.5, .75, .9) * smoothstep(.045, 0., cr) * .55; o = mix(o, vec3(.55, .72, .85), smoothstep(.55, .8, no(W * .7 + 9.)) * .35); }
              else { float f = smoothstep(.09, .01, dep + (no(W * 3. + t * .4) - .5) * .1 + sin(t * 1.3 + no(W * .5) * 9.) * .03); o = mix(o, vec3(.12, .12, .11) + uSunC * .12, f * .3 * far); }
              o += uSunC * pow(max(dot(R, uSun), 0.), 420.) * 7.;
            }
            float fg = 1. - exp(-uFogD * uFogD * tw * tw); o = mix(o, uFogC, fg); col = mix(col, o, edge);
          }
          col += hf.rgb;
          // Mercek parlaması
          if (vFl > 0.) { vec2 A = vec2(uP[1][1] / uP[0][0], 1.), c = (u - .5) * A, s = (uSunUV.xy - .5) * A; float k = vFl * uAir * smoothstep(1.1, .2, length(s)); vec3 f = vec3(0.);
            f += vec3(1., .6, .35) * smoothstep(.09, .0, length(c + s * .45)) * .03; f += vec3(1., .75, .5) * exp(-length(c - s) * 4.5) * .2; col += f * k * uSunC * .28; }
          vec4 g = texture2D(tGun, u) * uGun; gl_FragColor = vec4(col * (1. - clamp(g.a, 0., 1.)) + g.rgb, 1.);
        }` });
    this.fsq = new FullScreenQuad(this.half); this.motes(scene);
  }
  // Işıkta süzülen toz, polen, kar ve kor
  motes(scene) {
    const n = 420, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from({ length: n * 3 }, () => rand()), 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(Float32Array.from({ length: n }, () => rand()), 1));
    this.mu = { uCam: this.s.uCam, uTime: uniforms.uTime, uR: uniforms.uR, uCol: { value: new THREE.Color() }, uH: { value: 720 }, uFall: { value: 0 }, uOn: { value: 1 } };
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.mu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: `attribute float k; uniform vec3 uCam; uniform float uTime, uR, uH, uFall, uOn; varying float a;
        void main(){ vec3 up = normalize(uCam); float B = 26.; vec3 w = position * B + vec3(sin(uTime * .3 + k * 40.), cos(uTime * .23 + k * 70.), sin(uTime * .27 + k * 90.)) * 1.2 - up * uTime * uFall * (.6 + k); vec3 p = mod(w - uCam, B) - B * .5 + uCam;
          float h = length(p) - uR; vec4 v = viewMatrix * vec4(p, 1.); a = smoothstep(.1, .8, h) * smoothstep(13., 8., -v.z) * smoothstep(.6, 2., -v.z) * (.45 + .55 * sin(uTime * (1. + k * 2.) + k * 50.)) * uOn; gl_PointSize = uH * (.018 + .03 * k * k) / max(-v.z, .5); gl_Position = projectionMatrix * v; }`,
      fragmentShader: 'varying float a; uniform vec3 uCol; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(uCol * smoothstep(1., 0., d) * max(a, 0.) * .5, 1.); }' }));
    m.frustumCulled = false; scene.add(m);
  }
  world(id, ground) { const [l, d, t, m] = LIQ[id] || LIQ.cayir, s = this.s; s.uLiq.value = l; s.uDeep.value.set(d); s.uTint.value.set(t); this.mu.uCol.value.set(m); this.mu.uFall.value = l === 2 ? 1.3 : l === 3 ? -1.1 : 0.15; this.envDirty = true; }
  quality(q) {
    this.q = q; this.onQ?.(q); const Q = QUALITY[q], sh = this.sun.shadow; this.half.defines = { AO: Q.ao, VOL: Q.vol }; this.half.needsUpdate = true; this.compose.defines = { SSR: Q.ssr }; this.compose.needsUpdate = true;
    if (sh.mapSize.x !== Q.shadow) { sh.mapSize.set(Q.shadow, Q.shadow); sh.map?.dispose(); sh.map = null; } sh.radius = Q.rad; if (this.rt.samples !== Q.msaa) { this.rt.dispose(); this.rt.samples = Q.msaa; } this.sky.u.uCloud.value = q ? 1 : 0.5;
  }
  size(w, h) { this.rt.setSize(w, h); const a = Math.ceil(w / 2), b = Math.ceil(h / 2); this.h1.setSize(a, b); this.h2.setSize(a, b); this.s.uTx.value.set(1 / a, 1 / b); this.mu.uH.value = h; }
  refreshEnv(gunScene) { // her dünya değişiminde bir kez
    this.cubeCam.update(this.renderer, this.skyScene); const old = this.env; this.env = this.pm.fromCubemap(this.cube.texture); this.scene.environment = gunScene.environment = this.env.texture; old?.dispose(); this.envDirty = false;
  }
  render(gunScene) {
    const r = this.renderer, s = this.s, c = this.cam; c.updateMatrixWorld(); s.uCam.value.setFromMatrixPosition(c.matrixWorld);
    if (this.envDirty) this.refreshEnv(gunScene); else if (--this.cubeT < 0) { this.cubeT = 20; this.cubeCam.update(r, this.skyScene); }
    s.uFogD.value = this.scene.fog.density; const v = s.uSunUV.value.copy(s.uSun.value).transformDirection(c.matrixWorldInverse); const front = v.z < -0.05; v.applyMatrix4(c.projectionMatrix); v.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, front ? 1 : 0);
    r.setRenderTarget(this.rt); r.setClearColor(0, 1); r.clear(); r.render(this.scene, c); s.tShadow.value = this.sun.shadow.map?.depthTexture || null;
    this.fsq.material = this.half; r.setRenderTarget(this.h1); this.fsq.render(r); s.tHalf.value = this.h1.texture; this.fsq.material = this.blur; r.setRenderTarget(this.h2); this.fsq.render(r); s.tHalf.value = this.h2.texture; r.setRenderTarget(null);
  }
}
