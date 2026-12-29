import * as THREE from 'three';
import { rand, clamp, tangent, randDir, pick } from './util.js';
import { worldModels, pumpkin, LOOK } from './models.js';
import { PLANTS } from './cards.js';
import { PETALS } from './fx.js';
import { S } from './audio.js';

const V = () => new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), a = V(), b = V();
const cyl = (r, R, h, s = 8) => new THREE.CylinderGeometry(r, R, h, s > 7 ? s * 3 : s), ico = (r, d = 1) => new THREE.IcosahedronGeometry(r, d ? d + 1 : 0), Z0 = 0;
// Işık huzmesinin kenarı bakış açısına göre erir
const soft = (sh) => { sh.vertexShader = 'varying vec3 bN, bV;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nbN = normalMatrix * normal; bV = -mvPosition.xyz;'); sh.fragmentShader = 'varying vec3 bN, bV;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= pow(abs(dot(normalize(bN), normalize(bV))), 2.2) * smoothstep(1., 9., length(bV));'); };
const mesh = (g) => (typeof g === 'function' ? g() : g);
const CHALL = [
  { id: 'hs', text: (n) => `${n} headshot yap`, n: 9, t: 22 }, { id: 'jug', text: (n) => `${n} kafayı havada vur`, n: 3, t: 30 },
  { id: 'streak', text: (n) => `Iskalamadan ${n} headshot`, n: 6, t: 30 }, { id: 'stomp', text: (n) => `${n} kafaya zıplayıp bas`, n: 3, t: 32 }, { id: 'safe', text: () => 'Hasar almadan dayan', n: 1, t: 20 },
];

export class World {
  constructor(scene, G) {
    this.G = G; this.scene = scene; this.g = worldModels(); this.sock = Array.from({ length: 15 }, () => { const s = pumpkin('piyon', 1); s.scale.setScalar(1.05); s.castShadow = true; return s; }); this.plots = []; this.pads = []; this.geysers = []; this.items = []; this.bell = this.chest = this.ch = null; this.gt = 3;
    this.root = new THREE.Group(); scene.add(this.root);
    this.beamGeo = cyl(0.25, 0.7, 30, 10); this.beamGeo.translate(0, 15, 0);
    // Yukarı doğru sönen ışık huzmesi
    const n = this.beamGeo.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const k = Math.max(0, 1 - this.beamGeo.attributes.position.getY(i) / 30) ** 1.6; c.fill(k, i * 3, i * 3 + 3); } this.beamGeo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    // Kafanın düşeceği yer
    this.dots = new THREE.InstancedMesh(ico(0.09, 0), new THREE.MeshBasicMaterial({ fog: false }), 26); this.dots.frustumCulled = false; this.dots.count = 0; scene.add(this.dots);
    this.mark = new THREE.Mesh(new THREE.TorusGeometry(1, 0.045, 5, 36), new THREE.MeshBasicMaterial({ fog: false })); this.mark.visible = false; scene.add(this.mark);
  }
  beam(col, k = 0.2) { return new THREE.Mesh(this.beamGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, onBeforeCompile: soft })); }
  clear() { this.root.clear(); this.plots = []; this.pads = []; this.geysers = []; this.items = []; this.bell = this.chest = this.ch = null; this.mark.visible = false; this.dots.count = 0; }
  add(dir, geo, beam) { const o = new THREE.Group(), m = mesh(geo); o.add(m); const it = { dir: dir.clone(), o, m, yaw: rand(6.28), g: 0 }; if (beam) { it.beam = this.beam(beam); o.add(it.beam); } this.root.add(o); this.items.push(it); return it; }

  build(nPlots, biome) {
    this.clear(); const G = this.G, R = G.planet.R, used = [];
    const far = 1 + (R - 54) / 70, spot = (lo, hi, gap, front) => { if (!front) { lo *= far; hi *= far; gap *= far; } let best = null, bs = -1; for (let i = 0; i < 60 || (!best && i < 600); i++) { const s = tangent(randDir(V()), G.p.dir).normalize(); if (front) s.multiplyScalar(0.35).add(G.p.fwd).normalize(); const arc = rand(lo, i < 60 ? hi : hi + 30) / R, d = G.p.dir.clone().multiplyScalar(Math.cos(arc)).addScaledVector(s, Math.sin(arc)); if (G.planet.n(d) < -0.007 || G.planet.colliders.some((c) => c.dir.dot(d) > Math.cos(4 / R))) continue; const m = Math.min(99, ...used.map((u) => Math.acos(clamp(u.dot(d), -1, 1)) * R)); if (m > bs) { bs = m; best = d; } if (m > gap) break; } used.push(best); return best; };
    for (let i = 0; i < nPlots; i++) { const p = this.add(spot(i ? 26 : 13, i ? 66 : 17, 24, !i), this.g.pot, '#ffcf9a'); p.seeds = []; p.ring = this.trace(p.dir, this.catchR()); p.socks = [0, 1, 2].map((k) => { const s = this.sock[i * 3 + k]; s.position.set(Math.cos(k * 2.094) * 1.1, 0.8, Math.sin(k * 2.094) * 1.1); s.rotation.y = 1.571 - k * 2.094; s.visible = false; p.o.add(s); return s; }); this.plots.push(p); }
    this.bell = this.add(spot(24, 60, 15), this.g.bell, '#ffd080'); this.bell.ding = mesh(this.g.ding); this.bell.ding.position.y = 2.56; this.bell.o.add(this.bell.ding); this.bell.sw = 0;
    this.chest = this.add(spot(30, 70, 15), this.g.chest, '#a8ffc0'); this.chest.st = 0;
    for (let i = 0; i < (biome.pads || 0); i++) this.pads.push(this.add(spot(10, 100, 12), this.g.pad));
    this.gt = 3;
  }
  catchR() { return this.G.run.dark < 0 ? 5.5 : 4.3; }
  // Zemine oturan ince, kesikli iz. Kafa içine düşecekse parlar
  trace(dir, r) {
    const P = this.G.planet, x = tangent(randDir(V()), dir).normalize(), y = V().crossVectors(dir, x), pos = [], idx = [], N = 40, S = 4, q = V();
    for (let i = 0; i < N; i++) for (let k = 0; k <= S; k++) { const t = ((i + (k / S) * 0.55) / N) * Math.PI * 2; for (const w of [-0.035, 0.035]) { const A = (r + w) / P.R; q.copy(dir).multiplyScalar(Math.cos(A)).addScaledVector(x, Math.sin(A) * Math.cos(t)).addScaledVector(y, Math.sin(A) * Math.sin(t)).normalize(); q.multiplyScalar(P.surf(q) + 0.07); pos.push(q.x, q.y, q.z); } if (k < S) { const b = pos.length / 3 - 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffdca0', transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false })); m.frustumCulled = false; this.root.add(m); return m;
  }
  dist(d) { return Math.acos(clamp(d.dot(this.G.p.dir), -1, 1)) * this.G.planet.R; }
  arc(x, y) { return Math.acos(clamp(x.dot(y), -1, 1)) * this.G.planet.R; }
  open() { return this.plots.filter((p) => !p.done); }
  nearestPlot(dir) { return this.open().sort((x, y) => y.dir.dot(dir) - x.dir.dot(dir))[0]; }

  // Kafa yere düştü: saksıya denk geldi mi?
  land(dir, type, n, f) {
    const p = this.nearestPlot(dir); if (!p || this.arc(p.dir, dir) > this.catchR()) return false;
    this.feed(p, type, n, f); return true;
  }
  feed(p, type, n = 1, f) {
    const G = this.G; if (p.done) return; G.run.fed = (G.run.fed || 0) + 1; for (let i = 0; i < n && p.seeds.length < 3; i++) p.seeds.push(type); G.onFeed(p, f);
    this.socks(p); a.copy(p.dir).multiplyScalar(G.planet.surf(p.dir) + 1.2); G.fx.burst(a, { n: 30, color: [PLANTS[type]?.col || '#fff', '#fff'], speed: 7, size: 0.05, dir: p.dir, glow: 3 });
    G.fx.ring(p.dir, 7, 0.6, PLANTS[type]?.col || '#fff'); S.plant(p.seeds.length);
    if (p.seeds.length >= 3) this.grow(p); else G.say(`${p.seeds.length}/3`, 'gold', a.clone().addScaledVector(p.dir, 2));
  }
  socks(p) { p.socks.forEach((s, i) => { const t = p.seeds[i]; s.visible = !!t && !p.done; if (t) { const [tn, gl] = LOOK[t] || LOOK.piyon, u = s.material.userData.u; u.uTint.value.set(tn || '#000'); u.uGlow.value.set(gl).multiplyScalar(1.4); } }); }
  grow(p) {
    if (this.G.range) return this.G.range.full(p);
    const G = this.G, cnt = {}, jok = p.seeds.filter((s) => s === 'ucan').length; for (const s of p.seeds) if (s !== 'ucan') cnt[s] = (cnt[s] || 0) + 1;
    const top = Object.entries(cnt).sort((x, y) => y[1] - x[1])[0] || ['tukuruk', 0], n = top[1] + jok, type = n >= 2 ? top[0] : 'surpriz', k = n >= 3 ? 2 : 1, D = PLANTS[type];
    p.done = type; p.ring.visible = false; p.k = k; p.cd = 0; this.socks(p); p.beam.material.color.set(D.col).multiplyScalar(0.1);
    p.plant = mesh(this.g[type]); p.plant.position.y = 0.45; p.plant.scale.setScalar(0.01); p.o.add(p.plant); p.g = 0; p.size = type === 'piyon' ? 1.6 : k > 1 ? 1.35 : 1.1;
    G.seed(G.planet.paint(p.dir, 13, 1)); G.fx.ring(p.dir, 16, 0.9, D.col, { th: 2 }); G.boom(a.copy(p.dir).multiplyScalar(G.planet.surf(p.dir) + 1).clone(), 9, 90, { heads: false });
    D.f?.(G, k); G.run.plots++; if (k > 1) G.run.triples++; S.level(); G.shake(0.4);
    G.toast(`${k > 1 ? 'ÜÇLEME! ' : ''}${D.name}`, D.fruit + (type === 'migfer' ? '' : (k > 1 && type !== 'surpriz' ? ' (iki kat)' : '') + (G.noHeal() || (G.zor() && k < 2) ? '' : ', +1 kalp'))); G.onPlot(p, type);
  }

  startBell() {
    const B = this.bell; if (!B || B.used || this.ch) return; B.used = true; B.sw = 1.4; B.beam.visible = false; S.bell(); const G = this.G, c = pick(CHALL);
    this.ch = { c, n: 0, t: c.t, need: c.n }; G.say('ÇAN GÖREVİ', 'big'); for (let i = 0; i < 7 + G.stage * 2; i++) G.spawnNear(null, 12, 24);
  }
  event(id, n = 1, set) { const c = this.ch; if (!c || c.c.id !== id) return; c.n = set ? n : c.n + n; if (c.n >= c.need) this.endBell(true); }
  endBell(ok) { const G = this.G; this.ch = null; if (ok) { G.run.bells++; S.level(); G.toast('Görev tamam', 'Güçlü bir kart seç'); G.pend.push('rare'); } else { S.fail(); G.toast('Görev kaçtı', 'Çan sustu'); } }

  startChest() {
    const c = this.chest; if (!c || c.st) return; c.st = 1; S.bell(); const G = this.G; G.say('SANDIK BEKÇİLERİ', 'big'); c.guards = [];
    for (let i = 0; i < 3 + Math.min(3, G.stage); i++) { const d = tangent(randDir(V()), c.dir).normalize(), ar = 5 / G.planet.R, e = G.en.spawn(pick(['piyon', 'migfer', 'zipzip']), c.dir.clone().multiplyScalar(Math.cos(ar)).addScaledVector(d, Math.sin(ar)), true); c.guards.push(e); }
  }
  // Pazar kurulunca çan ve sandık kalkar
  tidy() { for (const k of ['bell', 'chest']) { const it = this[k]; if (!it) continue; this.root.remove(it.o); this.items = this.items.filter((x) => x !== it); this[k] = null; } this.ch = null; for (const q of this.plots) q.beam.visible = false; }
  // Mermi çan veya sandığa çarptı mı?
  ray(o, d) {
    let best = null; for (const [it, h, r, kind] of [[this.bell, 1.9, 0.95, 'bell'], [this.chest, 0.7, 1.15, 'chest']]) {
      if (!it) continue; b.copy(it.dir).multiplyScalar(this.G.planet.surf(it.dir) + h).sub(o); const m = b.dot(d); if (m < 0) continue; const q = b.lengthSq() - m * m; if (q < r * r && (!best || m < best.t)) best = { t: m, kind, it }; }
    return best;
  }
  hit(k) { if (k.kind === 'bell') { this.bell.sw = 1; this.bell.used ? S.ting() : this.startBell(); } else this.startChest(); }

  // Nişan alınan kafanın uçuşunu göster
  preview(e, d, pow, v0) {
    const { en, planet } = this.G; if (!e) { this.mark.visible = false; this.dots.count = 0; return; }
    const pos = e.hw.clone(), vel = v0 ? v0.clone() : en.launchVel(e, d, pow, V()), dt = v0 ? 1 / 60 : 0.045, sk = v0 ? 5 : 2, gr = v0 ? en.shotGrav() : en.grav(), up = V(), m = new THREE.Matrix4(); let n = 0;
    for (let i = 0; i < (v0 ? 240 : 90); i++) { up.copy(pos).normalize(); vel.addScaledVector(up, -gr * dt); pos.addScaledVector(vel, dt); up.copy(pos).normalize(); if (i % sk === 0 && n < 26 && (!v0 || i > 9)) this.dots.setMatrixAt(n++, m.makeTranslation(pos.x, pos.y, pos.z)); if (pos.length() < planet.surf(up) + 0.25) break; }
    const near = e.type !== 'bomba' && this.nearestPlot(up), ok = near && this.arc(near.dir, up) < this.catchR(), s = e.type === 'bomba' ? 4 : ok ? 1.3 : 0.9; const col = e.type === 'bomba' ? '#ff4030' : ok ? '#ffe27a' : '#d9ccff';
    this.mark.visible = true; this.mark.position.copy(up).multiplyScalar(planet.surf(up) + 0.25); this.mark.quaternion.setFromUnitVectors(b.set(0, 0, 1), up); this.mark.scale.set(s, s, 1); this.mark.material.color.set(col).multiplyScalar(ok ? 1.5 : 1); this.dots.material.color.copy(this.mark.material.color); this.dots.count = n; this.dots.instanceMatrix.needsUpdate = true; this.aimOk = ok; this.aimP = ok ? near : null;
  }

  update(dt) {
    const G = this.G, P = G.planet, p = G.p, live = G.mode === 'play' && !G.nova && !G.shopOn;
    for (const it of this.items) {
      it.g = Math.min(1, it.g + dt * 1.6); const s = it.pop ? 0 : 1 - (1 - it.g) ** 3; it.o.position.copy(it.dir).multiplyScalar(P.surf(it.dir) - 0.12); it.o.quaternion.setFromUnitVectors(UP, it.dir).multiply(new THREE.Quaternion().setFromAxisAngle(UP, it.yaw)); it.m.scale.setScalar(Math.max(0.001, s));
      if (it.beam) it.beam.scale.set(1 + Math.sin(G.t * 3) * 0.1, 1, 1 + Math.sin(G.t * 3) * 0.1);
    }
    if (this.bell) { this.bell.sw *= Math.exp(-1.2 * dt); this.bell.ding.rotation.x = Math.sin(G.t * 9) * this.bell.sw * 0.7; }
    if (!live) return;
    for (const pl of this.plots) {
      const lit = this.mark.visible && this.aimP === pl; pl.ring.material.opacity += ((lit ? 0.85 : 0.3) - pl.ring.material.opacity) * Math.min(1, dt * 10);
      if (pl.plant) { pl.gg = Math.min(1, (pl.gg || 0) + dt * 1.8); const c = pl.gg; pl.plant.scale.setScalar(Math.max(0.01, (1 + 2.7 * (c - 1) ** 3 + 1.7 * (c - 1) ** 2) * pl.size * (pl.done === 'piyon' ? Math.min(1, Math.max(0.01, (this.dist(pl.dir) - 0.8) / 1.4)) : 1))); }
      if (!pl.done) continue; pl.cd -= dt; const d = this.dist(pl.dir);
      if (pl.done === 'piyon' && pl.cd <= 0) { a.copy(pl.dir).multiplyScalar(P.surf(pl.dir) + 2.8); const e = G.near(a, 19); if (e) { pl.cd = 0.55 / pl.k; const o = a.clone(); b.copy(e.bw).sub(o); G.fx.tracer(o, e.bw, 0.06); G.fx.flash(o, 0.5, '#ffb060', 0.07); G.en.hitBody(e, 42, b.normalize().clone(), 3); } }
      if (pl.done === 'zipzip' && d < 2 && p.h < 0.5 && p.ground) this.launch(20);
      if (pl.done === 'sondurucu') for (const e of G.en.list) if (!e.boss && this.arc(e.dir, pl.dir) < 13) e.slow = Math.max(e.slow, 0.12);
    }
    for (const m of this.pads) { if (this.dist(m.dir) < 1.7 && p.h < 0.5 && p.ground) { this.launch(17); m.g = 0.35; } for (const e of G.en.list) if (e.h <= 0 && !e.boss && e.st === 'walk' && this.arc(e.dir, m.dir) < 1.5) { e.vh = 9; m.g = 0.35; } }
    if (this.ch) { const c = this.ch; c.t -= dt; if (c.t <= 0) this.endBell(c.c.id === 'safe'); }
    const c = this.chest; if (c?.st === 1 && c.guards.every((e) => e.st === 'dead' || !G.en.list.includes(e))) { c.st = 2; c.beam.visible = false; c.pop = true; a.copy(c.dir).multiplyScalar(P.surf(c.dir) + 1); G.fx.burst(a, { n: 50, color: ['#ffc46a', '#fff0c0'], speed: 10, size: 0.05, glow: 4 }); S.level(); G.run.chests++; G.pend.push('weapon'); }
    if (G.biome.geyser) { this.gt -= dt; if (this.gt <= 0) { this.gt = Math.max(0.8, 2.2 - G.stage * 0.2); const lead = V().copy(p.dir).multiplyScalar(P.R).addScaledVector(p.v, rand(0, 1.1)).addScaledVector(tangent(randDir(V()), p.dir), rand(5)).normalize(); this.geysers.push({ dir: lead, t: 1.1 }); G.fx.ring(lead, 3, 1.1, '#ff7a2c', { r0: 2.9, linear: true, th: 1.6 }); }
      for (const g of this.geysers) { g.t -= dt; if (Math.random() < dt * 25) G.fx.burst(a.copy(g.dir).multiplyScalar(P.surf(g.dir) + 0.2), { n: 1, color: '#ff8a3c', speed: 3, dir: g.dir, size: 0.08 }); if (g.t <= 0) { const at = V().copy(g.dir).multiplyScalar(P.surf(g.dir) + 0.6); G.fx.burst(at, { n: 40, color: ['#ff5a2c', '#ffd24a'], speed: 13, dir: g.dir, spread: 0.45, size: 0.2, glow: 2.4 }); G.boom(at, 3.2, 120, { hurt: true, heads: true, quiet: true, why: 'geyser' }); } } this.geysers = this.geysers.filter((g) => g.t > 0); }
  }
  launch(v) { const G = this.G, p = G.p; p.vh = v; p.ground = false; p.h = 0.6; p.air = G.stats.jumps; S.jump(); S.stomp(); G.fx.burst(G.center, { n: 14, color: PETALS, speed: 5, petal: true, life: 1.2 }); }
}
