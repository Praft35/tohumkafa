# Tohumkafa

Küçük gezegenlerde geçen, tarayıcıda çalışan 3D bir hayatta kalma nişancısı. Kabak kafalıların kafasını kopar, saksılara düşür, gezegeni çiçeklendirip patlat ve dördüncü dünyada Karanlık Kral'ı devir.

## Oyna

`tohumkafa.html` dosyasını indir ve Chrome ya da Edge ile aç. Kurulum gerekmez, bütün modeller ve sesler dosyanın içindedir.

| Tuş | Ne yapar |
|---|---|
| W A S D | Koş |
| Sol tık | Ateş |
| Sağ tık | Nişan al, tırpanı fırlat, Kafa Topu'yla kafa çek |
| Boşluk | Zıpla |
| Shift | Atıl |
| C | Havadan yere çakıl |
| 1 2 | Silah değiştir |
| R | Doldur |
| Q | Hazır olunca gezegeni patlat |
| E | Pazarda alışveriş yap |
| F | Tam ekran |

## Telefonda oyna

Oyun dokunmatik cihazı kendisi tanır: sol başparmak koşturur, sağ başparmak baktırır, düğmeler sağ alttadır. Telefon yatay tutulur.

1. GitHub'da Settings, Pages bölümünden dalı seçip yayını aç. Oyun `https://praft35.github.io/tohumkafa/` adresinde açılır.
2. iPhone'da adresi Safari ile aç, Paylaş menüsünden Ana Ekrana Ekle'yi seç. Android'de Chrome menüsünden Uygulamayı yükle.

İlk açılışta yaklaşık 21 MB iner, sonra internetsiz de açılır. Bilgisayarda telefon arayüzünü görmek için adresin sonuna `?dokun=1` ekle.

## Geliştir

```
npm install
node build.mjs          # tohumkafa.html, index.html ve sw.js üretir
node build.mjs serve    # http://localhost:5178
```

Kod `src/`, paketlenmiş modeller ve dokular `assets/pack.bin` içindedir. `test-bot.js` dengeyi ölçen botlardır.

## Kullanılan modeller

- Poly Haven (CC0): silah, eşya, taş, ağaç, bitki ve zemin taramaları
- Microsoft Rocketbox (MIT): karakterler, horoz ve hareketler
- OpenGameArt (CC0): balkabağı (hooded_kian), çifte, AKM, Lightning tüfeği, demir taç
- Yazılar: Grenze ve Rammetto One'dan türetilen Tohum Oyma (SIL OFL 1.1)
- Three.js (MIT)