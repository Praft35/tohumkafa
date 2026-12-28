import { CARDS, TALIS, WEAPONS, KISI } from './cards.js';
// Turlar arası kalıcı ilerleme. Hareket yetenekleri asla kilitli değil, açılanlar çeşitlilik getirir.
export const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('tohumkafa.' + k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('tohumkafa.' + k, JSON.stringify(v)); } catch { /* yok say */ } },
};
export const meta = Object.assign({ cur: 0, owned: {}, done: {}, maxDark: 0, dark: 0, zor: 0, weapon: 'pistol', who: 'bahce', runs: 0, rares: {}, tal: [], seen: {}, days: {} }, store.get('meta', {}));
meta.life = Object.assign({ hs: 0, boss: {}, bio: {} }, meta.life);
if (meta.done.hs200) meta.done.hs100 = 1; // 200 kafayı geçen 100'ü de geçmiştir
export const saveMeta = () => store.set('meta', meta);

export const SHOP = [
  { id: 'smg', icon: 'smg', name: 'Biçer', text: 'Makineliyle başla', cost: 50 },
  { id: 'rail', icon: 'rail', name: 'Uzunmenzil', text: 'Delici tüfekle başla', cost: 120 },
  { id: 'melon', icon: 'melon', name: 'Gülle', text: 'Bombayla başla', cost: 180 },
  { id: 'reroll', icon: 'zar', name: 'Zar', text: 'Tur başına 2 kart yenileme', cost: 60 },
  { id: 'start', icon: 'kart', name: 'Erken Filiz', text: 'Tura bir kartla başla', cost: 100 },
  { id: 'makas', icon: 'makas', name: 'Makas', text: 'Tur başına 2 fazla kart atma', cost: 150 },
  { id: 'reroll2', icon: 'zar', name: 'Hileli Zar', text: '2 yenileme daha', cost: 220 },
  { id: 'yuva', icon: 'nazar', name: 'İkinci Yuva', text: 'Aynı anda 2 tılsım tak', cost: 400 },
];
// un: açtığı şey. Kart, silah ya da tılsım. v: bu turdan ya da ömür boyu sayaçtan okur
export const QUESTS = [
  { id: 'w2', name: 'İlk Adım', text: '2. dünyaya ulaş', goal: 2, v: (r) => r.world, un: 'kart:ghost' },
  { id: 'plot3', name: 'Yeşil El', text: 'Bir turda 3 saksı doldur', goal: 3, v: (r) => r.plots, un: 'kart:gum' },
  { id: 'rare1', name: 'Meraklı', text: 'Nadir bir kafayı saksıya düşür', goal: 1, v: (r, m) => kinds(m), un: 'kart:gold' },
  { id: 'w3', name: 'Yolcu', text: '3. dünyaya ulaş', goal: 3, v: (r) => r.world, un: 'silah:cannon' },
  { id: 'hs100', name: 'Orak Mevsimi', text: 'Bir turda 100 kafa kopar', goal: 100, v: (r) => r.hs, un: 'silah:scythe' },
  { id: 'chest2', name: 'Hazineci', text: 'Bir turda 2 sandık aç', goal: 2, v: (r) => r.chests, un: 'silah:bow' },
  { id: 'plot6', name: 'Sulama Saati', text: 'Bir turda 6 saksı doldur', goal: 6, v: (r) => r.plots, un: 'silah:hose' },
  { id: 'hs500', name: 'Mezar Taşı', text: 'Toplam 500 kafa kopar', goal: 500, v: (r, m) => m.life.hs, un: 'kisi:mezar' },
  { id: 'boss3', name: 'Üç Taç', text: '3 farklı bekçi yen', goal: 3, v: (r, m) => Object.keys(m.life.boss).filter((k) => k !== 'kral').length, un: 'kisi:ari' },
  { id: 'graft', name: 'Usta Eller', text: 'Bir silahı aşıla', goal: 1, v: (r) => r.grafts, pay: 40 },
  { id: 'triple', name: 'Üçleme', text: 'Bir saksıyı 3 aynı kafayla doldur', goal: 1, v: (r) => r.triples, un: 'kart:snipe' },
  { id: 'jug', name: 'Hokkabaz', text: 'Bir kafayı yere düşmeden 3 kez vur', goal: 3, v: (r) => r.bestJug, un: 'kart:jugg' },
  { id: 'bowl', name: 'Bowling Gecesi', text: 'Bir turda uçan kafayla 10 düşman devir', goal: 10, v: (r) => r.bowls, un: 'kart:split' },
  { id: 'stomp', name: 'Tesisatçı', text: 'Bir turda 8 kafaya zıplayarak bas', goal: 8, v: (r) => r.stomps, un: 'tilsim:cizme' },
  { id: 'streak', name: 'Keskin Nişancı', text: 'Iskalamadan 15 headshot yap', goal: 15, v: (r) => r.bestStreak, un: 'kart:last' },
  { id: 'combo', name: 'Durdurulamaz', text: '25 kafalık seri yap', goal: 25, v: (r) => r.combo, un: 'kart:quick' },
  { id: 'bell', name: 'Çancı', text: 'Bir turda 2 çan görevini bitir', goal: 2, v: (r) => r.bells, un: 'kart:pot' },
  { id: 'evo', name: 'Evrim', text: 'İki kartı birleştir', goal: 1, v: (r) => r.evos, un: 'tilsim:torba' },
  { id: 'hs200', name: 'Hasat', text: 'Bir turda 200 kafa kopar', goal: 200, v: (r) => r.hs, un: 'kart:fury' },
  { id: 'night', name: 'Gece Vardiyası', text: 'Bir turda gece 40 kafa kopar', goal: 40, v: (r) => r.night, un: 'kart:trail' },
  { id: 'boss2', name: 'Bekçi Avcısı', text: 'Bir turda 2 bekçi yen', goal: 2, v: (r) => r.bosses, un: 'kart:bomb' },
  { id: 'rare3', name: 'Koleksiyoncu', text: '3 çeşit nadir kafa topla', goal: 3, v: (r, m) => kinds(m), un: 'tilsim:nazar' },
  { id: 'w4', name: 'Kralın Kapısı', text: '4. dünyaya ulaş', goal: 4, v: (r) => r.world, un: 'tilsim:kovan' },
  { id: 'rare6', name: 'Müze Müdürü', text: '6 çeşit nadir kafa topla', goal: 6, v: (r, m) => kinds(m), un: 'tilsim:kum' },
  { id: 'king', name: 'Taç Avcısı', text: 'Karanlık Kral\'ı devir', goal: 1, v: (r) => r.kings, un: 'tilsim:cam' },
  { id: 'day1', name: 'Günaydın', text: 'Günün Gezegeni\'ni oyna', goal: 1, v: (r, m) => Object.keys(m.days).length, pay: 30 },
  { id: 'day3', name: 'Alışkanlık', text: 'Günün Gezegeni\'ni 3 ayrı gün oyna', goal: 3, v: (r, m) => Object.keys(m.days).length, pay: 80 },
  { id: 'dayp', name: 'Günün Yıldızı', text: 'Günün Gezegeni\'nde 5000 puan yap', goal: 5000, v: (r, m) => Math.max(0, ...Object.values(m.days).map((d) => d.best)), pay: 80 },
  { id: 'can20', name: 'Topçu', text: 'Bir turda Kafa Topu ile 20 kafa kopar', goal: 20, v: (r) => r.by.cannon || 0, pay: 40 },
  { id: 'canp', name: 'Üç Sayılık', text: 'Bir turda çektiğin 3 kafayı saksıya at', goal: 3, v: (r) => r.dunk, pay: 50 },
  { id: 'shot30', name: 'Yakın Dost', text: 'Bir turda Çifte ile 30 kafa kopar', goal: 30, v: (r) => r.by.shotgun || 0, pay: 30 },
  { id: 'smg60', name: 'Biçerdöver', text: 'Bir turda Biçer ile 60 kafa kopar', goal: 60, v: (r) => r.by.smg || 0, pay: 40 },
  { id: 'rail3', name: 'Şiş Kebap', text: 'Uzunmenzil ile tek atışta 3 kafa', goal: 3, v: (r) => r.multi.rail || 0, pay: 50 },
  { id: 'mel4', name: 'Kabak Tatlısı', text: 'Gülle ile tek patlamada 4 kafa', goal: 4, v: (r) => r.multi.melon || 0, pay: 50 },
  ...[['orak', 'Hasat Başı\'nı', 'Son Hasat'], ['sis', 'Sis Anası\'nı', 'Sis Dağıldı'], ['kayan', 'Buzkıran\'ı', 'Buzlar Çözüldü'], ['kostebek', 'Kör Köstebek\'i', 'Gün Işığı'], ['seken', 'Ay Devi\'ni', 'Yerçekimi']].map(([k, a, n]) => ({ id: 'b_' + k, name: n, text: `${a} yen`, goal: 1, v: (r, m) => m.life.boss[k] || 0, pay: 40 })),
  { id: 'bio5', name: 'Gezgin', text: 'Beş dünyanın hepsine ayak bas', goal: 5, v: (r, m) => Object.keys(m.life.bio).length, pay: 60 },
  { id: 'clean', name: 'Tertemiz', text: 'Bir dünyayı hasar almadan bitir', goal: 1, v: (r) => r.clean, pay: 80 },
  { id: 'evo2', name: 'Çifte Evrim', text: 'Bir turda 2 birleşim yap', goal: 2, v: (r) => r.evos, pay: 60 },
  { id: 'w6', name: 'Ötesi', text: '6. dünyaya ulaş', goal: 6, v: (r) => r.world, pay: 100 },
  { id: 'hs2k', name: 'Ambar', text: 'Toplam 2000 kafa kopar', goal: 2000, v: (r, m) => m.life.hs, pay: 100 },
  { id: 'rare10', name: 'Tam Takım', text: '10 nadir kafanın hepsini topla', goal: 10, v: (r, m) => kinds(m), pay: 200 },
  { id: 'dark3', name: 'Gece Kuşu', text: 'Kral\'ı Karanlık 3\'te devir', goal: 3, v: (r) => (r.kings ? r.dark : 0), pay: 150 },
];
const kinds = (m) => Object.keys(m.rares).length;
export const title = (s) => s.toLocaleLowerCase('tr').replace(/(^|\s)\S/g, (c) => c.toLocaleUpperCase('tr'));
// Bütün silahlar baştan açık. Kilitli hâline dönmek için false yap, kayda dokunmaz
const ALL_GUNS = true;
export const own = (id) => !!meta.owned[id] || (ALL_GUNS && !!WEAPONS[id]);
export const unlocked = (un) => (ALL_GUNS && un.startsWith('silah:')) || QUESTS.some((q) => q.un === un && meta.done[q.id]);
// Görevin ödülü: simge ve yazı
export function reward(q) {
  if (!q.un) return { icon: 'tohum', text: `${q.pay} çekirdek` }; const [k, id] = q.un.split(':');
  if (k === 'kart') { const c = CARDS.find((x) => x.id === id); return { icon: c.icon, text: `Yeni kart: ${c.name}` }; }
  if (k === 'tilsim') { const c = TALIS.find((x) => x.id === id); return { icon: c.icon, text: `Yeni tılsım: ${c.name}` }; }
  if (k === 'kisi') return { icon: KISI[id].icon, text: `Yeni karakter: ${KISI[id].name}` };
  return { icon: id, text: `Yeni silah: ${title(WEAPONS[id].name)}` };
}
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function dayStreak() { let n = 0; const d = new Date(); if (!meta.days[dayKey(d)]) d.setDate(d.getDate() - 1); while (meta.days[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); } return n; }
export const newRun = () => ({ plots: 0, triples: 0, bestJug: 0, bowls: 0, stomps: 0, bestStreak: 0, bells: 0, evos: 0, world: 1, hs: 0, kings: 0, bosses: 0, bonus: 0, dark: 0, zor: false, combo: 0, night: 0, dunk: 0, clean: 0, by: {}, multi: {}, rares: 0, chests: 0, grafts: 0 });

// Tur bitti: kazancı hesapla ve kaydet
export function settle(r, k = 1) {
  meta.life.hs += r.hs;
  const base = r.plots * 6 + r.bosses * 12 + r.kings * 30 + (r.world - 1) * 10 + Math.floor(r.hs / 8) + r.bells * 8 + r.bonus;
  const gain = Math.round(base * (1 + (r.dark > 0 || r.zor ? 0.5 : 0) + Math.max(0, r.dark) * 0.25) * k), fresh = QUESTS.filter((q) => !meta.done[q.id] && q.v(r, meta) >= q.goal);
  let pay = 0; for (const q of fresh) { meta.done[q.id] = 1; pay += q.pay || 0; }
  if (r.kings) meta.maxDark = Math.max(meta.maxDark, Math.min(5, r.dark + 1));
  meta.cur += gain + pay; meta.runs++; saveMeta();
  const near = QUESTS.filter((q) => !meta.done[q.id]).map((q) => ({ q, n: Math.min(q.goal, q.v(r, meta)), k: Math.min(1, q.v(r, meta) / q.goal) })).sort((a, b) => b.k - a.k)[0];
  return { gain, pay, fresh, near, next: SHOP.filter((x) => !own(x.id)).sort((a, b) => a.cost - b.cost)[0] };
}
