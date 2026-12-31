// Gerçek modeller: tek pakette geometri + doku. Paket html içinde base64 olarak durur, internet gerekmez.
import * as THREE from 'three';
import { uniforms, FLORA_VERT, TOUCH } from './util.js';

let H, geoBuf; const bmp = {}, texs = {}, geos = {}, mats = new Map();
export const pool = texs;

// Bağlantıdan oynanan sürüm (index.html) paketi ayrı indirir, çubuk inen bayta göre dolar
async function download(url, step) {
  const r = await fetch(url); if (!r.ok) throw new Error('Paket inmedi: ' + r.status); const all = 20.6e6, parts = []; let n = 0;
  for (const rd = r.body.getReader(); ; ) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; step(Math.min(1, n / all)); } return new Blob(parts).arrayBuffer();
}
export async function loadPack(step = () => {}) {
  const el = document.getElementById('pack'), b64 = el.textContent.trim(); el.remove();
  let buf; if (!b64) buf = await download('assets/pack.bin?PACK_VERSION', (k) => step(k * 0.8)); else try { buf = await (await fetch('data:application/octet-stream;base64,' + b64)).arrayBuffer(); } catch { buf = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer; }
  const [n, gz] = new Uint32Array(buf, 0, 2); H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n)));
  geoBuf = await new Response(new Blob([new Uint8Array(buf, 8 + n, gz)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const t0 = 8 + n + gz + ((4 - (gz % 4)) % 4), names = Object.keys(H.T); let k = 0;
  // Telefonda bütün dokular tam boy açılırsa (550 MB) sekme çöker: yarı boya iner ve dörder dörder açılır
  if (TOUCH) { const q = [...names]; await Promise.all([0, 1, 2, 3].map(async () => { for (let name; (name = q.pop()); ) { const [o, l] = H.T[name]; bmp[name] = await small(new Blob([new Uint8Array(buf, t0 + o, l)], { type: 'image/webp' }), KEEP.test(name) ? 1 : 0.5); step(b64 ? ++k / names.length : 0.8 + (0.2 * ++k) / names.length); } })); return; }
  await Promise.all(names.map(async (name) => { const [o, l] = H.T[name]; bmp[name] = await createImageBitmap(new Blob([new Uint8Array(buf, t0 + o, l)], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); step(b64 ? ++k / names.length : 0.8 + (0.2 * ++k) / names.length); }));
}
const KEEP = /^(pistol|shotgun|smg|rail|melon|bowstock|torch)\.c$/; // elde duran silahların rengi net kalsın
async function small(blob, k) {
  const O = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }; let b; try { b = await createImageBitmap(blob, O); } catch { b = await createImageBitmap(blob); } if (k === 1 || b.width <= 256) return b;
  const w = b.width * k, h = b.height * k; let s = null; try { s = await createImageBitmap(b, { ...O, resizeWidth: w, resizeHeight: h, resizeQuality: 'medium' }); } catch { /* eski Safari */ }
  if (!s || s.width !== w) { s = document.createElement('canvas'); s.width = w; s.height = h; s.getContext('2d').drawImage(b, 0, 0, w, h); } b.close(); return s;
}
export function tex(name) {
  if (texs[name]) return texs[name]; if (!bmp[name]) return null;
  const t = new THREE.Texture(bmp[name]); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = TOUCH ? 2 : 8; if (TOUCH) t.onUpdate = () => { t.onUpdate = null; bmp[name]?.close?.(); }; if (name.endsWith('.c')) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return (texs[name] = t);
}
export const info = (n) => H.G[n];
export const raw = (n) => { const e = H.G[n]; return new Float32Array(geoBuf, e.p, e.n * 3); };
// Kuantalanmış köşeleri açar. Dönen geometri kopyadır, üstünde oynanabilir
export function geo(name) {
  if (geos[name]) return geos[name].clone();
  const e = H.G[name], un = (o, c, lo, r) => { const q = new Uint16Array(geoBuf, o, e.v * c), f = new Float32Array(e.v * c); for (let i = 0; i < f.length; i++) f[i] = lo[i % c] + (q[i] / 65535) * r[i % c]; return new THREE.BufferAttribute(f, c); };
  const g = new THREE.BufferGeometry(), n8 = new Int8Array(geoBuf, e.n, e.v * 4), n = new Float32Array(e.v * 3); for (let i = 0; i < e.v; i++) for (let k = 0; k < 3; k++) n[i * 3 + k] = n8[i * 4 + k] / 127;
  g.setAttribute('position', un(e.p, 3, e.pl, e.pr)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('uv', un(e.u, 2, e.ul, e.ur)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(geoBuf, e.i, e.t).slice(), 1));
  if (e.bi !== undefined) { g.setAttribute('aBI', new THREE.BufferAttribute(new Uint8Array(geoBuf, e.bi, e.v * 4), 4)); g.setAttribute('aBW', new THREE.BufferAttribute(new Uint8Array(geoBuf, e.bw, e.v * 4), 4, true)); }
  geos[name] = g; return g.clone();
}
// Hareket: her kare için kemik başına 3 satır. Ekran kartı dokudan, oyun mantığı aynı diziden okur
export function rig(name) {
  const e = H.G[name], h = new Uint16Array(geoBuf, e.an, e.fr * e.nb * 12), f = new Float32Array(h.length); for (let i = 0; i < f.length; i++) f[i] = THREE.DataUtils.fromHalfFloat(h[i]);
  const t = new THREE.DataTexture(f, e.nb * 3, e.fr, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true;
  return { tex: t, a: f, nb: e.nb, clips: Object.fromEntries(e.clips.map((c) => [c.name, c])), rest: e.rest, head: e.head, grip: e.grip, bone: (n) => e.bones.indexOf(n),
    mat(b, f0, f1, k, out) { const A = this.a, i = (f0 * this.nb + b) * 12, j = (f1 * this.nb + b) * 12, q = (n) => A[i + n] + (A[j + n] - A[i + n]) * k; return out.set(q(0), q(1), q(2), q(3), q(4), q(5), q(6), q(7), q(8), q(9), q(10), q(11), 0, 0, 0, 1); } };
}

const SKIN = `
attribute vec4 aBI, aBW, aAn; uniform highp sampler2D tAn; uniform vec3 uSh; uniform int uArmB, uArmN; vec3 skP, skN;
mat4 bn(int b, int f){ vec4 a = texelFetch(tAn, ivec2(b * 3, f), 0), c = texelFetch(tAn, ivec2(b * 3 + 1, f), 0), d = texelFetch(tAn, ivec2(b * 3 + 2, f), 0); return mat4(a.x, c.x, d.x, 0., a.y, c.y, d.y, 0., a.z, c.z, d.z, 0., a.w, c.w, d.w, 1.); }
void skin(){ int f0 = int(aAn.x + .5), f1 = int(aAn.y + .5); mat4 m = mat4(0.); float aw = 0.;
  for (int k = 0; k < 4; k++) { float w = aBW[k]; if (w < .004) continue; int b = int(aBI[k] + .5); m += (bn(b, f0) * (1. - aAn.z) + bn(b, f1) * aAn.z) * w; if (b >= uArmB && b < uArmB + uArmN) aw += w; }
  skP = (m * vec4(position, 1.)).xyz; skN = mat3(m) * normal;
  if (aAn.w != 0. && aw > 0.) { vec3 s = ((bn(uArmB, f0) * (1. - aAn.z) + bn(uArmB, f1) * aAn.z) * vec4(uSh, 1.)).xyz; float c = cos(aAn.w * aw), q = sin(aAn.w * aw); mat3 R = mat3(1., 0., 0., 0., c, q, 0., -q, c); skP = s + R * (skP - s); skN = R * skN; } }
`;
const CLOAK = `{ float dn = smoothstep(.55, -.6, position.y), ph = instanceMatrix[3].x * 3. + instanceMatrix[3].z * 2.; transformed.x += sin(uTime * 3.1 + position.y * 5. + ph) * .13 * dn; transformed.z += (cos(uTime * 2.6 + position.y * 4. + position.x * 6. + ph) * .1 - .28 * dn) * dn; }`;
// Oyulmuş yüz: göz, burun, tırtıklı ağız. Eksi değer = delik
const FACE = `
varying vec3 vO, vRo, vTint, vGlow; uniform float uTime; float gH = 0.; vec3 gE = vec3(0.);
float tri(vec2 p, vec2 a, vec2 b, vec2 c){ vec2 e0 = b - a, e1 = c - b, e2 = a - c, v0 = p - a, v1 = p - b, v2 = p - c; vec2 q0 = v0 - e0 * clamp(dot(v0, e0) / dot(e0, e0), 0., 1.), q1 = v1 - e1 * clamp(dot(v1, e1) / dot(e1, e1), 0., 1.), q2 = v2 - e2 * clamp(dot(v2, e2) / dot(e2, e2), 0., 1.); float s = sign(e0.x * e2.y - e0.y * e2.x);
  vec2 d = min(min(vec2(dot(q0, q0), s * (v0.x * e0.y - v0.y * e0.x)), vec2(dot(q1, q1), s * (v1.x * e1.y - v1.y * e1.x))), vec2(dot(q2, q2), s * (v2.x * e2.y - v2.y * e2.x))); return -sqrt(d.x) * sign(d.y); }
float face(vec2 p){ float x = abs(p.x); p.x += .012 * sin(p.y * 31.); p.y += .012 * sin(p.x * 27.);
  float d = tri(vec2(x, p.y), vec2(.15, .03), vec2(.60, .32), vec2(.53, .0)) - .012; d = min(d, tri(vec2(x, p.y), vec2(-.05, -.15), vec2(.0, -.03), vec2(.075, -.15)));
  float yc = -.40 + .42 * x * x, h = .115 * (1. - x * x * 2.1), z = abs(fract(p.x * 4.6 + .5) - .5) * 2.; float up = p.y - yc - h + smoothstep(.55, .75, z) * .085, lo = yc - h - p.y + smoothstep(.55, .75, abs(fract(p.x * 4.6) - .5) * 2.) * .07; return min(d, max(max(up, lo), x - .64) * .8); }`;
const CARVE = `
  { vec3 q = vO / .37, rd = normalize(vO - vRo); float fd = q.z > .25 ? face(q.xy) : 1.;
    float bm = smoothstep(.02, .16, diffuseColor.r - diffuseColor.g * 1.12), lm = dot(diffuseColor.rgb, vec3(.45, .45, .1)); diffuseColor.rgb = mix(diffuseColor.rgb, vTint * lm * 3.4, bm * step(.001, vTint.r));
    diffuseColor.rgb *= mix(.45, 1., smoothstep(0., .05, fd));
    if (fd < 0.) { float s = 0., st = .026, dep = 0.; vec3 x = q; bool wall = false; for (int i = 0; i < 12; i++) { s += st; x = q + rd * s; dep = q.z - x.z; if (dep > .2) break; if (face(x.xy) > 0.) { wall = true; break; } }
      float fl = .82 + .18 * sin(uTime * 11. + vO.x * 9. + vRo.x) * sin(uTime * 7.3); gH = 1.;
      if (wall) { float k = clamp(dep / .2, 0., 1.); diffuseColor.rgb = mix(vec3(.75, .42, .12), vec3(.9, .5, .1), k); gE = vGlow * (.12 + k * k * .85) * fl; }
      else { diffuseColor.rgb = vec3(.05, .02, .01); gE = vGlow * fl * (2.1 - 1.5 * smoothstep(.0, .7, length(x.xy - vec2(0., -.12)))) * 1.25; } }
  }`;

// Taranmış dokulu malzeme. Bitki, vuruş parlaması, iskelet, oyuk kabak ve çuval pelerin seçenekleri aynı yerden çıkar
export function real(name, o = {}) {
  const key = name + JSON.stringify(o, (k, v) => (k === 'rig' ? v.id : v)); if (!o.uniq && mats.has(key)) return mats.get(key);
  const m = new THREE.MeshStandardMaterial({ map: tex(name + '.c'), normalMap: tex(name + '.n'), roughness: o.rough ?? 1, metalness: o.metal ?? (tex(name + '.r') ? 1 : 0), color: o.color || '#fff', side: o.double ? THREE.DoubleSide : THREE.FrontSide });
  const r = tex(name + '.r'); if (r) { m.roughnessMap = m.metalnessMap = m.aoMap = r; } if (o.bump) m.normalScale.setScalar(o.bump); if (o.env !== undefined) m.envMapIntensity = o.env;
  if (o.cards) { m.map = tex('cards.c'); m.normalMap = null; m.alphaMap = tex('cards.a'); m.alphaTest = 0.36; m.alphaToCoverage = true; m.side = THREE.DoubleSide; m.metalness = 0; m.roughness = 0.82; m.envMapIntensity = 0.55; }
  if (o.sway) m.defines.SWAY = o.sway.toFixed(3); const U = { uCell: { value: new THREE.Vector2() }, uTint: { value: new THREE.Color(o.tint || '#000') }, uGlow: { value: new THREE.Color(o.glow || '#ff9a3c') }, ...(o.rig ? rigU(o.rig) : {}) }; m.userData.u = U;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms, U); let v = 'uniform float uTime, uR; uniform vec2 uCell;\n', f = '';
    if (o.flora) { v += 'attribute float aGrow; varying vec3 vUpF; varying float vRoot;\n'; f += 'varying vec3 vUpF; varying float vRoot;\n'; }
    if (o.flash) { v += 'attribute float aFlash; varying float vFlash;\n'; f += 'varying float vFlash;\n'; }
    if (o.rig) v += SKIN; if (o.pump) { v += 'varying vec3 vO, vRo, vTint, vGlow;\n#ifdef USE_INSTANCING\nattribute vec3 aTint, aGlow;\n#else\nuniform vec3 uTint, uGlow;\n#endif\n'; f += FACE; } if (o.cloak) f += 'varying vec3 vO;\n', v += 'varying vec3 vO;\n';
    let b = o.flora ? FLORA_VERT + '\nvUpF = mat3(viewMatrix) * mat3(modelMatrix) * normalize(mat3(instanceMatrix) * vec3(0., 1., 0.)); vRoot = smoothstep(-.02, .5, position.y);' : '#include <begin_vertex>';
    if (o.rig) b += '\ntransformed = skP;'; if (o.cloak) b += '\nvO = position;\n' + CLOAK; if (o.flash) b += '\nvFlash = aFlash;';
    if (o.pump) b += `\nvO = position; { mat4 im = modelMatrix;\n#ifdef USE_INSTANCING\nim = im * instanceMatrix; vTint = aTint; vGlow = aGlow;\n#else\nvTint = uTint; vGlow = uGlow;\n#endif\nvRo = transpose(mat3(im)) * (cameraPosition - im[3].xyz) / dot(im[0].xyz, im[0].xyz); }`;
    sh.vertexShader = v + sh.vertexShader.replace('#include <begin_vertex>', b); if (o.rig) sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', 'skin(); vec3 objectNormal = normalize(skN);');
    if (o.cards && !o.fixed) sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv += uCell; vAlphaMapUv += uCell;');
    let c = '#include <color_fragment>'; if (o.cards && !o.grass) c += '\n{ float q = length(vViewPosition); if (q < 2.4 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) > smoothstep(.9, 2.4, q)) discard; }'; if (o.grass) c += '\ndiffuseColor.rgb *= mix(.42, 1.15, vRoot);'; if (o.pump) c += CARVE; if (o.cloak) c += `\n{ float a = atan(vO.x, vO.z), j = sin(a * 9.) * .06 + sin(a * 23. + 1.) * .05 + sin(a * 4. + 2.) * .08; if (vO.y < -.42 + j) discard; diffuseColor.rgb *= mix(.6, 1., smoothstep(-.6, .3, vO.y)) * (gl_FrontFacing ? 1. : .5); }`;
    sh.fragmentShader = f + '\n' + sh.fragmentShader.replace('#include <color_fragment>', c)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + (o.grass ? '\nnormal = normalize(mix(normal, normalize(vUpF), .85));' : ''))
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>' + (o.cards ? '\nreflectedLight.directDiffuse += diffuseColor.rgb * directLight.color * (.12 + .6 * pow(clamp(dot(geometryViewDir, -directLight.direction), 0., 1.), 3.));' : ''))
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + (o.pump ? '\ntotalEmissiveRadiance += gE;' : '') + (o.flash ? '\ntotalEmissiveRadiance += (diffuseColor.rgb * 1.6 + vec3(.32, .16, .08)) * vFlash;' : ''));
  };
  m.customProgramCacheKey = () => 'real' + ['flora', 'sway', 'flash', 'pump', 'cloak', 'cards', 'grass', 'fixed'].map((k) => o[k] || '').join('|') + !!o.rig; if (!o.uniq) mats.set(key, m); return m;
}
const rigU = (r) => ({ tAn: { value: r.tex }, uSh: { value: new THREE.Vector3(...(r.rest['R UpperArm'] || [0, 0, 0])) }, uArmB: { value: Math.max(0, r.bone('R UpperArm')) }, uArmN: { value: r.bone('R UpperArm') < 0 ? 0 : 3 } });
export function realDepth(o) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); if (o.cards) { m.alphaMap = tex('cards.a'); m.alphaTest = 0.4; m.side = THREE.DoubleSide; }
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, uniforms, o.rig ? rigU(o.rig) : {}); sh.vertexShader = 'uniform float uTime, uR;\n' + (o.flora ? 'attribute float aGrow;\n' : '') + (o.rig ? SKIN : '') + sh.vertexShader.replace('#include <begin_vertex>', o.rig ? 'skin(); vec3 transformed = skP;' : o.flora ? FLORA_VERT : '#include <begin_vertex>' + (o.cloak ? '\n' + CLOAK : '')); };
  m.customProgramCacheKey = () => 'rd' + !!o.rig + !!o.flora + !!o.cloak + !!o.cards; return m;
}
