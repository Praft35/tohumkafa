import { say } from './util.js';
// Kartlar oynanışı değiştirir, bedeli yoktur. st = oyuncu değerleri
export const newStats = () => ({ rate: 1, dmg: 1, mag: 1, reload: 1, bloomR: 1, move: 1, jump: 1, chain: 0, explode: 0, rico: 0, bees: 0, turret: 0, dashes: 1, magnet: 1, pellets: 0,
  twin: 0, pull: 0, harvest: 0, hunter: 0, recycle: 0, frost: 0, thorn: 0, vamp: 0, slam: 0, jumps: 0, air: 0, storm: 0, queen: 0, snowball: 0, winter: 0, comet: 0,
  gum: 0, split: 0, last: 0, quick: 0, pot: 0, ghost: 0, gold: 0, fury: 0, snipe: 0, jugg: 0, trail: 0, bomb: 0, pinball: 0, phoenix: 0 });

const lv = (k) => (s) => { s[k]++; };
export const CARDS = [
  { id: 'chain', icon: 'chain', name: 'Statik Filiz', max: 3, text: ['Headshot 1 düşmana yıldırım sıçratır', '2 düşmana sıçrar', 'Headshot 3 düşmana yıldırım sıçratır'], f: lv('chain') },
  { id: 'explode', icon: 'explode', name: 'Olgun Kafa', max: 3, text: ['Kafalar düştüğü yerde patlar', 'Patlama büyür ve sertleşir', 'Patlama yeni kafalar koparır'], f: lv('explode') },
  { id: 'rico', icon: 'rico', name: 'Seken Çekirdek', max: 3, text: ['Headshot mermisi yakındaki 1 kafaya seker', 'Daha uzağa seker', 'Headshot mermisi yakındaki 2 kafaya seker'], f: lv('rico') },
  { id: 'twin', icon: 'twin', name: 'İkiz Tohum', max: 3, text: ['%15 ihtimalle ikinci bir kafa en yakın saksıya uçar', 'İhtimal %30', '%45 ihtimalle ikinci bir kafa en yakın saksıya uçar'], f: lv('twin') },
  { id: 'pull', icon: 'pull', name: 'Aç Kafa', max: 2, text: ['Uçan kafalar düşmanları peşinden sürükler', 'Çekim çok daha güçlü ve geniş'], f: lv('pull') },
  { id: 'air', icon: 'air', name: 'Havai Fişek', max: 2, text: ['Havada vurduğun kafa etrafına yıldırım saçar', 'Yıldırım iki kat düşmana gider'], f: lv('air') },
  { id: 'harvest', icon: 'harvest', name: 'Biçerdöver', max: 2, text: ['Atılırken içinden geçtiğin miğfersiz kafalar kopar', 'Miğferleri de söker, +1 atılma'], f: (s) => { s.harvest++; if (s.harvest > 1) s.dashes++; } },
  { id: 'slam', icon: 'slam', name: 'Ağır Çakılış', max: 2, text: [say('C ile', 'Havadan') + ' yere çakılınca yakındaki kafalar kopar', 'Alan ikiye katlanır'], f: lv('slam') },
  { id: 'wing', icon: 'wing', name: 'Kanatlı Tohum', max: 2, text: ['Havada bir kez daha zıplarsın', 'Bir zıplama daha'], f: lv('jumps') },
  { id: 'hunter', icon: 'hunter', name: 'Avcı Ritmi', max: 3, text: ['Iskalamadan yaptığın her headshot ateşi hızlandırır', 'Hızlanma ikiye katlanır', 'Iskalamadan yaptığın headshot\'ların verdiği hız üçe katlanır'], f: lv('hunter') },
  { id: 'recycle', icon: 'recycle', name: 'Geri Dönüşüm', max: 2, text: ['Headshot şarjöre 1 mermi geri koyar', '2 mermi geri koyar'], f: lv('recycle') },
  { id: 'frost', icon: 'frost', name: 'Soğuk Kök', max: 2, text: ['Çiçekli zemin düşmanları çok yavaşlatır', 'Neredeyse dondurur'], f: lv('frost') },
  { id: 'thorn', icon: 'thorn', name: 'Dikenli Bahçe', max: 3, text: ['Çiçekli zemin düşmanlara hasar verir', 'Hasar ikiye katlanır', 'Çiçekli zeminin verdiği hasar üçe katlanır'], f: lv('thorn') },
  { id: 'bees', icon: 'bees', name: 'Arı Dostu', max: 3, text: ['Senin için savaşan bir arı', 'İkinci arı', 'Senin için savaşan 3 arı'], f: lv('bees') },
  { id: 'turret', icon: 'turret', name: 'Nöbetçi Korkuluk', max: 3, text: ['Düşen kafalar bazen ateş eden korkuluk olur', 'Daha sık', 'Düşen kafalar çok daha sık ateş eden korkuluk olur'], f: lv('turret') },
  { id: 'vamp', icon: 'vamp', name: 'Kan Portakalı', max: 2, text: ['Her 25 headshot bir kalp doldurur', 'Her 15 headshot'], f: lv('vamp') },
  // Görevle açılanlar
  { id: 'gum', lock: 1, icon: 'gum', name: 'Zıplayan Kafa', max: 2, text: ['Çemberi 2,5 metre kaçıran kafa da saksıya seker', 'Çemberi 5 metre kaçıran kafa da seker'], f: lv('gum') },
  { id: 'split', lock: 1, icon: 'split', name: 'Çatlak Kabuk', max: 2, text: ['Düşmana çarpan uçan kafa ikiye bölünür', 'Üçe bölünür'], f: lv('split') },
  { id: 'last', lock: 1, icon: 'last', name: 'Son Mermi', max: 2, text: ['Şarjörün son mermisi 3 kat vurur ve patlar', 'Patlama kafa da koparır'], f: lv('last') },
  { id: 'quick', lock: 1, icon: 'quick', name: 'Eli Çabuk', max: 2, text: ['Atılmak şarjörün yarısını doldurur', 'Şarjörün tamamını doldurur'], f: lv('quick') },
  { id: 'pot', lock: 1, icon: 'pot', name: 'Soğuk Saksı', max: 2, text: ['Saksıya giren her kafa çevresini 3 saniye yavaşlatır', '6 saniye, çok daha geniş'], f: lv('pot') },
  { id: 'ghost', lock: 1, icon: 'ghost', name: 'Hayalet Adım', max: 2, text: ['Atıldıktan sonra 0,6 saniye hasar almazsın', '1,2 saniye'], f: lv('ghost') },
  { id: 'gold', lock: 1, icon: 'gold', name: 'Altın Damar', max: 2, text: ['Nadir kafalar 2 kat sık gelir', '3 kat sık gelir'], f: lv('gold') },
  { id: 'fury', lock: 1, icon: 'fury', name: 'Son Nefes', max: 2, text: ['Tek kalpteyken hasarın ve ateş hızın %50 artar', 'İki kalpte de çalışır'], f: lv('fury') },
  { id: 'snipe', lock: 1, icon: 'snipe', name: 'Uzak Göz', max: 2, text: ['18 metreden uzağa headshot: kafa iki tohum sayılır', '12 metre yeter'], f: lv('snipe') },
  { id: 'jugg', lock: 1, icon: 'jugg', name: 'Hokkabaz Eli', max: 2, text: ['Havada vurduğun kafa yarı ihtimalle saksıya uçar', 'Her zaman uçar'], f: lv('jugg') },
  { id: 'trail', lock: 1, icon: 'trail', name: 'Çiçek İzi', max: 2, text: ['Koştuğun yer çiçek açar', 'İz iki kat genişler'], f: lv('trail') },
  { id: 'bomb', lock: 1, icon: 'bomb', name: 'Bomba Dostu', max: 2, text: ['Bombacı patlaması sana zarar vermez', 'Patlama iki kat geniş'], f: lv('bomb') },
];
// Evrimler: iki kart bir araya gelince açılan, turun yönünü değiştiren güçler
export const EVOS = [
  { id: 'storm', need: ['chain', 'explode'], icon: 'storm', name: 'Fırtına Bostanı', text: 'Düşen her kafa, çevredeki 4 düşmana yıldırım indirir' },
  { id: 'queen', need: ['bees', 'turret'], icon: 'queen', name: 'Kraliçe Kovan', text: '+2 arı, nöbetçiler iki kat hızlı ateş eder' },
  { id: 'snowball', need: ['rico', 'twin'], icon: 'snowball', name: 'Çığ', text: 'Mermi her sektiğinde saksıya bir ikiz kafa gider' },
  { id: 'winter', need: ['frost', 'thorn'], icon: 'winter', name: 'Kış Bahçesi', text: 'Çiçek üstündeki düşmana headshot, buz patlamasıyla çevresini kırar' },
  { id: 'comet', need: ['harvest', 'slam'], icon: 'comet', name: 'Kuyruklu Yıldız', text: 'Her atılma bir çakılış patlamasıyla biter' },
  { id: 'circus', need: ['air', 'wing'], icon: 'circus', name: 'Sirk', text: 'Havadayken headshot zıplama ve atılma geri verir (yere basana dek 2 kez), ateşin %25 hızlanır' },
  { id: 'pinball', need: ['gum', 'split'], icon: 'pinball', name: 'Tilt', text: 'Düşmana çarpan uçan kafa oradan en yakın saksıya sıçrar' },
  { id: 'phoenix', need: ['ghost', 'fury'], icon: 'phoenix', name: 'Anka', text: 'Her dünyada bir kez ölümden dönersin, çevrende her şey patlar' },
];
for (const e of EVOS) e.f = (s) => { s[e.id] = 1; };

// Her silahın kafayı fırlatma gücü farklı: nişan ve konum da değişir
export const WEAPONS = {
  pistol: { name: 'TOHUMLUK', icon: 'pistol', mag: 12, rate: 0.19, dmg: 28, pellets: 1, spread: 0.002, reload: 1.0, push: 2.2, pow: 1, text: 'Dengeli. Kafayı orta mesafeye atar.' },
  shotgun: { name: 'ÇİFTE', icon: 'shotgun', mag: 5, rate: 0.85, dmg: 17, pellets: 9, spread: 0.055, reload: 1.35, push: 5, pow: 1.35, heavy: 1, text: 'Yakında ezer. 12 metreden sonra kafa koparmaz.' },
  smg: { name: 'BİÇER', icon: 'smg', mag: 32, rate: 0.085, dmg: 11, pellets: 1, spread: 0.028, reload: 1.3, push: 0.7, pow: 0.5, text: 'Çok hızlı. Kafa olduğu yere düşer.' },
  rail: { name: 'UZUNMENZİL', icon: 'rail', mag: 4, rate: 0.85, dmg: 130, pellets: 1, spread: 0, reload: 1.5, push: 6, pow: 1.75, pierce: 5, heavy: 1, text: 'Her şeyi deler. Tek atışta bir sıra kafa.' },
  melon: { name: 'GÜLLE', icon: 'melon', mag: 3, rate: 0.9, dmg: 130, pellets: 1, spread: 0, reload: 1.7, push: 0, pow: 1, lob: 1, heavy: 1, text: 'Patlayıcı. Kafaları havaya diker.' },
  cannon: { name: 'KAFA TOPU', icon: 'cannon', mag: 5, rate: 0.5, dmg: 75, pellets: 1, spread: 0, reload: 1.3, push: 4, pow: 1, head: 1, lock: 1, text: say('Sağ tık kafayı söküp çeker, sol tık fırlatır. ', 'Çekme düğmesi kafayı söker, ateş fırlatır. ') + 'Çektiğin kafa saksıya girerse tohum olur.' },
  scythe: { name: 'TIRPAN', icon: 'scythe', mag: 1, rate: 0.5, dmg: 90, pellets: 1, spread: 0, reload: 1, push: 6, pow: 1, melee: 1, reach: 4.2, cleave: 5, lock: 1, text: 'Yakından biçer, mermi istemez. ' + say('Sağ tık', 'Ok düğmesi') + ' fırlatır: önündekileri biçip eline döner.' },
  bow: { name: 'ARBALET', icon: 'bow', mag: 4, rate: 0.7, dmg: 110, pellets: 1, spread: 0, reload: 1.35, push: 5, pow: 1, pin: 1, lock: 1, text: 'Kafayı ağaca ya da yere çiviler. Yanına düşman gelince patlar, tohumu yakındaki saksıya uçar.' },
  hose: { name: 'HORTUM', icon: 'hose', mag: 80, rate: 0.06, dmg: 3, pellets: 1, spread: 0, reload: 0.95, push: 1, pow: 1, hose: 1, lock: 1, text: 'Hasarı az, kafayı büyütür. Büyüyen kafa iki tohum sayılır. Ateş topunu söndürür.' },
  flame: { name: 'ALEV MAKİNESİ', icon: 'flame', mag: 100, rate: 0.06, dmg: 5, pellets: 1, spread: 0, reload: 1.6, push: 1, pow: 0.7, flame: 1, range: 9, text: 'Yakındaki sürüyü tutuşturur, yanan kafa kopar. Kalkan durdurmaz, miğferi eritir. ' + say('Sağ tık', 'Nişan') + ' alevi uzatır.' },
};

export const BIOMES = [
  { id: 'cayir', name: 'Hasat Tarlası', icon: 'cayir', pal: 0, air: { zen: '#40608c', hor: '#d8a878', sun: '#ffbf80', si: 4.6, fog: 0.0125, cl: 0.5 }, text: 'Sakin ve açık arazi', grav: 1, foe: 'orak' },
  { id: 'mantar', name: 'Sisli Koru', icon: 'mantar', pal: 1, air: { zen: '#56625c', hor: '#98a294', sun: '#ffe0b4', si: 2.7, fog: 0.024, cl: 0.85 }, text: 'Her yerde zıplatan traktör lastikleri', grav: 1, pads: 10, foe: 'sis' },
  { id: 'buz', name: 'Buzul', icon: 'buz', pal: 2, air: { zen: '#5a7a9c', hor: '#c0ccd8', sun: '#ffe4c8', si: 3.2, fog: 0.018, cl: 0.65 }, text: 'Zemin kayar, hızını koru', grav: 1, ice: 1, foe: 'kayan' },
  { id: 'kor', name: 'Kor', icon: 'kor', pal: 3, air: { zen: '#3a302e', hor: '#8c5a40', sun: '#ffb488', si: 4, fog: 0.019, cl: 0.8, fk: 0.5 }, text: 'Yer patlar, lav yakar. Düşmanı üstüne çek.', grav: 1, geyser: 1, lava: 1, foe: 'kostebek' },
  { id: 'ay', name: 'Ay Tozu', icon: 'ay', pal: 4, air: { zen: '#04070f', hor: '#26324a', sun: '#c0d0ff', si: 2.9, fog: 0.011, cl: 0.25, star: 1 }, text: 'Düşük yerçekimi, kafalar çok uzağa uçar', grav: 0.5, hm: 2.2, foe: 'seken' },
];

// Saksı bitkileri: 3 kafanın çoğunluğu türü belirler. Üçü aynıysa etki iki kat.
export const PLANTS = {
  piyon: { name: 'Nöbetçi Korkuluk', col: '#ff8a3c', fruit: 'Ateş hızı +%12', f: (G, k) => { G.stats.rate += 0.12 * k; } },
  zipzip: { name: 'Lastik Yığını', col: '#4fe8c8', fruit: 'Hız ve zıplama +%8', f: (G, k) => { G.stats.move += 0.08 * k; G.stats.jump += 0.05 * k; } },
  migfer: { name: 'Kalkan Ağacı', col: '#ffc53a', fruit: '+1 zırh', f: (G) => { G.armor = Math.min(3, G.armor + 1); } },
  tukuruk: { name: 'Öfke Ağacı', col: '#ff6fc4', fruit: 'Hasar +%15', f: (G, k) => { G.stats.dmg += 0.15 * k; } },
  sondurucu: { name: 'Ayaz Ağacı', col: '#5aa8ff', fruit: 'Şarjör +%20, hasar +%10', f: (G, k) => { G.stats.mag += 0.2 * k; G.stats.dmg += 0.1 * k; } },
  surpriz: { name: 'Karma Bahçe', col: '#ffffff', fruit: 'Bedava kart' },
};

// Tılsım: tura başlarken takılır, bir şey verir bir şey alır
export const TALIS = [
  { id: 'cizme', icon: 'wing', name: 'Yaylı Çizme', text: 'Havada bir kez daha zıplarsın', cost: 'Şarjör %25 küçük' },
  { id: 'torba', icon: 'kart', name: 'Tohum Torbası', text: 'Her dünyaya bir fazla kartla başlarsın', cost: 'Seviye atlamak %30 zor' },
  { id: 'nazar', icon: 'nazar', name: 'Nazar Boncuğu', text: 'Tura 2 zırhla başlarsın', cost: 'Saksılar kalp vermez' },
  { id: 'kum', icon: 'kum', name: 'Kum Saati', text: 'Gece bir dakika geç çöker', cost: 'Çekirdek kazancı %25 az' },
  { id: 'kovan', icon: 'bees', name: 'Cep Kovanı', text: 'Yanında hep bir arı gezer', cost: 'Ateş hızı %10 düşük' },
  { id: 'cam', icon: 'cam', name: 'Cam Fener', text: 'Hasarın iki kat', cost: 'Tura 2 kalple başlarsın' },
];
// Nadir kafalar: saksıya düşürünce koleksiyona girer
export const RARES = {
  altin: { name: 'Altın Kafa', where: 'Her yerde. 15 çekirdek verir', w: 3 }, ikiz: { name: 'İkiz Kafa', where: 'Her yerde. İki tohum sayılır', w: 2 },
  tas: { name: 'Taş Kafa', where: 'Hasat Tarlası', bio: 'cayir', w: 5 }, yosun: { name: 'Yosun Kafa', where: 'Sisli Koru', bio: 'mantar', w: 5 }, buz: { name: 'Buz Kafa', where: 'Buzul', bio: 'buz', w: 5 },
  magma: { name: 'Magma Kafa', where: 'Kor', bio: 'kor', w: 5 }, ay: { name: 'Ay Kafası', where: 'Ay Tozu', bio: 'ay', w: 5 }, golge: { name: 'Gölge Kafa', where: 'Yalnızca gece', night: 1, w: 8 },
  gul: { name: 'Gül Kafa', where: '3. dünyadan sonra', stage: 2, w: 2 }, kemik: { name: 'Kemik Kafa', where: 'Her yerde, çok seyrek', w: 0.5 },
};
// Günün Gezegeni kuralları: her gün ikisi seçilir
export const RULES = {
  hafif: ['ay', 'Düşük yerçekimi', 'Kafalar çok uzağa uçar'], kalabalik: ['tac', 'Kalabalık', 'Düşman üçte bir fazla'], seckin: ['zirh', 'Seçkinler', 'İri düşmanlar sık gelir'],
  gece: ['kum', 'Erken gece', 'Gece bir dakika erken çöker'], zengin: ['gold', 'Altın gün', 'Nadir kafalar 5 kat sık'], hizli: ['quick', 'Telaş', 'Herkes %20 hızlı, sen de'], cam: ['cam', 'Cam gün', '2 kalp, hasar %60 fazla'],
};

// Kart ilk alındığında iki seviye birden gelir: o anda gösterilen tam yazı
export const FIRST = {
  chain: 'Headshot yakındaki 2 düşmana yıldırım sıçratır', explode: 'Kafalar düştüğü yerde güçlü patlar', rico: 'Headshot mermisi uzaktaki 1 kafaya da seker', twin: '%30 ihtimalle ikinci bir kafa en yakın saksıya uçar',
  pull: 'Uçan kafalar geniş bir alandaki düşmanları peşinden sürükler', air: 'Havada vurduğun kafa etrafına bol yıldırım saçar', harvest: 'Atılırken içinden geçtiğin kafalar kopar, miğferliler dahil. +1 atılma', slam: say('C ile', 'Havadan') + ' yere çakılınca geniş bir alandaki kafalar kopar',
  wing: 'Havada iki kez daha zıplarsın', hunter: 'Iskalamadan yaptığın her headshot ateşini epey hızlandırır', recycle: 'Headshot şarjöre 2 mermi geri koyar', frost: 'Çiçekli zemin düşmanları neredeyse dondurur', thorn: 'Çiçekli zemin düşmanlara iyi hasar verir', bees: 'Senin için savaşan 2 arı',
  turret: 'Düşen kafalar sık sık ateş eden korkuluk olur', vamp: 'Her 15 headshot bir kalp doldurur', gum: 'Çemberi 5 metreye kadar kaçıran kafa da saksıya seker', split: 'Düşmana çarpan uçan kafa üçe bölünür', last: 'Şarjörün son mermisi 3 kat vurur, patlar ve kafa koparır', quick: 'Atılmak şarjörü tamamen doldurur',
  pot: 'Saksıya giren her kafa geniş bir alanı 6 saniye yavaşlatır', ghost: 'Atıldıktan sonra 1,2 saniye hasar almazsın', gold: 'Nadir kafalar 3 kat sık gelir', fury: 'İki kalp ve altında hasarın ve ateş hızın %50 artar', snipe: '12 metreden uzağa headshot: kafa iki tohum sayılır', jugg: 'Havada vurduğun kafa en yakın saksıya uçar',
  trail: 'Koştuğun yer geniş bir iz halinde çiçek açar', bomb: 'Bombacı patlaması sana zarar vermez ve iki kat geniş olur',
};

// Aşılama: bir silahla 40 kafa koparınca iki yoldan biri seçilir, tur boyunca kalır
export const GRAFTS = {
  pistol: [{ name: 'Taramalı', text: 'İki kat hızlı ateş eder, biraz dağılır', mod: { rate: 0.1, spread: 0.016 } }, { name: 'Ağır Tohum', text: 'Hasarı iki kat, arkadaki düşmana da işler. Biraz yavaşlar', mod: { dmg: 60, pierce: 2, rate: 0.26, push: 5 } }],
  shotgun: [{ name: 'Geri Tepen', text: 'Yere ateş edince seni havaya uçurur', mod: { kick: 1 } }, { name: 'Seken Kafa', text: 'Kopardığın kafa yere düşünce saksıya doğru seker', mod: { bounce: 1 } }],
  smg: [{ name: 'Dipsiz Şarjör', text: 'Şarjör iki kat', mod: { mag: 64 } }, { name: 'Kıvılcım', text: 'Her 6. isabet yakındaki iki düşmana yıldırım atar', mod: { spark: 1 } }],
  rail: [{ name: 'Şaşmaz', text: 'Her atışta kopan ilk kafa en yakın saksıya uçar', mod: { home1: 1 } }, { name: 'Patlayan Uç', text: 'Mermi durduğu yerde patlar', mod: { tip: 1 } }],
  melon: [{ name: 'Salkım', text: 'Patlayınca üç küçük bombaya ayrılır', mod: { cluster: 1 } }, { name: 'Girdap', text: 'Patlamadan önce düşmanları içine çeker', mod: { vortex: 1 } }],
  cannon: [{ name: 'Geniş Ambar', text: 'Altı kafa taşır, kafayı iki kat hızlı söker', mod: { hold: 6, fast: 2 } }, { name: 'Fitilli Kafa', text: 'Fırlattığın kafa düştüğü yerde patlar', mod: { fuse: 1 } }],
  scythe: [{ name: 'Uzun Sap', text: 'Daha uzağa yetişir, önündeki herkesi biçer, daha uzağa uçar', mod: { reach: 6, cleave: 9 } }, { name: 'Kan Hasadı', text: 'Biçtiğin her 12 kafa bir kalp doldurur', mod: { blood: 1 } }],
  bow: [{ name: 'Üçlü Yay', text: 'Yelpaze gibi üç ok atar', mod: { fan: 3 } }, { name: 'Dikenli Tuzak', text: 'Çivili kafa daha geniş ve iki kez patlar', mod: { spike: 1 } }],
  hose: [{ name: 'Kaynar Su', text: 'Kafa çok daha çabuk kopar, gövde haşlanır', mod: { boil: 1 } }, { name: 'Gübreli Su', text: 'Büyüyen kafa üç tohum sayılır', mod: { rich: 1 } }],
  flame: [{ name: 'Mavi Alev', text: 'Hasarı iki kat, miğferi anında eritir', mod: { dmg: 10, melt: 5, blue: 1 } }, { name: 'Közde Kabak', text: 'Yanan kafa bir tohum fazla sayılır', mod: { roast: 1 } }],
};
// Karakterler: her biri turun bir kuralını değiştirir
export const KISI = {
  bahce: { name: 'Bahçıvan', icon: 'saksi', text: 'Dolan her saksı bir kalp verir' },
  mezar: { name: 'Mezarcı', icon: 'mezar', text: 'Kopardığın her 7. kafa hortlayıp senin için savaşır. Saksılar kalp vermez' },
  ari: { name: 'Arıcı', icon: 'bees', text: 'Hep iki arın var, kopardıkları kafayı saksıya taşırlar. Silah hasarın %30 az' },
};
