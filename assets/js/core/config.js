// Sitenin sabit bilgileri: oyunlar, adres, puan kuralları.
export const SITE = 'https://www.buradabiroyunvar.com';
export const SITE_NAME = 'Burada Bir Oyun Var';

// Sıra ana sayfadaki kart sırasıdır. Yeni oyun eklemek için buraya bir satır ve games/ altına bir dosya eklemek yeterli.
export const GAMES = [
  { id: 'alarm', route: 'alarm-karti', name: 'Alarm Kartı', color: '#e8412f', soft: '#ffe0d9',
    desc: 'Karaktere soda içir, geğirten kaybeder! Günün maçında 3 bota karşı oyna; arkadaşlarınla 2–6 kişi ya da çevrimiçi oda da var.',
    title: 'Alarm Kartı — Soda İçir, Geğiren Kaybeder',
    meta: 'Alarm Kartı: karaktere soda içir, geğirten kaybeder! Günün maçında 3 bota karşı oyna ya da arkadaşlarınla 2–6 kişilik çevrimiçi oda kur. Ücretsiz Türkçe kart oyunu.' },
  { id: 'baglanti', route: 'baglanti-kur', name: 'Bağlantı Kur', color: '#d9a521', soft: '#fbefc9',
    desc: '16 kelimeyi ortak özelliklerine göre 4 gruba ayır.',
    title: 'Bağlantı Kur — 16 Kelimeyi 4 Gruba Ayır',
    meta: 'Bağlantı Kur: 16 Türkçe kelimeyi ortak özelliklerine göre 4 gruba ayır. Her gün yeni bulmaca, 4 hata hakkı. Ücretsiz günlük kelime oyunu.' },
  { id: 'sayi', route: 'sayi-avi', name: 'Sayı Avı', color: '#3f7fd1', soft: '#ddeafb',
    desc: '6 sayıyla hedef sayıya ulaş. Tam isabet mümkün!',
    title: 'Sayı Avı — Günlük Sayı Bulmacası',
    meta: 'Sayı Avı: 6 sayı ve dört işlemle hedef sayıya ulaş. Her gün yeni hedef, tam isabet mümkün! Ücretsiz günlük Türkçe sayı oyunu.' },
  { id: 'besli', route: 'gunun-beslisi', name: "Günün 5'lisi", color: '#9b6bd1', soft: '#ece0f8',
    desc: 'Dil, kültür ve mantıktan 5 hızlı soru.',
    title: "Günün 5'lisi — Günlük 5 Soruluk Bilgi Yarışması",
    meta: "Günün 5'lisi: dil, kültür ve mantıktan 5 hızlı soru. Her gün yeni sorular, sonucunu arkadaşlarınla paylaş. Ücretsiz Türkçe bilgi yarışması." },
  { id: 'seker', route: 'seker-patlat', name: 'Şeker Patlat', color: '#ec4f9b', soft: '#fde0ee',
    desc: 'Aynı şekerleri eşleştir, özel şekerler ve kombolarla puan topla! 8×8 tahta.',
    title: 'Şeker Patlat — Şeker Eşleştirme Oyunu',
    meta: 'Şeker Patlat: aynı şekerleri eşleştir, özel şekerler ve kombolarla puan topla. 8×8 tahtada günün bölümü. Ücretsiz Türkçe eşleştirme oyunu.' }
];
export const DAILY_TOTAL = GAMES.length;
export const BONUS = 50;
export const gameById = id => GAMES.find(g => g.id === id);
export const gameByRoute = r => GAMES.find(g => g.route === r);

// Önizleme ya da dosyadan açılışta sunucu (giriş, sıralama) kapalıdır.
export const LIVE = /(^|\.)buradabiroyunvar\.com$/.test(location.hostname);
