// Sayfa adresleri. Canlı sitede gerçek adresler (/baglanti-kur), önizlemede #baglanti-kur kullanılır.
// Eski #/oyun bağlantıları (davet bağlantıları dahil) yeni adrese çevrilir.
import { LIVE } from './config.js';

const PATH_MODE = LIVE && typeof history.pushState === 'function';
let handler = () => {};

export function href(route, query = '') {
  const q = query ? '?' + query : '';
  if (PATH_MODE) return '/' + (route || '') + q;
  return '#' + (route || 'ana-sayfa') + (q ? q : '');
}
export function current() {
  let raw;
  if (PATH_MODE) raw = location.pathname.replace(/^\/+|\/+$/g, '') + location.search;
  else raw = location.hash.replace(/^#\/?/, '');
  if (raw === 'ana-sayfa' || raw === 'index.html') raw = '';
  const i = raw.indexOf('?');
  return { route: i >= 0 ? raw.slice(0, i) : raw, query: i >= 0 ? raw.slice(i + 1) : '' };
}
function migrateOldHash() {
  // #/alarm-karti?room=ABCD gibi eski bağlantılar
  if (location.hash.startsWith('#/')) {
    const raw = location.hash.slice(2);
    const i = raw.indexOf('?');
    const route = (i >= 0 ? raw.slice(0, i) : raw).replace(/^kelime-avi$/, 'alarm-karti');
    const query = i >= 0 ? raw.slice(i + 1) : '';
    history.replaceState(null, '', PATH_MODE ? href(route, query) : location.pathname + location.search + href(route, query));
  }
}
export function go(route, query = '') {
  if (PATH_MODE) { history.pushState(null, '', href(route, query)); fire(); }
  else location.hash = href(route, query);
}
function fire() { migrateOldHash(); handler(current()); }

export function start(onRoute) {
  handler = onRoute;
  window.addEventListener('hashchange', fire);
  window.addEventListener('popstate', fire);
  if (PATH_MODE) {
    // Sitedeki bağlantılara tıklayınca sayfayı yenilemeden geç
    document.addEventListener('click', e => {
      const a = e.target.closest && e.target.closest('a[href]');
      if (!a || a.target || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      const h = a.getAttribute('href');
      if (h.startsWith('#/')) { e.preventDefault(); const r = h.slice(2); const i = r.indexOf('?'); go(i >= 0 ? r.slice(0, i) : r, i >= 0 ? r.slice(i + 1) : ''); return; }
      if (h.startsWith('/') && !h.startsWith('//') && !/\.[a-z0-9]+$/i.test(h.split('?')[0])) { e.preventDefault(); const r = h.slice(1); const i = r.indexOf('?'); go(i >= 0 ? r.slice(0, i) : r, i >= 0 ? r.slice(i + 1) : ''); }
    });
  }
  fire();
}
