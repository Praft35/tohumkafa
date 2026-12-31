import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { rand, clamp, lerp, damp, smooth, tangent, uniforms, randDir, withSeed as seeded, pick, TOUCH, say } from './util.js';
import { loadPack, tex, pool, geo, real } from './assets.js';
import { Planet, RMAX } from './planet.js';
import { FX, makeSky, flareTex, PETALS } from './fx.js';
import { Enemies, BOSS, DEF, WHO } from './enemies.js';
import { World } from './world.js';
import { Gfx, QUALITY } from './gfx.js';
import { store, meta, saveMeta, SHOP, QUESTS, newRun, settle, unlocked, own, reward, dayKey, dayStreak, title } from './meta.js';
import { gunModels, worldModels, pumpkin, LOOK } from './models.js';
import { CARDS, EVOS, WEAPONS, BIOMES, PLANTS, FIRST, GRAFTS, KISI, TALIS, RARES, RULES, newStats } from './cards.js';
import { Flames } from './flame.js';
import { PERKS, CURIOS } from './perks.js';
import { Stall } from './shop.js';
import { Range } from './range.js';
import { ico } from './icons.js';
import { makeTouch } from './touch.js';
import { S, initAudio, setVolume, mix, sleep } from './audio.js';

const $ = (id) => document.getElementById(id);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
if (TOUCH) document.documentElement.classList.add('dk');
const FOV = TOUCH ? 68 : 82; // yatay ve dar ekranda 82 derece düşmanları karınca kadar gösteriyor
const TEST = new URLSearchParams(location.search).has('test');

/* ---------- Sahne ---------- */
{ const bar = document.getElementById('loadf'); try { await loadPack((k) => { bar.style.width = k * 100 + '%'; }); } catch (e) { document.getElementById('load').textContent = 'Oyun yüklenemedi. Bağlantını kontrol edip sayfayı yenile.'; throw e; } await new Promise((r) => setTimeout(r, 30)); }
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#3a1f78', 0.008);
const cam = new THREE.PerspectiveCamera(FOV, 1, 0.08, 1600);
const planet = new Planet(scene), fx = new FX(scene, planet), sky = makeSky(scene);
const hemi = new THREE.HemisphereLight('#b8c4d8', '#5a4a38', 1); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffd09a', 4.6); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 140 });
scene.add(sun, sun.target);
const SUN0 = V(0.72, 0.52, 0.46).normalize(), sunDir = SUN0.clone();

const gunScene = new THREE.Scene(), gunCam = new THREE.PerspectiveCamera(55, 1, 0.01, 10);
const gunHemi = new THREE.HemisphereLight('#c8d0dc', '#5a4a3a', 1.1), gunSun = new THREE.DirectionalLight('#ffe0b8', 3), gunFlash = new THREE.PointLight('#ffa850', 0, 3); gunFlash.position.set(0.1, 0.05, -0.8);
gunScene.add(gunHemi, gunSun, gunFlash);
const guns = gunModels(), gun = new THREE.Group(); gunScene.add(gun); gun.add(...Object.values(guns).map((x) => x.g));
const mflash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareTex(), color: new THREE.Color('#ffb45a').multiplyScalar(6), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); gun.add(mflash);

const gfx = new Gfx(renderer, scene, cam, sun, sky); scene.environmentIntensity = 0.75; gunScene.environmentIntensity = 0.95; gfx.onQ = (q) => planet.density([TOUCH ? 0.3 : 0.38, 0.7, 1][q]);
const flames = new Flames(scene, gfx, planet);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
// Silah ayrı bir hedefe çizilip üste bindirilir
const gunRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: TOUCH ? 2 : 4 }); gfx.s.tGun.value = gunRT.texture;
composer.addPass(new ShaderPass(gfx.compose));
function render() {
  gfx.render(gunScene);
  renderer.setRenderTarget(gunRT); renderer.setClearColor(0, 0); renderer.clear(); gfx.s.uGun.value = gun.visible && G.mode !== 'title' ? 1 : 0; if (gfx.s.uGun.value) renderer.render(gunScene, gunCam); renderer.setRenderTarget(null);
  composer.render();
}
const bloomPass = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.26, 0.7, 1.15); composer.addPass(bloomPass); if (TOUCH) { const f = bloomPass.setSize; bloomPass.setSize = (w, h) => f.call(bloomPass, w / 2, h / 2); }
composer.addPass(new OutputPass());
const post = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uHurt: { value: 0 }, uKick: { value: 0 }, uLow: { value: 0 }, uTime: uniforms.uTime },
  vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `varying vec2 u; uniform sampler2D tDiffuse; uniform float uHurt, uKick, uLow, uTime;
    void main(){ vec2 c = u - .5; float r = dot(c, c); vec2 o = c * r * (.002 + uKick * .03 + uHurt * .07);
      vec3 col = vec3(texture2D(tDiffuse, u + o).r, texture2D(tDiffuse, u).g, texture2D(tDiffuse, u - o).b);
      float l = dot(col, vec3(.3,.59,.11)); col = mix(vec3(l), col, 1.03);
      col = mix(col, col * col * (3. - 2. * col), .3); col += vec3(-.004, .001, .008) * (1. - l) + vec3(.014, .006, -.012) * l;
      col *= 1. - smoothstep(.18, .75, r) * .5; col += (fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 61., vec2(12.9898, 78.233))) * 43758.5453) - .5) * .016;
      float v = smoothstep(.06, .5, r) * clamp(uHurt + uLow * (.35 + .2 * sin(uTime * 7.)), 0., 1.);
      col = mix(col, vec3(.55,.03,.02), v * .75);
      gl_FragColor = vec4(col, 1.); }` });
composer.addPass(post); post.uniforms.uTime = uniforms.uTime;
// Telefon: kısa kenar en çok 720 piksel çizilir, gerekirse 430'a kadar iner
const edge = () => Math.min(innerWidth, innerHeight) || 390, RMIN = TOUCH ? Math.min(devicePixelRatio, 430 / edge()) : 0.6;
let ratio = Math.min(devicePixelRatio, TOUCH ? 720 / edge() : 2);
function resize() {
  const w = innerWidth || 1280, h = innerHeight || 720;
  renderer.setPixelRatio(ratio); renderer.setSize(w, h); composer.setPixelRatio(ratio); composer.setSize(w, h); gunRT.setSize(w * ratio, h * ratio); gfx.size(Math.round(w * ratio), Math.round(h * ratio));
  cam.aspect = gunCam.aspect = w / h; cam.updateProjectionMatrix(); gunCam.updateProjectionMatrix();
}
// Görüntü kalitesi: güçlü ekran kartında en yüksek, zayıfta kendiliğinden düşer
const gpu = (() => { try { const c = renderer.getContext(), x = c.getExtension('WEBGL_debug_renderer_info'); return String(c.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : c.RENDERER)); } catch { return ''; } })();
let qual = store.get('quality', -1); const autoQ = TOUCH ? 0 : /RTX|GTX [12]\d{3}|Radeon RX|Arc|Apple M/i.test(gpu) ? 2 : /Intel|SwiftShader|llvmpipe|Basic/i.test(gpu) ? 0 : 1;
function setQuality(q, save) { if (save) store.set('quality', q); qual = q; gfx.quality(q < 0 ? autoQ : q); }
setQuality(qual); addEventListener('resize', resize); resize(); if (TOUCH) addEventListener('orientationchange', () => setTimeout(resize, 350));

/* ---------- Oyun durumu ---------- */
const opt = { sens: store.get('sens', 1), vol: store.get('vol', 0.7) }; mix.volume = opt.vol;
const G = {
  mode: 'title', planet, fx, t: 0, center: V(), stats: newStats(), biome: BIOMES[0], diff: { hp: 1, spd: 1, boss: 1, token: 4, wind: 1 }, run: newRun(), armor: 0, pend: [], slots: ['pistol', 'shotgun'], held: [], daily: null,
  p: { dir: V(0, 1, 0), fwd: V(0, 0, -1), pitch: 0, h: 0, vh: 0, v: V(), ground: true, air: 0, slam: false, coyote: 0, jumpBuf: 0, dash: 0, dashV: V(), dashes: 1, dashCd: 0, inv: 0, step: 0 },
};
const en = (G.en = new Enemies(scene, G));
const world = (G.world = new World(scene, G)); G.en = en;
// Rahat yumuşak ayarı, Normal ise yumuşakla sert arasını kullanır
const zor = () => G.run.dark > 0 || !!G.run.zor; // Zor kuralları Karanlık seviyelerinde de geçerli
const hardK = () => (G.run.dark < 0 ? 0 : zor() ? 1 : Math.min(1, Math.max([0.5, 0.5, 0.45, 0.1][G.stage] ?? 1, G.run.dark ? 0.6 + G.run.dark * 0.1 : 0))), mixD = (easy, hard) => easy + (hard - easy) * hardK(), darkN = () => Math.max(0, G.run.dark);
const rule = (k) => !!G.daily && G.daily.rules.includes(k), tal = (G.tal = (k) => !G.daily && meta.tal.includes(k)), roll = (k, f) => (G.daily ? seeded(G.daily.key + k, f) : f());
const effC = {}, cur = (k) => !!G.curio?.[k];
const night = () => mixD([260, 235, 210][G.stage] ?? 195, 185) + (tal('kum') ? 60 : 0) - (rule('gece') ? 60 : 0) - (zor() ? 40 : 0), eff = (k) => {
  const g = G.graft?.[k], L = G.perk?.[k]; if (!g && !L) return WEAPONS[k]; const c = effC[k]; if (c && c.g === g && c.n === G.perkN) return c.w;
  const w = { ...WEAPONS[k], ...g?.mod }; if (L) for (const x of PERKS[k]) if (L[x.id]) x.f(w, L[x.id]); effC[k] = { g, n: G.perkN, w }; return w; }, W = () => eff(G.slots[G.w]), magOf = (w = W()) => Math.max(1, Math.round(w.mag * G.stats.mag));
const p = G.p, booth = new Stall(scene, G);
const gems = [], turrets = [], bees = [], bombs = [];
const hide = (m) => { m.visible = false; scene.add(m); return m; }, std = (o) => new THREE.MeshStandardMaterial(o);
const bombMeshes = Array.from({ length: 8 }, () => hide(new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 16), std({ color: '#5a5450', metalness: 1, roughness: 0.55, normalMap: tex('moon_01.n') }))));
const gq = new THREE.Quaternion(), gr = new THREE.Quaternion(), gy = new THREE.Vector3(0, 1, 0), gd = new THREE.Vector3(), gs = new THREE.Vector3();
const gemMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 10, 8).scale(0.75, 1.3, 0.4), std({ color: '#e8d0a0', emissive: new THREE.Color('#ff9a30').multiplyScalar(0.55), roughness: 0.4 }), 400); gemMesh.frustumCulled = false; scene.add(gemMesh);
const beeMeshes = Array.from({ length: 8 }, () => { const g = new THREE.Group(), w = std({ color: '#d8c8a8', transparent: true, opacity: 0.45, side: THREE.DoubleSide }); g.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10).scale(1, 0.95, 1.6), std({ color: '#c88a20', roughness: 0.8 })), new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 10).translate(0, 0, 0.12), std({ color: '#2a1c10', roughness: 0.7 }))); for (const s of [-1, 1]) { const k = new THREE.Mesh(new THREE.CircleGeometry(0.1, 12).scale(1.2, 0.5, 1).rotateX(-1.4), w); k.position.set(0.1 * s, 0.07, 0); g.add(k); } g.scale.setScalar(1.4); return hide(g); });
const bq = new THREE.Quaternion(), boltMesh = new THREE.InstancedMesh(geo('g_sc_pole').scale(0.9, 1.1, 0.9), real('pick'), 12); boltMesh.frustumCulled = false; boltMesh.count = 0; scene.add(boltMesh);
// Hortumun suyu: başlıktan hedefe uzanan, titreyen ince huzme
const jets = [[0.03, '#e8faff', 0.75], [0.065, '#8fd0f4', 0.32]].map(([r, c, o]) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.9, r * 0.6, 1, 12, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false })); m.visible = false; m.frustumCulled = false; scene.add(m); return m; }); let jetT = 0, jetL = 0;
const scyMesh = hide((() => { const g = new THREE.Group(), i = new THREE.Group(); i.add(new THREE.Mesh(geo('g_sc_pole').rotateY(0.855), real('pick', { double: 1 })), new THREE.Mesh(geo('g_sc_blade').rotateY(0.855), real('saber', { double: 1 }))); i.traverse((o) => { o.castShadow = true; }); i.position.set(0, 0, -0.25); i.rotation.x = -Math.PI / 2; i.scale.setScalar(1.7); g.add(i); const rg = new THREE.RingGeometry(0.5, 1.3, 48, 6, 0, 4.4).rotateX(-Math.PI / 2), rc = new Float32Array(49 * 7 * 4); for (let y = 0; y < 7; y++) for (let x = 0; x < 49; x++) rc.set([1, 0.93, 0.8, (x / 48) ** 2 * Math.sin((y / 6) * Math.PI) ** 1.5 * 0.5], (y * 49 + x) * 4); rg.setAttribute('color', new THREE.BufferAttribute(rc, 4)); g.add(new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false }))); return g; })());
const TN = 26, trail = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false })); { const g = trail.geometry, ix = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TN * 6), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TN * 8), 4)); for (let i = 0; i < TN - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix); } trail.frustumCulled = false; trail.visible = false; gunScene.add(trail); const trailP = [];
const WM = worldModels(), tMeshes = Array.from({ length: 10 }, () => hide(WM.turret()));

function reset() {
  G.shopOn = false; G.range = null; menuK = 0; $('hud').classList.remove('gz');
  G.thrown = null; G.hitT = 0; feel.ads = 0;   Object.assign(G, { t: 0, stage: 0, kills: 0, hs: 0, shots: 0, hits: 0, combo: 0, comboT: 0, bestCombo: 0, streak: 0, xp: 0, lvl: 1, hp: 4, maxHp: 4, armor: 0, ready: false, nova: null, spawnT: 1.2, stageT: 0, night: false, king: null, kingIn: 0, bossType: null, kingEnd: 0, bowlT: 0, pend: [], taken: {}, stats: newStats(), run: newRun(), rerolls: G.daily ? 1 : (meta.owned.reroll ? 2 : 0) + (meta.owned.reroll2 ? 2 : 0), bans: G.daily ? 2 : 3 + (meta.owned.makas ? 2 : 0), banned: new Set(), cardN: 0, held: [], killer: null, dmgT: 0, graft: {}, perk: {}, perkN: (G.perkN || 0) + 1, curio: {}, akce: 0, xslot: 0, heat: 0, pipe: 0, rush: 0, nthN: 0, swN: 0, mirrN: 0, eatN: 0, chT: 0, fresh: false, gunDry: 0, gunHand: false, nal: false, inPerk: false, reap: 0, sparkN: 0, graves: 0, beeT: 0, who: G.daily || !unlocked('kisi:' + meta.who) ? 'bahce' : meta.who,
    w: 0, slots: ((w) => [w, w === 'pistol' ? 'shotgun' : 'pistol'])(G.daily ? G.daily.weapon : meta.weapon), cd: 0, rel: 0, won: false, deadT: 0, bosses: ['migfer', ...['zipzip', 'tukuruk'].sort(() => Math.random() - 0.5)] });
  G.run.dark = G.daily ? 0 : meta.dark; G.run.zor = !G.daily && !!meta.zor; if (G.run.dark < 0) G.hp = G.maxHp = 5; if (zor()) G.hp = G.maxHp = 3; if (tal('cam') || rule('cam')) G.hp = G.maxHp = 2; if (tal('nazar')) G.armor = 2; G.ammo = G.slots.map((s) => WEAPONS[s].mag);
  Object.assign(p, { h: 0, vh: 0, pitch: 0, dash: 0, dashCd: 0, inv: 0, dashes: 1, air: 0, slam: false, ground: true }); p.dir.set(0.3, 0.8, 0.52).normalize(); p.fwd.set(0, 0, -1); tangent(p.fwd, p.dir).normalize(); p.v.set(0, 0, 0);
  gems.length = turrets.length = bees.length = bombs.length = 0; en.clear(); fx.clear(); planet.reset();
  time.slow = 1; time.freeze = 0; if (G.daily) G.lastBoss = null; setWorld(G.daily ? G.daily.worlds[0] : G.first || BIOMES[0], true); planet.paint(p.dir, 7, 1); hud(true);
}
let menuK = 0; const mix2 = (a) => [...a].sort(() => Math.random() - 0.5);
// Her dünya havuza 2 yeni birleşim ve 8 yeni kart getirir, eldekiler hep havuzda kalır. Kilitli ve atılmış kartlar giremez
const open1 = (c) => (!c.lock || !!G.daily || unlocked('kart:' + c.id)) && !G.banned?.has(c.id), cardOf = (id) => CARDS.find((c) => c.id === id);
function rollPool() {
  const T = G.taken, old = (G.pool?.evos || []).filter((e) => !T[e.id] && e.need.some((n) => T[n])), fresh = mix2(EVOS.filter((e) => !T[e.id] && !old.includes(e) && e.need.every((n) => cardOf(n) && (T[n] || open1(cardOf(n)))))).slice(0, 2), ids = new Set([...old, ...fresh].flatMap((e) => e.need));
  for (const k in T) if (cardOf(k)) ids.add(k); const n = () => [...ids].filter((k) => !T[k]).length; for (const c of mix2(CARDS.filter(open1))) if (n() < 8) ids.add(c.id); return { evos: [...old, ...fresh], fresh, ids };
}
// Dünya geçişi: kartlar, bitki güçleri, seviye ve bekleyen ödüller oyuncuda kalır
function carryPower(pool) { G.thrown = null; G.hitT = 0; G.pool = pool || roll('havuz' + G.stage, rollPool); G.wl = Math.min(6, 2 + G.stage); if (G.stats.phoenix === 2) G.stats.phoenix = 1; bombs.length = gems.length = fires.length = 0; p.air = G.stats.jumps; p.dashes = G.stats.dashes; p.dashCd = 0; G.ammo = G.slots.map((s) => magOf(eff(s))); G.rel = 0; en.fly = en.fly.filter((f) => !f.stuck && !f.pet); }
function resetPower(pool) { G.taken = {}; G.pool = null; const s = (G.stats = newStats()); if (tal('cizme')) { s.jumps++; s.mag *= 0.75; } if (tal('kovan')) { s.bees++; s.rate *= 0.9; } if (tal('cam')) s.dmg *= 2; if (rule('cam')) s.dmg *= 1.6; if (rule('hizli')) s.move *= 1.2; if (G.who === 'ari') { s.bees += 2; s.dmg *= 0.7; } G.lvl = G.wl = 1; G.xp = 0; G.pool = pool || roll('havuz' + G.stage, rollPool); G.pend.length = 0; bees.length = bombs.length = gems.length = fires.length = 0; p.air = 0; p.dashes = 1; p.dashCd = 0; G.ammo = G.slots.map((s) => eff(s).mag); G.rel = 0; en.fly = en.fly.filter((f) => !f.stuck && !f.pet); }
G.zor = zor; G.noHeal = () => tal('nazar') || G.who === 'mezar';
function setWorld(b, first, pool) {
  booth.hide(); G.shopOn = false;
  first ? resetPower(pool) : carryPower(pool); meta.life.bio[b.id] = 1; G.hurtN = 0; G.rareIn = false; G.nal = cur('nal');
  if (rule('hafif')) b = { ...b, grav: 0.5 }; G.biome = b; planet.setPalette(b.pal); gfx.world(b.id); const A = b.air; sky.u.uHor.value.set(A.hor); sky.u.uZen.value.set(A.zen); sky.u.uSunC.value.set(A.sun); sky.u.uCl.value = A.cl; sky.u.uStar.value = A.star || 0; fogBase.set(A.hor).multiplyScalar(A.fk || 0.62); sunBase.set(A.sun); Object.assign(G, { sunI: A.si, fogD: A.fog });
  if (!first) { planet.darken(p.dir, 9); pulse($('flash'), 'go'); }
  G.stageT = 0; G.night = false; G.spawnT = 2; G.bossType = null; G.kingIn = 0; turrets.length = 0; difficulty();
  roll('saksi' + G.stage, () => world.build((G.stage % 4 === 3 ? 2 : Math.min(4, 3 + (G.stage > 1 ? 1 : 0))) + (zor() ? 1 : 0), b));
  if (G.stage % 4 === 3) { G.bossType = 'kral'; G.kingIn = 40; }
}
// Gece her 20 saniyede bir ağırlaşır, dünyada oyalanmak kazandırmaz
function difficulty() {
  // İlk dünya öğretir. Güçler turda biriktiği için sürü de her dünyada sertleşir (gr)
  const s = G.stage, gr = Math.min(s, 6), d = darkN(), n = G.night ? 1 + Math.floor((G.stageT - night()) / 20) : 0; G.nightN = n; const v = (a, b, hard) => mixD(a[s] ?? b, hard), q = s * s;
  G.diff = { hp: (v([0.8, 1, 1.25, 1.45], 1 + s * 0.22 + q * 0.05, 1 + s * 0.22 + q * 0.05) + d * 0.15) * (1 + n * 0.2) * (1 + gr * 0.25), spd: (gr * 0.035 + v([0.72, 0.84, 0.95, 0.98], 0.9 + s * 0.05, 0.92 + Math.min(s, 1) * 0.08 + s * 0.05) + d * 0.05 + (zor() ? 0.05 : 0)) * (n ? 1.1 + Math.min(n, 8) * 0.06 : 1) * (rule('hizli') ? 1.2 : 1),
    boss: (v([0.55, 0.8, 1.05, 1.3], 1 + s * 0.18 + q * 0.03, 1 + s * 0.18 + q * 0.03) + d * 0.2) * (1 + gr * 0.25) * (!s ? 1 : zor() ? 1.6 : G.run.dark < 0 ? 1 : [1, 1.5, 1.5][s] ?? 1.6), token: Math.max(1, Math.round(v([2, 3, 4, 4], 3 + s, 3 + s)) + d + n + (zor() ? 1 : 0) + Math.ceil(gr * 0.6)), wind: Math.max(0.55, 0.94 ** gr * v([1.45, 1.2, 1], 1.1 - s * 0.05, 1 - s * 0.05) - d * 0.06) };
}
const fogBase = new THREE.Color('#38207c'), sunBase = new THREE.Color('#ffc890');
const time = { freeze: 0, slow: 1, slowT: 0 };
const feel = { trauma: 0, kick: 0, kv: 0, gz: 0, gzv: 0, gr: 0, grv: 0, dip: 0, dipv: 0, swx: 0, swy: 0, bob: 0, fov: FOV, hurt: 0, punch: 0, drum: 0, drumT: 0, pump: 0, roll: 0, flashT: 0, swap: 0 };
G.shake = (k) => { feel.trauma = Math.min(1, feel.trauma + k); };
let lastFz = -9;
// Vuruş donması saniyede en çok ~3 kez: yoksa toplu ölümlerde oyun takılmış gibi ağır çekime giriyordu
const freeze = (s, must) => { const n = uniforms.uTime.value; if (!must && n - lastFz < 0.34) return; lastFz = n; time.freeze = Math.max(time.freeze, s); };

/* ---------- Girdi ---------- */
const keys = {}; let tap = false, mouseL = false, mouseR = false, locked = false, drag = false, cardSel = -1, cardT = 0;
const look = (dx, dy) => {
  if (G.mode !== 'play') return;
  const k = 0.0021 * opt.sens * (cam.fov / FOV) * (TOUCH ? 2.9 * (1 - 0.45 * help.k) : 1); help.t = 0.25; p.fwd.applyAxisAngle(p.dir, -dx * k); p.pitch = clamp(p.pitch - dy * k, -1.5, 1.5);
  feel.swx = clamp(feel.swx - dx * 0.0006, -0.07, 0.07); feel.swy = clamp(feel.swy + dy * 0.0006, -0.06, 0.06);
};
async function lock() {
  if (TOUCH) return wide();
  try { await renderer.domElement.requestPointerLock({ unadjustedMovement: true }); } catch { try { await renderer.domElement.requestPointerLock(); } catch { drag = true; } }
}
document.addEventListener('pointerlockchange', () => { const was = locked; locked = !!document.pointerLockElement; if (locked) drag = false; if (locked && G.mode !== 'play' && G.mode !== 'card') document.exitPointerLock(); else if (was && !locked && G.mode === 'play') pause(); cursor(); });
// Kart ekranında fare kilidi bırakılmaz, imleci oyun çizer: bırakıp yeniden kilitlemek imleci kaybettiriyor ve tarayıcıya her seferinde uyarı yazdırıyordu
const vc = { x: innerWidth / 2, y: innerHeight * 0.68, el: null };
function cursor(dx = 0, dy = 0) {
  const on = locked && G.mode === 'card', c = $('cur'); c.toggleAttribute('hidden', !on); vc.x = clamp(vc.x + dx, 2, innerWidth - 4); vc.y = clamp(vc.y + dy, 2, innerHeight - 4); if (on) c.style.transform = `translate(${vc.x}px,${vc.y}px)`;
  const el = on ? document.elementFromPoint(vc.x, vc.y)?.closest('button') || null : null; if (el === vc.el) return; vc.el?.classList.remove('hv'); vc.el = el; el?.classList.add('hv'); if (!on) return;
  const i = el?.classList.contains('card') ? [...$('cards').querySelectorAll('.card')].indexOf(el) : -1; if (i !== cardSel) { cardSel = i; if (i >= 0) S.card(); markCard(); }
}
addEventListener('mousemove', (e) => { if (TOUCH) return; if (locked && G.mode === 'card') cursor(e.movementX, e.movementY); else if (locked || drag) look(e.movementX, e.movementY); });
addEventListener('mousedown', (e) => {
  if (TOUCH) return;
  if (locked && G.mode === 'card') { if (e.button === 0) { cursor(); const b = vc.el; if (b) b.click(); } return; }
  if (e.target.closest?.('button,input,.card')) return;
  if (G.mode !== 'play') return;
  if (!locked) lock();
  if (e.button === 0) mouseL = tap = true; if (e.button === 2) mouseR = true;
});
addEventListener('mouseup', (e) => { if (e.button === 0) mouseL = false; if (e.button === 2) mouseR = false; });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('wheel', (e) => { if (shopUp()) $('stall').scrollTop += e.deltaY; else if (G.mode === 'play') G.range ? G.range.next(Math.sign(e.deltaY) || 1) : swap(1 - G.w); });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouseL = mouseR = false; });
addEventListener('keyup', (e) => { keys[e.code] = false; });
// Tam ekran: simge ya da F. Esc önce molaya alsın diye tuş kilitlenir (destekleyen tarayıcıda)
async function full() {
  try { if (document.fullscreenElement) await document.exitFullscreen(); else { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); navigator.keyboard?.lock?.(['Escape'])?.catch?.(() => {}); } } catch { /* tarayıcı izin vermedi */ }
}
$('fsb').onclick = (e) => { e.currentTarget.blur(); full(); };
document.addEventListener('fullscreenchange', () => { const on = !!document.fullscreenElement, t = on ? 'Tam ekrandan çık' : 'Tam ekran'; $('fsb').classList.toggle('on', on); $('fsb').title = t + ' (F)'; $('fsb').setAttribute('aria-label', t); if (!on) navigator.keyboard?.unlock?.(); });
addEventListener('keydown', (e) => {
  if (['Space', 'Tab'].includes(e.code)) e.preventDefault();
  if (e.repeat) return; keys[e.code] = true; if (e.code === 'KeyF' && !e.ctrlKey) return full(); if (e.code === 'Escape' && locked && G.mode !== 'card') return document.exitPointerLock();
  if (G.mode === 'card' && handKind === 'shop') { if (/^Digit[1-8]$/.test(e.code)) buy(+e.code[5] - 1); if (e.code === 'KeyR') shopRoll(); if (e.code === 'KeyE') backShop(); if (e.code === 'Tab') shopTab(1 - sellT); if (e.code === 'Enter') leaveShop(); if (e.code === 'Escape') pause(); return; }
  if (G.mode === 'card') { const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code); if (i >= 0 && cardT > 0.3) choose(i); if (e.code === 'KeyR') reroll(); if (e.code === 'KeyX' && cardSel >= 0) ban(cardSel); if (e.code === 'Escape') pause(); return; }
  if (e.code === 'Escape' && drag && G.mode === 'play') return pause();
  if (G.mode !== 'play' || G.range?.key(e.code)) return;
  if (G.shopOn && e.code === 'KeyE' && booth.near()) return enterShop(); if (G.shopOn && e.code === 'KeyQ' && booth.st === 'open' && booth.t > 1) return leaveShop();
  if (e.code === 'Space') p.jumpBuf = 0.13; if (e.code === 'KeyR') reload(); if (e.code === 'Digit1') swap(0); if (e.code === 'Digit2') swap(1);
  if (e.code === 'ShiftLeft') dash(); if (e.code === 'KeyQ') nova(); if (e.code === 'KeyC' && !p.ground && !p.slam) { p.slam = true; p.vh = -34; S.dash(); }
});

/* ---------- Telefon ---------- */
const help = { on: store.get('help', 1), k: 0, t: 0 }, V1 = V(), V2 = V();
// Dokununca tam ekran ve yatay (Android). iPhone'da tarayıcı buna izin vermez, ana ekrana eklenince zaten tam ekran açılır
async function wide() { try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch { /* izin yok */ } }
const slam = () => { if (!p.ground && !p.slam) { p.slam = true; p.vh = -34; S.dash(); } };
const touch = TOUCH ? makeTouch({ G, look, art: (n) => art(n), wake: () => sleep(false), act: {
  fire(v) { mouseL = v; if (v) tap = true; }, drop() { mouseL = mouseR = tap = false; keys.Space = false; touch?.aimOn(false); },
  // Nişan düğmesi aç/kapa çalışır. Kafa Topu basılı tutunca çeker, tırpan basınca fırlar
  aim(v) { const w = W(); if (w.melee || w.head) mouseR = v; else if (v) mouseR = !mouseR; touch.aimOn(mouseR); },
  jumpHold(v) { keys.Space = v; }, jump() { p.jumpBuf = 0.13; }, atil: () => dash(), cakil: slam, doldur: () => reload(), silah() { mouseR = false; touch.aimOn(false); swap(1 - G.w); }, mola: () => pause(),
  nova: () => nova(), gir() { if (G.shopOn && booth.near()) enterShop(); }, git() { if (G.shopOn && booth.st === 'open' && booth.t > 1) leaveShop(); },
} }) : null;
function touchUI() {
  const w = W(), open = G.shopOn && booth.st === 'open' && booth.t > 1;
  touch.sync({ alt: w.melee ? 'firlat' : w.head ? 'cek' : ZOOM[G.slots[G.w]] ? 'nisan' : '', air: !p.ground && p.h > 0.9 && !p.slam, dashes: p.dashes, other: G.slots[1 - G.w], reload: !w.melee && G.ammo[G.w] < magOf() && G.rel <= 0, nova: G.ready && !G.nova, shop: open ? (booth.near() ? 'near' : 'far') : '' });
}
// Nişan yardımı: nişangâh bir kafaya yaklaşınca bakış yavaşlar, parmak çalışırken kafaya hafifçe çekilir
function assist(dt) {
  help.k = 0; help.t -= dt; const w = W(); if (!help.on || G.mode !== 'play' || G.nova || w.melee || w.lob) return; const f = aim(V1); let b = null, m = Math.cos(0.12);
  for (const e of en.list) { if (!alive(e) || !e.head) continue; const d = V2.copy(e.hw).sub(cam.position), L = d.length(); if (L > 34 || L < 1.2) continue; const k = d.dot(f) / L; if (k > m) { m = k; b = e; } }
  if (!b) return; const a = Math.acos(Math.min(1, m)); help.k = 1 - a / 0.12; if (help.t <= 0 && !mouseL) return;
  const d = V2.copy(b.hw).sub(cam.position), x = d.dot(rgt), z = d.dot(p.fwd), y = d.dot(p.dir), s = Math.min(1, (0.55 * dt) / Math.max(a, 1e-3)) * 0.8;
  p.fwd.applyAxisAngle(p.dir, -Math.atan2(x, z) * s); p.pitch = clamp(p.pitch + (Math.atan2(y, Math.hypot(x, z)) - p.pitch - feel.kick) * s, -1.5, 1.5);
}
if (TOUCH) {
  $('fsb').hidden = !document.fullscreenEnabled; $('sensT').textContent = 'Bakış hızı'; $('helpL').hidden = false; $('help').checked = !!help.on; $('help').onchange = (e) => { help.on = +e.target.checked; store.set('help', help.on); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G.mode === 'play' || G.mode === 'card') pause(); sleep(true); } }); addEventListener('pointerup', () => sleep(false));
  matchMedia('(orientation: portrait)').addEventListener('change', (e) => { if (e.matches && G.mode === 'play') pause(); });
  // Arka planda ekran kartı belleği geri alınırsa küçültülmüş dokular yeniden yüklenemez, sayfa baştan açılır
  renderer.domElement.addEventListener('webglcontextrestored', () => location.reload());
}

/* ---------- HUD ---------- */
const last = {}; const set = (id, v, f) => { if (last[id] !== v) { last[id] = v; f ? f($(id), v) : ($(id).textContent = v); } };
const pulses = new Map(), pulse = (el, c) => pulses.set(el, c);
function flushPulses() { if (!pulses.size) return; for (const [el, c] of pulses) el.classList.remove(c); void document.body.offsetWidth; for (const [el, c] of pulses) el.classList.add(c); pulses.clear(); }
function hud(force) {
  if (force) for (const k in last) delete last[k];
  set('hearts', G.hp + '/' + G.maxHp + '/' + G.armor, (el) => { el.innerHTML = Array.from({ length: G.maxHp }, (_, i) => ico('kabak', i < G.hp ? 'lit' : 'off')).join('') + ico('zirh', 'arm').repeat(G.armor); el.setAttribute('aria-label', `Can ${G.hp}/${G.maxHp}`); });
  const need = needXp(); set('xpf', Math.round((G.xp / need) * 100), (el, v) => (el.style.width = v + '%')); set('lvl', 'Seviye ' + G.lvl);
  const mag = magOf();
  const hl = W().head ? G.held : []; set('ammo', G.ammo[G.w] + '|' + mag + '|' + hl.map((f) => f.rare || f.type) + G.slots[G.w], (el) => { el.innerHTML = W().melee || W().hose || W().flame ? '' : hl.map((f) => `<i class="held" style="background:${DEF[f.type].col}"></i>`).join('') + Array.from({ length: mag }, (_, i) => `<i class="${i < G.ammo[G.w] ? 'on' : ''}"></i>`).join(''); });
  const sk = G.slots[G.w], gn = Math.min(GRAFT_N, G.run.by[sk] || 0); set('wname', G.rel > 0 ? 'DOLDURULUYOR' : W().name); set('graft', G.graft[sk] ? G.graft[sk].name : `Aşı ${gn}/${GRAFT_N}`); set('acount', W().melee ? '' : String(G.ammo[G.w] + hl.length));
  const boss = G.king && G.king.st !== 'dead', left = night() - G.stageT, o = goal();
  set('road', G.stage, (el, s) => { const k = s % 4; el.innerHTML = [0, 1, 2, 3].map((i) => `<i class="${i < k ? 'ok' : i === k ? 'now' : ''}">${ico(i === 3 ? 'tac' : i < k ? 'tik' : 'kabak')}</i>`).join('') + `<b>Dünya ${s + 1}</b>`; });
  set('oname', o.k); set('ohint', o.hint, (el, x) => (el.innerHTML = x)); set('obj', boss ? 'boss' : G.ready ? 'ready' : o.now ? 'now' : '', (el, c) => (el.className = c));
  if (boss) set('mfill', Math.round(((Math.max(0, G.king.hat) + G.king.headHp) / (G.king.hat0 + G.king.hp0)) * 100), (el, x) => (el.style.width = x + '%'));
  set('clock', G.shopOn || G.range || (G.stage % 4 === 3 && !G.night) ? '' : left > 0 ? `Geceye <b>${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}</b>` : '<b>Gece</b> sürü azgın', (el, x) => { el.innerHTML = x; el.className = 'o' + (left < 20 ? ' hot' : ''); });
  set('plots', boss || G.ready || G.shopOn || G.range ? '' : world.plots.map((q) => (q.done || '') + q.seeds.join() + (q === G.goalP ? '*' : '')).join('|'), (el, x) => { el.innerHTML = x && world.plots.map((q) => `<div class="${q.done ? 'ok' : ''} ${q === G.goalP ? 'now' : ''}">${ico('saksi')}<p>${[0, 1, 2].map((i) => `<i style="${q.seeds[i] ? `background:${PLANTS[q.seeds[i]]?.col || '#e8d8ff'}` : ''}"></i>`).join('')}</p></div>`).join(''); });
  const c = world.ch; set('chal', c ? `${c.c.text(c.need)}|${c.c.id === 'safe' ? '' : `${c.n}/${c.need}`}|${Math.ceil(c.t)}` : '', (el, x) => { const [a, b, t] = x.split('|'); el.innerHTML = x ? `<b>${a}</b> <em>${b}</em> <i>${t} sn</i>` : ''; el.hidden = !x; });
  set('use', !TOUCH && G.shopOn && booth.near() ? '<kbd>E</kbd>Alışveriş yap<i></i><kbd>Q</kbd>Yola çık' : '', (el, x) => { el.innerHTML = x; el.hidden = !x; });
  set('dash', p.dashes + '/' + G.stats.dashes, (el) => (el.innerHTML = Array.from({ length: G.stats.dashes }, (_, i) => `<i class="${i < p.dashes ? 'on' : ''}"></i>`).join('')));
  set('akce', Math.floor(G.akce || 0), (el, x) => { el.innerHTML = `${ico('akce')} ${x}`; });
  set('combo', G.combo > 1 ? 'x' + G.combo : '', (el, x) => { el.textContent = x; if (x) pulse(el, 'pop'); });
}
const GRAFT_N = 40;
// Şu anda ne yapılmalı? Ekrandaki hedef satırı, işaret ve minimap buradan okur
function goal() {
  const K = G.king && G.king.st !== 'dead' ? G.king : null, kral = G.stage % 4 === 3, open = world.open(), all = world.plots.length, q = (G.goalP = K || G.ready || G.nova || G.shopOn || G.range ? null : world.nearestPlot(p.dir) || null); G.goalDir = K ? K.dir : q ? q.dir : null;
  if (G.nova) return { k: 'Gezegen patlıyor', hint: '' };
  if (G.range) return { k: 'Atış alanı', hint: 'Burada can gitmez, süre işlemez' };
  if (G.shopOn) { G.goalDir = booth.dir; const n = booth.near(); return booth.st !== 'open' ? { k: 'Yukarı bak!', hint: 'Pazar iniyor' } : { k: n ? '' : 'Pazar kuruldu', hint: n ? '' : `Çerçi ${Math.round(world.dist(booth.dir))} metre ileride${say('. Uğramak istemezsen <kbd>Q</kbd> ile yola çık', '')}` }; }
  if (G.ready) return { k: 'Gezegeni patlat', hint: say('<kbd>Q</kbd> tuşuna bas, sıradaki dünyaya geç', 'Düğmeye bas, sıradaki dünyaya geç') };
  if (K) return { k: BOSS[K.type], hint: K.hat > 0 ? (kral ? 'Kafasına ateş et, önce tacını düşür' : 'Kafasına ateş et, önce miğferini düşür') : 'Kafası açıkta! Ateş halkası gelince zıpla' };
  if (kral) return { k: 'Kral uyanıyor', hint: open.length ? `${Math.ceil(G.kingIn)} saniyen var. Saksı doldur, güç topla` : 'Hazırlan, kafasına nişan al' };
  if (G.bossType) return { k: 'Bekçi geliyor', hint: 'Onu yenince bu dünya biter. Şarjörünü doldur' };
  const k = `Saksıları doldur ${all - open.length}/${all}`; if (!q) return { k, hint: '' };
  const d = world.dist(q.dir), n = 3 - q.seeds.length;
  if (world.aimOk && world.mark.visible) return { k, hint: 'Şimdi vur! Kafa saksıya düşecek', now: 1 };
  if (d > 20) return { k, hint: `En yakın saksı ${Math.round(d)} metre ileride, ışığa koş` };
  if (!G.run.fed) return { k, hint: 'Kabak kafayı vur, sarı çemberin içine düşsün' };
  return { k, hint: n === 3 ? 'Bu saksıya 3 kafa düşür' : `Bu saksıya ${n} kafa daha düşür` };
}
const pops = Array.from({ length: 14 }, () => { const d = document.createElement('div'); d.className = 'wp'; $('hud').append(d); return { d, t: 0, pos: V() }; });
G.say = (txt, cls = '', pos) => {
  if (!pos) { const b = $('banner'); b.textContent = txt; b.style.scale = Math.min(1, 15 / txt.length); b.className = cls; pulse(b, 'show'); return; }
  const o = pops.reduce((a, b) => (a.t < b.t ? a : b)); o.t = 0.8; o.pos.copy(pos); o.d.textContent = txt; o.d.className = 'wp ' + cls;
};
G.toast = (a, b = '') => { const el = $('toast'); el.innerHTML = `<b>${a}</b><span>${b}</span>`; pulse(el, 'show'); };
const mark = (c) => { const h = $('hit'); h.className = c; pulse(h, 'go'); };

/* ---------- Kurallar ---------- */
function gem(pos, n) { if (G.range) return; for (let i = 0; i < n && gems.length < 400; i++) gems.push({ pos: pos.clone().addScaledVector(randDir(V()), 0.5), v: randDir(V()).multiplyScalar(3), t: 0 }); }
const alive = (e) => e.st !== 'dead' && e.st !== 'launched' && e.st !== 'rise';
const closest = (from, r, n, skip) => en.list.filter((o) => o !== skip && alive(o) && o.bw.distanceTo(from) < r).sort((a, b) => a.bw.distanceToSquared(from) - b.bw.distanceToSquared(from)).slice(0, n);
const strike = (from, list, dmg, link) => { let f = from.clone(); for (const o of list) { const at = o.bw.clone(); fx.bolt(f, at); en.hitBody(o, dmg, o.dir.clone(), 1, true); if (link) f = at; } if (list.length) S.zap(); };
G.seed = () => {};
// Can azken güçlenen hasar
const furyK = () => (G.stats.fury && G.hp <= G.stats.fury ? 1.5 : 1), dmgK = (G.dmgK = () => G.stats.dmg * furyK() * (cur('kumbara') ? 1 + Math.min(0.4, Math.floor(G.akce / 25) * 0.05) : 1) * (cur('horoz') && G.night ? 1.4 : 1) * (cur('sapka') && G.hp >= G.maxHp ? 1.3 : 1) * (cur('canak') ? 1.35 : 1));
const pay = (n) => { G.akce += n * (cur('cuval') ? 1.5 : 1); };
G.onFeed = (q, f) => {
  const s = G.stats; if (s.pot) { const r = s.pot > 1 ? 14 : 8; for (const e of en.list) if (alive(e) && world.arc(e.dir, q.dir) < r) e.slow = Math.max(e.slow, s.pot * 3); fx.ring(q.dir, r, 0.5, '#bfe8ff', { h: 0.5 }); }
  if (f?.shot) G.run.dunk++;
  if (f?.rare) {
    const R = RARES[f.rare], fresh = !meta.rares[f.rare]; meta.rares[f.rare] = (meta.rares[f.rare] || 0) + 1; G.run.rares++; G.run.bonus += (f.rare === 'altin' ? 15 : 5) + s.gold * 5; pay(8); saveMeta(); S.rare(); f.rare = null;
    G.toast(fresh ? 'Koleksiyona girdi!' : R.name, fresh ? `${R.name}, ${Object.keys(meta.rares).length}/${Object.keys(RARES).length}` : 'Yine çekirdek kazandırdı');
  }
};
// Nadir kafa: bu dünyada bulunabilenlerden biri
function makeRare(e) {
  const L = Object.entries(RARES).filter(([, r]) => (!r.bio || r.bio === G.biome.id) && (!r.night || G.night) && (r.stage || 0) <= G.stage); let r = rand(L.reduce((a, [, x]) => a + x.w, 0));
  for (const [k, x] of L) { r -= x.w; if (r <= 0) { e.rare = k; break; } } if (e.rare) G.rareIn = true; if (e.rare && !G.rareSeen) { G.rareSeen = true; S.rare(); G.toast('Nadir kafa geldi: ' + RARES[e.rare].name, 'Parlayan kafayı saksıya düşür, koleksiyona girsin'); }
}
G.onKill = (e, head) => {
  const s = G.stats; G.kills++; pay(e.boss ? 30 : (head ? 0.25 : 0.1) + (e.elite ? 1.5 : 0)); gem(e.bw, e.D.xp * (head ? 2 : 1) * (e.elite ? 3 : 1));
  if (head) {
    G.hs++; G.run.hs++; const own = G.shooting() || G.stomping; if (own) { const w = shooting || G.flyOwn ? G.fireId || G.slots[G.w] : null; if (w) { G.run.by[w] = (G.run.by[w] || 0) + 1; G.shotN = (G.shotN || 0) + 1; G.run.multi[w] = Math.max(G.run.multi[w] || 0, G.shotN); } } if (G.night) G.run.night++; if (own) { G.combo++; G.comboT = 4; G.bestCombo = G.run.combo = Math.max(G.bestCombo, G.combo); } S.head(G.combo); mark('head'); freeze(e.boss ? 0.35 : 0.045, e.boss); feel.punch = 1; G.shake(0.12); world.event('hs');
    if (shooting) { G.streak++; G.run.bestStreak = Math.max(G.run.bestStreak, G.streak); world.event('streak', G.streak, true); }
    const T = { 5: 'GÜZEL!', 10: 'HARİKA!', 15: 'MUHTEŞEM!', 25: 'DURDURULAMAZ!', 40: 'EFSANE!' }[G.combo]; if (T && own) G.say(T);
    if (own && G.who === 'mezar' && !e.boss && ++G.graves % 7 === 0) en.raise(e.hw, e.type);
    if (own && !e.boss) perkHead(e);
    if (s.recycle) G.ammo[G.w] = Math.min(magOf(), G.ammo[G.w] + s.recycle);
    if (s.vamp && G.hs % (s.vamp > 1 ? 15 : 25) === 0 && G.hp < G.maxHp) { G.hp++; S.heal(); G.toast('+1 kalp', 'Kan Portakalı'); }
    if (s.winter && own && !G.ice && planet.bloomAt(e.dir) > 0.5) { G.ice = true; const at = e.bw.clone(); fx.burst(at, { n: 26, color: ['#bfe0ff', '#fff'], speed: 9, size: 0.06, glow: 1.6 }); G.boom(at, 4, 70, { heads: true, quiet: true }); G.ice = false; }
    if (s.circus && own && !p.ground && p.gain > 0) { p.gain--; p.air = Math.max(p.air, 1); p.dashes = Math.min(s.dashes, p.dashes + 1); }
    if (s.twin && !e.boss && shooting && e.type !== 'bomba' && Math.random() < s.twin * 0.15) en.twin(e.hw, e.type);
    if (s.chain && shooting && !G.inChain) { G.inChain = true; strike(e.hw, closest(e.hw, 10, s.chain, e), 40, true); G.inChain = false; }
  } else { S.body(); mark('kill'); }
  if (e.boss) {
    G.king = null; G.run.bosses++; meta.life.boss[e.type] = (meta.life.boss[e.type] || 0) + 1; if (!G.hurtN) G.run.clean++; time.slow = 0.3; time.slowT = 1.4; G.shake(1);
    if (e.type === 'kral') { G.won = true; G.run.kings++; G.say('KRAL DÜŞTÜ!', 'big'); G.kingEnd = 2.2; } else { G.say('BEKÇİ DÜŞTÜ!', 'big'); G.ready = true; S.ready(); G.pend.push('level'); }
  }
};
// Silaha özel güçlendirmelerin kafa koparınca tetiklenenleri. inPerk: zincirleme kendi kendini tetiklemesin
function perkHead(e) {
  if (G.inPerk) return; G.inPerk = true; const id = shooting ? G.fireId : null, w = id && eff(id), i = G.slots.indexOf(id);
  if (w) {
    if (w.back && i >= 0) G.ammo[i] = Math.min(magOf(w), G.ammo[i] + w.back); if (w.quick && i === G.w) G.cd = Math.min(G.cd, w.quick > 1 ? 0.04 : 0.09);
    if (w.shock) strike(e.hw, closest(e.hw, 10, w.shock, e), 60 * dmgK()); if (w.bang) G.boom(e.hw.clone(), 2.6 + w.bang * 0.6, 60 * dmgK(), { heads: w.bang > 1, quiet: true });
  }
  if (cur('ayna') && ++G.mirrN % 10 === 0) for (const o of closest(e.hw, 14, 3, e)) if (o.head && !o.boss) { fx.tracer(e.hw, o.hw, 0.03); o.hat = 0; o.headHp = 1; en.hitHead(o, o.hw.clone().sub(e.hw).normalize()); }
  G.inPerk = false;
}
G.ignite = (e, k, by = G.fireId, pl = 0) => { if (!(e.burn > 0)) S.ignite(); e.burn = 3; e.bk = Math.max(e.bk || 0, k); e.bi = by; e.pl = Math.max(e.pl || 0, pl); }; G.web = (at, n) => strike(at, closest(at, 11, n), 60 * dmgK());
G.own = (id, f, keep) => { const a = shooting, b = G.fireId, n = G.shotN; shooting = !!id; G.fireId = id; G.shotN = 0; f(); shooting = a; G.fireId = b; if (keep) G.shotN = n; };
const fires = [], blueOn = () => (eff('flame').blue ? 1 : 0), fv = V(), fw = V();
G.burnFx = (e, dt) => { e.bf = (e.bf || 0) + dt * 15; while (e.bf > 1) { e.bf--; const s = Math.sqrt(e.sc), at = fv.copy(e.bw).addScaledVector(e.dir, rand(-0.5, 0.75) * e.sc).addScaledVector(randDir(tmp), 0.25 * s); flames.puff(at, tmp.copy(e.dir).multiplyScalar(1.4), { life: 0.5, a: 0.3 * s, b: 0.75 * s, spread: 0.6, rise: 5, blue: e.bi === 'flame' ? blueOn() : 0 }); } };
// Patlama: düşmana, istenirse oyuncuya da işler
G.boom = (pos, r, dmg, { hurt = false, heads = false, quiet = false, why = '', burn = 0 } = {}) => {
  const u = pos.clone().normalize(); S.boom(); G.shake(quiet ? 0.15 : 0.3); fx.flash(pos, r * 0.55, '#ffd9a0', 0.13); fx.ring(u, r, 0.35, '#ffb15a', { h: 0.4 }); if (!quiet) fx.burst(pos, { n: 22, color: ['#ff7a24', '#ffc040'], speed: 11, size: 0.045, glow: 5 }), fx.burst(pos, { n: 16, color: ['#2a2018', '#4a3826', '#6a5236'], speed: 9, size: 0.12, dir: u, glow: 1 });
  for (const e of [...en.list]) { if (e.st === 'dead' || e.st === 'launched' || e.st === 'rise') continue; if (e.bw.distanceTo(pos) > r + e.sc * 0.35) continue; const d = tangent(e.bw.clone().sub(pos), e.dir).normalize().multiplyScalar(0.55).addScaledVector(e.dir, 0.5); en.hitBody(e, dmg, d, 9, heads); if (burn && alive(e)) G.ignite(e, burn); }
  if (hurt && G.center.distanceTo(pos) < r * 0.8) G.hurt(pos, why);
};
G.onPlant = (dir, r, f) => {
  const s = G.stats, at = dir.clone().multiplyScalar(planet.surf(dir) + 0.6);
  if (s.explode && f.own) G.boom(at, 2.4 + s.explode * 0.7, 25 + s.explode * 20, { heads: s.explode > 2, quiet: true });
  if (s.storm && f.own) strike(at.clone().addScaledVector(dir, 9), closest(at, 11, 4), 60);
  if (s.turret && Math.random() < 0.12 * s.turret && turrets.length < 5) turrets.push({ dir: dir.clone(), t: 24, cd: 0.5, yaw: V(0, 0, 1), g: 0 });
};
G.onPlot = (q, type) => {
  pay(q.k > 1 ? 14 : 8); if (cur('gubre') && q.k > 1) { pay(20); G.armor = Math.min(3, G.armor + 1); } if (cur('catal')) G.boom(q.dir.clone().multiplyScalar(planet.surf(q.dir) + 1), 9, 130 * dmgK(), { heads: true });
  G.hp = Math.min(G.maxHp, G.hp + (type === 'migfer' || G.noHeal() || (zor() && q.k < 2) ? 0 : 1)); S.heal(); // saksı başına en çok 1 kalp ya da 1 zırh
  if (type === 'surpriz') G.pend.push('level');
  if (!world.open().length && !G.bossType && !G.king && !G.ready) { G.bossType = roll('bekci' + G.stage, () => (G.biome.foe !== G.lastBoss && Math.random() < 0.62 ? G.biome.foe : pick(['migfer', 'zipzip', 'tukuruk'].filter((x) => x !== G.lastBoss)))); G.lastBoss = G.bossType; G.kingIn = 3.5; }
};
// Ölüm ekranındaki tek satır: kim, nereden
function cause(from, by, name, how) {
  basis(); const d = tangent(V().copy(from).sub(G.center), p.dir), f = d.lengthSq() > 0.04 ? d.normalize().dot(p.fwd) : 1, yon = f < -0.35 ? 'arkandan' : f < 0.4 ? 'yandan' : 'önden';
  if (by === 'lav') return 'Lav gölünde fazla kaldın'; if (by === 'geyser') return 'Altından fışkıran lav seni yaktı'; if (by === 'bomba') return 'Bombacı kafanın patlaması seni vurdu';
  const who = by === 'dev' ? BOSS[name].toLocaleLowerCase('tr').replace(/(^|\s)\S/g, (c) => c.toLocaleUpperCase('tr')) : WHO[by] || 'Bir düşman'; return `${who} seni ${yon} ${how === 'top' ? 'ateş topuyla vurdu' : how === 'halka' ? 'ateş halkasıyla vurdu' : 'vurdu'}`;
}
G.hurt = (from, by, name, how) => {
  if (p.inv > 0 || p.dash > 0 || G.mode !== 'play' || G.nova || G.shopOn || G.range) return;
  if (G.nal) { G.nal = false; p.inv = 1.2; S.ting(); G.toast('Paslı Nal', 'İlk darbe boşa gitti'); return; } if (cur('cuval')) G.akce = Math.max(0, G.akce - 6);
  if (world.ch?.c.id === 'safe') world.endBell(false);
  if (G.armor > 0) { G.armor--; S.ting(); } else G.hp--; G.hurtN++;
  if (G.hp <= 0 && G.stats.phoenix === 1) { G.stats.phoenix = 2; G.hp = 1; p.inv = 3; G.say('ANKA!', 'big'); G.boom(G.center.clone(), 9, 200, { heads: true }); return; }
  if (G.hp <= 0) G.killer = cause(from, by, name, how);
  p.inv = mixD(1.5, 1.3); G.combo = 0; for (const e of en.list) if (alive(e) && !e.boss && e.bw.distanceTo(G.center) < 5) { e.kv.addScaledVector(tangent(tmp.copy(e.bw).sub(G.center), e.dir).normalize(), 13); if (e.st === 'wind') { e.st = 'walk'; e.arm = 0; } e.cd = Math.max(e.cd, 1.3); } feel.hurt = 1; G.shake(0.6); freeze(0.07, true); S.hurt(); pulse($('hearts'), 'shake');
  const d = tangent(V().copy(G.center).sub(from), p.dir).normalize(); p.v.addScaledVector(d, 9);
  if (G.hp <= 0) { G.mode = 'dying'; G.deadT = 1.8; time.slow = 0.25; time.slowT = 9; S.over(); mouseL = false; en.orbs.length = en.waves.length = 0; }
};
const FOE = { orak: ['Orakçı', 'Kolunu kaldırınca düz koşar. Yana çekil, durunca vur'], sis: ['Sis Hayaleti', 'Kaybolup önünde belirir. Işığını kolla'], kayan: ['Kızakçı', 'Hızlı ama zor döner. Son anda yana atıl'], kostebek: ['Köstebek', 'Toprak izi ona ait. Yanında çıkınca kafasını vur'], seken: ['Ay Cambazı', 'Yere inince halka yayar. Zıpla ya da havada vur'] };
G.spawnNear = (type, a0 = 20, a1 = 34) => {
  if (en.list.length > 170) return;
  const side = tangent(randDir(V()), p.dir).normalize(), arc = rand(a0, a1) / planet.R;
  if (Math.random() < mixD([0.88, 0.7][G.stage] ?? 0.5, 0.5)) side.addScaledVector(p.fwd, 1.1).normalize();
  const d = p.dir.clone().multiplyScalar(Math.cos(arc)).addScaledVector(side, Math.sin(arc)), s = G.stage, T = G.stageT * mixD(1, 1.8);
  if (!type) {
    // Yeni tür tek tek tanıtılır: ilk dünyada hırsız ve kalkanlı yok
    const w = !s ? { piyon: 5, zipzip: T > 100 ? 0.8 : 0, migfer: T > 55 ? 1.6 : 0, tukuruk: T > 85 ? 1 : 0, ucan: T > 130 ? 0.6 : 0, bomba: T > 170 ? 0.5 : 0 }
      : s === 1 ? { piyon: 5, zipzip: 1.2, migfer: 1.8, tukuruk: 1.4, ucan: T > 30 ? 0.9 : 0, sondurucu: T > 50 ? 0.6 : 0, bomba: T > 70 ? 0.7 : 0, kalkan: T > 100 ? 0.6 : 0 }
        : { piyon: 5, zipzip: 1.6, migfer: 1.8, tukuruk: 1.7, ucan: 1.1, sondurucu: 0.9, bomba: 1 + s * 0.25, kalkan: 0.9 + s * 0.3 };
    w[G.biome.foe] = T > (s ? 20 : 100) ? (s ? 1.7 : 0.55) : 0; if (en.list.filter((e) => e.type === G.biome.foe && e.st !== 'dead').length > 1 + s * 2) w[G.biome.foe] = 0;
    if (en.list.filter((e) => e.type === 'zipzip' && e.st !== 'dead').length > 1 + s) w.zipzip = 0;
    let r = rand(Object.values(w).reduce((a, b) => a + b)); for (const k in w) { r -= w[k]; if (r <= 0) { type = k; break; } }
  }
  const boss = type in BOSS && G.spawnBoss, elite = !boss && !['bomba', 'kral', 'kalkan'].includes(type) && (s || T > 110) && Math.random() < (0.025 + s * 0.045 + darkN() * 0.015 + (zor() ? 0.03 : 0)) * (rule('seckin') ? 4 : 1);
  const e = en.spawn(type || 'piyon', d, elite, boss);
  if (type === 'piyon' && !elite && G.t > 25 && Math.random() < (!G.rareIn && G.stageT > 45 ? 1 : 0.025) * (1 + G.stats.gold) * (rule('zengin') ? 5 : 1)) makeRare(e);
  if (type === G.biome.foe && !boss && !meta.seen[type]) { meta.seen[type] = 1; saveMeta(); G.toast(...FOE[type]); }
  return e;
};
function nova() {
  if (!G.ready || G.nova || G.mode !== 'play') return;
  G.ready = false; G.nova = { t: 0, r0: planet.R, r1: Math.min(RMAX, planet.R + 6), dir: p.dir.clone() }; p.vh = 15; p.ground = false; time.slow = 0.35; time.slowT = 0.5; S.nova(); G.shake(1); feel.punch = 1.5;
  planet.paint(p.dir, 999, 1, planet.R * 1.6); en.orbs.length = en.waves.length = 0;
  fx.ring(p.dir, planet.R * 3.05, 1.95, '#ffd090', { linear: true, h: 1.6, th: 3 }); fx.ring(p.dir, planet.R * 3.05, 2.3, '#c8743a', { linear: true, h: 0.8, th: 3 });
  fx.burst(G.center, { n: 160, color: PETALS, speed: 22, size: 0.2, life: 3, petal: true }); G.say('ÇİÇEK PATLAMASI!', 'big');
}
function novaStep(dt) {
  const n = G.nova; n.t += dt; const wave = n.t * 1.6;
  for (const e of en.list) if (e.st !== 'launched' && e.st !== 'dead' && Math.acos(clamp(e.dir.dot(n.dir), -1, 1)) < wave) { en.launchAll(e); G.kills++; }
  const k = clamp((n.t - 0.3) / 2.2), c = 1.70158; planet.R = lerp(n.r0, n.r1, 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2);
  if (Math.random() < dt * 30) fx.burst(randDir(V()).multiplyScalar(4).add(G.center).addScaledVector(p.dir, 7), { n: 3, color: PETALS, speed: 1.5, size: 0.14, life: 3, petal: true, glow: 1.1 });
  if (n.t > 4) {
    planet.R = n.r1; G.nova = null; G.stage++; G.run.world++; G.hp = Math.min(G.maxHp, G.hp + 1);
    if (G.won === true) { G.won = 'seen'; end(true); } else dropShop(G.daily ? nextDaily : chooseWorld);
  }
}

/* ---------- Silah ---------- */
let shooting = false; G.shooting = () => shooting || !!G.flyOwn; function needXp() { return Math.round((6 + G.wl * 4 + G.wl * G.wl * 0.6) * 1.75 * (1 + Math.min(G.stage, 4) * 0.25) * (tal('torba') ? 1.3 : 1)); }
function swap(i) { if (i === G.w || !G.slots[i]) return; G.w = i; G.rel = 0; G.cd = Math.max(G.cd, 0.2); G.heat = 0; G.fresh = false; if (cur('duduk')) G.pipe = 3; feel.swap = 1; S.loaded(); canTip(); }
const canTip = () => { if (W().melee && !G.throwTip) { G.throwTip = true; G.toast('Tırpan', say('Sağ tık: fırlat. Biçip eline döner', 'Ok düğmesi fırlatır. Biçip eline döner')); } if (W().head && !G.canTip) { G.canTip = true; G.toast('Kafa Topu', say('Sağ tıkı basılı tut: kafayı söküp çek. Sol tık: fırlat', 'Çekme düğmesini basılı tut: kafayı söküp çek. Ateş: fırlat')); } };
function reload() { if (G.rel > 0 || G.ammo[G.w] >= magOf()) return; G.rel = W().reload / G.stats.reload; S.reload(); }
const fwd = V(), rgt = V(), mv = V(), tmp = V();
function basis() { rgt.crossVectors(p.fwd, p.dir).normalize(); fwd.copy(p.fwd).multiplyScalar(Math.cos(p.pitch)).addScaledVector(p.dir, Math.sin(p.pitch)); }
// Mermi, geri tepme dahil nişangâhın tam gösterdiği yere gider
function aim(out) { basis(); const k = clamp(p.pitch + feel.kick, -1.54, 1.54); return out.copy(p.fwd).multiplyScalar(Math.cos(k)).addScaledVector(p.dir, Math.sin(k)); }
const lastFly = () => { for (let i = en.fly.length - 1; i >= 0; i--) { const f = en.fly[i]; if (!f.hat && !f.home && !f.pet && !f.stuck && f.t === 0) return f; } return null; };
const pace = () => G.stats.rate * (1 + G.stats.hunter * 0.025 * Math.min(12, G.streak)) * furyK() * (G.stats.circus && !p.ground ? 1.25 : 1) * (1 + (W().heat || 0) * G.heat) * (G.pipe > 0 ? 1.5 : 1) * (G.rush > 0 ? 1 + (W().rush || 0) : 1) * (cur('horoz') && G.night ? 1.4 : 1);
// Tırpan: önündeki yelpazeyi biçer, uçan kafayı saksıya geri vurur
function swing(w) {
  if (G.thrown || G.hitT > 0) return; G.cd = w.rate / pace(); feel.swD = Math.min(0.45, G.cd * 1.05); feel.swT = 0; feel.swS = feel.swS ? 0 : 1; G.hitT = feel.swD * 0.26; G.batN = 0; S.swing(); if (!p.slam) p.v.addScaledVector(p.fwd, 4.5); reapHit(w, true);
}
const bleed = (w) => { if (w.blood && ++G.reap % 12 === 0 && G.hp < G.maxHp) { G.hp++; S.heal(); G.toast('+1 kalp', 'Kan Hasadı'); } };
// Uçan kafayı en yakın saksıya yollar
const bat = (h) => { const q = world.nearestPlot(tmp.copy(h.pos).normalize()); if (q && !h.home && h.type !== 'bomba' && world.arc(q.dir, tmp) < 45) en.homeTo(h, q); };
// air: tıklandığı an yalnız havadaki kafa ve ateş topuna, ağız geçerken düşmana vurur
function reapHit(w, air) {
  if (!air) G.swN++; const spin = !air && w.spin && G.swN % w.spin === 0, f = aim(V()), o = cam.position.clone(), R = w.reach + (spin ? 1 : 0), tung = new Set(), rel = (q) => { const d = V().copy(q).sub(o), L = d.length(); return { L, k: d.dot(f) / (L || 1) }; }; let any = false, n = 0; G.shotN = 0; G.fireId = 'scythe'; if (!air) { G.shots++; feel.roll += feel.swS ? 0.035 : 0.012; if (!feel.swS) feel.dipv -= 0.9; } shooting = true;
  for (const h of [...en.fly]) { if (!air || h.hat || h.home || h.dry || h.dead || h.stuck || h.pet || h.t < 0.12) continue; const r = rel(h.pos); if (r.L > R + 2 || r.k < 0.45) continue; any = true; impact({ kind: 'fly', f: h, pos: h.pos }, f, w, tung); if (!n++) bat(h); }
  for (const b of en.orbs) { const r = rel(b.pos); if (r.L < R + 1.2 && r.k > 0.3) { any = true; impact({ kind: 'orb', s: b, pos: b.pos.clone() }, f, w, tung); } }
  if (air) { shooting = false; if (any) { G.batN = 1; freeze(0.05); G.shake(0.14); } return; } any = !!G.batN;
  const L = en.list.filter(alive).map((e) => { const r = rel(e.hw), q = rel(e.bw); return { e, L: Math.min(r.L, q.L), k: Math.max(r.k, q.k), m: r.k }; }).filter((x) => (x.L < R + x.e.sc * 0.5 && (spin || x.k > 0.5)) || (w.gust && G.swN % w.gust === 0 && x.L < w.gustR && x.k > 0.94)).sort((a, b) => b.m - a.m).slice(0, spin || (w.gust && G.swN % w.gust === 0) ? 99 : w.cleave);
  if (spin) { fx.ring(p.dir, R + 1, 0.3, '#ffe0a0', { h: 0.9 }); fx.burst(G.center, { n: 30, color: PETALS, speed: 13, size: 0.1, life: 0.6, petal: true }); } if (w.gust && G.swN % w.gust === 0) for (let i = 1; i < 10; i++) fx.burst(o.clone().addScaledVector(f, (i * w.gustR) / 10).addScaledVector(p.dir, -0.4), { n: 4, color: PETALS, speed: 9, size: 0.11, life: 0.45, petal: true, dir: f, spread: 0.3 });
  for (const { e } of L) { any = true; const d = f.clone().addScaledVector(rgt, n ? (n % 2 ? 0.14 : -0.14) * Math.ceil(n / 2) : 0).normalize(); n++; if (en.blocks(e, f)) { shieldHit(e, { pos: e.bw.clone() }, w); continue; } const from = e.hw.clone(), was = e.hat; if (en.hitHead(e, d, { n: e.boss ? 3 : 1 })) { ricochet(from, G.stats.rico, e); bleed(w); } else mark(was > 0 ? 'ting' : 'body'); }
  const q = world.ray(o, f); if (q && q.t < R + 1) { world.hit(q); any = true; }
  if (w.rush && G.shotN >= 3) G.rush = 3;
  shooting = false; if (any) { G.hits++; S.thunk(); freeze(0.05 + 0.012 * n, n > 1); G.shake(0.16 + 0.05 * n); } else G.streak = 0; pulse($('cross'), 'kick');
}
// Sağ tık: tırpan yeri takip ederek uçar, dönüşte eline gelir. Her düşmanı gidişte ve dönüşte birer kez vurur
function hurl() {
  if (G.thrown || G.hitT > 0 || G.cd > 0) return; const f = aim(V()), pos = cam.position.clone().addScaledVector(f, 0.9).addScaledVector(p.dir, -0.35); G.shots++;
  G.thrown = { pos, vel: f.multiplyScalar(27), t: 0, back: false, ang: 0, hit: new Set(), n: 0, w: W() }; S.swing(); feel.swap = 0.5; feel.gzv += 3; G.shake(0.12);
}
function flyScythe(dt) {
  const s = G.thrown; if (!s) return; const w = s.w, R = 1.35 * (w.reach / 4.2), u0 = V().copy(s.pos).normalize(); s.t += dt; s.ang += dt * 23; if (Math.floor(s.ang / 6.283) !== Math.floor((s.ang - dt * 23) / 6.283)) S.swing();
  if (!s.back && s.t > 0.62 * (w.reach / 4.2)) { s.back = true; s.hit.clear(); }
  if (s.back) { const d = V().copy(G.center).addScaledVector(p.dir, 0.5).sub(s.pos), L = d.length(); if (L < 1.3 && w.again && s.n && !s.two) { s.two = true; s.back = false; s.t = 0; s.hit.clear(); s.pos.copy(cam.position).addScaledVector(p.dir, -0.35); s.vel.copy(aim(V())).multiplyScalar(27); S.swing(); return; } if (L < 1.3 || s.t > 4) { G.thrown = null; G.cd = Math.max(G.cd, 0.4); if (W().melee) { feel.swap = 0.7; S.loaded(); feel.gzv -= 3; } if (!s.n) G.streak = 0; return; } s.vel.lerp(d.multiplyScalar((26 + s.t * 5) / L), 1 - Math.exp(-9 * dt)); }
  else s.vel.multiplyScalar(Math.exp(-0.9 * dt));
  const from = s.pos.clone(); s.pos.addScaledVector(s.vel, dt); const u = V().copy(s.pos).normalize(); s.vel.applyQuaternion(qa.setFromUnitVectors(u0, u)); const lo = planet.surf(u) + 0.95; if (s.pos.length() < lo) { s.pos.setLength(lo); const vr = s.vel.dot(u); if (vr < 0) s.vel.addScaledVector(u, -vr); }
  const d = s.vel.clone().normalize(), inside = shooting; shooting = true; G.fireId = 'scythe'; G.shotN = s.n; const reap = () => { s.n++; G.hits++; };
  for (const h of [...en.fly]) if (!h.hat && !h.home && !h.dry && !h.dead && !h.pet && !h.stuck && h.t > 0.12 && !s.hit.has(h) && h.pos.distanceTo(s.pos) < R + 0.3) { s.hit.add(h); impact({ kind: 'fly', f: h, pos: h.pos }, d, w, new Set()); reap(); }
  for (const b of en.orbs) if (b.pos.distanceTo(s.pos) < R + 0.3) impact({ kind: 'orb', s: b, pos: b.pos.clone() }, d, w, new Set());
  for (const e of [...en.list]) { if (!alive(e) || s.hit.has(e) || Math.min(e.hw.distanceTo(s.pos), e.bw.distanceTo(s.pos)) > R + e.sc * 0.4) continue; s.hit.add(e); if (en.blocks(e, d)) { shieldHit(e, { pos: e.bw.clone() }, w); continue; } const at = e.hw.clone(), was = e.hat; if (en.hitHead(e, d.clone(), { n: e.boss ? 2 : 1, pow: 0.6 })) { ricochet(at, G.stats.rico, e); bleed(w); S.thunk(); G.shake(0.12); } else mark(was > 0 ? 'ting' : 'body'); reap(); }
  shooting = inside; const st = s.vel.length() * dt, q = world.ray(from, d); if (q && q.t < st + 0.7 && !s.hit.has(q.it)) { s.hit.add(q.it); world.hit(q); }
}
// Hortum: kafayı büyütür, taşınca koparır
function spray(w) {
  const f = aim(V()), o = cam.position.clone(), muz = muzAt(), FAR = 20; G.cd = w.rate / Math.min(1.6, pace()); G.rel = 0; G.ammo[G.w]--; G.shotN = 0; G.fireId = 'hose'; S.hose(); feel.trauma = Math.max(feel.trauma, 0.16); feel.gzv += 0.25;
  const h = en.ray(o, f, 60), far = Math.min(FAR, h.t), at = o.clone().addScaledVector(f, far), v = at.clone().sub(muz), l = v.length(); v.divideScalar(l);
  for (let i = 0; i < 7; i++) fx.burst(muz.clone().addScaledVector(v, l * Math.random()).addScaledVector(randDir(V()), 0.05), { n: 1, color: w.boil ? ['#fff', '#ffe0d0'] : ['#dff8ff', '#8fd4ff'], speed: 9, size: 0.055, dir: v, spread: 0.12, life: 0.22, glow: 1.5 }); fx.burst(at, { n: 4, color: ['#dff8ff', '#9fe4ff'], speed: 5, size: 0.06, life: 0.4, dir: p.dir, glow: 1.2 });
  jetT = 0.09; jetL = far;
  const q = world.ray(o, f); if (q && q.t < FAR && q.t < h.t && !q.it.used && !q.it.st) world.hit(q); if (h.kind === 'ground' && h.t < FAR && G.ammo[G.w] % 6 === 0) planet.paint(at.clone().normalize(), 2.2, 1);
  for (const b of en.orbs) { const d = V().copy(b.pos).sub(o), m = d.dot(f); if (m > 0 && m < FAR && d.lengthSq() - m * m < 0.6) b.t = 0; }
  const L = en.list.filter(alive).map((e) => { const x = (c) => { const d = V().copy(c).sub(o), m = d.dot(f); return m > 0 && m < far + 1.5 && d.lengthSq() - m * m < (0.35 + e.sc * 0.4) ** 2 ? m : 99; }; return { e, m: Math.min(x(e.hw), x(e.bw)) }; }).filter((x) => x.m < 99).sort((a, b) => a.m - b.m).slice(0, w.jets || 3);
  shooting = true; for (const { e } of L) {
    if (en.blocks(e, f)) { e.kv.addScaledVector(tangent(tmp.copy(f), e.dir), 0.7); continue; }
    if (e.boss) { e.wet = (e.wet || 0) + (w.boil ? 0.4 : 0.28); if (e.wet >= 1) { e.wet = 0; en.hitHead(e, f.clone()); } continue; }
    e.slow = Math.max(e.slow, 0.25); e.kv.addScaledVector(tangent(tmp.copy(f), e.dir), 0.35); e.sc0 ||= e.sc; const g0 = e.grow || 0; e.grow = g0 + (w.boil ? 0.2 : 0.13) / (e.elite ? 1.6 : 1); e.sc = e.sc0 * (1 + 0.45 * Math.min(1, e.grow));
    if (g0 < 0.5 && e.grow >= 0.5) { e.n = Math.min(3, Math.max(e.n + 1, w.rich ? 3 : 2)); G.say(`x${e.n} TOHUM`, 'gold', e.hw); }
    if (w.boil && en.hitBody(e, 6 * dmgK(), f.clone(), 0.3, true)) continue;
    if (e.grow >= 1) { e.grow = e.hat > 0 ? 0.5 : 1; en.hitHead(e, f.clone()); }
  } shooting = false; if (G.ammo[G.w] <= 0) reload();
}
// Alev makinesi: koni içindeki herkesi tutuşturur. Sağ tık koniyi daraltır, menzili uzatır
function burnSpray(w) {
  const f = aim(V()), o = cam.position.clone(), muz = muzAt(), A = feel.ads || 0, R = w.range * (1 + 0.4 * A), tan = lerp(0.3, 0.14, A); G.cd = w.rate / Math.min(1.6, pace()); G.rel = 0; G.ammo[G.w]--; G.shotN = 0; G.fireId = 'flame'; S.flame(); feel.trauma = Math.max(feel.trauma, 0.14); feel.gzv += 0.2;
  const h = en.ray(o, f, 40, new Set([...en.list, ...en.fly])), far = Math.min(R, h.kind === 'ground' ? h.t : R), v = o.clone().addScaledVector(f, R).sub(muz).normalize(), sp = R / 0.36;
  for (let i = 0; i < 6; i++) flames.puff(fv.copy(muz).addScaledVector(v, rand(0.45)), fw.copy(v).multiplyScalar(sp * rand(0.8, 1.1)).addScaledVector(p.v, 0.6), { life: 0.46, a: 0.07, b: 0.45 + R * tan * 0.62, spread: sp * tan * 0.32, blue: w.blue ? 1 : 0, rise: 6 });
  fx.light.position.copy(o).addScaledVector(f, Math.min(far, 3.5)).addScaledVector(p.dir, 0.4); fx.light.intensity = rand(7, 12); fx.light.color.set(w.blue ? '#6ab0ff' : '#ff8a3a');
  const q = world.ray(o, f); if (q && q.t < far && !q.it.used && !q.it.st) world.hit(q);
  if (w.oil && h.kind === 'ground' && h.t < R && G.ammo[G.w] % 5 === 0) { if (fires.length > 23) fires.shift(); fires.push({ pos: h.pos.clone().setLength(planet.surf(tmp.copy(h.pos).normalize()) + 0.1), t: w.oil, tick: 0, pl: w.plague || 0 }); }
  const L = en.list.filter((e) => alive(e) && e.st !== 'rise').map((e) => { let m = 99; for (const c of [e.hw, e.bw]) { const d = V().copy(c).sub(o), k = d.dot(f); if (k > 0 && k < Math.min(R, far + 2) + e.sc * 0.4 && Math.sqrt(Math.max(0, d.lengthSq() - k * k)) < 0.25 + e.sc * 0.35 + k * tan) m = Math.min(m, k); } return { e, m }; }).filter((x) => x.m < 99).sort((a, b) => a.m - b.m).slice(0, 8);
  shooting = true; for (const { e } of L) {
    G.ignite(e, 1, 'flame', w.plague || 0); const dm = w.dmg * dmgK();
    if (e.boss) { e.wet = (e.wet || 0) + 0.27 * (w.dmg / 5) * Math.min(1.6, dmgK()); if (e.wet >= 1) { e.wet = 0; en.hitHead(e, f.clone()); } continue; }
    if (w.roast && !e.ro) { e.ro = 1; e.n = Math.min(3, e.n + 1); }
    if (e.hat > 0) { e.melt = (e.melt || 0) + 0.12 * (w.melt || 1); if (e.melt >= 1) { e.melt = 0; en.hitHead(e, f.clone()); } e.hp = Math.max(e.hp, dm + 1); }
    en.hitBody(e, dm, f.clone(), 0.25, true);
  } shooting = false; if (G.ammo[G.w] <= 0) reload();
}
// Yerde yanan yağ, uçan yanık kafalar
function burning(dt) {
  for (let i = fires.length - 1; i >= 0; i--) { const s = fires[i]; s.t -= dt; if (s.t <= 0) { fires.splice(i, 1); continue; } if (Math.random() < dt * 16) flames.puff(fv.copy(s.pos).addScaledVector(randDir(tmp), 0.7), tmp.copy(s.pos).setLength(1.2), { life: 0.6, a: 0.35, b: 0.9, spread: 0.4, rise: 4, blue: blueOn() }); if ((s.tick -= dt) <= 0) { s.tick = 0.25; for (const e of en.list) if (alive(e) && e.st !== 'rise' && !e.D.fly && !(e.burn > 1) && e.bw.distanceTo(s.pos) < 1.7 + e.sc * 0.5) G.ignite(e, 1, 'flame', s.pl); } }
  for (const h of en.fly) if (h.fire > 0 && !h.dead) { h.fire -= dt; if (Math.random() < dt * 40) flames.puff(h.pos, tmp.copy(h.vel).multiplyScalar(0.3), { life: 0.4, a: 0.35, b: 0.55, spread: 0.3, rise: 3 }); }
  flames.update(dt);
}
function fire() {
  const w = W(), s = G.stats, id = G.slots[G.w]; if (w.melee) return swing(w); if (w.hose && G.ammo[G.w] > 0) return spray(w); if (w.flame && G.ammo[G.w] > 0) return burnSpray(w);
  const real = w.head && G.held.length ? G.held.shift() : null; if (!real && G.ammo[G.w] <= 0) { S.empty(); reload(); G.cd = 0.2; return; }
  if (!real) { G.rel = 0; G.ammo[G.w]--; } G.shots++; G.shotN = 0; G.fireId = id; const lastB = s.last && !real && G.ammo[G.w] === 0; G.cd = w.rate / pace();
  const f = aim(V()), o = cam.position.clone(), muz = o.clone().addScaledVector(f, 0.9).addScaledVector(rgt, 0.2 * (1 - (feel.ads || 0))).addScaledVector(p.dir, -0.13), sg = !!w.heavy, tung = new Set(), full = w.charge && G.chT >= w.charge; let any = !!(w.lob || w.head), end1 = null, first = null; shooting = true; const w2 = lastB || full ? { ...w, dmg: w.dmg * (lastB ? 3 : 1) * (full ? 2 : 1) } : w, n0 = (w.fan || w.pellets) * (w.first && G.fresh ? 2 : 1); G.fresh = false; G.chT = 0;
  if (w.head) for (const j of w.trio ? [0, -1, 1] : [0]) en.fly.push({ type: real?.type || 'piyon', rare: j ? null : real?.rare || null, dry: !real || !!j, fuse: w.fuse, shot: 1, hat: false, sc: 0.85, n: real?.n || 1, own: true, jug: 0, pos: muz.clone(), vel: throwVel(j ? f.clone().addScaledVector(rgt, j * 0.16).normalize() : f, V()), ax: randDir(V()), spin: 13, ang: 0, t: 0, hits: -(w.bowl || 0), col: DEF[real?.type || 'piyon'].col, q0: new THREE.Quaternion() });
  else if (w.lob) { if (bombs.length < 8) bombs.push({ pos: muz.clone(), vel: f.clone().multiplyScalar(27).addScaledVector(p.dir, 3), t: 0, dmg: w2.dmg * dmgK(), n: 0, cluster: w.cluster, vortex: w.vortex, rad: w.rad, burn: w.burn, chain: w.chain, rocket: w.rocket }); }
  else for (let i = 0; i < n0 + (w.side || 0); i++) {
    const sp = w.spread * 0.7 * (1 - 0.65 * (feel.ads || 0)), a = rand(6.283), r = Math.sqrt(Math.random()) * sp, d = f.clone().addScaledVector(rgt, i >= n0 ? ((i - n0) % 2 ? -0.055 : 0.055) : w.fan ? (i - 1) * 0.09 : 0).addScaledVector(rgt, Math.cos(a) * r).addScaledVector(p.dir, Math.sin(a) * r).normalize(), skip = new Set(); let h;
    for (let k = 0; k < (w.pierce || 1); k++) {
      h = en.ray(o, d, 90, skip); const q = world.ray(o, d); if (q && q.t < h.t) { world.hit(q); h = { ...h, pos: o.clone().addScaledVector(d, q.t) }; any = true; break; }
      if (!first && (h.kind === 'head' || h.kind === 'body')) first = h.pos.clone(); if (impact(h, d, w2, tung)) any = true; if (h.kind === 'ground' || h.kind === 'none') break; skip.add(h.e || h.f || h.s);
    }
    end1 = h.pos; fx.tracer(muzAt(), h.pos, w.pierce ? 0.05 : sg ? 0.012 : 0.02);
  }
  if (full && first) G.boom(first, 3.6, 90 * dmgK(), { heads: true, quiet: true }); if (w.nth && end1 && ++G.nthN % w.nth === 0) G.boom(end1.clone(), 2.8, 60 * dmgK(), { heads: true, quiet: true });
  if (w.skewer && G.shotN >= 2) { G.ammo[G.w] = Math.min(magOf(), G.ammo[G.w] + 1); if (w.skewer > 1) G.cd = Math.min(G.cd, 0.25); }
  if (lastB && end1) G.boom(end1.clone(), 3, 60, { heads: s.last > 1, quiet: true });
  if (w.tip && end1) G.boom(end1.clone(), 3.6, 75, { quiet: true, heads: true }); if (w.spark && any && end1 && ++G.sparkN % 6 === 0 && !G.inChain) { G.inChain = true; strike(end1, closest(end1, 9, 2), 45); G.inChain = false; }
  shooting = false; if (any) G.hits++; else { G.streak = 0; }
  ({ pistol: S.shot, shotgun: S.shotgun, smg: S.smg, rail: S.rail, melon: S.lob, cannon: S.lob, bow: S.bow })[id]();
  const lt = id === 'smg' ? 0.45 : 1; if (!w.pin) fx.muzzle(muzAt()); if (!w.pin) feel.flashT = 0.045; G.shake(sg ? 0.32 : 0.09 * lt); feel.kv += sg ? 1.5 : 0.55 * lt; feel.gzv += sg ? 5.5 : 3 * lt; feel.grv += sg ? 14 : 8 * lt; feel.drumT += Math.PI / 3; feel.pump = sg ? 1 : 0;
  if (sg) { p.v.addScaledVector(p.fwd, -3.5 * Math.cos(p.pitch)); if (!p.ground && p.blast > 0) { p.blast--; p.vh += -Math.sin(p.pitch) * 5; } if (w.kick && p.pitch < -0.35) { p.vh = Math.max(0, p.vh) - Math.sin(p.pitch) * 12; p.ground = false; p.slam = false; p.h = Math.max(p.h, 0.05); p.v.addScaledVector(p.fwd, -4); } }
  pulse($('cross'), 'kick');
  if (G.ammo[G.w] <= 0) setTimeout(() => G.mode === 'play' && G.ammo[G.w] <= 0 && reload(), 160);
}
// Silahın ucunun ekranda durduğu yer, dünyada: nişan alırken de su ve iz namludan çıkar
const muzP = V(), muzAt = (d = 0.95) => { gun.updateMatrixWorld(); muzP.set(...guns[G.slots[G.w]].mz).applyMatrix4(gun.matrixWorld).project(gunCam); const t = Math.tan((cam.fov * Math.PI) / 360); return V(muzP.x * t * cam.aspect, muzP.y * t, -1).multiplyScalar(d).applyQuaternion(cam.quaternion).add(cam.position); };
const throwVel = (f, out) => out.copy(f).multiplyScalar(26).addScaledVector(p.dir, 2.4);
// Kafa Topu: sağ tık önündeki kafayı söker ve çeker
function suck(dt) {
  const HOLD = W().hold || 3;
  const f = aim(V()), o = cam.position, muz = o.clone().addScaledVector(f, 1).addScaledVector(rgt, 0.24).addScaledVector(p.dir, -0.2); if (G.held.length >= HOLD) return; S.vac(); feel.gzv -= dt * 12; feel.trauma = Math.max(feel.trauma, 0.22);
  if (Math.random() < dt * 50) { const q = muz.clone().addScaledVector(f, rand(3, 8)).addScaledVector(randDir(V()), 1.2); fx.burst(q, { n: 1, color: ['#ffd27a', '#c8a45a'], speed: 0.3, size: 0.04, life: 0.35, dir: tmp.copy(muz).sub(q).normalize().clone(), glow: 2 }); }
  let busy = false;
  for (const h of en.fly) {
    if (h.hat || h.home || h.dry || h.dead || h.pet || (h.shot && h.t < 0.7)) continue; const d = V().copy(h.pos).sub(o), L = d.length(); if (L > 15 || d.dot(f) < L * 0.82) continue; busy = true; h.stuck = h.pin = 0;
    h.vel.lerp(tmp.copy(muz).sub(h.pos).setLength(24), 1 - Math.exp(-12 * dt)); h.hits = 9; if (L < 2.4 && G.held.length < HOLD) { h.dead = true; G.held.push({ type: h.type, rare: h.rare, n: h.n }); S.gulp(); if (W().eat && ++G.eatN % W().eat === 0 && G.hp < G.maxHp) { G.hp++; S.heal(); G.toast('+1 kalp', 'Tok Karın'); } feel.gzv += 4; pulse($('cross'), 'kick'); }
  }
  if (busy) return;
  let b = null, m = 0.955; for (const e of en.list) { if (!alive(e) || !e.head || e.boss || en.blocks(e, f)) continue; const d = V().copy(e.hw).sub(o), L = d.length(); if (L > (W().suckR || 9.5)) continue; const k = d.dot(f) / L; if (k > m) { m = k; b = e; } }
  if (b) { b.suck = (b.suck || 0) + dt; b.slow = 0.3; b.flash = Math.max(b.flash, 0.3); fx.burst(b.hw, { n: Math.random() < 0.4 ? 1 : 0, color: b.D.col, speed: 1, size: 0.05, life: 0.4, glow: 3 }); if (b.suck > 0.42 / (W().fast || 1)) { b.suck = 0; G.fireId = 'cannon'; G.shotN = 0; shooting = true; en.hitHead(b, V().copy(o).sub(b.hw).normalize(), { pow: 0.7 }); shooting = false; } }
}
function shieldHit(e, h, w) {
  e.shHp -= w.dmg * dmgK(); e.flash = 0.6; S.ting(); mark('ting'); fx.burst(h.pos, { n: 5, color: ['#fff', '#ffc46a'], speed: 8, size: 0.025, life: 0.35, glow: 5 });
  if (e.shHp <= 0 && !e.broken) { e.broken = true; e.st = 'walk'; e.cd = 1; S.boom(); G.say('KALKAN KIRILDI', 'gold', e.hw); fx.burst(e.bw, { n: 26, color: ['#8a8078', '#6a2a20', '#c8c0b4'], speed: 8, size: 0.12, glow: 1 }); }
  return true;
}
function impact(h, d, w, tung) {
  if (h.kind === 'head') {
    const e = h.e, multi = w.pellets > 1 || w.rate < 0.1;
    if (en.blocks(e, d)) return shieldHit(e, h, w);
    // Pompalı: kafa koparmak için aynı kafaya birkaç saçma ister, 12 metreden ötede koparamaz
    if (w.pellets > 1) { const c = (tung.c ||= new Map()), k = (c.get(e) || 0) + 1; c.set(e, k); if (w.burn) G.ignite(e, w.burn); if (h.t > (w.far || 12) || tung.n >= (w.many || 2)) { en.hitBody(e, w.dmg * 0.5 * dmgK(), d, w.push * 0.4); return true; } if (k < (h.t > 5 ? 3 : 2)) return true; }
    if (w.burn && !w.lob) G.ignite(e, w.burn); if (e.hat > 0) { if (tung.has(e)) return true; tung.add(e); }
    if (e.boss && multi && (e.pel = (e.pel || 0) + 1) % (w.pellets > 1 ? 3 : 2)) return true;
    const from = e.hw.clone(), was = e.hat;
    if (en.hitHead(e, d, { pow: w.pow, n: w.heavy && w.pierce > 2 && e.boss ? 5 + (w.king || 0) : (e.boss ? (w.pin ? 3 : w.head ? 2 : 1) : 1) + (e.hat > 0 ? w.crack || 0 : 0) })) { tung.n = (tung.n || 0) + 1; if (G.stats.snipe && h.t > (G.stats.snipe > 1 ? 12 : 18)) { const q = lastFly(); if (q) { q.n = Math.min(3, q.n + 1); G.say('UZAK ATIŞ x' + q.n, 'gold', from); } } const q = lastFly(); if (q) { if (w.pin) { q.pin = 1; q.web = w.web; q.spike = q.wide = w.spike; q.bd = d.clone(); q.vel.copy(throwVel(d, tmp)); } if (w.bounce) q.bounce = 1; if (w.home1 && tung.n === 1 && q.type !== 'bomba') { const g = world.nearestPlot(tmp.copy(q.pos).normalize()); if (g && world.arc(g.dir, tmp) < 45) en.homeTo(q, g); } } ricochet(from, G.stats.rico, e); } else { mark(was > 0 ? 'ting' : 'body'); freeze(0.03); }
    return true;
  }
  if (h.kind === 'body' && en.blocks(h.e, d)) return shieldHit(h.e, h, w);
  if (h.kind === 'body') { fx.burst(h.pos, { n: 5, color: ['#d8b86a', '#b8923c', '#8a6a34'], speed: 4, size: 0.04, life: 0.6, glow: 1, dir: d.clone().negate() }); if (w.burn) G.ignite(h.e, w.burn); if (w.peck && (h.e.pk = (h.e.pk || 0) + 1) >= w.peck) { h.e.pk = 0; en.hitHead(h.e, d, { pow: w.pow }); return true; } if (!en.hitBody(h.e, w.dmg * dmgK(), d, w.push)) { S.body(); mark('body'); } return true; }
  if (h.kind === 'fly') {
    const f = h.f, at = f.pos.clone(); if (f.stuck) { en.trap(f); return true; } if (f.home || f.dry) return true; en.juggle(f, d, w.pow); if (G.stats.jugg && f.type !== 'bomba' && Math.random() < G.stats.jugg * 0.5) { const q = world.nearestPlot(tmp.copy(f.pos).normalize()); if (q) en.homeTo(f, q); } G.run.bestJug = Math.max(G.run.bestJug, f.jug); world.event('jug'); G.say(`HAVADA x${f.n}`, 'gold', at); S.air(); mark('head'); freeze(0.06); fx.flash(at, 1.5, '#ffe27a', 0.14); fx.burst(at, { n: 24, color: PETALS, speed: 9, size: 0.14, life: 1.6, petal: true, glow: 1.3 }); G.combo++; G.comboT = 4;
    if (G.stats.air) strike(at, closest(at, 13, 2 * G.stats.air), 60); return true;
  }
  if (h.kind === 'orb') { h.s.t = 0; fx.burst(h.pos, { n: 14, color: '#ff5a86', speed: 6, size: 0.05, glow: 4 }); S.zap(); mark('body'); return true; }
  if (h.kind === 'ground') fx.burst(h.pos, { n: 4, color: planet.bloomAt(tmp.copy(h.pos).normalize()) > 0.5 ? ['#6a7a34', '#8a6a34', '#a8762c'] : ['#3a2c20', '#52402e', '#241a12'], speed: 4.5, size: 0.05, life: 0.5, dir: tmp, glow: 1 });
  return false;
}
function ricochet(from, n, skip, twin = true) {
  if (n <= 0) return; const far = 8 + n * 2; n = Math.ceil(n / 2);
  const o = en.list.filter((e) => e !== skip && e.head && alive(e) && !(e.type === 'kalkan' && !e.broken) && e.hw.distanceTo(from) < far).sort((a, b) => a.hw.distanceToSquared(from) - b.hw.distanceToSquared(from))[0];
  if (!o) return; const d = o.hw.clone().sub(from).normalize(), at = o.hw.clone(); fx.tracer(from, at, 0.03); if (en.hitHead(o, d)) { const t = twin && G.stats.snowball && o.type !== 'bomba'; if (t) en.twin(at, o.type); if (n > 1) ricochet(at, 1, o, twin && !t); }
}

/* ---------- Kartlar ve menüler ---------- */
let hand = [], handKind = ''; const art = (n) => (photo[n] ? `<img class="gunp" src="${photo[n]}" alt="">` : ico(n));
// Kartlardaki silah resimleri gerçek modellerden çekilir
const photo = {}; function shootGuns() {
  const w = 460, h = 190, rt = new THREE.WebGLRenderTarget(w, h, { samples: 4 }), sc = new THREE.Scene(), px = new Uint8Array(w * h * 4), cv = document.createElement('canvas'), x = cv.getContext('2d'), G2 = gunModels(); rt.texture.colorSpace = THREE.SRGBColorSpace; sc.environment = gunScene.environment; sc.environmentIntensity = 1.5; const l = new THREE.DirectionalLight('#fff0dc', 4); l.position.set(2, 3, 1); sc.add(l, new THREE.HemisphereLight('#fff', '#8a7050', 2)); cv.width = w; cv.height = h;
  for (const k in G2) { const g = G2[k].g; g.traverse((o) => { if (o.name === 'el' || o.name === 'kuyruk') o.visible = false; }); if (k === 'scythe') g.rotation.set(1.35, 0, 0); if (k === 'bow') g.rotation.z = 1.15; sc.add(g); g.updateMatrixWorld(true); const b = new THREE.Box3(); g.traverse((o) => { if (o.isMesh && o.visible) b.expandByObject(o); }); const c = b.getCenter(V()), s = b.getSize(V()), z = Math.max(s.z / 2, (s.y / 2) * (w / h)) * 1.06, cam2 = new THREE.OrthographicCamera(-z, z, (z * h) / w, (-z * h) / w, 0.01, 10); cam2.position.set(3, c.y, c.z); cam2.lookAt(0, c.y, c.z);
    renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(sc, cam2); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); const im = x.createImageData(w, h); for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const a = ((h - 1 - y) * w + i) * 4, d = (y * w + i) * 4; for (let q = 0; q < 3; q++) im.data[d + q] = px[a + q]; im.data[d + 3] = px[a + 3]; } x.putImageData(im, 0, 0); photo[k] = cv.toDataURL('image/webp', 0.9); sc.remove(g); }
  renderer.setRenderTarget(null); rt.dispose(); booth.arms(G2);
}
// Koleksiyon rafı: her nadir kafanın resmi oyundaki modelden
const heads = {}; function shootHeads() {
  const n = 160, rt = new THREE.WebGLRenderTarget(n, n, { samples: 4 }), sc = new THREE.Scene(), px = new Uint8Array(n * n * 4), cv = document.createElement('canvas'), x = cv.getContext('2d'), c2 = new THREE.PerspectiveCamera(26, 1, 0.1, 10), l = new THREE.DirectionalLight('#fff0dc', 3.2); cv.width = cv.height = n; rt.texture.colorSpace = THREE.SRGBColorSpace; sc.environment = gunScene.environment; l.position.set(1.5, 3, 2.5); sc.add(l, new THREE.HemisphereLight('#fff', '#8a7050', 1.4)); c2.position.set(0.35, 0.3, 2.3); c2.lookAt(0, 0.04, 0);
  for (const k in RARES) { const m = pumpkin('r_' + k, 1); sc.add(m); renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(sc, c2); renderer.readRenderTargetPixels(rt, 0, 0, n, n, px); const im = x.createImageData(n, n); for (let y = 0; y < n; y++) im.data.set(px.subarray((n - 1 - y) * n * 4, (n - y) * n * 4), y * n * 4); x.putImageData(im, 0, 0); heads[k] = cv.toDataURL('image/webp', 0.9); sc.remove(m); } renderer.setRenderTarget(null); rt.dispose();
}
function show(title, items, kind) {
  G.mode = 'card'; $('banner').className = ''; cardT = 0; cardSel = -1; mouseL = mouseR = false; vc.el = null; hand = items; handKind = kind; S.level(); $('pick').classList.remove('usta'); $('ptitle').textContent = title;
  $('cards').innerHTML = items.map((c, i) => `<div class="cw"><button class="card ${c.cls || ''}" style="--i:${i}"><kbd>${i + 1}</kbd><span class="ic">${art(c.icon)}</span><b>${c.name}</b><span class="you">${c.text}</span>${c.pips ? `<span class="pips">${c.pips}</span>` : ''}${c.hint ? `<small>${c.hint}</small>` : ''}</button>${c.id && kind === 'level' && G.bans > 0 ? `<button class="ban" data-x="${i}" title="Bu turda bir daha çıkmaz">${ico('at')} At</button>` : ''}</div>`).join('');
  $('banN').textContent = kind === 'level' && G.bans > 0 && items.some((c) => c.id) ? `İstemediğin kartı turdan at${say(' (X)', '')}. Kalan hak: ${G.bans}` : ''; $('cards').querySelectorAll('.ban').forEach((b) => (b.onclick = () => ban(+b.dataset.x)));
  const own = CARDS.filter((c) => G.taken[c.id]); $('own').innerHTML = kind === 'world' || kind === 'graft' ? '' : Array.from({ length: slotN() }, (_, i) => `<i>${own[i] ? ico(own[i].icon) + `<small>${G.taken[own[i].id]}</small>` : ''}</i>`).join('') + EVOS.filter((e) => G.taken[e.id]).map((e) => `<i class="ev">${ico(e.icon)}</i>`).join('') + (kind === 'level' ? G.slots.flatMap((k) => PERKS[k].filter((x) => G.perk[k]?.[x.id]).map((x) => `<i class="gn" title="${x.name}">${ico(x.icon)}<small>${G.perk[k][x.id]}</small></i>`)).join('') : '');
  $('rr').hidden = kind !== 'level' || !G.rerolls; $('rr').textContent = `Yenile (R) · ${G.rerolls}`;
  [...$('cards').querySelectorAll('.card')].forEach((el, i) => { el.onclick = () => cardT > 0.5 && choose(i); el.onpointermove = el.onmouseenter = () => { if (cardSel !== i) { cardSel = i; S.card(); markCard(); } }; el.onmouseleave = () => { cardSel = -1; markCard(); }; }); markCard(); $('pick').hidden = false; cursor();
}
const slotN = () => Math.min(10, 4 + G.stage * 2) + G.xslot; // ilk dünyada 4 farklı kart, her yeni dünya 2 yuva daha açar
const take = (c, n = 1) => { for (let i = 0; i < n && (G.taken[c.id] || 0) < (c.max || 1); i++) { c.f(G.stats, G); G.taken[c.id] = (G.taken[c.id] || 0) + 1; } };
// Kartı turdan at: havuzdan çıkar, yerine başka bir kart girer
function ban(i) {
  const c = hand[i]; if (!c?.id || handKind !== 'level' || G.bans <= 0 || cardT < 0.3) return; G.bans--; G.banned.add(c.id); G.pool.ids.delete(c.id); G.pool.evos = G.pool.evos.filter((e) => !e.need.includes(c.id));
  const more = mix2(CARDS.filter((x) => open1(x) && !G.pool.ids.has(x.id)))[0]; if (more) G.pool.ids.add(more.id); S.fail(); const rest = hand.filter((_, k) => k !== i).map((x) => x.id); levelUp('level', rest, true);
}
// Elindeki iki silahın sıradaki güçlendirmeleri. Önce elde tuttuğun silah
const perkList = () => [G.slots[G.w], G.slots[1 - G.w]].flatMap((k, i) => (PERKS[k] || []).map((x) => ({ x, k, l: G.perk[k]?.[x.id] || 0, s: Math.random() + (i ? 0 : 0.35) }))).filter((o) => o.l < o.x.max).sort((a, b) => b.s - a.s)
  .map(({ x, k, l }) => ({ icon: x.icon, name: x.name, text: x.text[l], cls: 'gunc', gun: k, hint: `${photo[k] ? `<img class="gi" src="${photo[k]}" alt="">` : ''}Yalnız ${title(WEAPONS[k].name)}`, pips: Array.from({ length: x.max }, (_, i) => `<i class="${i < l ? 'on' : i === l ? 'new' : ''}"></i>`).join(''), act: () => { (G.perk[k] ||= {})[x.id] = l + 1; G.perkN++; } }));
// Silah güçlendirmesi her elde çıkmaz: arada bir elin tamamı silah olur. En çok 3 el bekletir
function levelUp(kind = 'level', keep, again) { roll('kart' + G.stage + '.' + G.cardN++, () => { if (kind === 'level' && !again) { G.gunHand = perkList().length > 1 && Math.random() < ([0, 0.3, 0.5][G.gunDry] ?? 1); G.gunDry = G.gunHand ? 0 : G.gunDry + 1; } deal(kind, keep); }); }
function deal(kind, keep) {
  const T = G.taken, rare = kind === 'rare', step = rare ? 3 : 2, evo = G.pool.evos.filter((e) => !T[e.id] && e.need.every((n) => T[n]) && e.need.some((n) => T[n] >= CARDS.find((c) => c.id === n).max)).slice(0, 1).map((e) => ({ icon: e.icon, name: e.name, text: e.text, cls: 'evo', hint: 'EVRİM', act: () => { take(e); G.run.evos++; if (e.id === 'queen') G.stats.bees += 2; G.say(e.name.toLocaleUpperCase('tr'), 'big'); } }));
  const full = CARDS.filter((c) => T[c.id]).length >= slotN(), cards = CARDS.filter((c) => G.pool.ids.has(c.id) && (T[c.id] || 0) < c.max && (!full || T[c.id])).map((c) => ({ c, k: Math.random() + (G.pool.evos.some((e) => !T[e.id] && e.need.includes(c.id) && !T[c.id] && e.need.some((n) => T[n])) ? 0.8 : 0) + (keep?.includes(c.id) ? 9 : 0) })).sort((a, b) => b.k - a.k).map(({ c }) => {
    const l = T[c.id] || 0, n = Math.min(step, c.max - l), E = G.pool.evos.find((e) => e.need.includes(c.id) && !T[e.id]), mate = E && CARDS.find((x) => x.id === E.need.find((q) => q !== c.id));
    return { id: l ? null : c.id, icon: c.icon, name: c.name, text: l ? c.text[l + n - 1] : n > 2 ? `${FIRST[c.id]}. ${c.text[2]}` : FIRST[c.id], pips: Array.from({ length: c.max }, (_, i) => `<i class="${i < l ? 'on' : i < l + n ? 'new' : ''}"></i>`).join(''), hint: E ? `${ico(mate.icon)} ${mate.name} ile birleşir: ${E.name}` : '', cls: rare ? 'rare' : '', act: () => take(c, n) };
  }), guc = rare ? [] : perkList();
  const usta = kind === 'level' && G.gunHand, items = [...evo, ...(usta ? guc.splice(0, 3) : []), ...cards].slice(0, 3); while (items.length < 3 && guc.length) items.push(guc.shift()); const more = [{ icon: 'kabak', name: 'Taze Kabak', text: 'İki kalp doldurur', act: () => { G.hp = Math.min(G.maxHp, G.hp + 2); } }, { icon: 'bile', name: 'Keskin Tohum', text: 'Tur boyunca hasar +%8', act: () => { G.stats.dmg += 0.08; } }, { icon: 'akce', name: 'Dolu Kese', text: '20 akçe. Pazarda harcarsın', act: () => pay(20) }];
  while (items.length < 3) items.push(more.shift());
  show(rare ? 'Çan ödülü: kart sonuna kadar dolar' : usta ? 'Silahını geliştir' : 'Bir güç seç', items, kind); if (usta) { $('pick').classList.add('usta'); S.ready(); }
}
/* ---------- Pazar: her dünyanın sonunda kurulur ---------- */
let stall = [], nextUp = null, rollN = 0, sellT = 0;
const cost = (n) => Math.round((n * (1 + 0.15 * (G.stage - 1))) / 5) * 5, rollCost = () => 8 + rollN * 6;
const sellCard = (c) => 12 * G.taken[c.id], locked1 = (c) => EVOS.find((e) => G.taken[e.id] && e.need.includes(c.id));
function untake(c) { const s = G.stats, k = c.id === 'wing' ? 'jumps' : c.id; for (let n = G.taken[c.id]; n > 0; n--) { if (c.id === 'harvest' && s.harvest > 1) s.dashes--; s[k]--; } delete G.taken[c.id]; if (c.id === 'bees') bees.length = Math.min(bees.length, s.bees); p.dashes = Math.min(p.dashes, s.dashes); p.air = Math.min(p.air, s.jumps); }
function stock() {
  const T = G.taken, P = perkList(), C = mix2(CARDS.filter((c) => open1(c) && (T[c.id] || 0) < c.max)).sort((a, b) => !!T[b.id] - !!T[a.id]), old = C.filter((c) => T[c.id]), neu = C.filter((c) => !T[c.id]);
  const card = (c) => { const l = T[c.id] || 0, n = Math.min(2, c.max - l); return { grp: 1, icon: c.icon, name: c.name, text: l ? c.text[l + n - 1] : FIRST[c.id], tag: l ? 'Elindeki kartı güçlendirir' : 'Yeni kart', cost: cost(40), no: () => (!T[c.id] && CARDS.filter((x) => T[x.id]).length >= slotN() ? 'Yuvan dolu, kart sat' : ''), act: () => take(c, n) }; };
  const uk = Object.keys(WEAPONS).filter((k) => !G.slots.includes(k) && (!WEAPONS[k].lock || G.daily || unlocked('silah:' + k))), gk = pick(uk);
  const util = mix2([
    { icon: 'kabak', name: 'Sağlam Kabuk', text: 'Bir kalp yuvası daha, canın dolar', cost: cost(55), no: () => (G.maxHp >= 8 ? 'En çok 8 kalp' : ''), act: () => { G.maxHp++; G.hp = G.maxHp; } },
    { icon: 'zirh', name: 'Teneke Yelek', text: '2 zırh', cost: cost(25), no: () => (G.armor >= 3 ? 'Zırhın dolu' : ''), act: () => { G.armor = Math.min(3, G.armor + 2); } },
    { icon: 'kabak', name: 'Kabak Çorbası', text: 'Canını doldurur', cost: cost(20), no: () => (G.hp >= G.maxHp ? 'Canın dolu' : ''), act: () => { G.hp = G.maxHp; } },
    { icon: 'kart', name: 'Heybe Gözü', text: 'Bir kart yuvası daha açar', cost: cost(45), act: () => { G.xslot++; } },
    ...(gk ? [{ icon: gk, name: title(WEAPONS[gk].name), text: `Elindeki ${title(W().name)} yerine geçer. ${WEAPONS[gk].text}`, cost: cost(35), act: () => { G.slots[G.w] = gk; G.ammo[G.w] = magOf(); G.rel = 0; canTip(); } }] : []),
  ]);
  const cu = mix2(CURIOS.filter((x) => !G.curio[x.id] && (!x.ok || x.ok(G)))).map((x) => ({ grp: 2, icon: x.icon, name: x.name, text: x.text, cost: cost(x.cost), act: () => { G.curio[x.id] = cost(x.cost); x.f?.(G); } }));
  const L = [...P.slice(0, 2).map((o) => ({ ...o, grp: 0, tag: `Yalnız ${title(WEAPONS[o.gun].name)}`, cost: cost(35) })), ...[neu[0], old[0] || neu[1]].filter(Boolean).map(card), cu[0], cu[1], ...util].filter(Boolean); stall = L.slice(0, 7).concat(L.length < 8 ? [] : [util.find((u) => !L.slice(0, 7).includes(u))].filter(Boolean));
}
const restock = () => roll('pazar' + G.stage + '.' + rollN, stock);
// Çerçinin lafları
const LAF = { gel: ['Hoş geldin. Taze mal indirdim, elini çabuk tut.', 'Kabakların arasından iyi sıyrılmışsın. Bak bakalım.', 'Yol uzun, tezgâh kısa. Ne lazımsa al.'], al: ['Güle güle kullan.', 'İyi seçtin, bunu ben de severdim.', 'Bundan bir daha bulamazsın.'], yok: ['Akçen yetmiyor. İstersen bana bir şey sat.', 'Veresiye yok, kusura bakma.'], sat: ['Alırım. Başka gezegende müşterisi çıkar.', 'Anlaştık. Akçen burada.'], yeni: ['Arabanın altından yenilerini çıkardım.', 'Bunlara da bir bak.'] };
const laf = (k) => { const L = LAF[k].filter((x) => x !== $('laf').textContent); $('laf').textContent = L[(Math.random() * L.length) | 0]; pulse($('laf'), 'go'); booth.talk(); };
const shopUp = () => handKind === 'shop' && (G.mode === 'card' || (G.mode === 'pause' && G.prev === 'card'));
// Pazar gökten iner. Oyuncu yanına yürür, E ile alışveriş yapar, Q ile uğramadan gider
function dropShop(then) { if (G.noWalk) return openShop(then); nextUp = then; rollN = 0; restock(); G.shopOn = true; G.night = false; en.list.length = en.orbs.length = en.waves.length = 0; world.tidy(); planet.paint(p.dir, 24, 1); booth.drop(); }
function openShop(then) { nextUp = then; rollN = 0; restock(); enterShop(); }
function enterShop() { G.mode = 'card'; handKind = 'shop'; hand = []; cardT = 0; cardSel = -1; mouseL = mouseR = false; vc.el = null; vc.x = innerWidth * 0.62; vc.y = innerHeight * 0.4; $('banner').className = ''; $('hud').classList.add('gz'); sellT = 0; S.loaded(); laf('gel'); shopUI(); $('pazar').hidden = false; cursor(); }
function closeShop() { $('pazar').hidden = true; $('hud').classList.remove('gz'); handKind = ''; G.mode = 'play'; for (const k in keys) keys[k] = false; cursor(); }
function backShop() { if (cardT < 0.3 || !G.shopOn) return; closeShop(); if (!locked) lock(); }
function leaveShop() { if (handKind === 'shop') { if (cardT < 0.4) return; closeShop(); } else if (!G.shopOn) return; G.shopOn = false; const f = nextUp; nextUp = null; f(); }
function shopTab(i) { if (sellT === i) return; sellT = i; S.card(); $('stall').scrollTop = 0; shopUI(); }
const GRP = [['gun', 'Silahın'], ['kart', 'Kartların'], ['sandik', 'Tuhafiye'], ['kabak', 'Erzak']];
const tile = (x, attr, price, sub, cls = '') => `<button class="mal ${cls}" ${attr}><span>${art(x.icon)}</span><div><b>${x.name}</b><p>${x.text}</p>${x.pips || x.tag ? `<small>${x.pips ? `<i class="pips">${x.pips}</i>` : ''}${x.tag || ''}</small>` : ''}</div><em>${price}${sub ? `<u>${sub}</u>` : ''}</em></button>`;
const rowOf = (g, tiles) => (tiles.length ? `<div class="rw"><h3>${ico(g[0])}${g[1]}</h3><div>${tiles.join('')}</div></div>` : '');
function shopUI() {
  const A = Math.floor(G.akce), own = CARDS.filter((c) => G.taken[c.id]), cs = CURIOS.filter((x) => G.curio[x.id]), P = (n) => `<s>${n} ${ico('akce')}</s>`; $('pcur').innerHTML = `${A} ${ico('akce')}`;
  $('ptab').innerHTML = `<button data-t="0" class="${sellT ? '' : 'on'}">Satın al</button><button data-t="1" class="${sellT ? 'on' : ''}">Sat (${own.length + cs.length})</button>`;
  $('stat').innerHTML = `<span>${ico('kabak')} Can ${G.hp}/${G.maxHp}</span><span>${ico('zirh')} Zırh ${G.armor}</span><span>${ico('kart')} Kart yuvası ${own.length}/${slotN()}</span>`;
  $('stall').innerHTML = !sellT ? GRP.map((g, k) => rowOf(g, stall.map((x, i) => [x, i]).filter(([x]) => (x.grp ?? 3) === k).map(([x, i]) => { const no = x.sold ? '' : x.no?.() || '', poor = !x.sold && !no && A < x.cost; return tile(x, `data-m="${i}" ${x.sold || no ? 'disabled' : ''}`, x.sold ? `${ico('tik')}<u>Senin</u>` : P(x.cost), no || (poor ? `${x.cost - A} eksik` : ''), x.sold ? 'sold' : poor ? 'poor' : ''); }))).join('')
    : rowOf(GRP[1], own.map((c) => { const e = locked1(c), n = G.taken[c.id]; return tile({ icon: c.icon, name: c.name, text: c.text[n - 1], pips: Array.from({ length: c.max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('') }, `data-s="${c.id}" ${e ? 'disabled' : ''}`, e ? '' : P('+' + sellCard(c)), e ? `${e.name} içinde` : 'Sat', 'sell'); })) + rowOf(GRP[2], cs.map((x) => tile(x, `data-c="${x.id}"`, P('+' + Math.floor(G.curio[x.id] / 2)), 'Sat', 'sell'))) || '<p class="bos">Satacak bir şeyin yok. Kart ya da tuhafiye alınca burada görünür.</p>';
  $('prr').hidden = !!sellT; $('prr').innerHTML = `<kbd>R</kbd> Malları yenile ${G.rerolls ? `(bedava ${G.rerolls})` : `${rollCost()} ${ico('akce')}`}`; $('prr').disabled = !G.rerolls && A < rollCost(); $('pbk').hidden = !G.shopOn;
  $('ptab').querySelectorAll('button').forEach((b) => (b.onclick = () => shopTab(+b.dataset.t))); $('stall').querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => buy(+b.dataset.m)));
  $('stall').querySelectorAll('.sell').forEach((b) => (b.onclick = () => { if (cardT < 0.3) return; if (b.dataset.c) { const x = CURIOS.find((y) => y.id === b.dataset.c); G.akce += Math.floor(G.curio[x.id] / 2); delete G.curio[x.id]; x.undo?.(G); } else { const c = cardOf(b.dataset.s); G.akce += sellCard(c); untake(c); } S.loaded(); laf('sat'); shopUI(); })); vc.el = null; hud(); cursor();
}
function buy(i) { const x = stall[i]; if (sellT || !x || x.sold || x.no?.() || cardT < 0.4) return; if (G.akce < x.cost) { S.empty(); laf('yok'); pulse($('pcur'), 'yok'); return; } G.akce -= x.cost; x.sold = true; x.act(); S.level(); laf('al'); shopUI(); }
function shopRoll() { if (cardT < 0.3 || sellT) return; if (G.rerolls > 0) G.rerolls--; else { if (G.akce < rollCost()) return; G.akce -= rollCost(); } rollN++; restock(); S.card(); laf('yeni'); shopUI(); }
// Konuşma balonu çerçinin başının üstünde durur
function bubble() { const b = $('laf'), e = booth.npc, on = shopUp() && G.mode === 'card' && menuK > 0.8 && e; b.hidden = !on; if (!on) return; tmp.copy(e.hw).addScaledVector(p.dir, 0.95).project(cam); const w = b.offsetWidth / 2 + 12; b.style.left = clamp(((tmp.x + 1) / 2) * innerWidth, w, Math.max(w, $('pazar').offsetLeft - w)) + 'px'; b.style.top = Math.max(90, ((1 - tmp.y) / 2) * innerHeight) + 'px'; }
function chooseWeapon() {
  const opts = Object.entries(WEAPONS).filter(([k, w]) => !G.slots.includes(k) && (!w.lock || G.daily || unlocked('silah:' + k))).sort(() => Math.random() - 0.5).slice(0, 2).map(([k, w]) => ({ icon: w.icon, name: w.name, text: w.text, hint: `${W().name} yerine geçer`, act: () => { G.slots[G.w] = k; G.ammo[G.w] = magOf(); G.rel = 0; feel.swap = 1; canTip(); } }));
  show('Sandıktan silah çıktı', [...opts, { icon: 'bile', name: 'Bileme', text: 'Silahların kalır. Tur boyunca hasar +%30, doldurma +%20', act: () => { G.stats.dmg += 0.3; G.stats.reload += 0.2; } }], 'weapon');
}
function chooseGraft(k) { const O = GRAFTS[k]; show(`${title(WEAPONS[k].name)}: aşı tuttu`, O.map((g) => ({ icon: k, name: g.name, text: g.text, hint: 'Tur boyunca kalır', act: () => { G.graft[k] = { name: g.name, mod: g.mod }; G.run.grafts++; const i = G.slots.indexOf(k); if (i >= 0) G.ammo[i] = magOf(eff(k)); G.say(g.name.toLocaleUpperCase('tr'), 'big'); } })), 'graft'); }
const REWARDS = [['kart', 'Ödül: bir kart', () => G.pend.push('level')], ['kabak', 'Ödül: +1 kalp ve tam can', () => { G.maxHp = Math.min(8, G.maxHp + 1); G.hp = G.maxHp; }], ['hunter', 'Ödül: silah seçimi', () => G.pend.push('weapon')], ['tohum', 'Ödül: 15 çekirdek', () => { G.run.bonus += 15; }], ['zirh', 'Ödül: +2 zırh', () => { G.armor = Math.min(3, G.armor + 2); }]];
function chooseWorld() {
  const rw = [...REWARDS].sort(() => Math.random() - 0.5), bs = BIOMES.filter((b) => b !== G.biome).sort(() => Math.random() - 0.5).slice(0, 3), pools = bs.map(() => rollPool());
  show(G.stage % 4 === 3 ? 'Son durak: Kral nerede beklesin?' : 'Sıradaki dünya', bs.map((b, i) => ({ icon: b.icon, name: b.name, text: b.text, hint: `${ico(rw[i][0])} ${rw[i][1]}<br>Yeni birleşimler: ${pools[i].fresh.map((e) => e.name).join(', ')}`, act: () => { setWorld(b, false, pools[i]); if (tal('torba')) G.pend.push('level'); rw[i][2](); G.toast('Güçlerin seninle', 'İki yeni kart yuvası açıldı'); G.say(G.stage % 4 === 3 ? 'KRAL UYANIYOR' : `DÜNYA ${G.stage + 1}`, 'big'); } })), 'world');
}
// Günün Gezegeni: tarih tohumdur. Dünya sırası, silah, kartlar ve iki kural herkeste aynı
function dayPlan(key = dayKey()) { return seeded('tohumkafa' + key, () => { const w = mix2(BIOMES), rules = mix2(Object.keys(RULES)).slice(0, 2); return { key, worlds: [...w.slice(0, 4)], weapon: pick(['pistol', 'smg', 'rail', 'melon', 'cannon', ...(key > '2026-12-28' ? ['scythe', 'bow', 'hose'] : []), ...(key > '2026-12-29' ? ['flame'] : [])]), rules, rw: mix2(REWARDS) }; }); }
function nextDaily() { for (const k in keys) keys[k] = false; p.inv = Math.max(p.inv, 0.8); const D = G.daily, b = D.worlds[G.stage % 4]; setWorld(b, false); D.rw[G.stage % D.rw.length][2](); G.toast('Güçlerin seninle', D.rw[G.stage % D.rw.length][1]); G.say(G.stage % 4 === 3 ? 'KRAL UYANIYOR' : `DÜNYA ${G.stage + 1}`, 'big'); }
const score = () => G.hs * 10 + G.run.plots * 100 + (G.run.world - 1) * 500 + G.run.bosses * 300 + G.run.kings * 1500 + G.run.rares * 50 + (G.won ? Math.max(0, Math.round(1500 - G.t)) : 0);
function daily() {
  const D = dayPlan(), t = meta.days[D.key], s = dayStreak(), past = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return [d.toLocaleDateString('tr', { weekday: 'short' }), meta.days[dayKey(d)]?.best || 0]; }), top = Math.max(1, ...past.map((x) => x[1]));
  $('dayT').textContent = new Date().toLocaleDateString('tr', { day: 'numeric', month: 'long' });
  $('dayB').innerHTML = `<div class="dw">${D.worlds.map((b, i) => `<span>${ico(b.icon)}<b>${b.name}</b>${i === 3 ? '<small>Kral burada</small>' : ''}</span>`).join('')}</div><div class="dr"><div><span class="dg">${art(D.weapon)}</span><b>${WEAPONS[D.weapon].name.toLocaleLowerCase('tr').replace(/(^|\s)\S/g, (c) => c.toLocaleUpperCase('tr'))}</b><small>Bugünün silahı</small></div>${D.rules.map((k) => `<div>${ico(RULES[k][0])}<b>${RULES[k][1]}</b><small>${RULES[k][2]}</small></div>`).join('')}</div><div class="dp" ${past.some((x) => x[1]) ? '' : 'hidden'}>${past.map(([d, v]) => `<span><em>${v || ''}</em><i style="height:${v ? 6 + (v / top) * 44 : 2}px"></i>${d}</span>`).join('')}</div><p>${t ? `Bugünkü en iyin <b>${t.best}</b> puan, ${t.n} deneme.` : 'Bugün henüz oynamadın.'} ${s > 1 ? `<b>${s} gündür</b> her gün oynuyorsun.` : ''}</p>`;
  $('day').hidden = false;
}
function reroll() { if (handKind !== 'level' || G.rerolls <= 0 || cardT < 0.2) return; G.rerolls--; levelUp('level', null, true); }
const markCard = () => [...$('cards').querySelectorAll('.card')].forEach((el, i) => el.classList.toggle('sel', i === cardSel));
function choose(i) { const c = hand[i]; if (!c || G.mode !== 'card') return; $('pick').hidden = true; G.mode = 'play'; p.inv = Math.max(p.inv, 0.8); S.loaded(); for (const k in keys) keys[k] = false; c.act(); hud(); cursor(); if (!locked) lock(); }
function pause() { G.prev = G.mode; G.mode = 'pause'; if (document.pointerLockElement) document.exitPointerLock(); cursor(); mouseL = false; $('pick').hidden = $('pazar').hidden = true; $('paused').hidden = false; mix.playing = false; }
function resume() { $('paused').hidden = true; G.mode = G.prev || 'play'; if (G.mode === 'card') $(handKind === 'shop' ? 'pazar' : 'pick').hidden = false; mix.playing = true; lock(); }
// İlk oyun Hasat Tarlası'nda başlar, sonra her tur bir öncekinden farklı bir gezegende
function firstWorld() { const old = store.get('ilk', Object.keys(meta.life.boss).length ? 'cayir' : ''), b = old ? pick(BIOMES.filter((x) => x.id !== old && x.id !== 'kor')) : BIOMES[0]; store.set('ilk', b.id); return b; }
function start(day) { initAudio(); $('hud').classList.remove('alan'); G.daily = day || null; if (!day) G.first = firstWorld(); reset(); G.rareSeen = false; for (const s of ['title', 'end', 'paused', 'pick', 'pazar', 'sera', 'day']) $(s).hidden = true; $('hud').hidden = false; G.mode = 'play'; mix.playing = true; lock(); G.say('SAKSILARI DOLDUR', 'big'); G.toast('Işığa koş', 'Orada bir saksı var. Kafaları sarı çembere düşür'); if (!G.daily && Object.keys(meta.life.boss).length) G.toast(G.biome.name, G.biome.text); if (G.daily) G.toast('Günün Gezegeni', G.daily.rules.map((k) => RULES[k][1]).join(' ve ')); else { if (meta.owned.start) G.pend.push('level'); if (tal('torba')) G.pend.push('level'); } canTip(); }
function end(win) {
  G.mode = win ? 'win' : 'over'; mouseR = false; if (!win) G.run.bonus += Math.floor((G.akce || 0) / 10); const pts = G.daily ? score() : 0, dk = G.daily?.key, was = dk && meta.days[dk]?.best; if (dk) { const d = (meta.days[dk] ||= { best: 0, n: 0 }); d.n++; d.best = Math.max(d.best, pts); }
  const best = Math.max(store.get('best', 0), G.hs), wNo = win ? G.stage : G.stage + 1; store.set('best', best); const open = world.open();
  $('etitle').textContent = win ? 'HASAT SENİN' : 'TARLA SENİ YUTTU'; $('go').textContent = win && !G.daily ? 'Devam et' : 'Tekrar dene'; $('why').textContent = win ? '' : G.killer || ''; $('why').hidden = win || !G.killer;
  $('close').textContent = win && G.daily ? 'Günün Gezegeni bitti' : win ? (meta.maxDark < 5 ? 'Yeni bir Karanlık seviyesi açıldı' : '') : G.king ? `${BOSS[G.king.type]} için ${Math.max(0, G.king.hat) + G.king.headHp} isabet kalmıştı` : G.ready ? 'Gezegeni patlatman kalmıştı' + say(', Q yeterdi', '') : G.stage % 4 === 3 ? 'Kral henüz uyanmamıştı' : open.length ? `Bu dünyayı bitirmene ${open.length} saksı ve bekçi kalmıştı` : 'Saksılar tamamdı, yalnızca bekçi kalmıştı';
  $('tip').textContent = win ? (G.daily ? 'Yarın yeni bir gezegen gelecek. Bugün puanını daha da yükseltebilirsin.' : 'Dünyalar artık durmadan sertleşir. Ne kadar gidebilirsin?') : !G.run.fed ? 'Kafayı vurmak yetmez, saksının sarı çemberine düşmeli. Halka sarıya dönünce ateş et.' : G.king ? 'Kafasındaki zırh düşünce açık verir. Ateş halkası gelince zıpla.' : G.night ? 'Gece çökünce sürü azar. Haritadaki saksılara vakit kaybetmeden koş.' : zor() ? 'Zor modda yalnızca üçleme kalp verir: saksıya aynı türden üç kafa düşür.' : 'Dolan her saksı bir kalp verir. Canın azaldıysa en yakın saksıyı bitir.'; $('hud').hidden = true;
  const r = settle(G.run, tal('kum') ? 0.75 : 1), mm = Math.floor(G.t / 60), ss = String(Math.floor(G.t % 60)).padStart(2, '0');
  $('estats').innerHTML = [['Süre', `${mm}:${ss}`], ['Dünya', wNo], ['Kopan kafa', G.hs], ['Dolan saksı', G.run.plots], ...(G.daily ? [['Puan', pts]] : [])].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  const bar = (t, k, s) => `<div class="goal"><span>${t}</span><em>${s}</em><div><i style="width:${Math.round(Math.min(1, k) * 100)}%"></i></div></div>`;
  $('gain').innerHTML = `<p class="cur">+${r.gain + r.pay} ${ico('tohum')} <small>toplam ${meta.cur}</small></p>` + (G.daily ? `<p class="q">${ico('gun')} ${was && was >= pts ? `Bugünkü en iyin ${was} puan` : 'Bugünkü en iyi puanın!'}</p>` : '') + r.fresh.slice(0, 4).map((q) => { const w = reward(q); return `<p class="q">${ico(w.icon)} ${w.text} (${q.name})</p>`; }).join('') + (r.fresh.length > 4 ? `<p class="q">ve ${r.fresh.length - 4} görev daha, Sera'da</p>` : '') + (r.near ? bar(`${r.near.q.text}: <b>${reward(r.near.q).text}</b>`, r.near.k, `${r.near.n}/${r.near.q.goal}`) : '') + (r.next ? bar(`${r.next.name}: ${r.next.text}`, meta.cur / r.next.cost, meta.cur >= r.next.cost ? 'Alabilirsin' : `${r.next.cost - meta.cur} ${ico('tohum')} kaldı`) : '');
  G.run = newRun(); G.run.dark = meta.dark; G.run.zor = !!meta.zor; $('end').hidden = false; mix.playing = win; document.exitPointerLock?.();
}
// Sera: kalıcı ilerleme ekranı
let tab = 'gorev';
function sera(t = tab) {
  tab = t; $('scur').innerHTML = `${meta.cur} ${ico('tohum')}`; const nq = QUESTS.filter((q) => meta.done[q.id]).length, nr = Object.keys(meta.rares).length, cap = meta.owned.yuva ? 2 : 1;
  $('tabs').innerHTML = [['gorev', `Görevler ${nq}/${QUESTS.length}`], ['kafa', `Kafalar ${nr}/${Object.keys(RARES).length}`], ['tilsim', 'Tılsımlar'], ['dukkan', 'Dükkân']].map(([k, n]) => `<button data-t="${k}" class="${k === t ? 'on' : ''}">${n}</button>`).join(''); $('tabs').querySelectorAll('button').forEach((b) => (b.onclick = () => { S.card(); sera(b.dataset.t); }));
  for (const [id, k] of [['shop', 'dukkan'], ['qbox', 'gorev'], ['shelf', 'kafa'], ['tals', 'tilsim']]) $(id).hidden = k !== t;
  $('shop').innerHTML = SHOP.map((x) => `<button data-b="${x.id}" class="it ${own(x.id) ? 'own' : meta.cur >= x.cost ? 'can' : ''}" ${own(x.id) || meta.cur < x.cost ? 'disabled' : ''}><span>${art(x.icon)}</span><b>${x.name}</b><small>${x.text}</small><em>${own(x.id) ? (meta.owned[x.id] ? 'Alındı' : 'Açık') : x.cost + ' ' + ico('tohum')}</em></button>`).join('');
  $('quests').innerHTML = [...QUESTS].sort((a, b) => !!meta.done[a.id] - !!meta.done[b.id]).map((q) => { const w = reward(q), ok = meta.done[q.id]; return `<li class="${ok ? 'ok' : ''}">${ico(w.icon)}<b>${q.name}</b><span>${q.text}</span><em>${ok ? ico('tik') + ' ' : ''}${w.text}</em></li>`; }).join('');
  $('shelf').innerHTML = Object.entries(RARES).map(([k, r]) => { const n = meta.rares[k]; return `<div class="hd ${n ? '' : 'no'}"><img src="${heads[k]}" alt=""><b>${n ? r.name : 'Bulunmadı'}</b><small>${r.where}</small><em>${n ? 'x' + n : ''}</em></div>`; }).join('');
  $('tals').innerHTML = TALIS.map((x) => { const q = QUESTS.find((y) => y.un === 'tilsim:' + x.id), ok = meta.done[q.id], on = meta.tal.includes(x.id); return `<button data-k="${x.id}" class="it ${ok ? 'can' : ''} ${on ? 'on' : ''}" ${ok ? '' : 'disabled'}><span>${ico(ok ? x.icon : 'kilit')}</span><b>${x.name}</b><small>${x.text}</small><small class="bad">${x.cost}</small><em>${on ? 'Takılı' : ok ? 'Tak' : q.text}</em></button>`; }).join('');
  $('tals').querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => { const k = b.dataset.k; meta.tal = meta.tal.includes(k) ? meta.tal.filter((x) => x !== k) : [...meta.tal, k].slice(-cap); saveMeta(); S.loaded(); sera(); }));
  $('shop').querySelectorAll('[data-b]').forEach((b) => (b.onclick = () => { const x = SHOP.find((s) => s.id === b.dataset.b); if (own(x.id) || meta.cur < x.cost) return; meta.cur -= x.cost; meta.owned[x.id] = 1; saveMeta(); S.level(); sera(); menu(); }));
}
function menu() {
  const has = (k) => k === 'pistol' || k === 'flame' || own(k) || unlocked('silah:' + k); if (!has(meta.weapon)) meta.weapon = 'pistol';
  $('wsel').innerHTML = ['pistol', 'flame', 'smg', 'rail', 'melon', 'cannon', 'scythe', 'bow', 'hose'].map((k) => { const ok = has(k); return `<button data-w="${k}" class="${meta.weapon === k ? 'on' : ''}" ${ok ? '' : 'disabled'} title="${ok ? WEAPONS[k].text : QUESTS.find((q) => q.un === 'silah:' + k)?.text || 'Sera dükkânında'}">${art(k)}<span>${ok ? '' : ico('kilit')}${WEAPONS[k].name.toLocaleLowerCase('tr').replace(/(^|\s)\S/g, (c) => c.toLocaleUpperCase('tr'))}</span></button>`; }).join('');
  $('wsel').querySelectorAll('button').forEach((b) => (b.onclick = () => { meta.weapon = b.dataset.w; saveMeta(); menu(); }));
  const kh = (k) => k === 'bahce' || unlocked('kisi:' + k); if (!kh(meta.who)) meta.who = 'bahce';
  $('ksel').innerHTML = Object.entries(KISI).map(([k, x]) => `<button data-k="${k}" class="${meta.who === k ? 'on' : ''}" ${kh(k) ? '' : 'disabled'} title="${kh(k) ? x.text : QUESTS.find((q) => q.un === 'kisi:' + k).text}">${kh(k) ? '' : ico('kilit')} ${x.name}</button>`).join(''); $('ktext').textContent = KISI[meta.who].text;
  $('ksel').querySelectorAll('button').forEach((b) => (b.onclick = () => { meta.who = b.dataset.k; saveMeta(); S.card(); menu(); }));
  $('qsel').innerHTML = $('qsel2').innerHTML = [[-1, 'Otomatik'], ...QUALITY.map((q, i) => [i, q.name])].map(([i, n]) => `<button data-q="${i}" class="${qual === i ? 'on' : ''}">${n}</button>`).join(''); document.querySelectorAll('[data-q]').forEach((b) => (b.onclick = () => { setQuality(+b.dataset.q, true); menu(); }));
  const DS = [[-1, 0, 'Rahat', '5 kalp, daha az düşman'], [0, 0, 'Normal', '4 kalp'], [0, 1, 'Zor', '3 kalp, daha kalabalık sürü, dayanıklı bekçiler. Yalnız üçleme kalp verir. Yarım kat fazla çekirdek'], ...Array.from({ length: meta.maxDark }, (_, i) => [i + 1, 0, 'Karanlık ' + (i + 1), 'Zor kuralları, üstüne daha da serti'])], dOn = (x) => meta.dark === x[0] && !!meta.zor === !!x[1];
  $('dsel').innerHTML = DS.map((x, i) => `<button data-d="${i}" class="${dOn(x) ? 'on' : ''}" title="${x[3]}">${x[2]}</button>`).join(''); $('dtext').textContent = DS.find(dOn)?.[3] || '';
  $('dsel').querySelectorAll('button').forEach((b) => (b.onclick = () => { [meta.dark, meta.zor] = DS[+b.dataset.d]; saveMeta(); S.card(); menu(); })); $('seracur').innerHTML = `${meta.cur} ${ico('tohum')}`; const td = meta.days[dayKey()]; $('daycur').textContent = td ? td.best + ' puan' : 'Yeni';
}
function toTitle() { G.daily = null; $('hud').classList.remove('alan'); for (const s of ['end', 'paused', 'pick', 'pazar', 'hud', 'sera', 'day']) $(s).hidden = true; $('title').hidden = false; mix.playing = false; reset(); world.clear(); G.mode = 'title'; planet.paint(V(-0.1, 0.5, 0.85).normalize(), 60, 1, 34); menu(); $('best').textContent = store.get('best', 0) ? `Kafa rekoru: ${store.get('best', 0)}` : ''; }
function startRange() {
  initAudio(); G.daily = null; G.first = BIOMES[0]; reset(); for (const s of ['title', 'end', 'paused', 'pick', 'pazar', 'sera', 'day']) $(s).hidden = true; $('hud').hidden = false; $('hud').classList.add('alan'); G.mode = 'play'; mix.playing = true; world.build(1, G.biome); world.tidy(); planet.paint(p.dir, 40, 1);
  G.range = new Range(G, { refill: () => { G.ammo = G.slots.map((s) => magOf(eff(s))); G.rel = 0; }, swap: () => { G.rel = G.cd = 0; G.thrown = null; G.hitT = 0; feel.swap = 1; S.loaded(); }, locked: (k) => k !== 'pistol' && k !== 'shotgun' && k !== 'flame' && !own(k) && !unlocked('silah:' + k) }); G.toast('Atış alanı', 'Silahını seç, istediğin kadar dene'); lock();
}
const how = (then) => { $('how').hidden = false; $('howX').textContent = then ? 'Başla' : 'Anladım'; $('howX').onclick = () => { store.set('how', 1); $('how').hidden = true; then?.(); }; };
$('play').onclick = () => (store.get('how', 0) ? start() : how(() => start())); $('dayBtn').onclick = daily; $('dayX').onclick = () => { $('day').hidden = true; }; $('dayGo').onclick = () => (store.get('how', 0) ? start(dayPlan()) : how(() => start(dayPlan()))); $('howB').onclick = $('howP').onclick = () => how();
document.querySelectorAll('[data-i]').forEach((el) => { el.outerHTML = ico(el.dataset.i, el.className); }); $('cont').onclick = resume; $('again').onclick = () => G.range ? startRange() : start(G.daily && dayPlan(G.daily.key)); $('rr').onclick = reroll; $('prr').onclick = shopRoll; $('pgo').onclick = leaveShop; $('pbk').onclick = backShop; $('rangeB').onclick = startRange; $('home').onclick = $('home2').onclick = toTitle;
$('seraB').onclick = $('seraE').onclick = () => { sera(); $('sera').hidden = false; }; $('seraX').onclick = () => { $('sera').hidden = true; };
$('go').onclick = () => { if (G.mode === 'win' && !G.daily) { $('end').hidden = true; $('hud').hidden = false; G.mode = 'play'; lock(); dropShop(chooseWorld); } else start(G.daily && dayPlan(G.daily.key)); };
for (const [id, k, f] of [['sens', 'sens', () => {}], ['vol', 'vol', setVolume]]) { $(id).value = opt[k]; $(id).oninput = (e) => { opt[k] = +e.target.value; store.set(k, opt[k]); f(opt[k]); }; }

/* ---------- Oyuncu ---------- */
let dashId = 0;
function dash() {
  if (p.dashes <= 0 || p.dash > 0) return; if (G.stats.quick) { G.ammo[G.w] = Math.min(magOf(), G.ammo[G.w] + Math.ceil(magOf() * (G.stats.quick > 1 ? 1 : 0.5))); G.rel = 0; } p.dashes--; p.dash = 0.17; p.dashOn = true; dashId++; basis(); wish(); if (mv.lengthSq() < 0.1) mv.copy(p.fwd); p.dashV.copy(mv).normalize().multiplyScalar(27); feel.fov += 9; S.dash();
}
function wish() { if (touch) { mv.set(0, 0, 0).addScaledVector(p.fwd, touch.pad.y).addScaledVector(rgt, touch.pad.x); return touch.pad.x; } const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), s = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0); mv.set(0, 0, 0).addScaledVector(p.fwd, f).addScaledVector(rgt, s); if (mv.lengthSq() > 1) mv.normalize(); return s; }
function player(dt) {
  basis(); const side = wish(), lit = planet.bloomAt(p.dir) > 0.5, sp = 8.2 * G.stats.move * (lit ? 1.15 : 1) * (1 - 0.35 * (feel.ads || 0));
  mv.multiplyScalar(sp); const acc = p.ground ? (G.biome.ice ? 2.4 : 13) : 4.5; p.v.lerp(mv, 1 - Math.exp(-acc * dt));
  if (p.dash > 0) { p.dash -= dt; tangent(p.dashV, p.dir).setLength(27); p.v.copy(p.dashV).multiplyScalar(p.dash > 0 ? 1 : 0.4); if (Math.random() < dt * 60) fx.burst(tmp.copy(G.center), { n: 2, color: PETALS, speed: 2, size: 0.1, petal: true, life: 1 }); }
  if (p.dash > 0 && G.stats.harvest) for (const e of [...en.list]) if (alive(e) && !e.boss && e.dashId !== dashId && e.bw.distanceTo(G.center) < 2.1 + e.sc * 0.3) { e.dashId = dashId; if (e.hat <= 0 || G.stats.harvest > 1) { e.hat = Math.min(e.hat, 1); en.hitHead(e, tmp.copy(p.dashV).normalize().clone(), { pow: 0.9 }); } }
  if (p.dash <= 0 && p.dashOn) { p.dashOn = false; if (G.stats.ghost) p.inv = Math.max(p.inv, G.stats.ghost * 0.6); if (G.stats.comet) G.boom(G.center.clone(), 4.2, 75, { heads: true }); }
  if (p.dashes < G.stats.dashes) { p.dashCd += dt; if (p.dashCd > 1.9) { p.dashCd = 0; p.dashes++; } }
  const r = planet.R; p.dir.multiplyScalar(r).addScaledVector(p.v, dt).normalize();
  for (const c of planet.colliders) { const d = p.dir.dot(c.dir); if (d < 0.99) continue; const a = Math.acos(clamp(d, -1, 1)) * r, m = c.r + 0.45; if (a < m && a > 1e-4 && p.h < 2.6) { tangent(tmp.copy(p.dir).sub(c.dir), c.dir).normalize(); p.dir.addScaledVector(tmp, (m - a) / r).normalize(); } }
  tangent(p.fwd, p.dir).normalize(); tangent(p.v, p.dir);
  p.jumpBuf -= dt; p.coyote = p.ground ? 0.1 : p.coyote - dt;
  if (p.jumpBuf > 0 && p.coyote > 0) { p.vh = 9 * G.stats.jump; p.ground = false; p.jumpBuf = p.coyote = 0; S.jump(); }
  else if (p.jumpBuf > 0 && p.air > 0 && !p.ground) { p.air--; p.vh = 9 * G.stats.jump; p.jumpBuf = 0; p.slam = false; S.jump(); fx.burst(G.center, { n: 10, color: PETALS, speed: 4, petal: true, life: 1 }); }
  if (!p.ground) {
    p.vh -= (p.vh > 0 && keys.Space ? 15 : 21) * (G.biome.grav < 1 ? 0.6 : 1) * dt; p.h += p.vh * dt;
    if (p.vh < -1.5 && !p.slam) for (const e of en.list) {
      if (!e.head || ['dead', 'launched', 'rise'].includes(e.st)) continue;
      const ha = Math.acos(clamp(p.dir.dot(e.dir), -1, 1)) * r, top = e.h + (e.D.y + e.D.r * 0.5) * e.sc;
      if (ha < 0.5 + 0.55 * e.sc && p.h < top + 0.35 && p.h > top - 1) { p.h = top + 0.4; p.vh = 11.5 * Math.sqrt(G.stats.jump); p.inv = Math.max(p.inv, 0.35); S.stomp(); G.shake(0.25); feel.dipv -= 3; G.say('ZIPLA!', 'gold', e.hw); G.stomping = true; en.hitHead(e, tmp.copy(p.fwd).multiplyScalar(0.5).addScaledVector(p.dir, 0.4).clone(), { stomp: true, pow: 0.7 }); G.stomping = false; G.run.stomps++; world.event('stomp'); p.dashes = G.stats.dashes; break; }
    }
    if (p.h <= 0) { if (p.slam) { p.slam = false; const l = G.stats.slam; p.h = 0; p.inv = Math.max(p.inv, 0.3); G.center.copy(p.dir).multiplyScalar(planet.surf(p.dir) + 0.8); G.boom(G.center.clone(), [3.2, 5.5, 8.5][l], [35, 100, 170][l], { heads: l > 0 }); feel.dipv -= 7; } if (p.vh < -5) { S.land(); feel.dipv += p.vh * 0.28; } p.h = 0; p.vh = 0; p.ground = true; }
  }
  const wet = p.ground && !planet.ice && planet.wet(p.dir); gfx.s.uWade.value = damp(gfx.s.uWade.value, wet ? clamp(p.v.length() / 7, 0.15, 1) : 0, 6, dt);
  if (wet && p.v.length() > 2 && Math.random() < dt * 14) { S.splash(); fx.burst(tmp.copy(p.dir).multiplyScalar(planet.surf(p.dir) + 0.5), { n: 3, color: G.biome.lava ? ['#ff7a2c', '#ffd24a'] : ['#dff8ff', '#9fe4ff'], speed: 3, size: 0.05, life: 0.4, dir: p.dir, glow: G.biome.lava ? 2 : 1 }); }
  if (G.biome.lava) { p.burn = wet ? (p.burn || 0) + dt : 0; if (p.burn > 0.7) { p.burn = 0; G.hurt(tmp.copy(G.center).addScaledVector(p.fwd, 1).clone(), 'lav'); G.say('LAV!', 'gold', G.center.clone().addScaledVector(p.fwd, 3)); } }
  if (G.stats.trail && p.ground && p.v.length() > 3) { p.tr = (p.tr || 0) - dt; if (p.tr <= 0) { p.tr = 0.24; planet.paint(p.dir, G.stats.trail > 1 ? 4 : 2.2, 1); } }
  if (p.ground) { p.air = G.stats.jumps; p.blast = 1; p.gain = 2; }
  p.inv -= dt;
  const v = p.v.length(); if (p.ground) { feel.bob += v * dt * 1.15; }
  feel.roll = damp(feel.roll, -side * 0.018, 8, dt); feel.v = v;
  G.center.copy(p.dir).multiplyScalar(planet.surf(p.dir) + p.h + 1.0);
}

/* ---------- Güncelleme ---------- */
function director(dt) {
  if (G.nova || G.kingEnd > 0 || G.shopOn) return; if (G.range) return G.range.step(dt); G.stageT += dt; const s = G.stage, T = G.stageT, kral = s % 4 === 3;
  if (!G.night && T > night()) { G.night = true; difficulty(); S.king(); G.shake(0.6); G.say('GECE ÇÖKTÜ', 'big'); G.toast('Sürü azdı', 'Saksıları bitir ve gezegeni patlat'); }
  else if (G.night && Math.floor((T - night()) / 20) + 1 > G.nightN) { difficulty(); S.king(); G.toast('Gece koyulaşıyor', 'Sürü daha hızlı ve daha sert'); }
  if (G.kingIn > 0) { G.kingIn -= dt; if (G.kingIn <= 0) { G.spawnBoss = true; const k = G.spawnNear(G.bossType, 20, 24); G.spawnBoss = false; if (k) { G.king = k; S.king(); G.shake(0.7); G.say(BOSS[k.type], 'big up'); } else G.kingIn = 0.5; } }
  if (G.ready) return; // gezegen hazırken nefes payı
  const d = darkN(), warm = s ? clamp(0.6 + T / 75, 0.6, 1) : clamp(0.5 + T / 90, 0.5, 1), hot = Math.min(130, 18 + s * 13 + T * 0.18), cap = mixD([Math.min(24, 9 + T * 0.06), 16 + T * 0.1, 27 + T * 0.15, 32 + T * 0.12][s] ?? hot, hot * (s ? warm : 1)) * (rule('kalabalik') ? 1.33 : 1) * (1 + Math.min(s, 6) * 0.08) * (zor() ? 1.15 : 1) + d * 6;
  G.spawnT -= dt; if (G.spawnT > 0 || en.list.reduce((n, e) => n + (e.st !== 'dead'), 0) >= cap) return;
  const fast = 1.05 + s * 0.45 + T * 0.01, rate = (mixD([0.6 + T * 0.003, 0.95 + T * 0.005, 1.45 + T * 0.008, 1.6 + T * 0.007][s] ?? fast, fast * warm) + d * 0.2) * (rule('kalabalik') ? 1.33 : 1) * (1 + Math.min(s, 6) * 0.08) * (G.king ? (s ? 0.55 : 0.35) : 1) * (G.night ? 1.4 + G.nightN * 0.15 : 1);
  G.spawnT = rand(0.6, 1.4) / rate; G.spawnNear(); if (Math.random() < mixD([0.04, 0.1][s] ?? 0.13 + s * 0.03, (0.13 + s * 0.03) * warm)) for (let i = 0; i < 2 + s * 0.6; i++) G.spawnNear();
}
G.mixD = mixD;
const aliveNear = (G.near = (pos, r) => closest(pos, r, 1)[0] || null);
function helpers(dt) {
  while (bees.length < G.stats.bees) bees.push({ pos: G.center.clone().addScaledVector(p.dir, 2), v: V(), cd: rand(1), i: bees.length });
  for (const b of bees) { b.cd -= dt; const e = b.cd <= 0 ? aliveNear(G.center, 15) : null, a = G.t * 2 + b.i * 1.57; const T = e ? e.bw : tmp.copy(G.center).addScaledVector(p.dir, 1.5 + Math.sin(a * 2) * 0.2).addScaledVector(p.fwd, 3.6 + Math.cos(a) * 0.4).addScaledVector(rgt, (Math.sin(a) < 0 ? -1 : 1) * (2.3 + Math.abs(Math.sin(a)) * 0.9)); const d = V().copy(T).sub(b.pos), L = d.length(); b.v.lerp(d.multiplyScalar((e ? 17 : Math.min(12, L * 5)) / (L || 1)), 1 - Math.exp(-7 * dt)); b.pos.addScaledVector(b.v, dt); if (e && L < 0.9) { b.cd = 0.9; fx.burst(b.pos, { n: 6, color: '#ffd23f', speed: 5, size: 0.06 }); const ari = G.who === 'ari'; if (en.hitBody(e, (ari ? 34 : 20) * G.stats.dmg, d.normalize().clone(), 3, ari) && ari && G.t > G.beeT) { const f = lastFly(), q = f && f.type !== 'bomba' && world.nearestPlot(tmp.copy(f.pos).normalize()); if (q && world.arc(q.dir, tmp) < 50) { G.beeT = G.t + 6.5; en.homeTo(f, q); } } } }
  for (const b of bombs) { b.t += dt; if (b.suck > 0) { b.suck -= dt; for (const e of en.list) if (alive(e) && !e.boss && e.bw.distanceTo(b.pos) < 9) e.kv.addScaledVector(tangent(tmp.copy(b.pos).sub(e.bw), e.dir).normalize(), 75 * dt); if (Math.random() < dt * 60) { const q = b.pos.clone().addScaledVector(randDir(V()), 5); fx.burst(q, { n: 2, color: ['#b48aff', '#ffd27a'], speed: 9, size: 0.06, spread: 0.1, dir: tmp.copy(b.pos).sub(q).normalize().clone(), life: 0.5, glow: 3 }); } if (b.suck > 0) continue; } tmp.copy(b.pos).normalize(); b.vel.addScaledVector(tmp, -14 * dt); b.pos.addScaledVector(b.vel, dt); const hit = b.pos.length() < planet.surf(tmp.copy(b.pos).normalize()) + 0.25 || en.list.some((e) => alive(e) && (e.bw.distanceTo(b.pos) < 0.5 + e.sc * 0.5 || e.hw.distanceTo(b.pos) < 0.3 + e.sc * 0.5)); if (hit && b.vortex) { b.vortex = 0; b.suck = 0.65; b.vel.set(0, 0, 0); b.pos.addScaledVector(tmp, 0.4); S.vac(); continue; } if (hit || b.t > 4) { b.dead = true; shooting = true; G.shotN = 0; G.fireId = 'melon'; G.boom(b.pos.clone(), (b.mini ? 3 : 4.6) * (b.rad || 1), b.dmg, { heads: true, quiet: !!b.mini, burn: b.burn }); if (b.chain && G.shotN >= b.chain) { const i = G.slots.indexOf('melon'); if (i >= 0) G.ammo[i] = Math.min(magOf(eff('melon')), G.ammo[i] + 1); } if (b.rocket && G.center.distanceTo(b.pos) < 5.5) { p.vh = 13; p.h = Math.max(p.h, 0.05); p.ground = false; p.slam = false; p.dashes = G.stats.dashes; } if (b.cluster) for (let i = 0; i < 3 && bombs.length < 8; i++) { const u = b.pos.clone().normalize(); bombs.push({ pos: b.pos.clone().addScaledVector(u, 0.6), vel: tangent(randDir(V()), u).setLength(6).addScaledVector(u, 7), t: 0, dmg: b.dmg * 0.6, mini: 1, rad: b.rad, burn: b.burn }); } shooting = false; } }
  for (let i = bombs.length - 1; i >= 0; i--) if (bombs[i].dead) bombs.splice(i, 1);
  for (const t of turrets) { t.t -= dt; t.cd -= dt; t.g = Math.min(1, t.g + dt * 3); if (t.cd <= 0) { t.cd = G.stats.queen ? 0.27 : 0.55; const o = V().copy(t.dir).multiplyScalar(planet.surf(t.dir) + 1.3), e = aliveNear(o, 14); if (e) { t.yaw.copy(e.bw).sub(o); tangent(t.yaw, t.dir).normalize(); fx.tracer(o, e.bw, 0.03); fx.flash(o, 0.35, '#ffe27a', 0.06); en.hitBody(e, 16, e.bw.clone().sub(o).normalize(), 1.5); } } }
  for (let i = turrets.length - 1; i >= 0; i--) if (turrets[i].t <= 0) turrets.splice(i, 1);
  const R = 4.5 * G.stats.magnet;
  for (let i = gems.length - 1; i >= 0; i--) { const g = gems[i]; g.t += dt; tmp.copy(G.center).sub(g.pos); const L = tmp.length(); if (g.t > 0.45 && (L < R || g.on || g.t > 6)) { g.on = true; g.v.lerp(tmp.multiplyScalar((13 + g.t * 3) / (L || 1)), 1 - Math.exp(-9 * dt)); } else { const u = V().copy(g.pos).normalize(); g.v.addScaledVector(u, -12 * dt); if (g.pos.length() < planet.surf(u) + 0.35) { g.pos.setLength(planet.surf(u) + 0.36); g.v.multiplyScalar(0); } } g.pos.addScaledVector(g.v, dt); if (L < 0.9 && g.on) { gems.splice(i, 1); G.xp++; S.gem(G.xp); } }
  const need = needXp(); if (G.xp >= need) { G.xp -= need; G.lvl++; G.wl++; G.pend.push('level'); }
  for (const k of G.slots) if (!G.graft[k] && (G.run.by[k] || 0) >= GRAFT_N && !G.pend.includes('asi:' + k)) G.pend.push('asi:' + k);
  if (G.pend.length && !G.nova && G.mode === 'play' && p.dash <= 0 && time.slow === 1) { const k = G.pend.shift(); k === 'weapon' ? chooseWeapon() : k.startsWith('asi:') ? G.graft[k.slice(4)] || chooseGraft(k.slice(4)) : levelUp(k); }
}
function update(dt) {
  G.t += dt; if (G.mode === 'play') player(dt); if (G.nova) novaStep(dt); director(dt); en.update(dt); burning(dt); world.update(dt); if (G.mode === 'play') helpers(dt); fx.update(dt);
  if (G.kingEnd > 0 && G.mode === 'play') { G.kingEnd -= dt / time.slow; if (G.kingEnd <= 0) { G.ready = true; nova(); } }
  G.comboT -= dt; if (G.comboT <= 0) G.combo = 0;
  if (G.mode !== 'play') return;
  G.cd = Math.max(G.cd - dt, -dt); G.pipe -= dt; G.rush -= dt; { const w = W(); G.heat = clamp(G.heat + (w.heat && mouseL && G.rel <= 0 ? dt / 1.6 : -dt * 1.5)); if (w.charge) { const was = G.chT; G.chT = feel.ads > 0.9 && G.cd <= 0 && G.rel <= 0 ? G.chT + dt : 0; if (was < w.charge && G.chT >= w.charge) { S.loaded(); pulse($('cross'), 'kick'); } } }
  if (G.rel > 0) { G.rel -= dt; if (G.rel <= 0) { G.ammo[G.w] = magOf(); G.fresh = true; S.loaded(); } }
  if (G.hitT > 0 && (G.hitT -= dt) <= 0 && W().melee) reapHit(W()); flyScythe(dt);
  if (mouseR && W().melee) hurl(); if (mouseR && W().head) suck(dt); for (let n = 0; n < 4 && (mouseL || tap) && G.cd <= 0 && (G.rel <= 0 || G.ammo[G.w] > 0 || (W().head && G.held.length)); n++) { tap = false; const c = G.cd; fire(); if (G.cd > 0) G.cd += c; else if (G.cd === c) break; }
}
const bx = V(), by = V(), bz = V(), mat = new THREE.Matrix4(), qa = new THREE.Quaternion(), eul = new THREE.Euler(), swQ = new THREE.Quaternion();
// Anahtar pozlar: [an, öne yatma, dönme, yana yatma, x, y, z]. 1: sağdan sola biçme, 0: tepeden indirme
const SW = [
  [[0, 0, 0, 0, 0, 0, 0], [0.16, 0.26, -0.32, -0.24, 0.02, 0.07, 0.04], [0.36, -1.12, 0.26, 0.06, -0.24, 0.13, -0.18], [0.52, -1.34, 0.3, 0.08, -0.26, 0.07, -0.16], [1, 0, 0, 0, 0, 0, 0]],
  [[0, 0, 0, 0, 0, 0, 0], [0.16, -0.72, -0.95, -0.2, 0.08, 0.05, 0.02], [0.36, -1.18, 0.8, 0.05, -0.2, 0.05, -0.14], [0.52, -1.14, 1.12, 0.1, -0.24, 0.04, -0.1], [1, 0, 0, 0, 0, 0, 0]]];
const EZ = [(x) => 1 - (1 - x) ** 2, (x) => x ** 1.7, (x) => 1 - (1 - x) ** 2, (x) => x * x * (3 - 2 * x)], gB = { p: V(), r: new THREE.Euler() }, tb = V();
function scythePose(dt, g) {
  gB.p.copy(gun.position); gB.r.copy(gun.rotation); const K = SW[feel.swS || 0], D = feel.swD || 0.5, t0 = feel.swT ?? 9, t1 = (feel.swT = t0 + dt * (time.freeze > 0 ? 0.12 : 1)); g.g.visible = !G.thrown;
  const pose = (k) => {
    const q = [0, 0, 0, 0, 0, 0]; if (k < 1) { let i = 0; while (i < 3 && k > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], e = EZ[i]((k - a[0]) / (b[0] - a[0])); for (let n = 0; n < 6; n++) q[n] = lerp(a[n + 1], b[n + 1], e); }
    gun.rotation.set(gB.r.x + q[0], gB.r.y + q[1], gB.r.z + q[2], 'YXZ'); gun.position.set(gB.p.x + q[3], gB.p.y + q[4], gB.p.z + q[5]);
    g.hand.rotation.set(0, 2.9 * smooth(0, 1.05, -q[0]), 0); // öne yatınca kol sapın altına döner
  };
  const k0 = t0 / D, k1 = t1 / D; if (k0 < 0.62) for (let i = 1; i <= 5; i++) { const k = lerp(k0, k1, i / 5); if (k < 0.16 || k > 0.56) continue; pose(k); g.g.updateWorldMatrix(true, false); trailP.push({ k, a: tb.set(-0.08, 0.655, -0.08).applyMatrix4(g.g.matrixWorld).clone(), b: tb.set(-0.4, 0.53, -0.455).applyMatrix4(g.g.matrixWorld).clone() }); }
  pose(k1); while (trailP.length > TN || (trailP.length && (trailP[0].k < k1 - 0.2 || k1 > 0.85))) trailP.shift();
  trail.visible = trailP.length > 2 && !G.thrown; if (trail.visible) { const P = trail.geometry.attributes.position, C = trail.geometry.attributes.color, n = trailP.length, fade = 1 - smooth(0.5, 0.8, k1); for (let i = 0; i < n; i++) { const s = trailP[i], a = (i / (n - 1)) ** 1.6 * 0.5 * fade; P.setXYZ(i * 2, s.a.x, s.a.y, s.a.z); P.setXYZ(i * 2 + 1, s.b.x, s.b.y, s.b.z); C.setXYZW(i * 2, 1, 0.93, 0.8, a * 0.15); C.setXYZW(i * 2 + 1, 1, 0.95, 0.85, a); } P.needsUpdate = C.needsUpdate = true; trail.geometry.setDrawRange(0, (n - 1) * 6); }
}
// Sağ tık nişan: yakınlaşma açısı. Uzunmenzil'de dürbün açılır
const SIGHT = { shotgun: 0.06, smg: 0.06, melon: 0.1, hose: 0.085, flame: 0.12 }, ZOOM = { pistol: 56, shotgun: 62, smg: 52, rail: 24, melon: 58, bow: 38, hose: 62, flame: 66 };
function camera(dt) {
  const spr = (x, v, k, c) => { const a = -feel[x] * k - feel[v] * c; feel[v] += a * dt; feel[x] += feel[v] * dt; };
  spr('kick', 'kv', 190, 21); spr('gz', 'gzv', 260, 22); spr('gr', 'grv', 230, 20); spr('dip', 'dipv', 150, 17);
  feel.trauma = Math.max(0, feel.trauma - dt * 1.9); feel.hurt = Math.max(0, feel.hurt - dt * 1.8); feel.punch = Math.max(0, feel.punch - dt * 6); feel.swap = Math.max(0, feel.swap - dt * 5); feel.pump = Math.max(0, feel.pump - dt * 1.5); feel.flashT -= dt;
  feel.swx = damp(feel.swx, 0, 9, dt); feel.swy = damp(feel.swy, 0, 9, dt);
  const T = uniforms.uTime.value, sh = feel.trauma ** 2, title = G.mode === 'title';
  if (title) { const a = T * 0.05; const k = planet.R / 40; cam.position.set(Math.sin(a) * 78 * k, 36 * k, Math.cos(a) * 78 * k); cam.up.set(0, 1, 0); cam.lookAt(0, 6 * k, 0); cam.translateX(-26 * k); cam.fov = 50; cam.updateProjectionMatrix(); G.viewUp = V(0, 1, 0); return; }
  basis(); const bobY = p.ground ? Math.sin(feel.bob * 1.9) * 0.035 * Math.min(1, (feel.v || 0) / 6) : 0;
  cam.position.copy(p.dir).multiplyScalar(planet.surf(p.dir) + p.h + 1.95 + bobY + feel.dip * 0.35 - (G.mode === 'dying' || G.mode === 'over' ? 1.2 : 0));
  const pit = clamp(p.pitch + feel.kick, -1.54, 1.54); bz.copy(p.fwd).multiplyScalar(-Math.cos(pit)).addScaledVector(p.dir, -Math.sin(pit)); bx.crossVectors(p.fwd, p.dir).normalize(); by.crossVectors(bz, bx);
  cam.quaternion.setFromRotationMatrix(mat.makeBasis(bx, by, bz)).multiply(qa.setFromEuler(eul.set(sh * 0.05 * Math.sin(T * 61), sh * 0.05 * Math.sin(T * 53 + 2), feel.roll + sh * 0.07 * Math.sin(T * 47 + 4) + (G.mode === 'dying' || G.mode === 'over' ? 0.3 : 0))));
  feel.fov = damp(feel.fov, FOV + (feel.v > 9 ? 3 : 0), 11, dt); const zid = G.slots?.[G.w], z = ZOOM[zid], want = z && mouseR && G.mode === 'play' && G.rel <= 0 && p.dash <= 0 && feel.swap < 0.3 && !G.nova ? 1 : 0; feel.ads = damp(feel.ads || 0, want, want ? 15 : 19, dt); if (feel.ads < 0.004) feel.ads = 0; const A = feel.ads, sc = zid === 'rail' ? smooth(0.55, 0.9, A) : 0; if (z) feel.zf = z; cam.fov = lerp(feel.fov, (feel.zf || 82) * (FOV / 82), A) - feel.punch * 2.2 * (1 - A * 0.6); cam.updateProjectionMatrix(); $('cross').classList.toggle('ads', A > 0.5); $('scope').style.opacity = sc;
  { const on = shopUp(); menuK = clamp(menuK + (on ? dt : -dt) * 2.6); if (menuK > 0 && booth.st) { const k = menuK * menuK * (3 - 2 * menuK); cam.fov = lerp(cam.fov, 50, k); booth.view(cam.aspect, 50, sP, sQ); cam.position.lerp(sP, k); cam.quaternion.slerp(sQ, k); cam.updateProjectionMatrix(); } else if (!booth.st) menuK = 0; G.camP = menuK > 0.5 ? cam.position : null; }
  // Silah
  const rel = G.rel > 0 ? Math.sin(clamp(1 - G.rel / (W().reload / G.stats.reload)) * Math.PI) : 0, bb = (feel.v || 0) / 9;
  const gid = G.slots[G.w], g = guns[gid], br = Math.sin(T * 1.6) * 0.0012, H = g.hip; for (const k in guns) guns[k].g.visible = k === gid;
  const S1 = 1 - A * 0.75, HX = lerp(H[0], -g.mz[0], A), HY = lerp(H[1], -g.mz[1] - (SIGHT[zid] || 0.05), A), HZ = H[2] + A * 0.06; gun.rotation.order = 'XYZ';
  gun.position.set(HX + feel.swx * 0.45 * S1 + Math.cos(feel.bob * 0.95) * 0.007 * bb * S1, HY + feel.swy * 0.45 * S1 - Math.abs(Math.sin(feel.bob * 0.95)) * 0.009 * bb * S1 - feel.swap * 0.2 - rel * 0.09 - clamp(p.vh, -8, 8) * 0.0018 * S1 + br * S1, HZ + feel.gz * 0.2 + rel * 0.03);
  gun.rotation.set(feel.gr * 0.3 * (1 - A * 0.6) - feel.swap * 0.8 + rel * 0.55 + feel.swy * 0.8, feel.swx * 1.1 * S1 + 0.045 * (1 - A), feel.swx * 0.9 * S1 + rel * 0.5 - 0.02 * (1 - A));
  if (gid === 'scythe') scythePose(dt, g); else trail.visible = false;
  guns.bow.bolt.visible = G.ammo[G.w] > 0 && G.cd < 0.3;
  guns.pistol.slide.position.z = clamp(feel.gz * 0.22, 0, 0.026) + (G.rel > 0 && G.ammo[G.w] <= 0 ? 0.024 : 0);
  { const L = guns.cannon.load, h = G.held[0], k = h ? (h.rare ? 'r_' + h.rare : h.type) : G.ammo[G.w] > 0 ? 'piyon' : ''; L.visible = !!k && G.cd < 0.25; if (k && L.userData.k !== k) { L.userData.k = k; const [t, c] = LOOK[k], u = L.material.userData.u; u.uTint.value.set(t || '#000'); u.uGlow.value.set(c).multiplyScalar(h ? 1.6 : 0.35); } }
  mflash.visible = feel.flashT > 0; mflash.position.set(...g.mz); mflash.scale.setScalar(g.fl * rand(0.9, 1.5)); mflash.material.rotation = rand(6.28); gunFlash.intensity = feel.flashT > 0 ? 1.6 : 0; gun.visible = G.mode !== 'over' && G.mode !== 'win' && sc < 0.5 && menuK < 0.05;
  gunSun.position.copy(tmp.copy(sunDir).applyQuaternion(qa.copy(cam.quaternion).invert()));
}
const sP = V(), sQ = new THREE.Quaternion(), lookAtM = new THREE.Matrix4(), lite = { v: 0 };
function ambience(dt) {
  const up = G.mode === 'title' ? tmp.copy(cam.position).normalize().clone() : p.dir;
  // Güneş daima ufkun üstünde kalır: gezegen küçük, yoksa saniyeler içinde gece olurdu
  const want = SUN0.clone(), d = want.dot(up); if (d < 0.42) { tangent(want, up); if (want.lengthSq() < 1e-3) want.copy(p.fwd); want.normalize().multiplyScalar(0.907).addScaledVector(up, 0.42); }
  sunDir.lerp(want.normalize(), 1 - Math.exp(-1.6 * dt)).normalize();
  const at = G.mode === 'title' ? V() : G.center; const S0 = G.mode === 'title' ? 62 : 30, sc = sun.shadow.camera; if (sc.right !== S0) { sc.left = sc.bottom = -S0; sc.right = sc.top = S0; sc.updateProjectionMatrix(); }
  sun.target.position.copy(at); sun.position.copy(at).addScaledVector(sunDir, 80); hemi.position.copy(up);
  lite.v = damp(lite.v, G.nova ? 1 : Math.min(1, (world.plots.length ? 1 - world.open().length / world.plots.length : 0) * 0.45 + (planet.bloomAt(p.dir) > 0.5 ? 0.3 : 0)), 1.5, dt); if (G.mode === 'title') lite.v = 0.5;
  lite.n = damp(lite.n || 0, G.night && G.mode !== 'title' ? 1 : 0, 0.8, dt); sun.color.copy(sunBase).lerp(tmp2.set('#7a94d8'), lite.n * 0.85); sun.intensity = (G.sunI || 4) * (1 - lite.n * 0.5) * (0.82 + lite.v * 0.18); gunSun.color.copy(sun.color); gunSun.intensity = sun.intensity * 0.8; sky.u.uNight.value = lite.n; sky.u.uCam.value.copy(cam.position);
  gfx.s.uSun.value.copy(sunDir); gfx.s.uSunC.value.copy(sun.color).multiplyScalar(sun.intensity * 0.55); gfx.s.uFeet.value.copy(p.dir).multiplyScalar(planet.surf(p.dir)); gfx.s.uAir.value = G.mode === 'title' ? 0.35 : 1; gfx.s.uLite.value = lite.v; gfx.mu.uOn.value = G.mode === 'title' ? 0 : 1;
  hemi.color.copy(sky.u.uZen.value).lerp(sky.u.uHor.value, 0.5); const hm = G.biome?.hm || 1; hemi.intensity = (1.25 + lite.v * 0.35) * (1 - lite.n * 0.55) * hm; scene.environmentIntensity = 1.05 * (1 - lite.n * 0.6) * hm; sky.u.uUp.value.copy(up); sky.u.uSun.value.copy(sunDir); sky.u.uMix.value = lite.v; sky.u.uDip.value = Math.acos(clamp(planet.R / cam.position.length(), 0, 1));
  sky.sky.position.copy(cam.position); if (G.night) lite.v *= 0.6; scene.fog.color.copy(fogBase).multiplyScalar(1 - lite.n * 0.82); scene.fog.density = G.mode === 'title' ? 0 : (G.fogD || 0.014) * (1.15 - lite.v * 0.3);
  mix.bloom = lite.v; mix.heat = clamp(en.list.length / 26);
  gemMesh.count = gems.length; gems.forEach((g, i) => { gq.setFromUnitVectors(gy, gd.copy(g.pos).normalize()).multiply(gr.setFromAxisAngle(gy, G.t * 3 + i)); mat.compose(g.pos, gq, gs.setScalar(0.72 * Math.min(1, Math.max(0, (g.pos.distanceTo(cam.position) - 0.7) / 2.6)))); gemMesh.setMatrixAt(i, mat); }); gemMesh.instanceMatrix.needsUpdate = true;
  beeMeshes.forEach((m, i) => { const b = bees[i]; m.visible = !!b; if (b) { m.position.copy(b.pos); m.scale.setScalar(1.4 * clamp((b.pos.distanceTo(cam.position) - 0.6) / 2.4, 0.01, 1)); m.up.copy(p.dir); m.lookAt(tmp.copy(b.pos).add(b.v)); } });
  jetT -= dt; for (const m of jets) m.visible = jetT > 0 && G.mode === 'play' && !!W().hose; if (jets[0].visible) { const a = muzAt(), v = aim(V()).multiplyScalar(jetL).add(cam.position).sub(a), l = v.length(); v.divideScalar(l); for (const m of jets) { m.position.copy(a); m.quaternion.setFromUnitVectors(gy, v); m.scale.set(rand(0.8, 1.25), l, rand(0.8, 1.25)); } }
  { const s = G.thrown; scyMesh.visible = !!s; if (s) { scyMesh.position.copy(s.pos); scyMesh.quaternion.setFromUnitVectors(gy, gd.copy(s.pos).normalize().multiplyScalar(0.75).addScaledVector(tmp.copy(cam.position).sub(s.pos).normalize(), 0.66).normalize()).multiply(gr.setFromAxisAngle(gy, s.ang)); } }
  bombMeshes.forEach((m, i) => { const b = bombs[i]; m.visible = !!b; if (b) { m.position.copy(b.pos); m.rotation.x += 0.3; } });
  { let n = 0; for (const f of en.fly) if (f.bd && !f.dead && n < 12) { bq.setFromUnitVectors(gy, f.bd); mat.compose(f.pos, bq, gs.setScalar(1)); boltMesh.setMatrixAt(n++, mat); } boltMesh.count = n; boltMesh.instanceMatrix.needsUpdate = true; }
  tMeshes.forEach((m, i) => { const t = turrets[i]; m.visible = !!t; if (t) { tangent(t.yaw, t.dir).normalize(); m.position.copy(t.dir).multiplyScalar(planet.surf(t.dir)); m.quaternion.setFromRotationMatrix(lookAtM.makeBasis(bx.crossVectors(t.dir, t.yaw), t.dir, t.yaw)); m.scale.setScalar(Math.max(0.01, Math.min(t.g, t.t * 2) * 1.1 * clamp((world.dist(t.dir) - 0.8) / 1.4))); } });
}
const tmp2 = new THREE.Color();
// Hedefin üstünde duran işaret: görüş dışındaysa ekran kenarına yapışır
function way() {
  const el = $('way'), d = G.goalDir; if (!d) { el.style.opacity = 0; return; }
  const L = world.dist(d), m = Math.min(L, 24); tangent(tmp.copy(d), p.dir).normalize(); const f = tmp.dot(p.fwd), a = m / planet.R; tmp.multiplyScalar(Math.sin(a)).addScaledVector(p.dir, Math.cos(a)); tmp.multiplyScalar(planet.surf(tmp) + (G.king ? 9 : G.shopOn ? 7.4 : 3.6)).project(cam);
  let x = tmp.x, y = tmp.y; const out = f < 0.05 || Math.abs(x) > 0.9; if (out) { const s = tangent(aimV.copy(d), p.dir).dot(rgt) >= 0 ? 1 : -1; x = 0.9 * s; y = -0.05; } y = clamp(y, -0.6, 0.45);
  el.style.opacity = L < 5 ? 0 : 1; el.style.transform = `translate(${((x + 1) / 2) * innerWidth}px,${((1 - y) / 2) * innerHeight}px) translate(-50%,-50%)`;
  const wi = G.king ? 'tac' : G.shopOn ? 'akce' : 'saksi', k = wi + '|' + Math.round(L) + '|' + (out ? (x > 0 ? 1 : -1) : 0); if (el.dataset.k !== k) { el.dataset.k = k; el.innerHTML = `${ico(wi)}<b>${Math.round(L)} m</b>`; el.className = out ? (x > 0 ? 'rt' : 'lf') : ''; }
}
// Minimap: oyuncunun baktığı yön hep yukarıda
let mapN = 0; const MR = 52, MS = 168, mc = $('map').getContext('2d'), land = document.createElement('canvas'), LN = 40; land.width = land.height = LN; const lc = land.getContext('2d'), li = lc.createImageData(LN, LN), mv3 = V();
$('map').width = $('map').height = MS * 2;
const mimg = {}; for (const [k, n, col] of [['saksi', 'saksi', '#ffc24a'], ['ok', 'saksi', '#a9c05a'], ['can', 'can', '#f0e6d2'], ['sandik', 'sandik', '#f0e6d2'], ['tac', 'tac', '#ff4a34'], ['akce', 'akce', '#ffc24a']]) { const im = (mimg[k] = new Image()); im.src = 'data:image/svg+xml,' + encodeURIComponent(ico(n).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" ').replaceAll('currentColor', col).replaceAll('var(--cut,#1a120b)', '#1a120b')); }
function minimap() {
  const c = mc, S2 = MS, k = S2 / MR; const at = (d, out) => { tangent(tmp.copy(d), p.dir); const l = tmp.length() || 1, m = Math.acos(clamp(d.dot(p.dir), -1, 1)) * planet.R; out[0] = (tmp.dot(rgt) / l) * m * k; out[1] = (-tmp.dot(p.fwd) / l) * m * k; out[2] = m; return out; }, o = [0, 0, 0];
  if (mapN % 6 === 0) { const D = li.data, lava = G.biome.lava, ice = G.biome.ice; for (let y = 0, i = 0; y < LN; y++) for (let x = 0; x < LN; x++, i += 4) { const u = (x / (LN - 1) - 0.5) * 2 * MR, v = (0.5 - y / (LN - 1)) * 2 * MR, l = Math.hypot(u, v), a = l / planet.R; if (l > MR * 1.08) { D[i + 3] = 0; continue; } const q = l ? Math.sin(a) / l : 0; mv3.copy(p.dir).multiplyScalar(Math.cos(a)).addScaledVector(rgt, u * q).addScaledVector(p.fwd, v * q).normalize(); const wet = planet.wet(mv3), lit = wet ? 0 : planet.bloomAt(mv3); const C = wet ? (lava ? [196, 78, 24] : ice ? [120, 150, 170] : [34, 58, 78]) : [58 + 74 * lit, 42 + 66 * lit, 30 + 18 * lit]; D[i] = C[0]; D[i + 1] = C[1]; D[i + 2] = C[2]; D[i + 3] = 255; } lc.putImageData(li, 0, 0); }
  c.setTransform(1, 0, 0, 1, S2, S2); c.fillStyle = '#1c140d'; c.fillRect(-S2, -S2, S2 * 2, S2 * 2); c.imageSmoothingEnabled = true; c.drawImage(land, -S2, -S2, S2 * 2, S2 * 2);
  c.fillStyle = '#ffe9b024'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-S2 * 0.8, -S2); c.lineTo(S2 * 0.8, -S2); c.fill();
  for (const q of world.plots) if (!q.done) { at(q.dir, o); if (o[2] < MR) { c.strokeStyle = '#ffc24a80'; c.lineWidth = 1.5; c.beginPath(); c.arc(o[0], o[1], world.catchR() * k, 0, 7); c.stroke(); } }
  for (const e of en.list) { if (e.st === 'dead' || e.st === 'launched' || e.boss) continue; at(e.dir, o); if (o[2] > MR) continue; const s = e.elite || e.rare ? 11 : 7.5; c.fillStyle = '#140c08'; c.fillRect(o[0] - s - 2, o[1] - s - 2, s * 2 + 4, s * 2 + 4); c.fillStyle = e.rare ? '#ffd23a' : e.st === 'wind' ? '#fff0a0' : '#e8412a'; c.fillRect(o[0] - s, o[1] - s, s * 2, s * 2); }
  const pin = (d, im, s) => { at(d, o); const l = Math.hypot(o[0], o[1]), mx = S2 * 0.83; if (l > mx) { o[0] *= mx / l; o[1] *= mx / l; } const im2 = mimg[im]; if (im2.complete) { c.fillStyle = '#140c08d0'; c.beginPath(); c.arc(o[0], o[1], s * 0.72, 0, 7); c.fill(); c.drawImage(im2, o[0] - s / 2, o[1] - s / 2, s, s); } };
  if (world.bell && !world.bell.used) pin(world.bell.dir, 'can', 34); if (world.chest && world.chest.st < 2) pin(world.chest.dir, 'sandik', 34);
  for (const q of world.plots) pin(q.dir, q.done ? 'ok' : 'saksi', q === G.goalP ? 52 + Math.sin(uniforms.uTime.value * 5) * 5 : 38); if (G.king) pin(G.king.dir, 'tac', 58); if (G.shopOn) pin(booth.dir, 'akce', 56);
  c.fillStyle = '#140c08'; c.beginPath(); c.moveTo(0, -25); c.lineTo(18, 20); c.lineTo(0, 11); c.lineTo(-18, 20); c.fill(); c.fillStyle = '#fff4d8'; c.beginPath(); c.moveTo(0, -18); c.lineTo(12, 14); c.lineTo(0, 7); c.lineTo(-12, 14); c.fill();
}
const aimV = V();
function compass() {
  basis(); way(); if (++mapN % 2 === 0) minimap();
  const w = W(); let e = null; if (G.mode === 'play' && w.head && G.held.length) { aim(aimV); const h = G.held[0]; world.preview({ hw: cam.position.clone().addScaledVector(aimV, 0.9).addScaledVector(rgt, 0.2).addScaledVector(p.dir, -0.13), type: h.type }, aimV, 1, throwVel(aimV, V())); $('cross').classList.toggle('lock', world.aimOk); return; } if (G.mode === 'play' && !w.lob && !w.head) { aim(aimV); const h = en.ray(cam.position, aimV); if (w.pin && h.kind === 'head' && h.e.hat <= 0 && h.e.headHp <= 1 && !en.blocks(h.e, aimV)) { world.preview(h.e, aimV, 1, throwVel(aimV, V())); $('cross').classList.toggle('lock', world.aimOk); return; } if (!(w.melee && h.t > w.reach + 0.4) && !(w.hose && h.t > 20) && !(w.flame && h.t > w.range * (1 + 0.4 * (feel.ads || 0))) && !w.pin && h.kind === 'head' && h.e.hat <= 0 && h.e.headHp <= 1 && h.e.st !== 'rise' && !en.blocks(h.e, aimV)) e = h.e; } world.preview(e, aimV, w.pow); $('cross').classList.toggle('lock', !!e && world.aimOk);
}
function overlay(dt) {
  compass();
  for (const o of pops) if (o.t > 0) { o.t -= dt; tmp.copy(o.pos).addScaledVector(p.dir, 0.7 + (0.8 - o.t) * 1.2).project(cam); const ok = o.t > 0 && tmp.z < 1; o.d.style.opacity = ok ? Math.min(1, o.t * 4) : 0; o.d.style.transform = `translate(-50%,-50%) translate(${((tmp.x + 1) / 2) * innerWidth}px,${((1 - tmp.y) / 2) * innerHeight}px) scale(${1 + Math.max(0, o.t - 0.65) * 4})`; }
  // Görüş dışındaki en yakın tehdit
  let b = null, m = 7; basis(); for (const e of en.list) { if (['dead', 'launched', 'rise'].includes(e.st)) continue; const d = e.bw.distanceTo(G.center); if (d < m) { tmp.copy(e.bw).sub(G.center); if (tmp.dot(p.fwd) < d * 0.55) { m = d; b = Math.atan2(tmp.dot(rgt), tmp.dot(p.fwd)); } } }
  if (b === null && G.king && G.king.st !== 'dead') { tmp.copy(G.king.bw).sub(G.center); const L = tmp.length(); if (tmp.dot(p.fwd) < L * 0.6 || L > 40) { m = 4; b = Math.atan2(tmp.dot(rgt), tmp.dot(p.fwd)); } }
  const th = $('threat'); th.style.opacity = b === null ? 0 : clamp(1.3 - m / 7); if (b !== null) th.style.transform = `rotate(${b}rad)`;
}
function tick(real) {
  uniforms.uTime.value += real; cardT += real;
  if (time.slowT > 0) { time.slowT -= real; if (time.slowT <= 0) time.slow = 1; }
  let dt = real * time.slow; if (time.freeze > 0) { time.freeze -= real; dt *= 0.04; }
  if (touch) { assist(dt); touchUI(); } const run = G.mode === 'play' || G.mode === 'dying'; // ölüm ekranında dünya donar
  if (run) update(dt); if (G.mode === 'dying') { G.deadT -= real; if (G.deadT <= 0) end(false); }
  planet.update(run || G.mode === 'title' || G.mode === 'win' ? Math.max(dt, G.nova ? real * 0.6 : 0) : 0);
  camera(real); ambience(real); en.cam.copy(cam.position); planet.cull(cam.position); booth.update(run ? dt : shopUp() ? real : 0, shopUp()); en.draw(); post.uniforms.uHurt.value = feel.hurt; post.uniforms.uKick.value = feel.punch; post.uniforms.uLow.value = G.hp === 1 && G.mode === 'play' ? 1 : 0;
  const on = G.mode === 'play' || G.mode === 'dying' || G.mode === 'card' || G.mode === 'pause'; $('fsb').hidden = (TOUCH && (!document.fullscreenEnabled || G.mode === 'card')) || G.mode === 'play' || G.mode === 'dying' || shopUp(); bubble(); if (on) { hud(); overlay(real); } flushPulses();
}
let prev = performance.now(), slowFrames = 0, avg = 14;
function frame(now) {
  requestAnimationFrame(frame); const ms = now - prev; prev = now; if (window.__hold) return;
  tick(Math.min(0.05, ms / 1000)); render();
  // 55 FPS altında kalırsa önce kalite (Otomatik ise), sonra çözünürlük iner
  if (ms < 200 && G.mode === 'play') { avg += (ms - avg) * 0.03; if (avg > (TOUCH ? 21 : 18.2)) { if (++slowFrames > 120) { slowFrames = 0; avg = 14; if (gfx.q > 0 && qual < 0) gfx.quality(gfx.q - 1); else if (ratio > RMIN + 0.02) { ratio = Math.max(RMIN, ratio * 0.88); resize(); } } } else slowFrames = Math.max(0, slowFrames - 1); }
}
shootGuns(); shootHeads(); $('gpuw').hidden = TOUCH || !/Intel|SwiftShader|Basic Render/i.test(gpu) || /Arc/i.test(gpu); toTitle();
// Bütün malzemeleri açılışta bir kez çiz: yoksa ilk patlamada, ilk yıldırımda ekran kartı derleme için duraklıyor
{ for (const k in pool) renderer.initTexture(pool[k]); const warm = new THREE.Group(); warm.position.y = -900; for (const k in WM) warm.add(WM[k]()); scene.add(warm); for (const k in en.mesh) en.mesh[k].count = 1;
  const off = []; for (const s of [scene, gunScene]) s.traverse((o) => { if (!o.visible) { off.push(o); o.visible = true; } }); const m0 = G.mode; G.mode = 'play'; tick(0.001); for (const o of off) o.visible = true; render(); G.mode = m0; for (const o of off) o.visible = false; scene.remove(warm); document.getElementById('load').remove(); }
requestAnimationFrame(frame);
if (TEST) window.__g = { booth, dropShop, enterShop, backShop, shopTab, startRange, shopUp, flames, fires, CARDS, PERKS, CURIOS, openShop, buy, shopRoll, leaveShop, untake, take, deal, pay, get stall() { return stall; }, guns, muzAt, show, cursor, vc, chooseGraft, eff, WEAPONS, GRAFTS, menu, lastFly, suck, daily, dayPlan, ban, score, dash, setWorld, BIOMES, sera, G, p, en, world, meta, levelUp, chooseWeapon, end, fx, planet, cam, keys, feel, time, start, nova, choose, tick, fire, swap, gems, composer, render, renderer, gfx, setQuality, sky, scene, sun, hemi, gpu, set mouse(v) { mouseL = v; }, set mouse2(v) { mouseR = v; } };
