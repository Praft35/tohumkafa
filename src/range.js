// Atış alanı: süre yok, can gitmez, kayıt tutmaz. Bütün silahlar denenir
import { DEF } from './enemies.js';
import { WEAPONS, GRAFTS } from './cards.js';
import { PERKS } from './perks.js';
import { ico } from './icons.js';
import { tangent, TOUCH } from './util.js';
import { S } from './audio.js';

export const GUNS = Object.keys(WEAPONS);
const SPOT = [['piyon', -0.24, 7], ['piyon', 0.4, 8.5], ['migfer', -0.08, 12], ['zipzip', 0.2, 13], ['piyon', 0.12, 17], ['tukuruk', 0.38, 18], ['piyon', 0.02, 23], ['kalkan', -0.14, 26]];
const title = (s) => s.toLocaleLowerCase('tr').replace(/(^|\s)\S/g, (c) => c.toLocaleUpperCase('tr'));
export class Range {
  constructor(G, o) {
    this.G = G; this.o = o; const p = G.p; this.walk = false; this.i = 0; this.t = 0; this.hitsB = []; this.T = SPOT.map(([type, a, m]) => ({ type, dir: this.at(a, m), e: null, w: 0 })); this.T.push({ type: 'orak', dir: this.at(-0.45, 15), boss: true, e: null, w: 0 }); this.set(0); this.n = 0;
  }
  at(a, m) { const { p, planet: P } = this.G, f = p.fwd.clone().applyAxisAngle(p.dir, -a), k = m / P.R; let d; for (let j = 0; j < 14; j++) { const q = k + j * 0.012 * (j % 2 ? 1 : -0.4); d = p.dir.clone().multiplyScalar(Math.cos(q)).addScaledVector(f, Math.sin(q)).normalize(); if (P.n(d) > -0.007 && !P.colliders.some((c) => c.dir.dot(d) > Math.cos((c.r + 1) / P.R))) break; } return d; }
  // Güçlendirme sırası: sade, her güçlendirme tek başına, aşılar, hepsi birden
  mods(k) { return [{ name: 'Sade', text: WEAPONS[k].text }, ...(PERKS[k] || []).map((x) => ({ name: x.name, text: x.text[x.max - 1], perk: { [x.id]: x.max } })), ...(GRAFTS[k] || []).map((g) => ({ name: 'Aşı: ' + g.name, text: g.text, mod: g })), { name: 'Hepsi birden', text: 'Bu silahın bütün güçlendirmeleri açık', perk: Object.fromEntries((PERKS[k] || []).map((x) => [x.id, x.max])) }]; }
  set(i) { const G = this.G, k = G.slots[G.w], L = this.mods(k); this.i = (i + L.length) % L.length; const m = (this.m = L[this.i]); G.perk = m.perk ? { [k]: m.perk } : {}; G.graft = m.mod ? { [k]: { name: m.mod.name, mod: m.mod.mod } } : {}; G.perkN++; G.heat = 0; G.held.length = 0; this.o.refill(); this.hitsB.length = 0; this.ui(); }
  gun(k) { const G = this.G; if (!k || k === G.slots[G.w]) return; G.w = 0; G.slots = [k, k === 'pistol' ? 'shotgun' : 'pistol']; this.o.swap(); this.set(0); }
  next(d) { const G = this.G; this.gun(GUNS[(GUNS.indexOf(G.slots[G.w]) + d + GUNS.length) % GUNS.length]); }
  key(c) { const m = /^Digit(\d)$/.exec(c); if (m) this.gun(GUNS[m[1] === '0' ? 9 : +m[1] - 1]); else if (c === 'KeyT') { this.set(this.i + 1); S.card(); } else if (c === 'KeyX') { this.walk = !this.walk; S.card(); this.ui(); } else return false; return true; }
  step(dt) {
    const G = this.G, en = G.en; G.hp = G.maxHp; G.pend.length = 0; G.xp = 0; G.run.by = {}; G.stageT = 0; this.t += dt;
    for (const q of this.T) { const e = q.e; if (!e || e.st === 'dead' || !en.list.includes(e)) { q.w -= dt; if (q.w <= 0) { const n = (q.e = en.spawn(q.type, q.dir)); n.prop = 1; if (q.boss) { n.boss = true; n.sc = 2.5; n.hat = 0; n.headHp = 1e6; n.hp = 200; n.rise = n.t = 0.7; } q.w = 1.3; } continue; }
      e.cd = 9; e.prop = this.walk && !q.boss ? 2 : 1; if (q.boss) { const h = 1e6 - e.headHp; if (h > 0) { this.hitsB.push([this.t, h]); e.headHp = 1e6; } e.hat = 0; }
      const far = G.world.arc(e.dir, q.dir); if (!this.walk && far > 0.4 && e.kv.lengthSq() < 1) e.kv.addScaledVector(tangent(q.dir.clone().sub(e.dir), e.dir).normalize(), 9 * dt * 4); }
    while (this.hitsB.length && this.hitsB[0][0] < this.t - 4) this.hitsB.shift(); if ((this.n += dt) > 0.25) { this.n = 0; this.stats(); }
  }
  full(q) { const G = this.G; q.seeds = []; G.world.socks(q); S.level(); G.fx.ring(q.dir, 9, 0.7, '#ffc24a', { th: 2 }); G.say('SAKSI DOLDU', 'gold', q.dir.clone().multiplyScalar(G.planet.surf(q.dir) + 3)); }
  stats() { const L = this.hitsB, d = L.length > 1 ? Math.max(1, this.t - L[0][0]) : 1, v = L.reduce((a, x) => a + x[1], 0) / d; const el = document.getElementById('rstat'); if (el) el.innerHTML = `<span>Koparılan kafa <b>${this.G.hs}</b></span><span>Dev kuklaya saniyede isabet <b>${v.toFixed(1).replace('.', ',')}</b></span>`; }
  ui() {
    if (TOUCH) {
      const G = this.G, k = G.slots[G.w], m = this.m, el = document.getElementById('rng');
      el.innerHTML = `<div class="rs"><button data-r="-1" aria-label="Önceki silah">‹</button><b>${title(WEAPONS[k].name)}${this.o.locked(k) ? ico('kilit') : ''}</b><button data-r="1" aria-label="Sonraki silah">›</button></div><button data-r="KeyT">Güçlendirme</button><div class="rm"><b>${m.name}</b><span>${m.text}</span></div><button data-r="KeyX">Hedefler ${this.walk ? 'yürüyor' : 'duruyor'}</button><div id="rstat"></div>`;
      el.querySelectorAll('[data-r]').forEach((b) => (b.onclick = () => (b.dataset.r.startsWith('Key') ? this.key(b.dataset.r) : this.next(+b.dataset.r)))); return this.stats();
    }
    const G = this.G, k = G.slots[G.w], m = this.m; document.getElementById('rng').innerHTML = `<ul>${GUNS.map((g, i) => `<li class="${g === k ? 'on' : ''}"><kbd>${(i + 1) % 10}</kbd>${title(WEAPONS[g].name)}${this.o.locked(g) ? ico('kilit') : ''}</li>`).join('')}</ul><div class="rm"><p><kbd>T</kbd> Güçlendirme</p><b>${m.name}</b><span>${m.text}</span></div><p><kbd>X</kbd> Hedefler ${this.walk ? 'yürüyor' : 'duruyor'}</p><div id="rstat"></div>`; this.stats();
  }
}
