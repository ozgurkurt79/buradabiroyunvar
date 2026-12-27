// Burada Bir Oyun Var: çevrimdışı çalışma ve telefona kurulum için hizmet çalışanı.
// Sayfalar ve kod önce internetten alınır (her zaman güncel sürüm); internet yoksa son kopya kullanılır.
// Yazı tipleri ve simgeler değişmediği için doğrudan önbellekten gelir.
// Yeni bir sürüm yayınlarken SURUM değerini artır.
const SURUM = 'bbov-v5';
const KABUK = [
  '/', '/index.html', '/manifest.webmanifest', '/data/games-data.js',
  '/assets/favicon.svg', '/assets/icons/icon-192.png',
  '/assets/css/base.css', '/assets/css/games.css', '/assets/css/alarm.css', '/assets/css/seker.css', '/assets/css/kapi.css',
  '/assets/fonts/baloo-2-latin-wght-normal.woff2', '/assets/fonts/nunito-latin-wght-normal.woff2',
  '/assets/fonts/baloo-2-latin-ext-wght-normal.woff2', '/assets/fonts/nunito-latin-ext-wght-normal.woff2',
  '/assets/legacy/alarm.js', '/assets/seker/logic.js', '/assets/seker/levels.js', '/assets/seker/art.js', '/assets/seker/fx.js', '/assets/seker/game.js',
  '/assets/js/main.js', '/assets/js/core/api.js', '/assets/js/core/config.js', '/assets/js/core/meta.js',
  '/assets/js/core/progress.js', '/assets/js/core/router.js', '/assets/js/core/store.js', '/assets/js/core/time.js',
  '/assets/js/core/ui.js', '/assets/js/core/a11y.js', '/assets/js/core/analytics.js',
  '/assets/js/games/baglanti.js', '/assets/js/games/besli.js', '/assets/js/games/legacy.js',
  '/assets/js/games/sayi.js', '/assets/js/games/kapi.js', '/assets/js/games/kapi-rules.js', '/assets/js/games/shell.js', '/assets/js/pages/archive.js', '/assets/js/pages/home.js',
  '/assets/js/pages/leaderboard.js', '/assets/js/ui/account.js', '/assets/js/ui/help.js', '/assets/js/ui/icons.js',
  '/assets/js/ui/stats.js', '/assets/js/ui/install.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SURUM).then(c => Promise.all(KABUK.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== SURUM).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const sabit = url => /\/assets\/(fonts|icons)\//.test(url.pathname);

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  if (sabit(url)) {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => { const k = res.clone(); caches.open(SURUM).then(c => c.put(req, k)); return res; })));
    return;
  }
  e.respondWith(fetch(req).then(res => {
    // Sayfa açılışında yalnızca HTML yanıtı çevrimdışı kabuğun yerine geçer (ör. robots.txt açmak onu bozmasın)
    const sayfa = req.mode === 'navigate';
    if (res.ok && res.type === 'basic' && (!sayfa || (res.headers.get('content-type') || '').includes('text/html'))) { const k = res.clone(); caches.open(SURUM).then(c => c.put(sayfa ? '/index.html' : req, k)); }
    return res;
  }).catch(() => caches.match(req.mode === 'navigate' ? '/index.html' : req, { ignoreSearch: req.mode === 'navigate' })
    .then(r => r || (req.mode === 'navigate' ? caches.match('/') : Response.error()))));
});
