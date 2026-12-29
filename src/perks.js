// Silaha özel güçlendirmeler: seviye kartlarında ve pazarda çıkar, yalnız o silahta çalışır. f: silahın değerlerini değiştirir
export const PERKS = {
  pistol: [
    { id: 'cekis', icon: 'quick', name: 'Hızlı Çekiş', max: 2, text: ['Kafa koparınca sonraki atış beklemeden hazır', 'Neredeyse hiç beklemez, şarjöre 1 mermi de döner'], f: (w, l) => { w.quick = l; if (l > 1) w.back = 1; } },
    { id: 'alti', icon: 'last', name: 'Altıncı Tohum', max: 2, text: ['Her 6. mermi değdiği yerde patlar', 'Her 3. mermi patlar'], f: (w, l) => { w.nth = l > 1 ? 3 : 6; } },
    { id: 'catal', icon: 'split', name: 'Çatal Namlu', max: 2, text: ['Her atışta yana bir mermi daha gider', 'Her atışta iki yana birer mermi daha gider'], f: (w, l) => { w.side = l; } },
    { id: 'civi', icon: 'zirh', name: 'Zırh Çivisi', max: 2, text: ['Miğfer ve zırha iki kat işler', 'Miğfer ve zırha üç kat işler'], f: (w, l) => { w.crack = l; } },
  ],
  shotgun: [
    { id: 'dar', icon: 'snipe', name: 'Dar Namlu', max: 2, text: ['17 metreden kafa koparır, tek atışta 3 kafa', '22 metreden kafa koparır, tek atışta 4 kafa'], f: (w, l) => { w.far = 12 + l * 5; w.many = 2 + l; w.spread *= 1 - l * 0.22; } },
    { id: 'ejder', icon: 'alev', name: 'Ejder Nefesi', max: 2, text: ['Saçma değen düşman tutuşur, yanarken kafası kopar', 'Tutuşan düşman iki kat hızlı yanar'], f: (w, l) => { w.burn = l; } },
    { id: 'tetik', icon: 'twin', name: 'Çifte Tetik', max: 1, text: ['Doldurduktan sonraki ilk atış iki kat saçma atar'], f: (w) => { w.first = 1; } },
    { id: 'agiz', icon: 'recycle', name: 'Ağız Dolusu', max: 2, text: ['Kopardığın her kafa 1 fişek geri verir', 'Kopardığın her kafa 2 fişek geri verir'], f: (w, l) => { w.back = l; } },
  ],
  smg: [
    { id: 'isi', icon: 'fury', name: 'Isınan Namlu', max: 3, text: ['Tetiği bırakmadıkça hızlanır, en çok %50', 'Tetiği bırakmadıkça hızlanır, en çok %80', 'Tetiği bırakmadıkça hızlanır, en çok %110'], f: (w, l) => { w.heat = 0.2 + l * 0.3; } },
    { id: 'kemer', icon: 'recycle', name: 'Sonsuz Kemer', max: 2, text: ['Kopardığın her kafa şarjöre 4 mermi koyar', 'Kopardığın her kafa şarjöre 8 mermi koyar'], f: (w, l) => { w.back = 4 * l; } },
    { id: 'delik', icon: 'turret', name: 'Delik Deşik', max: 2, text: ['Aynı düşmana 8. isabet nereden olursa olsun kafasını koparır', 'Aynı düşmana 5. isabet kafasını koparır'], f: (w, l) => { w.peck = l > 1 ? 5 : 8; } },
    { id: 'yakan', icon: 'alev', name: 'Yakan Uç', max: 2, text: ['Mermilerin düşmanı tutuşturur, yanarken kafası kopar', 'Tutuşan düşman iki kat hızlı yanar'], f: (w, l) => { w.burn = l; } },
  ],
  rail: [
    { id: 'sarj', icon: 'snipe', name: 'Dolu Nefes', max: 2, text: ['Dürbünde 0,9 saniye bekle: atış iki kat vurur, ilk düşmanda patlar', 'Dolu atış için dürbünde 0,45 saniye beklemek yeter'], f: (w, l) => { w.charge = l > 1 ? 0.45 : 0.9; } },
    { id: 'seri', icon: 'recycle', name: 'Şiş Kebap', max: 2, text: ['Tek atışta 2 kafa koparırsan mermi geri gelir', 'Sonraki atış da beklemeden hazır olur'], f: (w, l) => { w.skewer = l; } },
    { id: 'sok', icon: 'chain', name: 'Şok İzi', max: 2, text: ['Kopardığın her kafa yanındaki 1 düşmana yıldırım atar', 'Kopardığın her kafa 3 düşmana yıldırım atar'], f: (w, l) => { w.shock = l * 2 - 1; } },
    { id: 'av', icon: 'tac', name: 'Bekçi Avı', max: 2, text: ['Bekçilere ve Kral\'a %60 fazla işler', 'Bekçilere ve Kral\'a %120 fazla işler'], f: (w, l) => { w.king = 3 * l; } },
  ],
  melon: [
    { id: 'genis', icon: 'explode', name: 'Geniş Göbek', max: 2, text: ['Patlama %30 geniş', 'Patlama %60 geniş'], f: (w, l) => { w.rad = 1 + 0.3 * l; } },
    { id: 'yangin', icon: 'alev', name: 'Kor Çekirdek', max: 2, text: ['Patlamadan sağ çıkan tutuşur, yanarken kafası kopar', 'Tutuşan düşman iki kat hızlı yanar'], f: (w, l) => { w.burn = l; } },
    { id: 'zincir', icon: 'recycle', name: 'Bereket', max: 2, text: ['Tek patlamada 3 kafa koparırsan gülle geri gelir', 'Tek patlamada 2 kafa koparırsan gülle geri gelir'], f: (w, l) => { w.chain = 4 - l; } },
    { id: 'roket', icon: 'wing', name: 'Gülle Zıplaması', max: 1, text: ['Yakınında patlayan gülle seni havaya fırlatır, atılman dolar'], f: (w) => { w.rocket = 1; } },
  ],
  cannon: [
    { id: 'agir', icon: 'slam', name: 'Ağır Kafa', max: 2, text: ['Fırlattığın kafa 4 düşmana daha çarpar', 'Fırlattığın kafa 8 düşmana daha çarpar'], f: (w, l) => { w.bowl = 4 * l; } },
    { id: 'cift', icon: 'twin', name: 'Yan Namlular', max: 1, text: ['Her fırlatışta iki yana birer çürük kafa daha gider'], f: (w) => { w.trio = 1; } },
    { id: 'mide', icon: 'vamp', name: 'Tok Karın', max: 2, text: ['Çektiğin her 12 kafa bir kalp doldurur', 'Çektiğin her 7 kafa bir kalp doldurur'], f: (w, l) => { w.eat = l > 1 ? 7 : 12; } },
    { id: 'nefes', icon: 'pull', name: 'Uzun Nefes', max: 2, text: ['Kafaları 13 metreden söker', 'Kafaları 17 metreden söker'], f: (w, l) => { w.suckR = 9 + l * 4; } },
  ],
  scythe: [
    { id: 'doner', icon: 'recycle', name: 'Harman', max: 2, text: ['Her 4. savuruş çevrendeki herkesi biçer', 'Her 3. savuruş çevrendeki herkesi biçer'], f: (w, l) => { w.spin = 5 - l; } },
    { id: 'ruzgar', icon: 'harvest', name: 'Rüzgâr Ağzı', max: 2, text: ['Her 3. savuruş önünde 11 metreye kadar biçer', 'Her 2. savuruş önünde 14 metreye kadar biçer'], f: (w, l) => { w.gust = 4 - l; w.gustR = 8 + l * 3; } },
    { id: 'ritim', icon: 'hunter', name: 'Hasat Ritmi', max: 2, text: ['Bir savuruşta 3 kafa biçersen 3 saniye %35 hızlanırsın', 'Bir savuruşta 3 kafa biçersen 3 saniye %70 hızlanırsın'], f: (w, l) => { w.rush = 0.35 * l; } },
    { id: 'ters', icon: 'rico', name: 'İkinci Tur', max: 1, text: ['Fırlattığın tırpan kafa biçtiyse sana uğrayıp bir tur daha atar'], f: (w) => { w.again = 1; } },
  ],
  bow: [
    { id: 'delen', icon: 'ok', name: 'Delen Ok', max: 2, text: ['Ok 3 düşmanı deler', 'Ok 5 düşmanı deler'], f: (w, l) => { w.pierce = 1 + 2 * l; } },
    { id: 'kurma', icon: 'quick', name: 'Hızlı Kurma', max: 2, text: ['Kafa koparınca sonraki ok beklemeden hazır', 'Kafa koparınca sonraki ok hazır, ok da geri gelir'], f: (w, l) => { w.quick = 1; if (l > 1) w.back = 1; } },
    { id: 'ag', icon: 'storm', name: 'Yıldırım Kapanı', max: 2, text: ['Çivili kafa patlayınca 3 düşmana yıldırım atar', 'Çivili kafa patlayınca 6 düşmana yıldırım atar'], f: (w, l) => { w.web = 3 * l; } },
    { id: 'katran', icon: 'alev', name: 'Katranlı Uç', max: 2, text: ['Ok değen düşman tutuşur, yanarken kafası kopar', 'Tutuşan düşman iki kat hızlı yanar'], f: (w, l) => { w.burn = l; } },
  ],
  hose: [
    { id: 'genis', icon: 'pull', name: 'Geniş Başlık', max: 2, text: ['Su aynı anda 5 düşmana işler', 'Su aynı anda 7 düşmana işler'], f: (w, l) => { w.jets = 3 + 2 * l; } },
    { id: 'akim', icon: 'chain', name: 'Elektrikli Su', max: 2, text: ['Kopan kafa 2 düşmana yıldırım atar', 'Kopan kafa 4 düşmana yıldırım atar'], f: (w, l) => { w.shock = 2 * l; } },
    { id: 'dev', icon: 'explode', name: 'Şişen Kabak', max: 2, text: ['Büyütüp kopardığın kafa patlar', 'Büyütüp kopardığın kafa patlar ve yeni kafalar koparır'], f: (w, l) => { w.bang = l; } },
    { id: 'geri', icon: 'recycle', name: 'Kapalı Devre', max: 2, text: ['Kopan her kafa depoya 12 su koyar', 'Kopan her kafa depoya 24 su koyar'], f: (w, l) => { w.back = 12 * l; } },
  ],
  flame: [
    { id: 'uzun', icon: 'snipe', name: 'Uzun Alev', max: 2, text: ['Alev 12 metreye uzanır', 'Alev 15 metreye uzanır'], f: (w, l) => { w.range += 3 * l; } },
    { id: 'salgin', icon: 'chain', name: 'Yangın Salgını', max: 2, text: ['Yanan düşman 2,5 metre yanındakini de tutuşturur', 'Yanan düşman 4 metre yanındakini de tutuşturur'], f: (w, l) => { w.plague = 1 + 1.5 * l; } },
    { id: 'yag', icon: 'trail', name: 'Kızgın Yağ', max: 2, text: ['Alevin değdiği yer 3 saniye yanar, üstüne basan tutuşur', 'Yer 6 saniye yanar'], f: (w, l) => { w.oil = 3 * l; } },
    { id: 'barut', icon: 'explode', name: 'Barutlu Kabak', max: 2, text: ['Yanarak kopan kafa patlar', 'Yanarak kopan kafa patlar ve yeni kafalar koparır'], f: (w, l) => { w.bang = l; } },
  ],
};

// Tuhafiye: yalnız pazarda satılan, turun gidişini değiştiren eşyalar. Yarı fiyatına geri satılır
export const CURIOS = [
  { id: 'kumbara', icon: 'akce', name: 'Kumbara', cost: 45, text: 'Cebindeki her 25 akçe hasarını %5 artırır, en çok %40' },
  { id: 'horoz', icon: 'ay', name: 'Gece Horozu', cost: 40, text: 'Gece çökünce hasarın ve ateş hızın %40 artar' },
  { id: 'nal', icon: 'nazar', name: 'Paslı Nal', cost: 50, text: 'Her dünyada yediğin ilk darbe boşa gider' },
  { id: 'catal', icon: 'patla', name: 'Eğri Çatal', cost: 50, text: 'Dolan her saksı çevresindeki kafaları koparır' },
  { id: 'sapka', icon: 'gold', name: 'Bayramlık Şapka', cost: 45, text: 'Canın tam doluyken hasarın %30 artar' },
  { id: 'duduk', icon: 'quick', name: 'Çoban Düdüğü', cost: 40, text: 'Silah değiştirince 3 saniye %50 hızlı ateş edersin' },
  { id: 'ayna', icon: 'cam', name: 'Kırık Ayna', cost: 55, text: 'Kopardığın her 10. kafa yakındaki 3 kafayı da koparır' },
  { id: 'gubre', icon: 'saksi', name: 'Gübre Çuvalı', cost: 40, text: 'Üçleme yapınca 20 akçe ve bir zırh kazanırsın' },
  { id: 'canak', icon: 'vamp', name: 'Kan Çanağı', cost: 35, text: 'Bir kalbin eksilir, hasarın %35 artar', f: (G) => { G.maxHp--; G.hp = Math.min(G.hp, G.maxHp); }, undo: (G) => { G.maxHp++; }, ok: (G) => G.maxHp > 2 },
  { id: 'cuval', icon: 'sandik', name: 'Yırtık Kese', cost: 30, text: 'Akçe kazancın %50 artar. Vurulunca 6 akçe düşürürsün' },
];
