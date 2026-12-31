import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';

// Dokunmatik cihaz: telefon arayüzü, hafif grafik ve küçük dokular buradan açılır. ?dokun=1 ya da ?dokun=0 ile zorlanır
export const TOUCH = (() => { const q = new URLSearchParams(location.search).get('dokun'); return q !== null ? q !== '0' : navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches; })();
export const say = (pc, tel) => (TOUCH ? tel : pc);

export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
// Aynı anahtar aynı sonucu verir: Günün Gezegeni herkese aynı kartları böyle dağıtır
export function withSeed(key, fn) {
  let h = 2166136261; for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619); const old = Math.random;
  Math.random = () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  try { return fn(); } finally { Math.random = old; }
}
export const pick = (a) => a[(Math.random() * a.length) | 0];
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// Sabit tohumlu gürültü: gezegen her açılışta aynı şekle sahip olsun
let s = 1337;
const seeded = { random: () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; } };
const simplex = new SimplexNoise(seeded);
export const noise3 = (x, y, z) => simplex.noise3d(x, y, z);

export const randDir = (out = new THREE.Vector3()) => {
  const z = rand(-1, 1), a = rand(Math.PI * 2), r = Math.sqrt(1 - z * z);
  return out.set(r * Math.cos(a), z, r * Math.sin(a));
};

// Teğet düzleme izdüşüm
export const tangent = (v, up) => v.addScaledVector(up, -v.dot(up));

// Renk + ışıma bilgisini köşelere yazan parça üreticisi
export function part(geo, color, emis = 0, { p = [0, 0, 0], r = [0, 0, 0], s: sc = [1, 1, 1] } = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),
    new THREE.Vector3(...(Array.isArray(sc) ? sc : [sc, sc, sc])));
  g.applyMatrix4(m);
  g.deleteAttribute('uv');
  const n = g.attributes.position.count, c = new THREE.Color(color);
  const col = new Float32Array(n * 3), e = new Float32Array(n).fill(emis);
  for (let i = 0; i < n; i++) c.toArray(col, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aE', new THREE.BufferAttribute(e, 1));
  return g;
}
// Noktalar boyunca incelen boru: dal, sap, sarmaşık, parmak
export function limb(pts, r0, r1, color, emis = 0, s = 7) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n = Math.max(3, pts.length * 3), g = new THREE.TubeGeometry(c, n, 1, s), P = g.attributes.position, v = new THREE.Vector3(), o = new THREE.Vector3();
  for (let i = 0; i <= n; i++) { c.getPointAt(i / n, o); const k = lerp(r0, r1, i / n); for (let j = 0; j <= s; j++) { const q = i * (s + 1) + j; v.fromBufferAttribute(P, q).sub(o).multiplyScalar(k).add(o); P.setXYZ(q, v.x, v.y, v.z); } }
  const a = new THREE.SphereGeometry(r1, s, 4), b = new THREE.SphereGeometry(r0, s, 4);
  return [part(g, color, emis), part(a, color, emis, { p: pts[pts.length - 1] }), part(b, color, emis, { p: pts[0] })];
}
// Ortası damarlı, hafif kıvrık yaprak (+z yönüne uzanır)
export function leafGeo(L = 0.3, w = 0.1, bend = 0.25) {
  const P = [], z = [0, 0.3, 0.65, 1], h = [0.12, 1, 0.8, 0.02];
  const at = (i, sd) => [sd * w * h[i], (sd ? 0.06 * L : 0) - bend * L * z[i] ** 2, z[i] * L];
  for (let i = 0; i < 3; i++) for (const sd of [-1, 1]) { const q = [at(i, 0), at(i + 1, 0), at(i + 1, sd), at(i, 0), at(i + 1, sd), at(i, sd)]; if (sd > 0) q.reverse(); P.push(...q.flat()); }
  const back = []; for (let i = 0; i < P.length; i += 9) back.push(...P.slice(i, i + 3), ...P.slice(i + 6, i + 9), ...P.slice(i + 3, i + 6)); P.push(...back);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}
export const merge = (...parts) => mergeGeometries(parts.flat());

export const uniforms = { uTime: { value: 0 }, uR: { value: 40 }, uRim: { value: new THREE.Color('#8f7bff') } };

export const FLORA_VERT = `
#include <begin_vertex>
{
  float g = max(aGrow, 0.0001);
  transformed *= g;
  mat3 im = mat3(instanceMatrix);
  vec3 t = instanceMatrix[3].xyz;
  #ifdef SWAY
    float gust = .5 + .5 * sin(dot(t, vec3(8., 11., 6.)) - uTime * 1.5), sw = SWAY * position.y * position.y * (.5 + gust * 1.6);
    transformed.x += SWAY * position.y * position.y * gust * .9;
    transformed.x += sin(uTime * 2.1 + t.x * 60. + t.z * 43.) * sw;
    transformed.z += cos(uTime * 1.7 + t.y * 57.) * sw;
  #endif
  transformed += transpose(im) * t * (uR - 1.) / dot(im[0], im[0]);
}`;

// Oyundaki neredeyse her şeyin malzemesi: köşe rengi, ışıma, kenar ışığı, vuruş parlaması
export function toyMat({ flora = false, sway = 0, flash = false, rim = 0, rough = 0.75, metal = 0, smooth = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: !smooth, roughness: rough, metalness: metal });
  if (sway) m.defines.SWAY = sway.toFixed(3);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    let v = 'attribute float aE; varying float vE;\nuniform float uTime, uR;\n';
    if (flora) v += 'attribute float aGrow; varying vec3 vUpF; varying float vRoot;\n';
    if (flash) v += 'attribute float aFlash; varying float vFlash;\n';
    sh.vertexShader = v + sh.vertexShader.replace('#include <begin_vertex>',
      (flora ? FLORA_VERT + '\nvUpF = mat3(viewMatrix) * mat3(modelMatrix) * normalize(mat3(instanceMatrix) * vec3(0., 1., 0.)); vRoot = smoothstep(-.02, .42, position.y);' : '#include <begin_vertex>') + '\nvE = aE;' + (flash ? 'vFlash = aFlash;' : ''));
    const grass = flora && sway > 0.2, leaf = flora && sway > 0;
    if (flora) sh.fragmentShader = 'varying vec3 vUpF; varying float vRoot;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\n${grass ? 'diffuseColor.rgb *= mix(.3, 1.1, vRoot);' : ''}`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\n${grass ? 'normal = normalize(mix(normal, normalize(vUpF), .8));' : ''}`)
      // Yapraktan süzülen güneş
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${leaf ? 'reflectedLight.directDiffuse += diffuseColor.rgb * directLight.color * (.04 + .26 * pow(clamp(dot(geometryViewDir, -directLight.direction), 0., 1.), 3.));' : ''}`);
    sh.fragmentShader = 'varying float vE; uniform vec3 uRim;\n' + (flash ? 'varying float vFlash;\n' : '') +
      sh.fragmentShader.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        if (vE < -.01) { metalnessFactor = .92; roughnessFactor = .3; } // eksi ışıma = metal parça`).replace('#include <emissivemap_fragment>', `
        totalEmissiveRadiance += vColor.rgb * max(vE, 0.);
        ${rim ? `float fr = pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 2.5);
        totalEmissiveRadiance += uRim * fr * ${rim.toFixed(2)};` : ''}
        ${flash ? 'totalEmissiveRadiance += vec3(1.6, 1.35, 1.1) * vFlash;' : ''}`);
  };
  m.customProgramCacheKey = () => `toy${flora}${sway}${flash}${rim}${smooth}`;
  return m;
}
export function floraDepth() {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = 'attribute float aGrow; uniform float uTime, uR;\n' + sh.vertexShader.replace('#include <begin_vertex>', FLORA_VERT);
  };
  return m;
}
