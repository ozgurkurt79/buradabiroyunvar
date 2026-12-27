# Burada Bir Oyun Var — yeni sürüm

https://www.buradabiroyunvar.com — günlük Türkçe zekâ ve kelime oyunları.

## Yapı
- `index.html` — tek sayfa, gerçek adresler (/baglanti-kur, /siralama …)
- `assets/js/` — ES modülleri, derleme adımı yok
  - `core/` ayarlar, zaman, kayıt, API, yönlendirme
  - `games/` Bağlantı Kur, Sayı Avı, Günün 5'lisi ve ortak oyun kabuğu
  - `pages/` ana sayfa ve sıralama
  - `ui/` hesap, yardım, istatistik
- `assets/legacy/` Alarm Kartı motoru (değiştirilmedi)
- `assets/seker/` Şeker Patlat: kurallar, bölümler, çizimler, ses/efekt, ekran
- `data/games-data.js` bulmaca verileri
- Dokuz Kapı: `assets/js/games/kapi.js`, `kapi-rules.js`, `assets/css/kapi.css` (oda sunucusu bu depoda değil)
- `assets/css/`, `assets/fonts/` yeni tasarım (Baloo 2 + Nunito, OFL)

## Yayına almadan önce
- Paylaşım görseli `assets/og-image.png` canlı sitede var ama bu depoda yok; yayın paketine eklenmeli.
- Sunucu bilinmeyen adreslerde `index.html` döndürmeli (şu an öyle).
- `/api` Worker'ı değişmez. Puan kayıtları (`bbov:` anahtarları) eski siteyle uyumludur.
