// Telefon kontrolleri. Sol yarı koşma çubuğu (parmağın değdiği yerde çıkar), sağ yarı bakış.
// Ateş, nişan ve zıplama düğmelerine basan parmak kaydırılırsa bakışı da çevirir.
import { ico } from './icons.js';

const P = (d) => `<svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="${d}"/></svg>`;
const IC = {
  nisan: P('M14 1h4v6h-4ZM14 25h4v6h-4ZM1 14h6v4H1ZM25 14h6v4h-6ZM13 13h6v6h-6Z'), zipla: P('M16 2 29 16h-8v7H11v-7H3ZM9 26h14v4H9Z'),
  atil: P('M3 5h7l8 11-8 11H3l7-11ZM15 5h7l8 11-8 11h-7l7-11Z'), cakil: P('M11 2h10v9h8L16 25 3 11h8ZM3 27h26v4H3Z'),
  doldur: P('M16 3c4 0 7 1.500 9 4l4-3v11H18l4-4a8.500 8.500 0 1 0 2 9l5 2A13.500 13.500 0 1 1 16 3Z'), mola: P('M6 4h8v24H6ZM18 4h8v24h-8Z'),
  firlat: P('M4 24C4 12 12 5 23 5V1l8 8-8 8v-5c-7 0-12 4-13 12Z'), cek: P('M12 2h8v12h7L16 27 5 14h7ZM4 28h24v3H4Z'),
};
const $ = (id) => document.getElementById(id);

export function makeTouch({ G, look, act, art, wake }) {
  const pad = { x: 0, y: 0 }, el = document.createElement('div'), touches = new Map(); el.id = 'dok'; el.hidden = true;
  el.innerHTML = `<div id="cubuk"><i></i></div><div id="dact"></div>
    <button class="db ates" data-d="ates" aria-label="Ateş">${ico('kabak')}</button><button class="db nis" data-d="nis" aria-label="Nişan"></button>
    <button class="db zip" data-d="zipla" aria-label="Zıpla">${IC.zipla}</button><button class="db ati" data-d="atil" aria-label="Atıl">${IC.atil}</button>
    <button class="db cak" data-d="cakil" aria-label="Çakıl">${IC.cakil}</button><button class="db dol" data-d="doldur" aria-label="Doldur">${IC.doldur}</button>
    <button class="db sil" data-d="silah" aria-label="Silah değiştir"></button><button class="db mol" data-d="mola" aria-label="Mola">${IC.mola}</button>`;
  $('hud').after(el); el.append($('rng')); // atış alanı paneli dokunulabilir olsun
  const stick = $('cubuk'), knob = stick.firstChild, q = (c) => el.querySelector(c), R = 52;
  const home = () => { stick.classList.remove('on'); stick.style.left = stick.style.top = knob.style.transform = ''; pad.x = pad.y = 0; };
  const lift = (id) => { const t = touches.get(id); if (!t) return; touches.delete(id); if (t.k === 'yuru') home(); t.b?.classList.remove('bas'); if (t.d === 'ates') act.fire(false); if (t.d === 'nis') act.aim(false); if (t.d === 'zipla') act.jumpHold(false); };
  const clear = () => { for (const id of [...touches.keys()]) lift(id); act.drop(); };
  el.addEventListener('pointerdown', (e) => {
    wake(); if (G.mode !== 'play') return; e.preventDefault(); const b = e.target.closest('[data-d]'), d = b?.dataset.d, t = { k: 'bak', d, b, x: e.clientX, y: e.clientY }; if (!b && e.target.closest('#rng')) return;
    if (!b && e.clientX < innerWidth * 0.42) { if ([...touches.values()].some((o) => o.k === 'yuru')) return; t.k = 'yuru'; t.ox = t.x; t.oy = t.y; stick.style.left = t.x + 'px'; stick.style.top = t.y + 'px'; stick.classList.add('on'); }
    try { el.setPointerCapture(e.pointerId); } catch { /* parmak çoktan kalktı */ }
    touches.set(e.pointerId, t); b?.classList.add('bas');
    if (d === 'ates') act.fire(true); else if (d === 'nis') act.aim(true); else if (d === 'zipla') { act.jumpHold(true); act.jump(); } else if (d) act[d]?.();
  });
  el.addEventListener('pointermove', (e) => {
    const t = touches.get(e.pointerId); if (!t) return; const dx = e.clientX - t.x, dy = e.clientY - t.y; t.x = e.clientX; t.y = e.clientY;
    if (t.k === 'bak') return look(dx, dy);
    let x = t.x - t.ox, y = t.y - t.oy; const L = Math.hypot(x, y); if (L > R) { const k = 1 - R / L; t.ox += x * k; t.oy += y * k; x *= R / L; y *= R / L; stick.style.left = t.ox + 'px'; stick.style.top = t.oy + 'px'; }
    knob.style.transform = `translate(${x}px,${y}px)`; const m = Math.min(L, R) / R, g = m < 0.14 ? 0 : Math.min(1, (m - 0.14) / 0.6) / m; pad.x = (x / R) * g; pad.y = (-y / R) * g;
  });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => lift(e.pointerId));
  addEventListener('blur', clear);
  // Safari: çimdikleme ve basılı tutma menüsü oyunu bozmasın
  for (const n of ['gesturestart', 'dblclick']) document.addEventListener(n, (e) => e.preventDefault());

  const last = {}, set = (k, v, f) => { if (last[k] !== v) { last[k] = v; f(v); } };
  return {
    pad, clear,
    // Her kare: düğmeler duruma göre görünür
    sync({ alt, air, dashes, other, reload, nova, shop }) {
      set('on', G.mode === 'play', (v) => { el.hidden = !v; if (!v) clear(); }); if (G.mode !== 'play') return;
      set('alan', !!G.range, (v) => el.classList.toggle('alan', v)); set('alt', alt, (v) => { q('.nis').innerHTML = IC[v] || ''; q('.nis').hidden = !v; }); set('air', air, (v) => { q('.cak').hidden = !v; });
      set('dash', dashes > 0, (v) => q('.ati').classList.toggle('bos', !v)); set('rel', reload, (v) => { q('.dol').hidden = !v; }); set('other', G.range ? '' : other, (v) => { q('.sil').innerHTML = v ? art(v) : ''; q('.sil').hidden = !v; });
      set('act', nova ? 'nova' : shop, (v) => { $('dact').innerHTML = v === 'nova' ? '<button class="btn main" data-d="nova">Gezegeni patlat</button>' : v === 'near' ? '<button class="btn main" data-d="gir">Alışveriş yap</button><button class="btn alt" data-d="git">Yola çık</button>' : v === 'far' ? '<button class="btn alt" data-d="git">Pazara uğramadan git</button>' : ''; });
    },
    aimOn: (v) => q('.nis').classList.toggle('acik', v),
  };
}
