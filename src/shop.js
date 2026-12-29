// Fiziki pazar: paraşütle iner, kepengi açılır, tezgâhın arkasından çerçi çıkar
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { geo, real } from './assets.js';
import { pumpkin } from './models.js';
import { clamp, tangent } from './util.js';
import { S } from './audio.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI, UP = V(0, 1, 0);
const back = (k) => { const c = 1.9, q = clamp(k) - 1; return 1 + (c + 1) * q ** 3 + c * q ** 2; };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const paint = (g, r, gr, b) => { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([r, gr, b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
// Tek tahta: damarı uzun kenarı boyunca gider, her biri biraz farklı renkte
function plank(w, h, d, x, y, z, rz = 0, k = 1) {
  const g = new THREE.BoxGeometry(w, h, d), P = g.attributes.position, N = g.attributes.normal, u = g.attributes.uv, o = rnd() * 7, L = Math.max(w, h, d);
  for (let i = 0; i < P.count; i++) { const q = [P.getX(i), P.getY(i), P.getZ(i)], n = [N.getX(i), N.getY(i), N.getZ(i)].findIndex((t) => Math.abs(t) > 0.5), ax = [0, 1, 2].filter((t) => t !== n), len = [w, h, d], a = len[ax[0]] >= len[ax[1]] ? ax[0] : ax[1], b = ax[0] === a ? ax[1] : ax[0]; u.setXY(i, q[b] * 0.9 + o, q[a] * 0.45 + o); }
  const c = (0.62 + rnd() * 0.38) * k * (L > 0 ? 1 : 1); return paint(g, c, c * 0.93, c * 0.84).rotateZ(rz).translate(x, y, z);
}
// Çizgili bez: şerit şerit, ucu dilimli, hafif sarkık
function cloth(n, w, f, seg = 12) {
  const L = []; for (let s = 0; s < n; s++) { const g = new THREE.PlaneGeometry(1, 1, 4, seg), P = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < P.count; i++) { const a = (s + P.getX(i) + 0.5) / n, t = 0.5 - P.getY(i), q = f(a, t, P.getX(i)); P.setXYZ(i, ...q); u.setXY(i, a * w * 1.4, t * 4); } g.computeVertexNormals(); L.push(s % 2 ? paint(g, 0.95, 0.86, 0.68) : paint(g, 0.62, 0.13, 0.06)); } return mergeGeometries(L);
}
function sign(text) {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 1024; c.height = 256; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.userData.draw = () => { x.fillStyle = '#2a170b'; x.fillRect(0, 0, 1024, 256); for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(${i % 2 ? '90,52,24' : '14,8,4'},.16)`; x.fillRect(0, Math.random() * 256, 1024, 1 + Math.random() * 4); } x.fillStyle = '#ffc24a'; x.font = '178px Oyma, Grenze, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 512, 142); t.needsUpdate = true; };
  return t;
}

export class Stall {
  constructor(scene, G) {
    this.G = G; this.st = ''; this.t = 0; this.dir = V(0, 1, 0); this.face = V(0, 0, 1); this.cols = [-1.75, 0, 1.75].map((x) => ({ x, dir: V(), r: 1.6 }));
    const wood = real('bark_willow', { uniq: 1, bump: 0.45, color: '#c49a6c' }); wood.vertexColors = true; wood.color.set('#c4b48e').multiplyScalar(3.3); const bez = real('hessian_230', { uniq: 1, double: 1, rough: 0.95 }); bez.vertexColors = true;
    const M = (g, m, sh = true) => { const x = new THREE.Mesh(g, m); x.castShadow = sh; x.receiveShadow = true; return x; }, g = (this.g = new THREE.Group()), B = [];
    for (let i = 0; i < 9; i++) B.push(plank(5.5, 0.1, 0.33, 0, 0.2, -1.32 + i * 0.34)); // taban
    for (let i = 0; i < 19; i++) { const x = -2.6 + i * 0.289; B.push(plank(0.275, 1.25, 0.06, x, 0.55 - 0.02, 1.36), plank(0.275, 1.1, 0.05, x, -0.35, 1.42, 0, 0.7), plank(0.275, 1.1, 0.05, x, -0.35, -1.46, 0, 0.7)); }
    for (let i = 0; i < 8; i++) B.push(plank(5.2, 0.29, 0.06, 0, 0.42 + i * 0.3, -1.3, (rnd() - 0.5) * 0.008, 0.8));
    for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) B.push(plank(0.06, i > 6 ? 2.5 : 1.0, 0.29, s * 2.62, i > 6 ? 1.4 : 0.7, 1.2 - i * 0.3, 0, 0.8)); B.push(plank(0.15, 3.0, 0.15, s * 2.62, 1.45, 1.28), plank(0.15, 3.3, 0.15, s * 2.62, 1.6, -1.28), plank(0.12, 0.12, 2.8, s * 2.62, 2.86, 0)); }
    B.push(plank(5.5, 0.14, 0.14, 0, 2.86, 1.28), plank(5.5, 0.14, 0.14, 0, 3.16, -1.28), plank(5.6, 0.09, 0.42, 0, 1.18, 1.3), plank(5.6, 0.09, 0.4, 0, 1.185, 0.9), plank(4.9, 0.06, 0.3, 0, 1.5, -1.1), plank(4.9, 0.06, 0.3, 0, 2.32, -1.1));
    g.add(M(mergeGeometries(B), wood));
    // Kepenk yukarı toplanır
    this.shut = new THREE.Group(); this.shut.position.set(0, 2.8, 1.3); this.shut.add(M(mergeGeometries(Array.from({ length: 8 }, (_, i) => plank(5.1, 0.2, 0.05, 0, -0.1 - i * 0.2, 0, 0, 0.9))), wood)); g.add(this.shut);
    this.awn = new THREE.Group(); this.awn.position.set(0, 3.24, -1.35); this.awn.add(M(cloth(13, 5.9, (a, t, u) => { const k = Math.min(1, t / 0.86), v = Math.max(0, t - 0.86) / 0.14; return [(a - 0.5) * 5.9, -0.34 * k - Math.sin(k * PI) * 0.1 - v * (0.2 + 0.17 * Math.sqrt(Math.max(0, 1 - u * u * 4))), k * 3.55 + v * 0.04]; }), bez)); g.add(this.awn);
    this.chute = new THREE.Group(); this.chute.position.y = 3; this.chute.add(M(cloth(16, 12, (a, t) => { const w = a * PI * 2, q = t * PI * 0.47, r = 3.6 * Math.sin(q) * (1 + 0.035 * Math.cos(w * 16) * t); return [Math.cos(w) * r, 3 + 2.7 * Math.cos(q), Math.sin(w) * r]; }), bez, false));
    { const R = []; for (let i = 0; i < 8; i++) { const w = (i / 8) * PI * 2, a = V(Math.cos(w) * 3.55, 3.25, Math.sin(w) * 3.55), b = V(Math.sign(Math.cos(w)) * 2.5, 0, Math.sign(Math.sin(w)) * 1.2), d = b.clone().sub(a), L = d.length(); R.push(paint(new THREE.CylinderGeometry(0.018, 0.018, L, 5), 0.8, 0.7, 0.5).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)); } this.chute.add(M(mergeGeometries(R), bez, false)); } g.add(this.chute);
    // Tabela
    this.sg = sign('PAZAR'); const sb = M(new THREE.BoxGeometry(2.5, 0.62, 0.07), [0, 1, 2, 3, 4, 5].map((i) => (i === 4 ? new THREE.MeshStandardMaterial({ map: this.sg, roughness: 0.8, emissive: '#ffffff', emissiveMap: this.sg, emissiveIntensity: 0.35 }) : new THREE.MeshStandardMaterial({ color: '#2a170b', roughness: 0.9 })))); this.sb = new THREE.Group(); this.sb.position.set(0, 3.62, 1.5); this.sb.add(sb); sb.rotation.z = -0.025; g.add(this.sb);
    // Mallar
    this.goods = []; const put = (o, x, y, z, s = 1, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; o.userData.s = s; o.scale.setScalar(0.001); o.traverse((q) => { if (q.isMesh) q.castShadow = q.receiveShadow = true; }); g.add(o); this.goods.push(o); return o; };
    [['piyon', -2.25, 1.0, 0.62], ['r_altin', -1.72, 1.28, 0.42], ['r_buz', 1.55, 1.3, 0.4], ['tukuruk', 2.02, 1.02, 0.56], ['zipzip', 2.36, 1.36, 0.34]].forEach(([t, x, z, s], i) => put(pumpkin(t), x, 1.23 + s * 0.36, z, s, (i % 2 ? -1 : 1) * 0.25));
    put(new THREE.Mesh(geo('chest'), real('chest')), 1.75, 0.25, -0.75, 1.05, -0.4); put(new THREE.Mesh(geo('pot'), real('pot')), -1.9, 1.53, -1.1, 1.3); put(new THREE.Mesh(geo('pot'), real('pot')), 0.4, 2.35, -1.1, 1.1, 2);
    ['migfer', 'sondurucu', 'r_gul', 'piyon'].forEach((t, i) => put(pumpkin(t), [-1.2, 1.9, 1.3, -2.1][i], i < 3 && i ? 1.72 : i ? 2.52 : 1.72, -1.05, 0.48, 0.2 - i * 0.12));
    const lamp = () => { const l = new THREE.Group(), m = new THREE.Mesh(geo('lantern').translate(0, -0.29, 0), real('lantern')), f = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8).translate(0, -0.17, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb24a').multiplyScalar(6) })); l.add(m, f); return l; };
    this.lamps = [put(lamp(), -2.0, 2.78, 1.05, 1.5), put(lamp(), 2.0, 2.78, 1.05, 1.5)];
    const sack = (x, z, s) => put(new THREE.Mesh(new THREE.LatheGeometry([[0.001, 0], [0.3, 0.01], [0.38, 0.12], [0.36, 0.36], [0.26, 0.52], [0.13, 0.6], [0.2, 0.72], [0.17, 0.7], [0.001, 0.62]].map((p) => new THREE.Vector2(...p)), 28), real('hessian_230', { double: 1, color: '#b89a6a' })), x, 0.0, z, s, x); sack(-3.15, 1.05, 1.15); sack(-3.3, 0.35, 0.9); sack(3.2, 0.9, 1.05);
    // Çerçinin hasır şapkası
    const H = new THREE.LatheGeometry([[0.001, 0.3], [0.16, 0.29], [0.21, 0.24], [0.235, 0.05], [0.25, 0.01], [0.42, -0.02], [0.56, -0.075], [0.565, -0.09], [0.42, -0.04], [0.24, -0.01]].map((p) => new THREE.Vector2(...p)), 44), hp = H.attributes.position; for (let i = 0; i < hp.count; i++) { const x = hp.getX(i), z = hp.getZ(i), r = Math.hypot(x, z); if (r > 0.3) hp.setY(i, hp.getY(i) + Math.sin(Math.atan2(z, x) * 2 + 0.6) * 0.05 * (r - 0.3) * 4); } H.computeVertexNormals(); { const u = H.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 5, u.getY(i) * 3); }
    this.hat = new THREE.Group(); this.hat.add(M(H, real('hessian_230', { double: 1, bump: 1.5, color: '#f0c878' })), M(new THREE.CylinderGeometry(0.236, 0.249, 0.07, 40, 1, true).translate(0, 0.055, 0), new THREE.MeshStandardMaterial({ color: '#7a1c0c', roughness: 0.9, side: THREE.DoubleSide }))); this.hat.matrixAutoUpdate = false;
    this.g.visible = this.hat.visible = false; scene.add(this.g, this.hat);
  }
  // Duvardaki silahlar kart resimlerini çeken modellerden gelir
  arms(L) { for (const [k, x, y, s] of [['rail', -0.55, 2.02, 1.5], ['shotgun', 0.75, 1.72, 1.4], ['flame', -0.4, 1.68, 1.15]]) { const o = L[k]?.g; if (!o) continue; o.rotation.set(0, PI / 2, 0); const w = new THREE.Group(); w.add(o); w.position.set(x, y, -1.18); w.userData.s = s; w.scale.setScalar(0.001); this.g.add(w); this.goods.push(w); } }

  spot() {
    const { planet: P, p } = this.G, d = V(), s = V(); let best = null, bs = -1e9;
    for (let i = 0; i < 90; i++) { s.copy(p.fwd).applyAxisAngle(p.dir, (i % 2 ? 1 : -1) * i * 0.035); const a = (10.5 + (i % 5)) / P.R; d.copy(p.dir).multiplyScalar(Math.cos(a)).addScaledVector(s, Math.sin(a)).normalize(); let k = -i * 0.05; if (P.n(d) < -0.007) k -= 20; for (const c of P.colliders) { const m = Math.acos(clamp(c.dir.dot(d), -1, 1)) * P.R; if (m < c.r + 4) k -= 10; } for (const it of this.G.world.items) if (this.G.world.arc(it.dir, d) < 6) k -= 15; if (k > bs) { bs = k; best = d.clone(); } } return best;
  }
  drop() {
    const G = this.G, P = G.planet; this.sg.userData.draw(); this.dir.copy(this.spot()); this.face.copy(tangent(V().copy(G.p.dir).sub(this.dir), this.dir)).normalize(); this.st = 'fall'; this.t = 0; this.said = false; this.g.visible = true;
    const r = P.R, lo = []; for (const [x, z] of [[0, 0], [-2.6, 1.3], [2.6, 1.3], [-2.6, -1.3], [2.6, -1.3]]) lo.push(P.surf(V().copy(this.dir).multiplyScalar(r).addScaledVector(this.face, z).addScaledVector(V().crossVectors(this.dir, this.face), x).normalize())); this.base = Math.max(lo[0], ...lo.map((q) => q)) - 0.02;
    this.goods.forEach((o) => o.scale.setScalar(0.001)); G.fx.ring(this.dir, 4.2, 2.0, '#ffc24a', { r0: 0.4, linear: true, th: 1.4 }); S.dash();
    const e = (this.npc = G.en.spawn('piyon', this.dir)); e.m = 'bomba'; G.en.list.splice(G.en.list.indexOf(e), 1); e.st = 'walk'; e.sc = 1.12; e.rare = 'cerci'; e.hat = 0; e.flash = 0; e.talk = 0; e.npc = 1; G.en.npc = [e]; this.place(0);
  }
  hide() { const G = this.G, c = G.planet.colliders, n = c.filter((q) => !this.cols.includes(q)); c.length = 0; c.push(...n); this.st = ''; this.g.visible = this.hat.visible = false; G.en.npc = []; this.npc = null; }
  place(h) { const g = this.g, x = V().crossVectors(this.dir, this.face); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, this.dir, this.face)); g.position.copy(this.dir).multiplyScalar(this.base + h); }
  at(x, y, z, out = V()) { return out.set(x, y, z).applyQuaternion(this.g.quaternion).add(this.g.position); }
  near() { return this.st === 'open' && this.G.world.arc(this.G.p.dir, this.at(0, 0, 2.4).normalize()) < 3.4; }
  talk(t = 1.4) { if (this.npc) this.npc.talk = t; }
  update(dt, menu) {
    if (!this.st) return; const G = this.G, T = 2.0, was = this.t; this.t += dt; const e = this.npc, t = this.t;
    if (this.st === 'fall') {
      const k = clamp(t / T), h = 46 * (1 - k) ** 1.5; this.place(h); this.g.rotateZ(Math.sin(t * 5) * 0.07 * (1 - k)); this.g.rotateX(Math.sin(t * 3.7) * 0.05 * (1 - k)); this.awn.scale.set(1, 1, 0.05); this.shut.scale.y = 1; this.chute.visible = true; this.chute.scale.set(1, 1, 1);
      if (k >= 1) { this.st = 'open'; this.t = 0; this.place(0); for (const q of this.cols) { q.dir.copy(this.at(q.x, 0, 0)).normalize(); G.planet.colliders.push(q); } S.thump(); S.boom(); G.shake(0.7); const a = this.at(0, 0.3, 0); for (const [x, z] of [[-2.4, 1.6], [2.4, 1.6], [0, 1.8], [-2.8, -1], [2.8, -1]]) G.fx.burst(this.at(x, 0.2, z), { n: 16, color: ['#8a6a48', '#c8a878', '#5a4028'], speed: 6, size: 0.16, dir: this.dir, glow: 1 }); G.fx.ring(this.dir, 9, 0.5, '#e8c890', { th: 2 }); G.fx.flash(a, 2, '#ffd9a0', 0.12); }
    } else {
      this.chute.visible = t < 0.9; const c = clamp(t / 0.9); this.chute.scale.set(1 + c * 0.35, Math.max(0.02, 1 - c), 1 + c * 0.35);
      const w = 1 + Math.sin(Math.min(t, 1.2) * 22) * 0.05 * Math.exp(-t * 6); this.g.scale.set(2 - w, w, 2 - w);
      if (was < 0.3 && t >= 0.3) S.swing(); if (was < 0.55 && t >= 0.55) S.rare();
      this.shut.scale.y = Math.max(0.04, 1 - clamp((t - 0.3) / 0.25) ** 0.7); this.awn.scale.z = 0.05 + 0.95 * back((t - 0.3) / 0.45);
      this.goods.forEach((o, i) => { const q = back((t - 0.5 - i * 0.035) / 0.35); if (t < 2.5) o.scale.setScalar(Math.max(0.001, t < 0.5 + i * 0.035 ? 0.001 : q * o.userData.s)); }); this.lamps.forEach((l, i) => { l.rotation.x = Math.sin(t * 1.9 + i) * 0.05; l.rotation.z = Math.sin(t * 1.4 + i * 2) * 0.06; });
    }
    const up = this.st === 'open' ? back((t - 0.55) / 0.4) : 0, on = this.st === 'open' && t > 0.55; this.at(-0.45, 0.25 - (1 - up) * 1.9, 0.1, V1); G.en.npc = on ? [e] : []; this.hat.visible = on; if (!on) return;
    e.dir.copy(V1).normalize(); e.h = V1.length() - G.planet.surf(e.dir); e.talk = Math.max(0, e.talk - dt); const k = Math.min(1, e.talk * 3); tangent(V2.copy(menu ? G.camP || G.center : G.center).sub(V1), e.dir).normalize(); if (V2.dot(this.face) < 0.2) V2.copy(this.face); e.face.lerp(V2, 1 - Math.exp(-5 * dt)); tangent(e.face, e.dir).normalize();
    e.sp = 0; e.ph += dt * 3; e.tx = Math.sin(t * 9) * 0.05 * k + Math.sin(t * 1.3) * 0.015; e.tz = Math.sin(t * 6.3) * 0.035 * k + Math.sin(t * 0.9) * 0.02; e.glow = 1.1 + k * (0.7 + Math.sin(t * 23) * 0.7); G.en.anim(e, dt); G.en.pose(e);
    if (e.hm) { this.hat.matrix.copy(e.hm).multiply(HM); this.hat.matrixWorldNeedsUpdate = true; }
  }
  // Menü açıkken kamera: çerçi ekranın solunda kalır
  view(aspect, fov, pos, quat) { this.at(-1.35, 2.2, 4.35, pos); const a = this.at(-0.45, 1.88, 0.1), up = this.dir, d = a.sub(pos), an = Math.atan(0.64 * aspect * Math.tan((fov * PI) / 360)); d.applyAxisAngle(up, -an); quat.setFromRotationMatrix(MX.lookAt(pos, d.add(pos), up)); }
}
const V1 = V(), V2 = V(), MX = new THREE.Matrix4(), HM = new THREE.Matrix4().compose(V(0, 0.245, -0.03), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.14, 0, 0.09)), V(1.12, 1.12, 1.12));
