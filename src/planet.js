import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rand, clamp, noise3, uniforms, pick } from './util.js';
import { geo, real, realDepth, tex, raw } from './assets.js';
import { card, headGeo } from './models.js';

// Dünya başına: canlı zemin, çürük zemin, renk çarpanları, çatlak ışığı, ot hücresi ve rengi, yaprak renkleri
const PAL = [
  { L: 'forest_leaves_02', D: 'brown_mud_dry', l: '#d8d4c0', d: '#8a7a70', e: '#000000', cell: 0, g: '#ffe8a0', gk: 1.7, leaf: '#ffffff' },
  { L: 'brown_mud_leaves_01', D: 'mud_forest', l: '#e8f0dc', d: '#a8a098', e: '#000000', cell: 0, g: '#c8e0a0', gk: 1.6, leaf: '#c8d8a8' },
  { L: 'snow_03', D: 'snow_02', l: '#ffffff', d: '#8a94a4', e: '#000000', cell: 0.5, g: '#dce8f0', gk: 1.25, leaf: '#d0d8e0' },
  { L: 'withered_grass', D: 'burned_ground_01', l: '#c8b8a4', d: '#8a7e78', e: '#ff4a10', cell: 0.5, g: '#e8c8a0', gk: 0.95, leaf: '#b89078' },
  { L: 'rocks_ground_02', D: 'moon_01', l: '#c8ccd8', d: '#6a6c78', e: '#000000', cell: 0.5, g: '#b8c4e0', gk: 0.9, leaf: '#a8b0c8' },
];

const V = () => new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const CELLS = 44;
export const R0 = 54, RMAX = 78; // ilk dünyanın ve en büyük dünyanın yarıçapı
export const WL = -0.0095; // su seviyesi: bundan alçak yerler gölet olur

export class Planet {
  constructor(scene) {
    this.scene = scene;
    this.R = R0;
    this.buildGround();
    this.buildLookup();
    this.colliders = [];
    this.flora = [];
    this.buildFlora();
    this.active = true;
  }
  n(d) { return 0.02 * noise3(d.x * 2.3, d.y * 2.3, d.z * 2.3) + 0.006 * noise3(d.x * 6, d.y * 6 + 9, d.z * 6); }
  surf(d) { return this.R * (1 + (this.ice ? Math.max(WL, this.n(d)) : this.n(d))); }
  wet(d) { return this.n(d) < WL - 0.001; }

  buildGround() {
    const g = new THREE.IcosahedronGeometry(1, 36);
    g.deleteAttribute('uv');
    const p = g.attributes.position, N = p.count, F = (this.F = N / 3), v = V();
    for (let i = 0; i < N; i++) {
      v.fromBufferAttribute(p, i).normalize();
      v.multiplyScalar(1 + this.n(v));
      p.setXYZ(i, v.x, v.y, v.z);
    }
    // Çiçeklenme köşe başına ortalanır: üçgenlerin sınırı görünmez
    { const M = new Map(); this.vid = new Int32Array(N); for (let i = 0; i < N; i++) { const k = Math.round(p.getX(i) * 4e3) + ',' + Math.round(p.getY(i) * 4e3) + ',' + Math.round(p.getZ(i) * 4e3); let q = M.get(k); if (q === undefined) M.set(k, (q = M.size)); this.vid[i] = q; } this.vs = new Float32Array(M.size); this.vc = new Float32Array(M.size); for (const q of this.vid) this.vc[q]++; }
    this.fc = new Float32Array(F * 3);
    this.cur = new Float32Array(F); this.tgt = new Float32Array(F); this.delay = new Float32Array(F);
    const nor = new Float32Array(N * 3), t1 = V(), t2 = V(), q0 = V(), q1 = V(), q2 = V(), at = (d, o) => o.copy(d).normalize().multiplyScalar(1 + this.n(o)); for (let i = 0; i < N; i++) { v.fromBufferAttribute(p, i).normalize(); t1.set(v.z, 0, -v.x); if (t1.lengthSq() < 0.01) t1.set(1, 0, 0); t1.normalize(); t2.crossVectors(v, t1); at(v, q0); at(q1.copy(v).addScaledVector(t1, 0.012), q1).sub(q0); at(q2.copy(v).addScaledVector(t2, 0.012), q2).sub(q0); q1.crossVectors(q1, q2).normalize(); if (q1.dot(v) < 0) q1.negate(); q1.toArray(nor, i * 3); } g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    const rnd = new Float32Array(N), reg = new Float32Array(N);
    this.aB = new THREE.BufferAttribute(new Float32Array(N), 1).setUsage(THREE.DynamicDrawUsage);
    for (let f = 0; f < F; f++) {
      const c = V();
      for (let k = 0; k < 3; k++) { c.add(v.fromBufferAttribute(p, f * 3 + k)); }
      c.normalize().toArray(this.fc, f * 3);
      const r = Math.random(), q = noise3(c.x * 3 + 5, c.y * 3, c.z * 3) * 0.5 + 0.5;
      for (let k = 0; k < 3; k++) { rnd[f * 3 + k] = r; reg[f * 3 + k] = q; }
    }
    g.setAttribute('aB', this.aB);
    g.setAttribute('aR', new THREE.BufferAttribute(rnd, 1));
    g.setAttribute('aG', new THREE.BufferAttribute(reg, 1));
    for (const q of PAL) for (const k of [q.L, q.D]) { tex(k + '.c'); tex(k + '.n'); }
    this.pal = { tLc: { value: null }, tLn: { value: null }, tDc: { value: null }, tDn: { value: null }, uA: { value: new THREE.Color() }, uBc: { value: new THREE.Color() }, uNeon: { value: new THREE.Color() } };
    const m = new THREE.MeshStandardMaterial({ roughness: 0.95 }); m.envMapIntensity = 0.7;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uniforms, this.pal);
      sh.vertexShader = `attribute float aB, aR, aG; varying float vB, vR, vG; varying vec3 vO, vNo;\n` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vB = aB; vR = aR; vG = aG; vO = position; vNo = normal; transformed += normalize(position) * sin(clamp(aB, 0., 1.) * 3.14159) * .006;`);
      sh.fragmentShader = `varying float vB, vR, vG; varying vec3 vO, vNo; uniform sampler2D tLc, tLn, tDc, tDn; uniform vec3 uA, uBc, uNeon; uniform float uTime;
        float hh(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float nn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y), mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z); }
        vec3 tp(sampler2D t, vec3 p, vec3 w){ return texture2D(t, p.zy).rgb * w.x + texture2D(t, p.xz + .37).rgb * w.y + texture2D(t, p.xy + .71).rgb * w.z; }
        vec3 tn(sampler2D t, vec3 p, vec3 w){ vec2 x = texture2D(t, p.zy).rg * 2. - 1., y = texture2D(t, p.xz + .37).rg * 2. - 1., z = texture2D(t, p.xy + .71).rg * 2. - 1.; return vec3(0., x.y, x.x) * w.x + vec3(y.x, 0., y.y) * w.y + vec3(z.xy, 0.) * w.z; }
` + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 gp = vO * ${R0}., tw = pow(abs(normalize(vO)), vec3(7.)); tw /= tw.x + tw.y + tw.z; float n1 = nn(gp * .33), n2 = nn(gp * 1.4), shore = length(vO) - 1. - (${WL.toFixed(5)}), dv = length(vViewPosition);
          float far = smoothstep(6., 26., dv) * .55; vec3 cL = tp(tLc, gp * .24, tw), cD = tp(tDc, gp * .22, tw), fL = tp(tLc, gp * .063, tw), fD = tp(tDc, gp * .058, tw); float lL = dot(cL, vec3(.33));
          cL = mix(cL, fL, far) * uA; cD = mix(cD, fD, far) * uBc; float lv = smoothstep(.32, .68, vB + (n2 - .5) * .35 + (lL - .2) * .5 * step(.02, vB) * step(vB, .98));
          diffuseColor.rgb = mix(cD * (.62 + n1 * .5), cL * (.72 + n1 * .5), lv); float wet = smoothstep(.0035, -.0004, shore + (n2 - .5) * .0016); diffuseColor.rgb *= mix(1., .42, wet);`)
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(mix(.96, .72, smoothstep(.55, .8, n1) * (1. - lv)), .32, wet);`)
        .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
          { vec3 g = mix(tn(tDn, gp * .22, tw), tn(tLn, gp * .24, tw), lv) * mix(1.25, .55, far); vec3 no = normalize(vNo); g -= no * dot(g, no); normal = normalize((viewMatrix * vec4(normalize(no + g), 0.)).xyz); }`)
        .replace('#include <emissivemap_fragment>', `
          float ve = abs(nn(gp * .55 + 3.) - .5) + abs(n2 - .5) * .3, line = smoothstep(.035, .0, ve); totalEmissiveRadiance += uNeon * line * (1. - vB) * (1.1 + .7 * sin(uTime * 1.3 + vG * 20.));
          totalEmissiveRadiance += vec3(1., .5, .16) * pow(sin(clamp(vB, 0., 1.) * 3.14159), 3.) * (.03 + smoothstep(.62, .85, nn(gp * 7.)) * .5);`);
    };
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
    this.geo = g;
  }

  // Yönden yüzey üçgenine hızlı erişim (küp ızgara)
  cell(x, y, z) {
    const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
    let f, u, v;
    if (ax >= ay && ax >= az) { f = x > 0 ? 0 : 1; u = y / ax; v = z / ax; }
    else if (ay >= az) { f = y > 0 ? 2 : 3; u = x / ay; v = z / ay; }
    else { f = z > 0 ? 4 : 5; u = x / az; v = y / az; }
    const i = Math.min(CELLS - 1, ((u * 0.5 + 0.5) * CELLS) | 0), j = Math.min(CELLS - 1, ((v * 0.5 + 0.5) * CELLS) | 0);
    return (f * CELLS + j) * CELLS + i;
  }
  buildLookup() {
    const L = (this.lookup = new Int32Array(6 * CELLS * CELLS).fill(-1)), c = this.fc;
    for (let f = 0; f < this.F; f++) L[this.cell(c[f * 3], c[f * 3 + 1], c[f * 3 + 2])] = f;
    for (let i = 0; i < L.length; i++) if (L[i] < 0) L[i] = L[i - 1] >= 0 ? L[i - 1] : 0;
  }
  bloomAt(d) { return this.cur[this.lookup[this.cell(d.x, d.y, d.z)]]; }

  // Bir bölgeyi boya (1 = çiçek, 0 = karanlık). Yeni boyanan yüz sayısını döndürür.
  paint(d, meters, value, speed = 26) {
    const c = this.fc, maxA = meters / this.R, cosM = maxA > 3 ? -2 : Math.cos(Math.min(Math.PI, maxA * 1.15));
    let n = 0;
    for (let f = 0, k = 0; f < this.F; f++, k += 3) {
      const dt = c[k] * d.x + c[k + 1] * d.y + c[k + 2] * d.z;
      if (dt < cosM) continue;
      const a = Math.acos(clamp(dt, -1, 1));
      if (a > maxA * (0.86 + ((f * 7919) % 97) / 97 * 0.28)) continue;
      if (this.tgt[f] !== value) { this.tgt[f] = value; this.delay[f] = (a * this.R) / speed; n++; }
    }
    if (n) this.active = true;
    return n;
  }
  // Oyuncudan uzak her yeri karanlığa geri ver
  darken(d, keepMeters) {
    const c = this.fc, keep = keepMeters / this.R;
    for (let f = 0, k = 0; f < this.F; f++, k += 3) {
      const a = Math.acos(clamp(c[k] * d.x + c[k + 1] * d.y + c[k + 2] * d.z, -1, 1));
      if (a > keep * (0.85 + ((f * 7919) % 97) / 97 * 0.3)) { this.tgt[f] = 0; this.delay[f] = (Math.PI - a) * 0.9 + rand(0.25); }
    }
    this.active = true;
  }
  coverage() { let s = 0; for (let f = 0; f < this.F; f++) s += this.tgt[f]; return s / this.F; }
  reset() { this.cur.fill(0); this.tgt.fill(0); this.delay.fill(0); this.active = true; this.R = R0; this.setPalette(0); }

  setPalette(i) {
    this.ice = i === 2; const P = PAL[i % 5], u = this.pal; u.tLc.value = tex(P.L + '.c'); u.tLn.value = tex(P.L + '.n'); u.tDc.value = tex(P.D + '.c'); u.tDn.value = tex(P.D + '.n'); u.uA.value.set(P.l); u.uBc.value.set(P.d); u.uNeon.value.set(P.e);
    const S = this.skin; if (!S) return; S.grass.userData.u.uCell.value.x = P.cell; S.grass.color.set(P.g).multiplyScalar(P.gk); S.leaf.color.set(P.leaf); S.rock.color.set(i === 2 ? '#d8e4f0' : i === 3 ? '#6a5a54' : i === 4 ? '#a0a4b4' : '#ffffff'); S.fern.color.set(i === 3 ? '#a87040' : i === 4 ? '#8a98a8' : i === 2 ? '#a8b8b0' : '#ffffff');
  }

  buildFlora() {
    const cen = (n, k = 1, dy = 0) => { const g = geo(n); g.computeBoundingBox(); const c = g.boundingBox.getCenter(V()), y = g.boundingBox.min.y; return g.translate(-c.x, dy ? -y - dy * (g.boundingBox.max.y - y) : 0, -c.z).scale(k, k, k); };
    const S = (this.skin = { grass: real('grass', { cards: 1, flora: 1, sway: 0.5, grass: 1 }), flower: real('flower', { cards: 1, flora: 1, sway: 0.35, grass: 1, fixed: 1, color: '#ffffff' }), leaf: real('leaf', { cards: 1, flora: 1, sway: 0.003, fixed: 1 }), rock: real('rock', { flora: 1 }), fern: real('fern', { flora: 1, double: 1, sway: 0.2, metal: 0 }) });
    // Tutam: farklı açıda duran, kökü birbirine yakın kartlar
    const tuft = (cells, s, r) => mergeGeometries(cells.map((c, i) => { const a = i * 2.4 + 0.3; return card(s * (0.85 + ((i * 37) % 10) * 0.03), c, 0.47).rotateX((((i * 53) % 10) - 5) * 0.03).rotateY(a).translate(Math.cos(a * 1.7) * r, -0.02, Math.sin(a * 1.7) * r); }));
    this.addFlora(tuft([0, 1, 0, 1], 0.72, 0.24), 50000, { mat: S.grass, scale: [0.7, 1.35], q: 1 });
    this.addFlora(tuft([4, 5, 4], 0.52, 0.14), 6300, { mat: S.flower, scale: [0.7, 1.2], q: 1, colors: ['#ffffff', '#ffd8a8', '#ffb0a0', '#e8c8ff'] });
    for (const f of ['ferna', 'fernd']) this.addFlora(cen(f, 1.5, 0.12), 290, { mat: S.fern, scale: [0.7, 1.7], q: 1 });
    const spots = this.addFlora(geo('trunk').translate(-0.05, -0.05, -0.35), 130, { mat: real('trunk', { flora: 1 }), always: true, scale: [1.25, 2.1], shadow: true, collide: 0.32 });
    { const P = raw('leafpts'), L = [], q = new THREE.Quaternion(), M = new THREE.Matrix4(), c = V(), n = V(), s = V(), mid = V().set(0, 1.9, 0);
      for (let i = 0; i < P.length; i += 3) { c.set(P[i] - 0.05, P[i + 1] - 0.05, P[i + 2] - 0.35); n.copy(c).sub(mid).normalize(); const w = rand(0.62, 0.95), g = card(w, 6 + ((i / 3) & 1), 0.12); q.setFromUnitVectors(UP, n.clone().add(s.set(rand(-0.7, 0.7), rand(-0.5, 0.7), rand(-0.7, 0.7))).normalize()); g.rotateY(rand(6.28)).applyMatrix4(M.compose(c, q, s.set(1, 1, 1))); const N = g.attributes.normal; for (let k = 0; k < 4; k++) N.setXYZ(k, n.x, n.y * 0.8 + 0.3, n.z); L.push(g); }
      this.addFlora(mergeGeometries(L), 130, { mat: S.leaf, spots, shadow: true, colors: ['#ffb468', '#ff9448', '#ffd878', '#e8d890', '#ff7c48'], ck: [2.3, 1.55, 1.0] }); }
    for (const b of ['brancha', 'branchb', 'branchc']) this.addFlora(cen(b, 1.7, 0.1), 190, { mat: real('branch', { flora: 1, color: '#b8a8a0' }), inverse: true, scale: [0.6, 1.5], shadow: true, q: 1 });
    for (const r of ['rock1', 'rock2', 'rock4', 'rock6']) this.addFlora(cen(r, 0.62, 0.22), 64, { mat: S.rock, always: true, scale: [0.45, 1.35], shadow: true });
    this.addFlora(cen('boulder', 1, 0.2), 90, { mat: real('boulder', { flora: 1 }), always: true, scale: [0.4, 1.1], shadow: true });
    this.addFlora(cen('stump', 1.3, 0.12), 32, { mat: real('stump', { flora: 1 }), always: true, scale: [0.8, 1.3], shadow: true, collide: 0.5 }); this.addFlora(cen('log', 0.9, 0.15), 40, { mat: real('log', { flora: 1 }), always: true, scale: [0.6, 1.1], shadow: true });
    this.addFlora(headGeo('pumpkinlo').translate(0, 0.2, 0), 450, { mat: real('pumpkin', { flora: 1, rough: 0.85, color: '#d8b8a0' }), scale: [0.45, 1.1], shadow: true, tilt: 0.5 });
  }
  density(k) { for (const m of this.thin || []) m.userData.k = k; this.cullAt = null; }
  // Ufkun arkasında kalan bitkileri çizme: görünenleri dizinin başına topla
  cull(cam) {
    const len = cam.length(), R = this.R, at = (this.cullDir ||= V());
    if (this.cullAt && !this.grew && Math.abs(len - this.cullAt) < 0.4 && this.cullR === R && at.dot(cam) / len > 0.9998) return;
    at.copy(cam).divideScalar(len); this.cullAt = len; this.cullR = R; this.grew = false; const lo = R * 0.985, a0 = Math.acos(Math.min(1, lo / len));
    for (const m of this.packs) {
      const { m0, c0, g0, dirs, top, n, k } = m.userData, N = Math.round(n * k), lim = Math.cos(Math.min(Math.PI, a0 + Math.acos(lo / (R * 1.02 + top)) + 0.06)), M = m.instanceMatrix.array, C = m.instanceColor?.array, G = m.geometry.attributes.aGrow.array;
      let j = 0;
      for (let i = 0, q = 0; i < N; i++, q += 3) {
        if (g0[i] < 0.001 || dirs[q] * at.x + dirs[q + 1] * at.y + dirs[q + 2] * at.z < lim) continue;
        for (let e = 0, a = i * 16, b = j * 16; e < 16; e++) M[b + e] = m0[a + e];
        if (C) { C[j * 3] = c0[q]; C[j * 3 + 1] = c0[q + 1]; C[j * 3 + 2] = c0[q + 2]; } G[j++] = g0[i];
      }
      m.count = j; m.visible = j > 0; if (!j) continue;
      for (const [A, w] of [[m.instanceMatrix, 16], [m.instanceColor, 3], [m.geometry.attributes.aGrow, 1]]) if (A) { A.clearUpdateRanges(); A.addUpdateRange(0, j * w); A.needsUpdate = true; }
    }
  }
  addFlora(geo, count, o) {
    const mesh = new THREE.InstancedMesh(geo, o.mat, count);
    const grow = new THREE.InstancedBufferAttribute(new Float32Array(count).fill(o.always || o.inverse ? 1 : 0), 1).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aGrow', grow);
    const p = this.geo.attributes.position, a = V(), b = V(), c = V(), q = new THREE.Quaternion(), y = new THREE.Quaternion(), m = new THREE.Matrix4(), col = new THREE.Color();
    const face = new Int32Array(count), spots = [];
    for (let i = 0; i < count; i++) {
      let s = o.spots?.[i];
      if (!s) {
        let f = (Math.random() * this.F) | 0; for (let t = 0; t < 12 && !o.inverse && this.n(a.fromArray(this.fc, f * 3)) < WL + 0.0012; t++) f = (Math.random() * this.F) | 0;
        let u = Math.random(), w = Math.random();
        if (u + w > 1) { u = 1 - u; w = 1 - w; }
        a.fromBufferAttribute(p, f * 3); b.fromBufferAttribute(p, f * 3 + 1).sub(a); c.fromBufferAttribute(p, f * 3 + 2).sub(a);
        const pos = a.clone().addScaledVector(b, u).addScaledVector(c, w);
        s = { f, pos, dir: pos.clone().normalize(), sc: rand(...o.scale), yaw: rand(6.28) };
        if (o.collide) this.colliders.push({ dir: s.dir, r: o.collide * s.sc });
      }
      spots.push(s); face[i] = s.f;
      q.setFromUnitVectors(UP, s.dir).multiply(y.setFromAxisAngle(UP, s.yaw));
      mesh.setMatrixAt(i, m.compose(s.pos, o.tilt ? q.multiply(y.setFromEuler(new THREE.Euler(rand(-o.tilt, o.tilt), 0, rand(-o.tilt, o.tilt)))) : q, a.setScalar(s.sc)));
      if (o.colors) { col.set(pick(o.colors)); if (o.ck) { col.r *= o.ck[0]; col.g *= o.ck[1]; col.b *= o.ck[2]; } mesh.setColorAt(i, col); }
    }
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    if (o.shadow) { mesh.castShadow = true; mesh.customDepthMaterial = realDepth({ flora: 1, cards: o.mat.alphaMap }); } if (o.q) (this.thin ||= []).push(mesh);
    geo.computeBoundingBox(); const dirs = new Float32Array(count * 3), g0 = grow.array.slice(); spots.forEach((s, i) => s.dir.toArray(dirs, i * 3)); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.userData = { n: count, k: 1, m0: mesh.instanceMatrix.array.slice(), c0: mesh.instanceColor?.array.slice(), g0, dirs, top: geo.boundingBox.max.y * o.scale?.[1] || geo.boundingBox.max.y * 2.1 }; (this.packs ||= []).push(mesh);
    this.scene.add(mesh);
    if (!o.always) this.flora.push({ g0, face, vel: new Float32Array(count), inverse: o.inverse, count });
    return spots;
  }

  update(dt) {
    uniforms.uR.value = this.R;
    this.mesh.scale.setScalar(this.R);
    if (!this.active || dt <= 0) return;
    let moving = false;
    const { cur, tgt, delay } = this, B = this.aB.array;
    for (let f = 0; f < this.F; f++) {
      const d = tgt[f] - cur[f];
      if (d === 0) continue;
      moving = true;
      if (delay[f] > 0) { delay[f] -= dt; continue; }
      const st = dt * 3.2;
      cur[f] = Math.abs(d) <= st ? tgt[f] : cur[f] + Math.sign(d) * st;
    }
    { const { vid, vs, vc } = this; vs.fill(0); for (let i = 0; i < vid.length; i++) vs[vid[i]] += cur[(i / 3) | 0]; for (let i = 0; i < vid.length; i++) B[i] = vs[vid[i]] / vc[vid[i]]; }
    // Bitkiler yaylanarak büyür
    const h = Math.min(dt, 0.033);
    for (const F of this.flora) {
      const g = F.g0;
      for (let i = 0; i < F.count; i++) {
        const t = F.inverse ? 1 - cur[F.face[i]] : cur[F.face[i]] > 0.7 ? 1 : 0, e = t - g[i];
        if (Math.abs(e) < 0.002 && Math.abs(F.vel[i]) < 0.02) { g[i] = t; F.vel[i] = 0; continue; }
        moving = true;
        F.vel[i] += (e * 150 - F.vel[i] * 11) * h;
        g[i] += F.vel[i] * h;
      }
      this.grew = true;
    }
    this.aB.needsUpdate = true;
    this.active = moving;
  }
}
