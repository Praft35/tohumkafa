import * as THREE from 'three';
import { rand, clamp, tangent, randDir } from './util.js';
import { enemyParts, LOOK } from './models.js';
import { PETALS } from './fx.js';
import { real } from './assets.js';
import { S } from './audio.js';

export const DEF = {
  piyon: { hp: 60, spd: 4.5, y: 1.76, r: 0.4, xp: 1, col: '#ff8a3c' },
  migfer: { hp: 110, spd: 4.0, y: 1.76, r: 0.42, xp: 2, hat: 1, col: '#ffc53a' },
  zipzip: { hp: 25, spd: 4.5, y: 0.8, r: 0.4, xp: 1, col: '#4fe8c8', hop: true },
  tukuruk: { hp: 45, spd: 3.4, y: 1.7, r: 0.4, xp: 2, range: 15, col: '#ff6fc4' },
  sondurucu: { hp: 170, spd: 4.2, y: 1.8, r: 0.41, xp: 3, col: '#5aa8ff' },
  bomba: { hp: 40, spd: 7.2, y: 1.76, r: 0.4, xp: 2, col: '#ff4030' },
  kalkan: { hp: 90, spd: 3.5, y: 1.76, r: 0.41, xp: 3, seed: 'migfer', col: '#ffc53a' },
  ucan: { hp: 30, spd: 4.6, y: 0.78, r: 0.4, xp: 2, range: 13, fly: 4.2, col: '#c9a4ff' },
  // Dünyalara özel. m: kullandığı beden, tint: beden rengi, seed: hangi tohum sayılır
  orak: { hp: 80, spd: 4.4, y: 1.76, r: 0.41, xp: 3, m: 'kalkan', tint: '#ffd890', seed: 'piyon', col: '#ffd040' },
  sis: { hp: 45, spd: 3.8, y: 1.7, r: 0.4, xp: 3, m: 'tukuruk', tint: '#a8e0c0', seed: 'tukuruk', col: '#b8ffd0' },
  kayan: { hp: 55, spd: 5, y: 1.76, r: 0.4, xp: 3, m: 'piyon', tint: '#a8d8ff', seed: 'sondurucu', col: '#a8ecff' },
  kostebek: { hp: 90, spd: 4, y: 1.8, r: 0.41, xp: 3, m: 'sondurucu', tint: '#a86048', seed: 'migfer', col: '#ff6a2c' },
  seken: { hp: 60, spd: 4, y: 1.76, r: 0.42, xp: 3, m: 'migfer', tint: '#d0d8ff', seed: 'zipzip', col: '#d8e0ff' },
  kral: { hp: 200, spd: 3.6, y: 1.76, r: 0.42, xp: 40, hat: 10, headHp: 24, scale: 4.2, col: '#ff4a5f' },
};
export const BOSS = { migfer: 'DEV MİĞFER', zipzip: 'DEV ZIPZIP', tukuruk: 'BAŞ BÜYÜCÜ', kral: 'KARANLIK KRAL', orak: 'HASAT BAŞI', sis: 'SİS ANASI', kayan: 'BUZKIRAN', kostebek: 'KÖR KÖSTEBEK', seken: 'AY DEVİ' };
// Ölüm ekranı: seni kim vurdu
export const WHO = { piyon: 'Baltalı bir asker', migfer: 'Miğferli bir asker', zipzip: 'Zıplayan bir horoz', sondurucu: 'Tohum hırsızı', kalkan: 'Kalkanlı bir asker', orak: 'Bir orakçı', sis: 'Bir sis hayaleti', kayan: 'Bir kızakçı', kostebek: 'Bir köstebek', seken: 'Bir ay cambazı', ucan: 'Uçan bir kafa', tukuruk: 'Bir büyücü' };
const CAP = 200, toolMat = (n) => real(n, { flash: 1, env: 0.8 });
const V = () => new THREE.Vector3();
const up = V(), to = V(), a = V(), b = V(), right = V(), sc = V(), mv = V();
const H = new THREE.Matrix4(), W = new THREE.Matrix4(), X = new THREE.Matrix4(), ONE = V().set(1, 1, 1), base = new THREE.Matrix4(), L = new THREE.Matrix4(), M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), T = new THREE.Matrix4();
const gone = (e) => e.st === 'dead' || e.st === 'launched';

export class Enemies {
  constructor(scene, G) {
    this.G = G; this.list = []; this.npc = []; this.fly = []; this.orbs = []; this.waves = [];
    const P = (this.P = enemyParts()); this.mesh = {}; this.nw = {};
    const mk = (k, p, cap, x = {}) => { const g = p.geo, at = (n, s) => g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(cap * s), s).setUsage(THREE.DynamicDrawUsage)); at('aFlash', 1); if (x.an) at('aAn', 4); if (x.tint) { at('aTint', 3); at('aGlow', 3); }
      const m = new THREE.InstancedMesh(g, p.mat, cap); if (p.depth) m.customDepthMaterial = p.depth; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.count = 0; if (x.an) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3).setUsage(THREE.DynamicDrawUsage); scene.add(m); this.mesh[k] = m; };
    this.tint = {}; for (const t in DEF) this.tint[t] = new THREE.Color(DEF[t].tint || '#fff');
    for (const t in P.chars) { mk(t, P.chars[t], t === 'kral' ? 4 : CAP, { an: 1 }); const r = P.chars[t].rig; r.hb = r.bone('Neck'); r.rh = r.bone('R Hand'); r.ua = r.bone('R UpperArm'); r.sp = r.bone('Spine2'); r.hp = V().fromArray(r.head); if (r.grip) { r.gm = new THREE.Matrix4().makeBasis(...r.grip.slice(0, 3).map((v) => V().fromArray(v))).setPosition(...r.grip[3]); r.sh = V().fromArray(r.rest['R UpperArm']); } }
    mk('head', P.head, 420, { tint: 1 }); mk('cloak', P.cloak, CAP); mk('pot', P.hats.pot, CAP); mk('crown', P.hats.crown, 8); mk('shield', P.shield, CAP); for (const t in P.tool) mk('t_' + t, { geo: P.tool[t][1], mat: toolMat(P.tool[t][0]) }, t === 'kral' ? 4 : CAP);
    this.look = Object.fromEntries(Object.entries(LOOK).map(([k, [t, g]]) => [k, [new THREE.Color(t || '#000'), new THREE.Color(g)]])); this.cam = V().set(0, 60, 0);
    this.orbMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.2, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff5a86').multiplyScalar(5) }), 90);
    this.orbMesh.frustumCulled = false; this.orbMesh.count = 0; scene.add(this.orbMesh);
  }
  clear() { this.list.length = this.fly.length = this.orbs.length = this.waves.length = 0; }
  grav() { return 15 * this.G.biome.grav; }
  // Topla atılan kafa hızlıdır, olağan yerçekiminde yörüngeye girer. Gezegenin büyüklüğü ne olursa olsun yay aynı kalsın
  shotGrav() { return 676 / this.G.planet.R + (this.G.biome.grav < 0.8 ? 9 : 13); }

  spawn(type, dir, elite = false, boss = false) {
    const D = DEF[type], G = this.G, x = G.diff, king = type === 'kral';
    const e = { type, m: D.m || type, D, dir: dir.clone().normalize(), h: D.fly || 0, vh: 0, kv: V(), elite, boss: boss || king, n: boss || king ? 3 : elite ? 2 : 1,
      hp: D.hp * x.hp * (elite ? 2.6 : 1), hat: D.hat || 0, headHp: D.headHp || 1, sc: (D.scale || 1) * rand(0.94, 1.08) * (elite ? 1.45 : 1), face: V(),
      st: 'rise', t: 0.7, tx: 0, tz: 0, vx: 0, vz: 0, flash: 0, ph: rand(6), cd: rand(0.5, 2), head: true, hw: V(), bw: V(), arm: 0, spin: 0, cy: rand(1), clip: 'run', ct: 0, lame: Math.random() < 0.3, f0: 0, f1: 0, mx: 0, fd: 1, slow: 0, hopT: rand(1), th: rand(0.5), eat: 0, stole: false, ram: 0, shHp: 170, broken: type !== 'kalkan' };
    if (elite) e.hat += 1 + (G.stage > 1 ? 1 : 0);
    if (e.boss) {
      if (king) e.sc = D.scale; else { e.sc = type === 'zipzip' ? 3.4 : 2.5; e.hat = type === 'migfer' ? 7 : 3; e.headHp = 16; }
      e.hat = Math.round(e.hat * x.boss); e.headHp = Math.round(e.headHp * x.boss); e.hat0 = e.hat; e.hp0 = e.headHp; e.t = 2; e.rise = 2; e.hp = 200;
    }
    tangent(e.face.copy(G.p.dir).sub(e.dir), e.dir).normalize();
    this.pose(e); this.list.push(e);
    G.fx.burst(e.bw, { n: e.boss ? 60 : 8, color: ['#3a2a1c', '#5a4028', '#241a12'], speed: e.boss ? 12 : 5, size: 0.11, dir: e.dir, glow: 0.8 });
    return e;
  }
  sink(e) { return e.st === 'rise' ? Math.max(0, e.t / (e.rise || 0.7)) * 2.2 * e.sc : 0; }
  // Koşu döngüsü katedilen yola bağlı: ayaklar yerde kaymaz
  anim(e, dt = 0) {
    const c = this.P.chars[e.m]; if (!c) return; const C = c.rig.clips;
    if (C.hop) { const q = (e.h > 0 ? clamp(0.4 - e.vh * 0.075) : 0.7 + 0.2 * Math.sin(e.ph)) * 10.99; e.f0 = q | 0; e.f1 = e.f0 + 1; e.mx = q - e.f0; return; }
    const v = (e.sp || 0) / e.sc, want = v < 1.2 ? 'walk' : e.lame && v < 5 ? 'limp' : v < 4.9 ? 'run' : 'fast'; e.ct = want === e.clip ? 0 : e.ct + dt; if (e.ct > 0.16) { e.clip = want; e.ct = 0; }
    const k = C[e.clip]; e.cy = (e.cy + dt * Math.max(e.st === 'rise' ? 0.6 : 0.12, (v / k.stride) * 1)) % 1; const q = e.cy * k.n, f = Math.min(k.n - 1, q | 0); e.f0 = k.start + f; e.f1 = k.start + ((f + 1) % k.n); e.mx = q - f;
  }
  // Gövdenin dünya matrisi: çizim ve isabet aynı yerden okur
  xform(e, m) {
    this.basis(e, m); const dead = e.st === 'dead', R = this.G.planet; if (e.st === 'launched') a.copy(e.lp); else a.copy(e.dir).multiplyScalar(R.surf(e.dir) + e.h - this.sink(e) - (dead ? (1 - clamp(e.t / 0.5)) * 0.7 * e.sc : 0));
    m.setPosition(a); let k = e.sc, sq = 1, fall = 0; if (e.type === 'zipzip') sq = 1 + clamp(e.vh * 0.02, -0.1, 0.12); if (e.type === 'bomba' && e.st === 'wind') k *= 1 + 0.03 * Math.sin(e.t * 60);
    if (dead) { const g = clamp((e.t0 - e.t) / 0.5); fall = g * g * 1.5 * e.fd; }
    T.compose(a.set(0, dead ? 0.1 * k * Math.abs(fall) : 0, 0), Q.setFromEuler(E.set(e.tx - fall, 0, e.tz)), sc.set(k / Math.sqrt(sq), k * sq, k / Math.sqrt(sq))); return m.multiply(T);
  }
  neck(e, out) { // baş merkezinin gövde içindeki yeri
    const c = this.P.chars[e.m]; if (!c) return out.set(0, e.D.y, 0.02); const r = c.rig; r.mat(r.hb, e.f0, e.f1, e.mx, H); out.copy(r.hp).applyMatrix4(H);
    if (e.type === 'zipzip') { out.y += 0.1; out.z += 0.02; return out.multiplyScalar(2); } out.y += 0.17; out.z += 0.03; return out;
  }
  pose(e) {
    this.anim(e); this.xform(e, base); this.neck(e, e.hw).applyMatrix4(base);
    a.copy(e.dir).multiplyScalar(this.G.planet.surf(e.dir) + e.h - this.sink(e)); e.bw.copy(a).addScaledVector(e.dir, (e.type === 'zipzip' ? 0.4 : e.type === 'ucan' ? 0.25 : 0.95) * e.sc);
  }

  ray(o, d, max = 90, skip) {
    const P = this.G.planet; let t = 0;
    for (; t < max; t += 0.9) { a.copy(o).addScaledVector(d, t); const l = a.length(); if (l > P.R * 1.35 && a.dot(d) > 0) { t = max; break; } if (l < P.surf(b.copy(a).divideScalar(l))) break; }
    let best = { t, kind: t < max ? 'ground' : 'none' };
    const sph = (c, r) => { a.copy(c).sub(o); const m = a.dot(d); if (m < 0) return -1; const q = a.lengthSq() - m * m; return q > r * r ? -1 : m - Math.sqrt(r * r - q); };
    for (const e of this.list) {
      if (skip?.has(e) || gone(e)) continue;
      const th = e.head ? sph(e.hw, e.D.r * e.sc * (e.boss ? 1.08 : 1.15)) : -1;
      let tb = sph(e.bw, 0.5 * e.sc); const t2 = sph(a.copy(e.bw).addScaledVector(e.dir, -0.52 * e.sc).clone(), 0.42 * e.sc); if (t2 > 0 && (tb < 0 || t2 < tb)) tb = t2;
      if (th > 0 && (tb < 0 || th < tb + 0.4 * e.sc)) { if (th < best.t) best = { t: th, kind: 'head', e }; } else if (tb > 0 && tb < best.t) best = { t: tb, kind: 'body', e };
    }
    for (const f of this.fly) { if (f.hat || f.dead || f.pet || f.t < 0.12 || skip?.has(f)) continue; const x = sph(f.pos, 0.95); if (x > 0 && x < best.t) best = { t: x, kind: 'fly', f }; }
    for (const s of this.orbs) { const x = sph(s.pos, 0.55); if (x > 0 && x < best.t) best = { t: x, kind: 'orb', s }; }
    best.pos = o.clone().addScaledVector(d, best.t);
    return best;
  }

  // Kalkan önden gelen mermiyi durdurur: yandan, arkadan ya da yukarıdan vur
  blocks(e, d) { return !e.broken && e.st !== 'hit' && d.dot(e.face) < -0.4 && d.dot(e.dir) > -0.55; }
  flinch(e, d, k) { const f = d.dot(e.face), s = d.dot(right.crossVectors(e.dir, e.face)); const z = e.boss ? 0.15 : 1; e.vx += f * k * z; e.vz -= s * k * z; }

  hitBody(e, dmg, d, push = 3, pop = false) {
    if (gone(e)) return false;
    e.hp -= dmg; e.flash = Math.max(e.flash, e.boss ? 0.35 : 1);
    if (e.boss) { if (e.hp <= 0) { e.hp = 200; return this.hitHead(e, d); } return false; } // gövde hasarı da birikip kafaya işler
    e.slow = Math.max(e.slow, 0.22); this.flinch(e, d, 9); e.kv.addScaledVector(tangent(a.copy(d), e.dir), push);
    if (e.st === 'wind' && push > 4) { e.st = 'walk'; e.cd = 0.6; }
    if (e.hp <= 0) { this.kill(e, d, pop && e.hat <= 0); return true; }
    return false;
  }
  // true: kafa koptu
  hitHead(e, d, { pow = 1, stomp = false, n = 1 } = {}) {
    const G = this.G; if (gone(e) || !e.head) return false;
    if (e.hat > 0) {
      e.hat -= stomp ? 2 : n; e.flash = 1; this.flinch(e, d, 16); S.ting(); G.fx.burst(e.hw, { n: 10, color: ['#fff', '#ffc46a'], speed: 9, size: 0.03, life: 0.4, glow: 4 });
      if (e.hat <= 0) { this.fly.push(this.mkFly(e, d, true)); if (e.boss) { G.say(e.type === 'kral' ? 'TAÇ DÜŞTÜ!' : 'ZIRH KIRILDI!', 'big up'); G.shake(0.5); } }
      return false;
    }
    e.headHp -= stomp ? 2 : n; this.flinch(e, d, 20);
    if (e.headHp > 0) { e.flash = 1; S.body(); G.fx.burst(e.hw, { n: 10, color: ['#c8641c', '#e08a2c', '#a8481a'], speed: 7, size: 0.07, glow: 1 }); return false; }
    this.kill(e, d, true, pow); return true;
  }
  // Rastgelelik yok: kafa, önizlemede gördüğün yere düşer
  launchVel(e, d, pow, out) { return out.copy(d).multiplyScalar(9.5 * pow).addScaledVector(e.dir, 6 + pow * 0.6); }
  mkFly(e, d, hat, pow = 1) {
    return { type: e.type, rare: hat ? null : e.rare, hat, sc: e.sc, n: Math.min(3, e.n + (e.rare === 'ikiz' ? 1 : 0)), own: this.G.shooting() || this.G.stomping, jug: 0, pos: e.hw.clone(), vel: this.launchVel(e, d, hat ? 0.7 : pow, V()), ax: randDir(), spin: rand(7, 15), ang: 0, t: 0, hits: 0, col: e.D.col, big: e.boss, fire: e.burn > 0 && !hat ? 1.5 : 0, q0: new THREE.Quaternion().setFromRotationMatrix(this.basis(e, base)) };
  }
  kill(e, d, head, pow = 1) {
    const G = this.G; if (gone(e)) return;
    e.st = 'dead'; e.t = e.t0 = e.boss ? 3 : 1.7; e.arm = 0; e.fd = d.dot(e.face) > 0.2 ? -1 : 1; e.flash = 0.7; if (e.stole) e.n = Math.min(3, e.n + 1);
    if (head) {
      e.head = false; this.fly.push(this.mkFly(e, d, false, pow));
      G.fx.burst(e.hw, { n: 14, color: ['#c8641c', '#e08a2c', '#a8481a', '#d8b870'], speed: 6, size: 0.075, dir: d, spread: 0.8, glow: 1 }); G.fx.burst(e.hw, { n: 9, color: [e.D.col, '#ffb050'], speed: 5, size: 0.028, life: 1.1, glow: 3 });
      G.fx.burst(e.hw, { n: 7, color: PETALS, speed: 5, size: 0.13, life: 1.6, petal: true, glow: 1.1 });
      G.fx.flash(e.hw, 0.8 * Math.sqrt(e.sc), '#ffb868', 0.09); e.vx += d.dot(e.face) * 5;
    } else { G.fx.burst(e.bw, { n: 14, color: ['#c8a45a', '#a8843c', '#5a4a34'], speed: 5, size: 0.07, glow: 1 }); if (e.type === 'bomba') { e.t = 0.02; this.blow(e.bw.clone()); } }
    G.onKill(e, head);
  }
  blow(at) { const b = this.G.stats.bomb; this.G.boom(at, b > 1 ? 7 : 4, 130, { hurt: !b, heads: true, why: 'bomba' }); }
  // Havadaki kafaya vuruş: yeniden fırlat, değeri artsın
  juggle(f, d, pow) { up.copy(f.pos).normalize(); f.jug++; f.own = true; f.n = Math.min(3, f.n + 1); f.t = 0; f.hits = 0; f.vel.copy(d).multiplyScalar(7.5 * pow).addScaledVector(up, 8.5); f.spin += 6; }
  // En yakın boş saksıya kendiliğinden uçan ikiz kafa
  twin(from, type, n = 1) {
    const p = this.G.world.nearestPlot(a.copy(from).normalize()); if (!p) return;
    const L = a.copy(p.dir).multiplyScalar(this.G.planet.surf(p.dir) + 0.6).distanceTo(from); if (L > 45) return;
    this.fly.push({ type, hat: false, sc: 0.85, n, jug: 0, pos: from.clone(), vel: V(), ax: randDir(), spin: 11, ang: 0, t: 0, hits: 9, col: DEF[type].col, home: { p, t: 0, T: 0.75 + L / 24, from: from.clone(), h: 3 + L * 0.28 }, q0: new THREE.Quaternion() });
  }
  // Kafayı bulunduğu yerden saksıya uçur
  homeTo(f, p) { const L = a.copy(p.dir).multiplyScalar(this.G.planet.surf(p.dir) + 0.6).distanceTo(f.pos); f.home = { p, t: 0, T: 0.55 + L / 26, from: f.pos.clone(), h: 3 + L * 0.25 }; f.hits = 9; }
  // Kafa yere değdi: saksıya denk geldiyse tohum, yoksa sadece çiçek
  plant(f) {
    const G = this.G; f.dead = true; const dir = f.pos.clone().normalize();
    if (f.fuse) { f.fuse = 0; G.own('cannon', () => G.boom(f.pos.clone(), 4, 95, { heads: true })); }
    if (f.dry) { G.fx.burst(f.pos, { n: 12, color: ['#c8641c', '#e08a2c', '#a8481a'], speed: 6, size: 0.07, dir, glow: 1 }); G.planet.paint(dir, 1.8, 1); return; }
    if (f.type === 'bomba') { this.blow(f.pos.clone()); return; }
    // Çembere düşen kafa kendi kendine saksıya sıçrar
    if (f.hop) { if (!f.home.p.done) G.world.feed(f.home.p, DEF[f.type].seed || f.type, f.n, f); return; }
    const q = !f.home && G.world.nearestPlot(dir), far = q ? G.world.arc(q.dir, dir) : 99, hop = far > 1.7 && far <= G.world.catchR() + G.stats.gum * 2.5 + (f.rare ? 3 : 0);
    if (hop) this.fly.push({ ...f, dead: false, hop: true, own: false, hits: 9, t: 0, spin: 9, home: { p: q, t: 0, T: 0.5, from: f.pos.clone(), h: 2.4 } });
    let hit; if (hop) hit = true; else if (f.home) { hit = !f.home.p.done; if (hit) G.world.feed(f.home.p, DEF[f.type].seed || f.type, f.n, f); } else hit = G.world.land(dir, DEF[f.type].seed || f.type, f.n, f);
    const r = 4.5 * G.stats.bloomR * (f.big ? 3 : 1) * (1 + f.jug * 0.25);
    G.planet.paint(dir, r, 1); G.fx.ring(dir, r, 0.55, f.col, { h: 0.35 }); G.fx.burst(f.pos, { n: 16, color: PETALS, speed: 6, size: 0.14, dir, life: 1.7, petal: true, glow: 1.15 }); G.fx.flash(f.pos, 1.3, '#ffe9a8', 0.14); if (!hit) S.bloom();
    G.onPlant(dir, r, f);
  }
  // Çivilenen kafa tuzak olur, en çok 5 tane durur
  stick(f) { const L = this.fly.filter((x) => x.stuck && !x.dead); if (L.length >= 5) this.trap(L[0], true); f.stuck = 1; f.t = 0; f.vel.set(0, 0, 0); S.thunk(); up.copy(f.pos).normalize(); this.G.fx.burst(f.pos, { n: 10, color: ['#8a6a44', '#c8a878'], speed: 4, size: 0.05, dir: up, glow: 1 }); }
  trap(f, end) { if (f.dead) return; const G = this.G; if (f.spike && !end) { f.spike = 0; f.t = -0.8; } else { f.dead = true; const q = !end && G.world.nearestPlot(up.copy(f.pos).normalize()); if (q && G.world.arc(q.dir, up) < 24) this.twin(f.pos, f.type, f.n); } if (G.world.nearestPlot(up.copy(f.pos).normalize())) G.planet.paint(up, 3, 1); G.own('bow', () => G.boom(f.pos.clone(), f.wide ? 5 : 3.6, 110, { heads: true })); if (f.web) G.own('bow', () => G.web(f.pos.clone(), f.web)); }
  // Hortlak: Mezarcı'nın kafası düşman kovalar
  raise(pos, type) { if (this.fly.filter((x) => x.pet).length >= 4) return; S.rare(); this.G.fx.burst(pos, { n: 20, color: ['#40ff70', '#e8dcc0'], speed: 5, size: 0.06, glow: 3 }); this.fly.push({ pet: 1, rare: 'kemik', type, hat: false, sc: 0.8, n: 1, jug: 0, pos: pos.clone(), vel: V(), ax: V().set(0, 1, 0), spin: 0, ang: 0, t: 0, cd: 0.3, hits: 9, col: '#40ff70', q0: new THREE.Quaternion(), i: rand(6.28) }); }
  petStep(f, dt) {
    const G = this.G; f.cd -= dt; if (f.t > 18) { f.dead = true; G.fx.burst(f.pos, { n: 16, color: ['#e8dcc0', '#40ff70'], speed: 5, size: 0.06, glow: 2 }); return; }
    const e = f.cd <= 0 ? G.near(f.pos, 24) : null, h = V(); if (e) h.copy(e.hw); else h.copy(G.center).addScaledVector(G.p.dir, 1.6 + Math.sin(f.t * 3) * 0.3).addScaledVector(G.p.fwd, 2.5 + Math.cos(f.t * 1.5 + f.i)).addScaledVector(b.crossVectors(G.p.fwd, G.p.dir), Math.sin(f.t * 1.5 + f.i) * 3);
    h.sub(f.pos); const L = h.length() || 1; f.vel.lerp(h.multiplyScalar((e ? 14 : Math.min(11, L * 4)) / L), 1 - Math.exp(-6 * dt)); f.pos.addScaledVector(f.vel, dt); up.copy(f.pos).normalize(); const lo = G.planet.surf(up) + 0.6; if (f.pos.length() < lo) f.pos.setLength(lo);
    if (f.vel.lengthSq() > 0.5) { tangent(a.copy(f.vel), up).normalize(); f.q0.setFromRotationMatrix(M.makeBasis(b.crossVectors(up, a), up, a)); } if (Math.random() < dt * 22) G.fx.burst(f.pos, { n: 1, color: '#40ff70', speed: 0.6, size: 0.05, life: 0.5, glow: 3 });
    if (e && L < 1.1 + e.sc * 0.3) { f.cd = 0.55; this.hitBody(e, 55 * G.stats.dmg, a.copy(f.vel).normalize().clone(), 7, true); f.vel.multiplyScalar(-0.5).addScaledVector(up, 4); }
  }
  launchAll(e) { e.st = 'launched'; e.t = 2.6; e.lp = a.copy(e.dir).multiplyScalar(this.G.planet.surf(e.dir) + e.h).clone(); e.lv = e.dir.clone().multiplyScalar(rand(16, 30)).addScaledVector(randDir(a), 7); e.spin = rand(-9, 9); }
  spit(e, dir, sp = 13) { this.orbs.push({ by: e.boss ? 'dev' : e.type, bn: e.type, pos: e.hw.clone(), dir: e.dir.clone(), h: e.h + e.D.y * e.sc * 0.9, hT: sp > 10 ? Math.max(1.3, this.G.p.h + 1) : 1.3, v: dir.clone().setLength(sp), sp, t: 4.5 }); }
  wave(e, reach, sp) { const G = this.G, big = e.boss; if (big || e.bw.distanceTo(G.center) < 16) { S.thump(); G.shake(big ? 0.6 : 0.18); } G.fx.ring(e.dir, reach, reach / sp, '#ff5a2a', { linear: true, h: 0.5, th: 2.2 }); this.waves.push({ by: e.boss ? 'dev' : e.type, bn: e.type, dir: e.dir.clone(), arc: 0, sp, max: reach, hit: false }); }

  // Sis: oyuncunun görebileceği bir noktada yeniden belir
  blink(e, m) {
    const G = this.G, p = G.p, col = ['#b8ffd0', '#8fb09a', '#5a7a68']; G.fx.burst(e.bw, { n: 24, color: col, speed: 5, size: 0.12, life: 0.9, glow: 1.4 }); const s = a.copy(p.fwd).applyAxisAngle(p.dir, rand(0.35, 0.95) * (Math.random() < 0.5 ? -1 : 1)), k = m / G.planet.R;
    e.dir.copy(p.dir).multiplyScalar(Math.cos(k)).addScaledVector(s, Math.sin(k)).normalize(); tangent(e.face.copy(p.dir).sub(e.dir), e.dir).normalize(); this.pose(e); G.fx.burst(e.bw, { n: 24, color: col, speed: 5, size: 0.12, life: 0.9, glow: 1.4 }); S.zap(); e.cd = Math.max(e.cd, 0.8);
  }
  dive(e) { e.st = 'rise'; e.dig = 6; e.rise = e.boss ? 1.1 : 0.75; e.t = e.rise; e.arm = 0; this.G.fx.burst(e.bw, { n: 20, color: ['#3a2a1c', '#5a4028', '#241a12'], speed: 6, size: 0.12, dir: e.dir, glow: 0.8 }); }
  // Dünyaya özel düşmanların yürüyüşü. true dönerse olağan yürüyüş atlanır
  special(e, dt, dist, sp, winding) {
    const G = this.G, p = G.p, X = G.diff;
    if (e.type === 'orak') { if (dist > 4 && dist < 13 && e.cd <= 0 && winding < X.token + 1 && p.h < 2.5) { e.st = 'wind'; e.t = 0.8 * X.wind; e.chg = true; mv.set(0, 0, 0); return true; } return false; }
    if (e.type === 'sis') { e.tp = (e.tp ?? rand(1.5, 3)) - dt; if (e.tp <= 0 && dist > 8 && dist < 30) { e.tp = rand(3.2, 4.8); this.blink(e, 7); } return false; }
    if (e.type === 'kayan') { e.sv ||= V(); tangent(e.sv, e.dir).lerp(b.copy(to).multiplyScalar(sp * 1.9), 1 - Math.exp(-1.25 * dt)); mv.copy(e.sv); if (Math.random() < dt * 14) G.fx.burst(a.copy(e.dir).multiplyScalar(G.planet.surf(e.dir) + 0.1), { n: 1, color: ['#e0f6ff', '#a8d8ff'], speed: 2, size: 0.06, life: 0.5, glow: 1.4 }); if (dist < 1.6 && Math.abs(p.h - e.h) < 1.5 && e.cd <= 0) { e.cd = 1.6; e.arm = 1; G.hurt(e.bw, e.type); } else e.arm = Math.max(0, e.arm - dt * 3); return true; }
    if (e.type === 'kostebek') { e.up = (e.up ?? 0.4) - dt; if (e.up <= 0 && dist > 5) { this.dive(e); mv.set(0, 0, 0); return true; } return false; }
    if (e.type === 'seken') { if (e.h <= 0) { mv.set(0, 0, 0); e.hopT -= dt; e.arm = clamp(1 - e.hopT * 2); if (e.hopT <= 0) { e.vh = 9; e.lj = true; e.jv = Math.min(10, dist / 1.06) * (e.slow > 0 ? 0.4 : 1); S.jump(); } } else mv.copy(to).multiplyScalar(dist < 0.6 ? 0 : e.jv || 0); return true; }
    return false;
  }
  bossHit(e, dist) {
    const G = this.G; e.cd = Math.max(0.9, G.mixD(3.4 - G.stage * 0.35, 2.6 - G.stage * 0.2)) + (G.stage ? 0 : 0.9);
    if (e.type === 'kral') { this.wave(e, 46, 14); if (e.headHp < e.hp0 / 2) { e.echo = 0.55; e.cd *= 0.7; } for (let k = 0; k < (G.run.dark < 0 ? 2 : 3); k++) G.spawnNear(null, 14, 24); }
    else if (e.type === 'migfer') { e.kv.addScaledVector(e.face, 40); e.ram = 0.75; S.king(); }
    else if (e.type === 'zipzip') { e.vh = 13; e.big = true; e.kv.addScaledVector(e.face, clamp(dist, 6, 22)); S.jump(); }
    else if (e.type === 'orak') { e.rams = G.stage ? 2 : 1; e.kv.addScaledVector(e.face, 36); e.ram = 0.6; S.king(); }
    else if (e.type === 'sis') { if (dist > 9) this.blink(e, 11); for (let i = 0; i < 9; i++) this.spit(e, e.face.clone().applyAxisAngle(e.dir, (i / 9) * 6.283), 8); S.spit(); }
    else if (e.type === 'kayan') { for (let i = -2; i < 3; i++) this.spit(e, e.face.clone().applyAxisAngle(e.dir, i * 0.24), 12); e.kv.addScaledVector(e.face, 34); e.ram = 0.7; S.spit(); }
    else if (e.type === 'kostebek') { this.dive(e); S.king(); }
    else if (e.type === 'seken') { e.vh = 15; e.big = true; e.echo2 = true; e.kv.addScaledVector(e.face, clamp(dist, 4, 18)); S.jump(); }
    else { for (let i = 0; i < 12; i++) this.spit(e, e.face.clone().applyAxisAngle(e.dir, (i / 12) * 6.283), 9); this.spit(e, e.face, 15); S.spit(); }
  }

  update(dt) {
    const G = this.G, P = G.planet, p = G.p, X = G.diff, list = this.list, st = G.stats;
    let winding = 0; for (const e of list) if (e.st === 'wind') winding++;
    for (let i = 0; i < list.length; i++) {
      const e = list[i], D = e.D, king = e.boss;
      e.t -= dt; e.cd -= dt; e.flash = Math.max(e.elite ? 0.1 + 0.08 * Math.sin(G.t * 7) : 0, e.flash - dt * 9); e.slow = Math.max(0, e.slow - dt);
      e.vx += (-e.tx * 170 - e.vx * 13) * dt; e.vz += (-e.tz * 170 - e.vz * 13) * dt; e.tx = clamp(e.tx + e.vx * dt, -1.2, 1.2); e.tz = clamp(e.tz + e.vz * dt, -1.2, 1.2);
      if (e.st === 'launched') { e.lp.addScaledVector(e.lv, dt); e.tx += e.spin * dt; continue; }
      if (e.st === 'dead') { this.move(e, e.kv, dt); e.kv.multiplyScalar(Math.exp(-4 * dt)); this.pose(e); continue; }
      if (e.echo > 0) { e.echo -= dt; if (e.echo <= 0) this.wave(e, e.type === 'kral' ? 46 : 26, 14); }
      // Söndürücü önce yarım saksılara gider ve tohumları yer
      let goal = p.dir, plot = null;
      if (e.type === 'sondurucu' && !e.stole) { plot = G.world.open().filter((q) => q.seeds.length).sort((x, y) => y.dir.dot(e.dir) - x.dir.dot(e.dir))[0]; if (plot) goal = plot.dir; }
      tangent(to.copy(goal).sub(e.dir), e.dir); const dist = Math.acos(clamp(goal.dot(e.dir), -1, 1)) * P.R; to.normalize();
      if (e.dig > 0) { // yer altında: toprak izi bırakarak gelir, yanında çıkar
        e.dig -= dt; e.t = e.rise; if (dist > (king ? 4.5 : 3)) this.move(e, mv.copy(to).multiplyScalar(D.spd * X.spd * (king ? 2.6 : 1.7)), dt); else e.dig = Math.min(e.dig, 0); if (e.dig <= 0) { e.dig = 0; e.out = true; e.up = rand(4, 6); e.cd = 0.3; G.fx.ring(e.dir, king ? 5 : 2, e.rise, '#ff7a2c', { linear: true, th: 1.4 }); }
        if (Math.random() < dt * (king ? 60 : 26)) G.fx.burst(a.copy(e.dir).multiplyScalar(P.surf(e.dir) + 0.1), { n: 2, color: ['#3a2a1c', '#5a4028', '#7a5a3a'], speed: 3.5, size: king ? 0.16 : 0.1, dir: e.dir, glow: 0.9 }); this.pose(e); continue;
      }
      if (e.st === 'rise') { if (e.t <= 0) { e.st = 'walk'; if (e.out) { e.out = false; if (king) this.wave(e, 22, 12); } } this.anim(e, dt); this.pose(e); if (king && Math.random() < dt * 20) G.shake(0.06); continue; }
      if (e.ram <= 0) e.face.lerp(to, 1 - Math.exp(-(king ? 5 : 8) * dt)); tangent(e.face, e.dir).normalize();
      const lit = P.bloomAt(e.dir) > 0.5;
      // Tutuşan düşman: can bitince kafa kopar, tohum boşa gitmez
      if (e.burn > 0) { e.burn -= dt; e.bt = (e.bt || 0) - dt; G.burnFx(e, dt); if (e.bt <= 0) { e.bt = 0.35; let dead = false; if (e.pl) for (const o of list) if (o !== e && !gone(o) && o.st !== 'rise' && !(o.burn > 0) && o.bw.distanceToSquared(e.bw) < e.pl * e.pl) { G.ignite(o, e.bk, e.bi, e.pl); break; } G.own(e.bi, () => { dead = this.hitBody(e, 8 * e.bk * G.dmgK(), e.dir.clone(), 0, true); }, true); if (dead) continue; } }
      if (G.biome.lava && !king && !D.fly && e.h <= 0 && P.wet(e.dir)) { e.lv = (e.lv || 0) + dt; if (e.lv > 0.4) { e.lv = 0; e.flash = 0.5; if (this.hitBody(e, 14, e.dir.clone(), 0)) continue; } }
      if (lit && st.thorn && !D.fly) { e.th += dt; if (e.th > 0.5) { e.th = 0; if (this.hitBody(e, 3.5 * st.thorn, e.dir.clone(), 0)) continue; } }
      const slowK = king || !lit ? 1 : st.frost ? (st.frost > 1 ? 0.3 : 0.5) : 0.8;
      const sp = D.spd * X.spd * slowK * (e.slow > 0 && !king ? 0.35 : 1) * (king && dist > 18 ? 2.6 : 1) * (e.elite ? 1.1 : 1);
      mv.set(0, 0, 0); if (e.prop > 1) mv.crossVectors(e.dir, e.face).multiplyScalar(3.2 * Math.sin(G.t * 0.7 + (e.wk ??= rand(6)))); // atış alanı kuklası
      if (e.ram > 0) { e.ram -= dt; e.vx += 20 * dt; if (dist < (king ? 2.6 : 1.7) && p.h < 2) G.hurt(e.bw, king ? 'dev' : e.type, e.type);
        if (e.ram <= 0) { if (!king) { e.slow = 1.3; e.cd = rand(2.6, 3.6); } else if (e.rams > 0) { e.rams--; e.face.copy(to); e.kv.copy(to).multiplyScalar(36); e.ram = 0.6; S.dash(); } else this.wave(e, 14, 12); } }
      if (e.prop) { e.st = 'walk'; e.arm = 0; } else if (plot && e.st === 'walk') {
        if (dist > 2.9) mv.copy(to).multiplyScalar(sp);
        else { e.eat += dt; e.tx = Math.sin(e.eat * 14) * 0.25; if (e.eat > 3.2) { e.eat = 0; plot.seeds.pop(); G.world.socks(plot); e.stole = true; S.fail(); G.toast('Tohum çalındı!', 'Mavi hırsızın kafası iki tohum sayılır'); } }
      } else if (e.st === 'walk') {
        const reach = e.type === 'bomba' ? 2.3 : 1.8;
        if (D.m && !king && this.special(e, dt, dist, sp, winding)) { if (e.st === 'wind') winding++; } else if (D.range) {
          if (dist > D.range || e.dive > 0.35) mv.copy(to).multiplyScalar(sp * (e.dive > 0.35 ? 1.9 : 1)); else if (dist < 7) mv.copy(to).multiplyScalar(-sp * 0.8); else mv.crossVectors(e.dir, to).multiplyScalar(sp * 0.6 * Math.sin(e.ph * 0.3));
          if (e.cd <= 0 && dist < D.range + 5) { e.st = 'wind'; e.t = (king ? (G.stage ? 0.8 : 1.05) : 0.55) * X.wind; if (king) S.king(); }
        } else {
          mv.copy(to).multiplyScalar(sp);
          const can = D.hop && !king && e.h > 0 ? false : king ? dist < (e.type === 'kral' ? 11 : 22) : dist < reach && Math.abs(p.h - e.h) < 1.6;
          if (can && e.cd <= 0 && (king || winding < X.token)) { e.st = 'wind'; e.t = (king ? (G.stage ? 0.85 : 1.1) : e.type === 'bomba' ? 0.6 : D.hop ? 0.8 : 0.45) * X.wind; winding++; if (king) S.king(); }
          else if (dist < (king ? 4 : reach * 0.7)) mv.multiplyScalar(0);
        }
        if (D.hop && !king) { if (e.h <= 0) e.hopT -= dt; if (e.h <= 0 && e.hopT <= 0) { e.vh = 5.2; e.hops = (e.hops || 0) + 1; e.hopT = e.hops % 2 ? 0.18 : rand(1, 1.5); } mv.multiplyScalar(e.h <= 0 ? 0 : 1.35); }
      } else if (e.st === 'wind') {
        e.arm = Math.min(1, e.arm + dt * 6); if (king || e.type === 'bomba') e.flash = Math.max(e.flash, 0.15 + 0.4 * (Math.sin(e.t * 40) > 0));
        if (e.type === 'bomba') mv.copy(to).multiplyScalar(sp * 0.4);
        if (e.t <= 0) {
          e.st = 'hit'; e.t = 0.25; e.vx += 9;
          if (e.chg) { e.chg = false; e.ram = 0.55; e.kv.addScaledVector(e.face, 22); S.dash(); }
          else if (king) { this.bossHit(e, dist); mv.set(0, 0, 0); if (e.dig) { this.pose(e); continue; } }
          else if (e.type === 'bomba') { this.kill(e, e.dir.clone(), false); continue; }
          else if (D.range) { b.copy(p.dir).multiplyScalar(P.R).addScaledVector(p.v, (dist / 13) * 0.75).normalize().sub(e.dir); this.spit(e, tangent(b, e.dir)); S.spit(); G.fx.flash(e.hw, 0.7, '#ff5a86', 0.12); }
          else if (dist < (D.hop ? 2 : 2.7) && Math.abs(p.h - e.h) < 1.5) G.hurt(e.bw, e.type);
        }
      } else if (e.st === 'hit') { e.arm = Math.max(0, e.arm - dt * 9); if (e.t <= 0) { e.st = 'walk'; e.arm = 0; if (!king && e.type !== 'orak') e.cd = D.range ? rand(2, 3) : D.hop ? rand(2, 3) : rand(0.4, 0.9); } }
      for (let j = i + 1; j < list.length; j++) { const o = list[j]; if (gone(o)) continue; const dd = e.bw.distanceToSquared(o.bw), rr = 0.62 * (e.sc + o.sc); if (dd < rr * rr && dd > 1e-6) { const l = Math.sqrt(dd); b.copy(e.bw).sub(o.bw).multiplyScalar(((rr - l) / l) * 7); if (!king) mv.add(tangent(b, e.dir)); if (!o.boss) o.kv.addScaledVector(b, -dt * 6); } }
      e.sp = mv.length(); mv.add(e.kv); this.move(e, mv, dt); e.kv.multiplyScalar(Math.exp(-(e.ram > 0 || e.big ? 1.5 : 7) * dt));
      if (D.fly) { const air = p.h > 2.6 && dist < 16; e.dive = clamp((e.dive || 0) + (air ? dt : -dt * 2), 0, 1); e.h += ((e.dive > 0.35 ? p.h + 0.3 : D.fly + Math.sin(G.t * 2 + e.hopT * 6) * 0.5) - e.h) * Math.min(1, dt * 3.5); if (e.dive > 0.35 && e.bw.distanceTo(G.center) < 1.35) G.hurt(e.bw, e.type); }
      else if (e.h > 0 || e.vh > 0) { e.vh -= (e.big ? 20 : 17) * dt; e.h = Math.max(0, e.h + e.vh * dt); if (e.h === 0) { e.vh = 0; if (e.big) { e.big = false; this.wave(e, 26, 12); if (e.echo2) { e.echo2 = false; e.echo = 0.5; } } else if (e.lj) { e.lj = false; e.hopT = rand(1.5, 2.3); this.wave(e, 5.5, 7.5); } } }
      if (e.rare && Math.random() < dt * 16) G.fx.burst(e.hw, { n: 1, color: ['#fff0a0', D.col], speed: 1.4, size: 0.05, life: 0.9, glow: 4 });
      e.ph += dt * (king ? 3.2 : 3 + e.sp * 1.9);
      this.anim(e, dt); this.pose(e);
    }
    for (let i = list.length - 1; i >= 0; i--) { const e = list[i]; if (gone(e) && e.t <= 0) { list.splice(i, 1); } }

    const extra = [];
    for (const f of this.fly) {
      f.t += dt; f.ang += f.spin * dt; up.copy(f.pos).normalize();
      if (f.pet) { this.petStep(f, dt); continue; }
      if (f.stuck) { f.ang -= f.spin * dt; if (f.t > 40) this.trap(f, true); else if (f.t > 0.5) for (const e of list) if (!gone(e) && e.st !== 'rise' && e.bw.distanceTo(f.pos) < 2.6 + e.sc * 0.4) { this.trap(f); break; } if (Math.random() < dt * 6) G.fx.burst(f.pos, { n: 1, color: f.col, speed: 1, size: 0.04, life: 0.6, glow: 3 }); continue; }
      if (f.home) {
        const h = f.home; h.t += dt; const k = Math.min(1, h.t / h.T); b.copy(h.p.dir).multiplyScalar(P.surf(h.p.dir) + 0.5); const r0 = h.from.length(), r1 = b.length();
        f.pos.lerpVectors(h.from, b, k).setLength(r0 + (r1 - r0) * k + Math.sin(k * Math.PI) * h.h);
        if (Math.random() < dt * 50) G.fx.burst(f.pos, { n: 1, color: f.col, speed: 0.6, size: 0.04, life: 0.6, glow: 3 }); if (k >= 1) this.plant(f); continue;
      }
      f.vel.addScaledVector(up, -(f.shot || f.pin ? this.shotGrav() : this.grav()) * dt); f.pos.addScaledVector(f.vel, dt); up.copy(f.pos).normalize();
      if (f.hat) { if (f.pos.length() < P.surf(up) + 0.25) { const vn = f.vel.dot(up); f.vel.addScaledVector(up, -vn * 1.45).multiplyScalar(0.6); f.pos.setLength(P.surf(up) + 0.26); f.spin *= 0.6; } if (f.t > 3) f.dead = true; continue; }
      if (Math.random() < dt * 40) G.fx.burst(f.pos, { n: 1, color: f.col, speed: 0.7, size: 0.035, life: 0.6, glow: 3 });
      if (st.pull && f.own && f.t < 1.3 && f.type !== 'bomba') for (const e of list) { if (gone(e) || e.boss || e.elite) continue; if (e.bw.distanceTo(f.pos) < 3.5 + st.pull * 1.8) { tangent(a.copy(f.pos).sub(e.bw), e.dir).normalize(); e.kv.addScaledVector(a, dt * 26 * st.pull); } }
      if (f.t > 0.05 && f.hits < 4) for (const e of list) {
        if (gone(e) || (e.boss && !f.shot) || e === f.last || e.st === 'rise') continue;
        const rk = e.boss ? e.sc * e.sc * 0.45 : 1; if (e.bw.distanceToSquared(f.pos) < 0.9 * rk || e.hw.distanceToSquared(f.pos) < 0.75 * rk) {
          if (f.type === 'bomba') { this.plant(f); break; }
          f.last = e; f.hits++; if (!f.shot) G.run.bowls++; b.copy(f.vel).normalize(); if (G.t - G.bowlT > 0.6) { G.bowlT = G.t; G.say('BOWLING!', 'gold', e.hw); }
          if (f.shot) { G.flyOwn = 1; G.aimHit = true; } const up2 = up.clone(), hd = e.head && e.hw.distanceToSquared(f.pos) < e.bw.distanceToSquared(f.pos);
          const n = e.boss && f.shot ? 3 : 1; if (e.hat > 0) this.hitHead(e, b.clone(), { n }); else if (f.shot && hd && !this.blocks(e, b)) this.hitHead(e, b.clone(), { n }); else this.hitBody(e, f.shot ? 75 * G.dmgK() : 80, b.clone(), 8, true);
          G.flyOwn = 0; f.vel.multiplyScalar(0.8).addScaledVector(up2, 2.5);
          if (st.split && !f.split && !f.dry && f.type !== 'bomba') { f.split = true; for (let k = 0; k < st.split; k++) extra.push({ ...f, n: 1, rare: null, vel: f.vel.clone().applyAxisAngle(up2, k ? -0.7 : 0.7), pos: f.pos.clone(), ax: randDir(), q0: f.q0.clone() }); }
          if (st.pinball && !f.dry && f.type !== 'bomba') { const q = G.world.nearestPlot(up2); if (q) this.homeTo(f, q); }
          break;
        }
      }
      if (f.dead) continue; up.copy(f.pos).normalize(); const low = f.pos.length() < P.surf(up) + 0.25;
      if (f.pin && f.type !== 'bomba') { if ((low && G.world.arc(G.world.nearestPlot(up)?.dir || a.copy(up).negate(), up) > G.world.catchR()) || (!low && !f.home && f.pos.length() < P.surf(up) + 4.5 && P.colliders.some((c) => up.dot(c.dir) > Math.cos((c.r + 0.35) / P.R)))) { this.stick(f); continue; } }
      if (low && f.bounce && !f.home && f.type !== 'bomba') { f.bounce = 0; const q = G.world.nearestPlot(up), d = q ? G.world.arc(q.dir, up) : 0; if (q && d > G.world.catchR()) { const g = this.grav(); tangent(f.vel.copy(q.dir).sub(up), up).setLength(Math.min(12, (d * g) / 15)).addScaledVector(up, 7.5); f.pos.setLength(P.surf(up) + 0.3); f.hits = 0; f.last = null; S.thunk(); G.fx.burst(f.pos, { n: 8, color: PETALS, speed: 4, size: 0.1, petal: true, dir: up }); continue; } }
      if (low) this.plant(f);
    }
    this.fly = this.fly.filter((f) => !f.dead).concat(extra);

    for (const s of this.orbs) {
      s.t -= dt; s.dir.multiplyScalar(P.R).addScaledVector(s.v, dt).normalize(); tangent(s.v, s.dir).setLength(s.sp); s.h += (s.hT - s.h) * dt * 2.6;
      s.pos.copy(s.dir).multiplyScalar(P.surf(s.dir) + s.h);
      if (Math.random() < dt * 45) G.fx.burst(s.pos, { n: 1, color: ['#ff5a86', '#ff9a6a'], speed: 0.9, size: 0.05, life: 0.6, glow: 4 });
      if (s.pos.distanceTo(G.center) < 0.95) { s.t = 0; G.hurt(s.pos, s.by, s.bn, 'top'); G.fx.burst(s.pos, { n: 12, color: '#ff5a86', speed: 5, size: 0.05, glow: 4 }); }
    }
    this.orbs = this.orbs.filter((s) => s.t > 0);
    for (const w of this.waves) { w.arc += w.sp * dt; const d = Math.acos(clamp(p.dir.dot(w.dir), -1, 1)) * P.R; if (!w.hit && Math.abs(d - w.arc) < 0.7 && p.h < 0.7) { w.hit = true; G.hurt(a.copy(w.dir).multiplyScalar(P.R).clone(), w.by, w.bn, 'halka'); } }
    this.waves = this.waves.filter((w) => w.arc < w.max);
  }
  move(e, v, dt) { const r = this.G.planet.R; e.dir.multiplyScalar(r).addScaledVector(v, dt).normalize(); tangent(e.face, e.dir).normalize(); }
  basis(e, m) { right.crossVectors(e.dir, e.face); return m.makeBasis(right, e.dir, e.face); }

  draw() {
    const N = this.nw; for (const k in this.mesh) N[k] = 0; const R = this.G.planet, cam = this.cam, cr = cam.length(), Rm = R.R * 0.975, hor = cr > Rm ? Math.acos(Rm / cr) : 0;
    const put = (k, mat, fl) => { const m = this.mesh[k], i = N[k]; if (i >= m.instanceMatrix.count) return -1; N[k]++; mat.toArray(m.instanceMatrix.array, i * 16); m.geometry.attributes.aFlash.array[i] = fl; return i; };
    const head = (type, mat, fl, gl) => { const i = put('head', mat, fl); if (i < 0) return; const g = this.mesh.head.geometry.attributes, [t, c] = this.look[type]; t.toArray(g.aTint.array, i * 3); g.aGlow.array[i * 3] = c.r * gl; g.aGlow.array[i * 3 + 1] = c.g * gl; g.aGlow.array[i * 3 + 2] = c.b * gl; };
    const hatOf = (t) => (t === 'kral' ? 'crown' : 'pot');
    for (const e of this.npc.length ? this.list.concat(this.npc) : this.list) {
      // Ufkun arkasında kalanı ekran kartına hiç gönderme
      if (e.st !== 'launched') { const top = R.R + e.h + 2.6 * e.sc, c = e.dir.dot(cam) / cr; if (c < Math.cos(Math.min(3.1, hor + Math.acos(Math.min(1, Rm / top)) + 0.03))) continue; }
      if (e.st === 'dead' || e.st === 'launched') this.anim(e); this.xform(e, base);
      const f = e.flash * 0.55, ch = this.P.chars[e.m], ang = -e.arm * 2.3, zip = e.type === 'zipzip';
      if (ch) { if (zip) M.copy(base).scale(a.set(2, 2, 2)); const i = put(e.m, zip ? M : base, f); if (i >= 0) { this.tint[e.type].toArray(this.mesh[e.m].instanceColor.array, i * 3); const g = this.mesh[e.m].geometry.attributes.aAn.array; g[i * 4] = e.f0; g[i * 4 + 1] = e.f1; g[i * 4 + 2] = e.mx; g[i * 4 + 3] = ang; } } else put('cloak', base, f);
      if (e.head) { this.neck(e, b); L.compose(b, Q.setFromEuler(E.set(-e.tx * 0.5 + 0.06 + e.arm * 0.2, Math.sin(e.ph * 0.23) * 0.12, Math.sin(e.ph * 0.5 + 1) * 0.07)), ONE); M.multiplyMatrices(base, L); if (zip) M.scale(a.set(0.72, 0.72, 0.72)); head(e.rare ? 'r_' + e.rare : e.type, M, f, (e.glow ?? (e.elite ? 2.1 : e.rare ? 2.4 : 1.25)) + e.arm * 1.4); if (e.npc) (e.hm ||= new THREE.Matrix4()).copy(M); if (e.hat > 0) put(hatOf(e.type), M, f); }
      if (e.type === 'kalkan' && !e.broken) { M.multiplyMatrices(base, L.compose(a.set(0.1, 1.05 - e.arm * 0.15, 0.46 + e.arm * 0.2), Q.setFromEuler(E.set(e.arm * 0.25, 0, 0)), ONE)); put('shield', M, f); }
      const tl = this.P.tool[e.m]; if (tl && !e.npc) { const r = ch.rig;
        if (tl[2] === 'back') { r.mat(r.sp, e.f0, e.f1, e.mx, H); W.multiplyMatrices(base, H).multiply(L.makeTranslation(0, 1.2, -0.3)); }
        else { r.mat(r.ua, e.f0, e.f1, e.mx, H); b.copy(r.sh).applyMatrix4(H); r.mat(r.rh, e.f0, e.f1, e.mx, H); H.multiply(r.gm); if (ang) H.premultiply(L.makeTranslation(-b.x, -b.y, -b.z)).premultiply(L.makeRotationX(ang)).premultiply(L.makeTranslation(b.x, b.y, b.z)); W.multiplyMatrices(base, H);
          if (tl[2] === 'hang') { b.setFromMatrixPosition(W); W.copy(base).multiply(L.makeRotationX(Math.sin(e.ph) * 0.2)).setPosition(b); } }
        put('t_' + e.m, W, f); }
    }
    for (const f of this.fly) { Q.setFromAxisAngle(f.ax, f.ang).multiply(f.q0); const s = f.sc * (1 + f.jug * 0.12) * (f.type === 'zipzip' ? 0.72 : 1); M.compose(f.pos, Q, sc.set(s, s, s)); if (f.hat) put(hatOf(f.type), M, 0); else head(f.rare ? 'r_' + f.rare : f.type, M, f.t < 0.06 ? 0.6 : 0, 2.2 + f.jug * 0.8); }
    for (const k in this.mesh) { const m = this.mesh[k]; m.count = N[k]; if (m.count) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; for (const n of ['aFlash', 'aAn', 'aTint', 'aGlow']) if (m.geometry.attributes[n]) m.geometry.attributes[n].needsUpdate = true; } }
    this.orbMesh.count = Math.min(90, this.orbs.length); this.orbs.slice(0, 90).forEach((s, i) => { M.makeScale(1, 1, 1).setPosition(s.pos); this.orbMesh.setMatrixAt(i, M); }); this.orbMesh.instanceMatrix.needsUpdate = true;
  }
}
