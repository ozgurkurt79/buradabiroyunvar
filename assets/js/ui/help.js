// "Nasıl oynanır" ve "Hakkında" metinleri.
import { DAILY_TOTAL } from '../core/config.js';
import { openModal } from '../core/ui.js';

const HELP = {
  home: `<p>Her gün <strong>Türkiye saatiyle gece yarısı</strong> ${DAILY_TOTAL} yeni oyun gelir. Hepsini bitirip günlük serini büyüt!</p><p><strong>Serbest oyna</strong> ile günün bulmacası dışında ek turlar oynayabilirsin; bunlar günlük sonucunu değiştirmez.</p>`,
  alarm: `<h3>Alarm Kartı</h3><ul><li>2–6 kişiyle oynanır; herkese 4 kart dağıtılır. Oynadığın kartın yerine desteden yenisini çekersin.</li><li>Sayı kartı (1–5) oynarsan ekrandaki karaktere kartın değeri kadar dokunup soda içirirsin.</li><li>Karakter gizli bir sınıra ulaşınca <strong>geğirir</strong>!</li><li><strong>Ani ölüm</strong> modunda geğirten kaybeder; <strong>eleme</strong> modunda geğirten elenir ve tek kişi kalana kadar sürer.</li><li><strong>Pas</strong> sırayı soda içirmeden geçirir. <strong>Yön değiştir</strong> ve <strong>atlat</strong> 3+ kişide çalışır; 2 kişi kalınca sıra normal geçer.</li><li><strong>Günün maçı</strong> 3 bota karşıdır ve puan kazandırır. Arkadaşlarınla aynı cihazda ya da çevrimiçi odada da oynayabilirsin.</li></ul>`,
  baglanti: `<h3>Bağlantı Kur</h3><ul><li>16 kelime arasında ortak özelliği olan 4'er kelimelik 4 grup var.</li><li>4 kelime seç ve <strong>Gönder</strong>'e bas. 4 hata hakkın var.</li><li>Gruplar zorluğa göre renklenir: sarı kolay, yeşil orta, mavi zor, mor çok zor.</li><li>3 kelimen doğruysa "1 kelime uzaktasın!" uyarısı görürsün.</li></ul>`,
  sayi: `<h3>Sayı Avı</h3><ul><li>6 sayıyı kullanarak hedef sayıya ulaş.</li><li>Bir sayıya, bir işleme (+ − × ÷) ve ikinci sayıya dokun; sonuç yeni bir sayı olarak eklenir.</li><li>Ara sonuçlar yalnızca pozitif tam sayı olabilir. Her sayıyı en fazla bir kez kullanırsın, hepsini kullanmak zorunda değilsin.</li><li>Bitirince ya da pes edince örnek bir çözüm gösterilir.</li></ul>`,
  besli: `<h3>Günün 5'lisi</h3><ul><li>Dil, deyimler, coğrafya, tarih, bilim ve mantıktan 5 soru.</li><li>Her cevaptan sonra kısa bir açıklama görürsün. Puanın 5 üzerinden hesaplanır.</li></ul>`,
  seker: `<h3>Şeker Patlat</h3><ul><li>Şekeri komşusuna kaydır ya da önce şekere, sonra komşusuna dokun; 3 veya daha fazla aynı şekeri yan yana getir. Eşleşme olmazsa hamle geri alınır.</li><li><strong>4'lü</strong> eşleşme çizgili şeker (bütün sırayı siler), <strong>L ya da T</strong> bomba şeker, <strong>5'li</strong> eşleşme gökkuşağı şekeri yapar. İki özel şekeri birbiriyle değiştirerek büyük kombolar kur.</li><li><strong>Günün bölümü:</strong> 25 hamle; 1★ 1.600, 2★ 2.400 (hedef), 3★ 3.400 puan.</li><li><strong>Macera:</strong> her bölümün hedefi var: şeker topla, balon patlat (yanında eşleşme yap), buz kır (üstündeki şekeri patlat). <strong>Tokmak</strong> hamle harcamadan tek kare patlatır; bir bölümü 3 yıldızla bitirince yenisini kazanırsın.</li><li>Biraz beklersen ipucu yanar; hamle kalmazsa tahta karışır. Klavyede ok tuşları ve Enter ile de oynanır.</li></ul>`
};
export function showHelp(which) {
  openModal('Nasıl oynanır?', HELP[which] || (HELP.home + HELP.alarm + HELP.baglanti + HELP.sayi + HELP.besli + HELP.seker));
}
export function showAbout() {
  openModal('Hakkında', `<p><strong>Burada Bir Oyun Var</strong>, her gün Türkiye saatiyle yenilenen ücretsiz Türkçe zekâ ve kelime oyunları sunar.</p>
<p>İlerlemen ve istatistiklerin kendi tarayıcında saklanır. Google ile giriş yaparsan günlük oyunlarının puanları sıralama için sunucuya da kaydedilir; sıralamada adın her zaman maskeli görünür.</p>
<p>Bir hata fark edersen bize bildirmekten çekinme.</p>`);
}
