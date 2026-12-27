// Ziyaretçi ölçümü: Cloudflare Web Analytics (çerez kullanmaz, kimlik toplamaz).
// Cloudflare panelinde "Web Analytics" açıldığında, site Cloudflare üzerinden yayınlandığı için
// ölçüm kodu çoğu zaman kendiliğinden eklenir; o durumda burada bir şey yapmak gerekmez.
// Kendiliğinden eklenmezse panelin verdiği site anahtarını (token) aşağıya yaz.
// Sayfalar gerçek adreslerle açıldığı için (/baglanti-kur, /sayi-avi …) panelde her oyunun ziyareti ayrı görünür.
import { LIVE } from './config.js';

export const CF_ANALYTICS_TOKEN = '';

export function initAnalytics() {
  if (!LIVE || !CF_ANALYTICS_TOKEN || document.querySelector('script[data-cf-beacon]')) return;
  const s = document.createElement('script');
  s.defer = true;
  s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  s.setAttribute('data-cf-beacon', JSON.stringify({ token: CF_ANALYTICS_TOKEN, spa: true }));
  document.head.appendChild(s);
}
