// Hazır gerçekçi modellerin oyundaki hâli: korkuluk ordusu, silahlar, eller, bahçe eşyaları
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { geo, real, realDepth, rig, tex } from './assets.js';

const PI = Math.PI, V2 = (x, y) => new THREE.Vector2(x, y);
// Kafanın gerçek kabak çeşidi (tint) ve içindeki ateş (glow). Renk = tohum türü
export const LOOK = {
  piyon: ['', '#ff8a24'], migfer: ['#d6952a', '#ffc540'], zipzip: ['#4f8a74', '#4fffc8'], tukuruk: ['#cf8088', '#ff4f98'], sondurucu: ['#6f8cb0', '#4aa4ff'],
  orak: ['#c9a23c', '#ffe070'], sis: ['#8fb09a', '#b8ffd0'], kayan: ['#8fc4e8', '#a8ecff'], kostebek: ['#5a2c20', '#ff5a1c'], seken: ['#b4b8cc', '#d8e0ff'],
  r_altin: ['#e8a800', '#fff0a0'], r_ikiz: ['#d85a9a', '#5affc0'], r_tas: ['#6a6660', '#ffb060'], r_yosun: ['#3a6a1c', '#c8ff50'], r_buz: ['#7ac8f0', '#e0fbff'],
  r_magma: ['#1c1210', '#ff4a08'], r_ay: ['#c8ccdc', '#8ab0ff'], r_golge: ['#120c18', '#c050ff'], r_gul: ['#c02850', '#ffb0c8'], r_kemik: ['#e8dcc0', '#40ff70'], r_cerci: ['', '#ffb24a'],
  bomba: ['#b02412', '#ff3010'], kalkan: ['#d6952a', '#ffc540'], ucan: ['#ded6c4', '#b48aff'], kral: ['#2c211d', '#ff2410'], surpriz: ['#ded6c4', '#ffffff'],
};
export const headGeo = (n = 'pumpkin') => geo(n).translate(-0.007, -0.43, -0.014).scale(0.62, 0.62, 0.62);
const fit = (g, f) => { f(g); return g; };

export function enemyParts() {
  const chars = {};
  for (const t of ['piyon', 'migfer', 'tukuruk', 'sondurucu', 'bomba', 'kalkan', 'kral', 'zipzip']) { const r = rig('c_' + t); r.id = t; chars[t] = { rig: r, geo: geo('c_' + t), mat: real(t, { rig: r, flash: 1, uniq: 1, rough: t === 'kral' ? 0.7 : 0.92, env: 0.6 }), depth: realDepth({ rig: r }) }; }
  const cl = new THREE.LatheGeometry([[0.02, 0.62], [0.13, 0.6], [0.2, 0.5], [0.22, 0.3], [0.27, 0.05], [0.33, -0.2], [0.4, -0.45], [0.46, -0.66]].map((p) => V2(...p)), 40), P = cl.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(x, z), k = 1 + (Math.sin(a * 7) * 0.12 + Math.sin(a * 13 + 1) * 0.07) * Math.min(1, (0.6 - y) * 1.4); P.setXYZ(i, x * k, y, z * k * 0.8); } cl.computeVertexNormals(); { const u = cl.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 3, u.getY(i) * 2); }
  const tool = {
    piyon: ['axe', fit(geo('axe'), (g) => g.rotateY(PI).translate(0, 0.14, 0).scale(1.25, 1.25, 1.25))], migfer: ['sledge', fit(geo('sledge'), (g) => g.rotateY(PI / 2).translate(0, 0.42, 0))],
    sondurucu: ['spade', fit(geo('spade'), (g) => g.rotateX(PI).translate(0, 0.12, 0).scale(1.15, 1.15, 1.15))], kalkan: ['mace', fit(geo('mace'), (g) => g.scale(1.15, 1.15, 1.15))], kral: ['axe', fit(geo('axe'), (g) => g.rotateY(PI).translate(0, 0.14, 0).scale(1.5, 1.5, 1.5))],
    tukuruk: ['lantern', fit(geo('lantern'), (g) => g.translate(0, -0.29, 0).scale(1.25, 1.25, 1.25)), 'hang'], bomba: ['tank', fit(geo('tank'), (g) => g.translate(0, -0.28, 0)), 'back'],
  };
  return { chars, tool, cloak: { geo: cl, mat: real('hessian_230', { cloak: 1, flash: 1, double: 1, color: '#e8dcc4' }), depth: realDepth({ cloak: 1 }) }, head: { geo: headGeo(), mat: real('pumpkin', { pump: 1, flash: 1, env: 0.8, rough: 0.8 }) },
    hats: { pot: { geo: fit(geo('pot'), (g) => g.scale(2.35, 1.75, 2.35).rotateX(-0.2).translate(0, 0.1, -0.05)), mat: real('pot', { flash: 1, color: '#b8a890' }) }, crown: { geo: fit(geo('crown'), (g) => g.scale(2.7, 1.9, 2.7).translate(0, 0.42, -0.03)), mat: real('crown', { flash: 1, metal: 0.9, rough: 0.38, color: '#c9a05a' }) } },
    shield: { geo: fit(geo('shield'), (g) => g.scale(1.25, 0.95, 1.25)), mat: real('shield', { flash: 1 }) } };
}

// Birinci şahıs: gerçek ölçekli silah, eldivenli gerçek eller. Başlangıç noktası kabza
export function gunModels() {
  const hand = real('kalkan', { rough: 0.8, env: 0.6, color: '#a07c58' }), H = (n) => { const x = new THREE.Mesh(geo(n), hand); x.name = 'el'; return x; }, m = (g, n, o) => new THREE.Mesh(g, real(n, { env: 1.15, ...o }));
  // Eller her silahın yüzeyine göre kapatılmış hazır pozlardır (silah uzayında)
  const grip = (g, k, two = true) => { g.add(H(`h_${k}_R`)); if (two) g.add(H(`h_${k}_L`)); }, G = () => new THREE.Group(), out = {};
  { const g = G(), a = (n) => geo(n).translate(0, 0, -0.022), slide = m(a('g_slide'), 'pistol'); g.add(m(a('g_pistol'), 'pistol'), slide); grip(g, 'pistol', false); out.pistol = { g, slide, hip: [0.135, -0.13, -0.47], mz: [0, 0.062, -0.2], fl: 0.13 }; }
  { const k = 0.142, g = G(), b = m(geo('g_shotgun').rotateY(PI / 2).translate(0.105, 0.45, -1.7).scale(k, k, k), 'shotgun'); g.add(b); grip(g, 'shotgun'); out.shotgun = { g, hip: [0.135, -0.165, -0.42], mz: [0, 0.095, -0.52], fl: 0.24 }; }
  { const g = G(); g.add(m(geo('g_smg').rotateY(-PI / 2).translate(0, 0.085, -0.13), 'smg')); grip(g, 'smg'); out.smg = { g, hip: [0.135, -0.18, -0.4], mz: [0, 0.095, -0.63], fl: 0.16 }; }
  { const g = G(); g.add(m(geo('g_rail').rotateY(PI).translate(0, 0.055, -0.14), 'rail')); grip(g, 'rail'); out.rail = { g, hip: [0.135, -0.15, -0.38], mz: [0, 0.05, -0.74], fl: 0.24 }; }
  { const k = 0.3, g = G(); g.add(m(geo('g_melon').rotateY(PI).translate(0, -0.605, 0).scale(k, k, k).translate(0, 0.105, -0.03), 'melon')); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.02, 0.15, 14), real('bark_willow', { bump: 0.4, color: '#a08060' })); st.position.y = -0.005; g.add(st); grip(g, 'melon'); out.melon = { g, hip: [0.19, -0.26, -0.5], mz: [0, 0.105, -0.55], fl: 0.3 }; }
  { const k = 0.3, g = G(), brass = new THREE.MeshStandardMaterial({ color: '#a87a34', metalness: 1, roughness: 0.38, normalMap: tex('moon_01.n'), normalScale: V2(0.7, 0.7), side: THREE.DoubleSide }), y = 0.105; g.add(m(geo('g_melon').rotateY(PI).translate(0, -0.605, 0).scale(k * 0.94, k * 0.94, k * 0.86).translate(0, y, -0.03), 'melon', { color: '#8a5a3a' }));
    const horn = new THREE.LatheGeometry([[0.05, 0], [0.056, 0.05], [0.066, 0.1], [0.086, 0.15], [0.118, 0.19], [0.126, 0.2], [0.126, 0.208], [0.114, 0.202], [0.08, 0.158], [0.058, 0.1], [0.046, 0.02]].map((p) => V2(...p)), 40).rotateX(-PI / 2); horn.scale(0.86, 0.86, 1).translate(0, y, -0.38); g.add(new THREE.Mesh(horn, brass));
    for (const z of [-0.36, -0.22]) g.add(new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.008, 10, 36).translate(0, y, z), brass));
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.02, 0.15, 14), real('bark_willow', { bump: 0.4, color: '#a08060' })); st.position.y = -0.005; g.add(st); const load = pumpkin('piyon', 1); load.scale.setScalar(0.34); load.position.set(0, y + 0.015, -0.64); load.rotation.set(-0.2, 0.5, 0); g.add(load);
    grip(g, 'melon'); out.cannon = { g, load, hip: [0.25, -0.34, -0.66], mz: [0, 0.105, -0.7], fl: 0.24 }; }
  const steel = new THREE.MeshStandardMaterial({ color: '#8f8c86', metalness: 1, roughness: 0.42, normalMap: tex('moon_01.n'), normalScale: V2(0.6, 0.6) }), at = (g, mt, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(g, mt); q.position.set(x, y, z); return q; }, P3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  // Kolun kesik ucu savururken kadraja giriyordu: yırtık uçtan önceki kısım, kol ekseni boyunca ekranın dışına uzatılır
  const longArm = (g, cut = 0.72, k = 9) => { const P = g.attributes.position, n = P.count, v = P3(), at = (a, b, key) => { const c = P3(); let q = 0; for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i); const t = key(v); if (t >= a && t <= b) { c.add(v); q++; } } return c.divideScalar(q || 1); }; let L = 0; for (let i = 0; i < n; i++) L = Math.max(L, v.fromBufferAttribute(P, i).length()); const c1 = at(L * 0.35, L * 0.45, (x) => x.length()), c2 = at(L * 0.62, L * cut, (x) => x.length()), ax = c2.clone().sub(c1).normalize(), T = c2.clone().sub(c1).dot(ax); let R = 0, q = 0; const r = P3(); for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).sub(c1); const t = v.dot(ax); if (Math.abs(t - T) < L * 0.05) { R += r.copy(v).addScaledVector(ax, -t).length(); q++; } } R /= q || 1; for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).sub(c1); const t = v.dot(ax); if (t <= T) continue; r.copy(v).addScaledVector(ax, -t); const w = Math.min(1, (t - T) / (L * 0.08)); r.setLength(r.length() * (1 - w) + R * 1.08 * w); v.copy(c1).addScaledVector(ax, T + (t - T) * (1 + (k - 1) * w)).add(r); P.setXYZ(i, v.x, v.y, v.z); } g.computeBoundingSphere(); return { L, R, ax: ax.toArray() }; };
  { // Tırpan: taranmış kazma sapı ve kılıç çeliği
    const g = G(); g.add(m(geo('g_sc_pole'), 'pick', { double: 1 }), m(geo('g_sc_blade'), 'saber', { double: 1 }));
    grip(g, 'scythe', false); g.userData.arm = longArm(g.children[g.children.length - 1].geometry); g.rotation.set(-0.22, 0, -0.14); out.scythe = { g, hand: g.children[g.children.length - 1], hip: [0.34, -0.31, -0.7], mz: [0, 0.6, -0.4], fl: 0.01 }; }
  { // Arbalet: taranmış tüfek kundağı, çelik kollar, kendir ip
    const g = G(); g.add(m(geo('g_bow_stock'), 'bowstock'), m(geo('g_bow_limb'), 'saber', { double: 1 }), m(geo('g_bow_rope'), 'hessian_230', { color: '#e6d2a8' }));
    const bolt = new THREE.Group(), y = 0.086, vane = new THREE.ShapeGeometry(new THREE.Shape([[0, 0.034], [0.004, 0.024], [0.0105, -0.018], [0.0115, -0.034], [0.002, -0.028], [0, -0.028]].map((p) => V2(...p)))).rotateX(-PI / 2).translate(0.003, 0, 0), feather = new THREE.MeshStandardMaterial({ color: '#5c4630', roughness: 0.95, side: THREE.DoubleSide }); bolt.add(m(geo('g_sc_pole').scale(0.2, 0.33, 0.2).rotateX(-PI / 2).translate(0, y, -0.29), 'pick'), at(new THREE.ConeGeometry(0.011, 0.05, 4).rotateX(-PI / 2), steel, 0, y, -0.535));
    for (let i = 0; i < 3; i++) { const v = new THREE.Mesh(vane, feather); v.position.set(0, y, -0.155); v.rotation.z = PI / 2 + (i * PI * 2) / 3; bolt.add(v); } g.add(bolt);
    grip(g, 'bow'); out.bow = { g, bolt, hip: [0.15, -0.21, -0.42], mz: [0, y, -0.56], fl: 0.01 }; }
  { // Hortum: taranmış pirinç pürmüz başlığı, örgülü bahçe hortumu
    const g = G(), y = 0.085, r = 0.0165, tb = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([P3(0, y, 0.005), P3(0.002, y - 0.002, 0.06), P3(0.02, y - 0.05, 0.13), P3(0.05, y - 0.2, 0.17), P3(0.07, y - 0.5, 0.12)]), 60, r, 24), u = tb.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i), u.getX(i) * 0.8);
    g.add(m(geo('g_nozzle'), 'torch', { double: 1 }), m(tb, 'hose', { rough: 0.55, color: '#a9b8a4' })); for (const z of [0.032, 0.05]) g.add(at(new THREE.TorusGeometry(r + 0.001, 0.0032, 10, 30), steel, 0, y, z));
    grip(g, 'hose'); out.hose = { g, hip: [0.17, -0.2, -0.42], mz: [0, 0.1, -0.34], fl: 0.01 }; }
  { // Alev makinesi: pürmüz gövdesi, delikli çelik namlu, yanında yakıt tüpü ve pirinç boru
    const g = G(), y = 0.085, soot = new THREE.MeshStandardMaterial({ color: '#4a4540', metalness: 1, roughness: 0.55, normalMap: tex('moon_01.n'), normalScale: V2(0.8, 0.8), side: THREE.DoubleSide }), brass = new THREE.MeshStandardMaterial({ color: '#b07c34', metalness: 1, roughness: 0.34, normalMap: tex('moon_01.n'), normalScale: V2(0.5, 0.5) }), z = (geom) => geom.rotateX(PI / 2);
    g.add(m(geo('g_nozzle'), 'torch', { double: 1, color: '#8a8078' }), at(z(new THREE.CylinderGeometry(0.013, 0.013, 0.26, 24)), brass, 0, y + 0.005, -0.42));
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.1885, 0); sh.lineTo(0.1885, 0.2); sh.lineTo(0, 0.2); for (let j = 0; j < 5; j++) for (let i = 0; i < 8; i++) { const h = new THREE.Path(); h.absellipse((i + 0.5 + (j % 2) * 0.24) * 0.0232 + 0.001, 0.022 + j * 0.039, 0.0068, 0.0125, 0, PI * 2, true); sh.holes.push(h); }
    const jk = new THREE.ShapeGeometry(sh, 10), P = jk.attributes.position; { const src = jk.toNonIndexed(), T = src.attributes.position, V3 = [], N3 = [], U3 = [], put = (p) => { const a = (p[0] / 0.1885) * PI * 2; V3.push(Math.cos(a) * 0.03, y + 0.005 + Math.sin(a) * 0.03, -0.33 - p[1]); N3.push(Math.cos(a), Math.sin(a), 0); U3.push(p[0] * 8, p[1] * 8); }, cut = (A, B, C, n) => { const w = Math.max(A[0], B[0], C[0]) - Math.min(A[0], B[0], C[0]); if (w < 0.012 || n > 5) return [A, B, C].forEach(put); const q = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], ab = q(A, B), bc = q(B, C), ca = q(C, A); cut(A, ab, ca, n + 1); cut(ab, B, bc, n + 1); cut(ca, bc, C, n + 1); cut(ab, bc, ca, n + 1); }; for (let i = 0; i < T.count; i += 3) cut(...[0, 1, 2].map((k) => [T.getX(i + k), T.getY(i + k)]), 0); jk.dispose(); const j2 = new THREE.BufferGeometry(); j2.setAttribute('position', new THREE.Float32BufferAttribute(V3, 3)); j2.setAttribute('normal', new THREE.Float32BufferAttribute(N3, 3)); j2.setAttribute('uv', new THREE.Float32BufferAttribute(U3, 2)); g.add(new THREE.Mesh(j2, soot)); }
    for (const q of [-0.332, -0.528]) g.add(at(new THREE.TorusGeometry(0.031, 0.0042, 12, 40), brass, 0, y + 0.005, q));
    g.add(at(new THREE.LatheGeometry([[0.03, 0], [0.034, 0.012], [0.043, 0.05], [0.0445, 0.052], [0.041, 0.052], [0.028, 0.004]].map((p) => V2(...p)), 40).rotateX(-PI / 2), soot, 0, y + 0.005, -0.528));
    const tx = -0.052, ty = 0.022, tz = -0.43, tank = m(geo('tank').translate(0, 0.0035, 0).scale(0.21, 0.42, 0.21).rotateX(-PI / 2), 'tank', { color: '#d86a48' }); tank.position.set(tx, ty, tz); g.add(tank);
    for (const q of [-0.49, -0.375]) g.add(at(new THREE.TorusGeometry(0.037, 0.0032, 10, 44), soot, tx, ty, q), at(z(new THREE.CylinderGeometry(0.004, 0.004, 0.05, 10)).rotateX(PI / 2).rotateZ(-0.7), soot, -0.026, 0.055, q));
    const rub = new THREE.MeshStandardMaterial({ color: '#241f1c', roughness: 0.75, normalMap: tex('moon_01.n'), normalScale: V2(0.4, 0.4) });
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([P3(tx, ty, -0.32), P3(tx - 0.004, ty + 0.012, -0.295), P3(tx - 0.002, ty + 0.045, -0.27), P3(-0.036, y + 0.02, -0.245)]), 40, 0.0058, 14), brass));
    g.add(at(new THREE.CylinderGeometry(0.0345, 0.0345, 0.012, 40).rotateX(PI / 2), brass, 0, y, 0.03), at(new THREE.CylinderGeometry(0.0225, 0.0255, 0.03, 32).rotateX(PI / 2), brass, 0, y, 0.048), at(new THREE.TorusGeometry(0.0235, 0.003, 10, 36), soot, 0, y, 0.062), new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([P3(0, y, 0.05), P3(0.002, y - 0.002, 0.09), P3(0.02, y - 0.05, 0.15), P3(0.05, y - 0.2, 0.18), P3(0.07, y - 0.5, 0.12)]), 60, 0.0175, 24), rub)); g.children[g.children.length - 1].name = 'kuyruk';
    grip(g, 'hose'); out.flame = { g, hip: [0.18, -0.21, -0.42], mz: [0, 0.09, -0.6], fl: 0.13 }; }
  return out;
}

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const uvs = (g, a, b) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * a, u.getY(i) * b); return g; };
const pole = (r, h, x = 0, y = h / 2, rz = 0) => uvs(new THREE.CylinderGeometry(r * 0.88, r, h, 14, 6), 1, h * 0.9).rotateZ(rz).translate(x, y, 0);
const grp = (...a) => { const g = new THREE.Group(); g.add(...a); g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g; };
const msh = (g, m, p, s, ry) => { const x = new THREE.Mesh(g, m); if (p) x.position.set(...p); if (s) x.scale.setScalar(s); if (ry) x.rotation.y = ry; return x; };
export const pumpkin = (type, uniq) => { const [t, g] = LOOK[type] || LOOK.piyon; return new THREE.Mesh(headGeo(), real('pumpkin', { pump: 1, tint: t, glow: g, env: 0.8, rough: 0.8, uniq })); };
export const twigs = (n, r, y, s, seed = 1) => { // yaprak kartlarından gerçek dal kümesi
  const L = [], q = new THREE.Quaternion(), e = new THREE.Euler(), M = new THREE.Matrix4(), c = new THREE.Vector3(); let k = seed; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { const a = rnd() * 6.283, h = rnd(); c.set(Math.cos(a) * r * (0.4 + rnd() * 0.6), y + (h - 0.5) * r * 1.2, Math.sin(a) * r * (0.4 + rnd() * 0.6)); q.setFromEuler(e.set(rnd() - 0.5, rnd() * 6.283, rnd() * 6.283)); L.push(card(s * (0.7 + rnd() * 0.6), 6 + (i & 1), 0).applyMatrix4(M.compose(c, q, new THREE.Vector3(1, 1, 1)))); } return mergeGeometries(L); };
// Atlastan tek kart (8 hücre: 0-1 ot, 2-3 kuru ot, 4-5 çiçek, 6-7 yapraklı dal)
export function card(s, cell, y0 = 0.5) { const g = new THREE.PlaneGeometry(s, s).translate(0, y0 * s, 0), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, ((cell % 4) + 0.01 + u.getX(i) * 0.98) / 4, ((cell >> 2) + 0.01 + (1 - u.getY(i)) * 0.98) / 2); return g; }

export function worldModels() {
  const wood = () => real('bark_willow', { bump: 1.2, color: '#c8b8a8' }), soil = () => real('brown_mud_dry', { color: '#8a7a6c' }), leaf = (c) => real('leaf', { cards: 1, fixed: 1, color: c });
  const trunk = (s, y = 0) => { const t = msh(geo('trunk').translate(-0.05, 0, -0.35), real('trunk'), [0, y, 0], s); return t; };
  const W = {
    pot() { const p = msh(geo('pit'), real('pit'), [0, 0.06, 0]); p.scale.set(3.15, 2.3, 3.15); const d = msh(uvs(new THREE.SphereGeometry(2.0, 40, 10, 0, 6.283, 0, PI / 2), 5, 1.2), soil(), [0, 0.3, 0]); d.scale.y = 0.13; const g = grp(p, d); for (let i = 0; i < 3; i++) g.add(msh(geo('pit'), real('pit'), [Math.cos(i * 2.094) * 1.1, 0.5, Math.sin(i * 2.094) * 1.1], 0.56, i * 2)); return g; },
    piyon() { const h = pumpkin('piyon'); h.position.set(0, 1.45, 0.05); h.scale.setScalar(1.35); return grp(msh(mergeGeometries([pole(0.055, 1.5), pole(0.04, 1.3, 0, 1.0, PI / 2 - 0.06)]), wood()), h, msh(twigs(8, 0.35, 0.35, 0.7, 5), leaf('#c98a50'))); },
    turret() { const h = pumpkin('piyon'); h.position.set(0, 1.4, 0.05); h.scale.setScalar(1.05); const sack = msh(uvs(new THREE.CylinderGeometry(0.13, 0.3, 0.6, 18, 3, true), 2, 1), real('hessian_230', { double: 1, color: '#9a8a70' }), [0, 0.88, 0]); return grp(msh(mergeGeometries([pole(0.045, 1.4), pole(0.035, 1.1, 0, 1.05, PI / 2 + 0.08)]), wood()), h, sack); },
    zipzip() { const t = geo('tyre').rotateX(PI / 2).scale(3.7, 3.7, 3.7), g = grp(msh(t, real('tyre'), [0, 0.3, 0]), msh(t, real('tyre'), [0.05, 0.82, 0.03], 0.94, 1)); for (let i = 0; i < 5; i++) { const h = pumpkin('zipzip'); h.position.set(Math.cos(i * 1.257) * 1.3, 0.2, Math.sin(i * 1.257) * 1.3); h.rotation.y = -i * 1.257 + PI / 2; h.scale.setScalar(0.8); g.add(h); } return g; },
    migfer() { const g = grp(trunk(1.0)); for (let i = 0; i < 3; i++) { const s = msh(geo('shield'), real('shield')); s.position.set(Math.cos(i * 2.094) * 0.75, 1.5, Math.sin(i * 2.094) * 0.75); s.rotation.y = -i * 2.094 + PI / 2; g.add(s); } const h = pumpkin('migfer'); h.position.set(0.05, 1.25, 0.35); h.scale.setScalar(1.5); g.add(h, msh(twigs(34, 1.1, 2.3, 0.8, 3), leaf('#e8b060'))); return g; },
    tukuruk() { const g = grp(trunk(0.72)); for (let i = 0; i < 4; i++) { const h = pumpkin('tukuruk'); h.position.set(Math.cos(i * 1.57 + 0.4) * 0.6, 0.95 + (i % 2) * 0.5, Math.sin(i * 1.57 + 0.4) * 0.6); h.rotation.y = -i * 1.57 + 1.17; h.scale.setScalar(0.95); g.add(h); } const l = msh(geo('lantern'), real('lantern'), [0.5, 1.75, 0.3], 1.6); g.add(l, msh(twigs(26, 0.85, 1.7, 0.7, 9), leaf('#e89a80'))); return g; },
    sondurucu() { const g = grp(trunk(0.75)); for (let i = 0; i < 4; i++) { const h = pumpkin('sondurucu'); h.position.set(Math.cos(i * 1.57) * 0.62, 0.8 + (i % 2) * 0.6, Math.sin(i * 1.57) * 0.62); h.rotation.y = -i * 1.57 + 1.57; h.scale.setScalar(1); g.add(h); } g.add(msh(twigs(24, 0.85, 1.75, 0.7, 7), leaf('#c8d8e8'))); return g; },
    surpriz() { const g = grp(trunk(0.85)); ['piyon', 'zipzip', 'tukuruk', 'migfer', 'sondurucu'].forEach((t, i) => { const h = pumpkin(t); h.position.set(Math.cos(i * 1.257) * 0.75, 0.9 + (i % 2) * 0.7, Math.sin(i * 1.257) * 0.75); h.rotation.y = -i * 1.257 + 1.57; h.scale.setScalar(0.95); g.add(h); }); g.add(msh(twigs(26, 0.95, 2.0, 0.75, 11), leaf('#d8b060'))); return g; },
    bell() { return grp(msh(mergeGeometries([pole(0.11, 2.7, -0.95, 1.3, 0.05), pole(0.11, 2.7, 0.95, 1.3, -0.05), pole(0.1, 2.5, 0, 2.62, PI / 2), pole(0.05, 0.8, -0.65, 2.3, -0.8), pole(0.05, 0.8, 0.65, 2.3, 0.8)]), wood()), msh(geo('rock2').translate(-0.05, 0, 2.15), real('rock'), [-1.0, 0.05, 0], 0.32), msh(geo('rock6').translate(-2.67, 0, -1.48), real('rock'), [1.05, 0.05, 0.1], 0.36)); },
    ding() { const g = new THREE.LatheGeometry([[0.001, 0], [0.12, -0.01], [0.24, -0.06], [0.31, -0.18], [0.35, -0.42], [0.4, -0.64], [0.5, -0.82], [0.64, -0.95], [0.65, -1], [0.6, -1], [0.5, -0.9], [0.36, -0.7], [0.3, -0.3], [0.001, -0.1]].map((p) => V2(...p)).reverse(), 48); return grp(new THREE.Mesh(uvs(g, 3, 2), new THREE.MeshStandardMaterial({ color: '#8a6630', metalness: 1, roughness: 0.42, normalMap: tex('moon_01.n'), normalScale: V2(1.4, 1.4), side: THREE.DoubleSide })), new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 12).translate(0, -1.0, 0), new THREE.MeshStandardMaterial({ color: '#4a4038', metalness: 1, roughness: 0.5 }))); },
    chest() { return grp(msh(geo('chest'), real('chest'), [0, 0, 0], 1.8)); },
    pad() { const t = geo('tyre').rotateX(PI / 2).scale(4.3, 4.3, 4.3); return grp(msh(t, real('tyre'), [0, 0.32, 0]), msh(uvs(new THREE.CylinderGeometry(0.98, 0.98, 0.06, 32), 4, 4), real('hessian_230', { color: '#b8a080' }), [0, 0.5, 0])); },
  };
  return W;
}
