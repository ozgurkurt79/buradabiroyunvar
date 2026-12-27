// Sekme başlığı ve arama motoru bilgileri, her sayfa için ayrı.
import { SITE, SITE_NAME, gameByRoute } from './config.js';
const DEFAULT_TITLE = SITE_NAME + ' — Günlük Türkçe Zekâ ve Kelime Oyunları';
const DEFAULT_DESC = "Her gün Türkiye saatiyle yenilenen 5 ücretsiz Türkçe oyun: Alarm Kartı, Bağlantı Kur, Sayı Avı, Günün 5'lisi ve Şeker Patlat. Puan kazan, maskeli genel sıralamada yerini al, serini koru!";
const EXTRA = {
  'dokuz-kapi': ['Dokuz Kapı — Büyük mü Küçük mü Kart Oyunu', 'Dokuz Kapı: sıradaki kart büyük mü küçük mü? Tek başına oyna ya da oda koduyla 2–6 arkadaşınla takım ya da zamana karşı yarış.'],
  siralama: ['Genel Sıralama', 'Burada Bir Oyun Var genel sıralaması: günün bulmacalarından puan topla, maskeli sıralamada yerini gör.'],
  arsiv: ['Geçmiş Bulmacalar Arşivi', "Kaçırdığın günlerin Bağlantı Kur, Sayı Avı ve Günün 5'lisi bulmacalarını ücretsiz çöz. Burada Bir Oyun Var bulmaca arşivi."]
};
const tag = (sel, attr, val) => { const el = document.querySelector(sel); if (el) el.setAttribute(attr, val); };
export function setMeta(route) {
  const g = gameByRoute(route);
  const m = g ? [g.title, g.meta] : EXTRA[route];
  const title = m ? m[0] + ' | ' + SITE_NAME : DEFAULT_TITLE;
  const desc = m ? m[1] : DEFAULT_DESC;
  const url = SITE + '/' + (m ? route : '');
  document.title = title;
  tag('meta[name="description"]', 'content', desc);
  tag('link[rel="canonical"]', 'href', url);
  tag('meta[property="og:url"]', 'content', url);
  tag('meta[property="og:title"]', 'content', title);
  tag('meta[property="og:description"]', 'content', desc);
}
