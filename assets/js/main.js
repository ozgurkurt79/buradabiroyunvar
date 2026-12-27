// Burada Bir Oyun Var: uygulamanın giriş noktası.
import { GAMES, gameByRoute } from './core/config.js';
import { istanbulDate, countdown } from './core/time.js';
import { initApi, onChange } from './core/api.js';
import { start, current, href } from './core/router.js';
import { setMeta } from './core/meta.js';
import { initModal, toast, $, $$ } from './core/ui.js';
import { renderAccountButton } from './ui/account.js';
import { showHelp, showAbout } from './ui/help.js';
import { showStats } from './ui/stats.js';
import { renderHome, refreshHome } from './pages/home.js';
import { renderLeaderboard, refreshLeaderboard } from './pages/leaderboard.js';
import { play, leaveGame, currentSession, isArchiveDate } from './games/shell.js';
import { renderArchive } from './pages/archive.js';
import { initA11y, showA11y } from './core/a11y.js';
import { initAnalytics } from './core/analytics.js';
import { initInstall, installNow, refreshInstallButton } from './ui/install.js';
import { initLegacy, enterLegacy, leaveLegacy } from './games/legacy.js';
import baglanti from './games/baglanti.js';
import sayi from './games/sayi.js';
import besli from './games/besli.js';
import { renderKapi, leaveKapi } from './games/kapi.js';

const SMALL = { baglanti, sayi, besli };
const app = $('#app');
let route = null, today = istanbulDate(), shown = false;

function show({ route: r, query }) {
  route = r;
  setMeta(r);
  const g = gameByRoute(r);
  $$('[data-nav]').forEach(a => {
    const on = a.dataset.nav === (g ? g.id : r || 'home');
    a.classList.toggle('active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  leaveLegacy(); leaveGame(); leaveKapi();
  const tarih = new URLSearchParams(query).get('tarih');
  if (g && SMALL[g.id]) play(app, SMALL[g.id], isArchiveDate(tarih) ? { archive: tarih } : {});
  else if (g && enterLegacy(g.id, query)) { /* Alarm Kartı / Şeker Patlat */ }
  else if (r === 'dokuz-kapi') renderKapi(app, query);
  else if (r === 'siralama') renderLeaderboard(app);
  else if (r === 'arsiv') renderArchive(app, query);
  else renderHome(app);
  refreshInstallButton();
  window.scrollTo(0, 0);
  // Sayfa değişince klavye ve ekran okuyucu yeni içeriğin başına geçsin (ilk açılış hariç)
  if (shown) app.focus({ preventScroll: true });
  shown = true;
}

// Tema
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('bbov:theme', t); } catch (e) {}
  const m = $('meta[name="theme-color"]'); if (m) m.content = t === 'dark' ? '#17142a' : '#ffd23f';
  $('#btn-theme').setAttribute('aria-label', t === 'dark' ? 'Açık temaya geç' : 'Koyu temaya geç');
}
$('#btn-theme').addEventListener('click', () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
applyTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

// Menü bağlantılarını o anki adres biçimine çevir (önizlemede #oyun, canlıda /oyun)
$$('a[data-nav]').forEach(a => { const id = a.dataset.nav, g = GAMES.find(x => x.id === id); a.href = href(g ? g.route : id === 'home' ? '' : id); });
initModal();
$('#btn-stats').addEventListener('click', () => showStats());
$('#btn-help').addEventListener('click', () => { const g = gameByRoute(route); showHelp(g ? g.id : 'home'); });
$$('[data-open]').forEach(b => b.addEventListener('click', () => b.dataset.open === 'about' ? showAbout() : b.dataset.open === 'a11y' ? showA11y() : showHelp('home')));
// Ana sayfadaki "Telefona ekle" düğmesi her çizimde yeniden oluşur
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-install]')) installNow(); });
initA11y();
initInstall();
initAnalytics();

// Sunucu bilgisi gelince ilgili parçaları tazele
onChange(() => {
  renderAccountButton();
  if (route === 'siralama') refreshLeaderboard();
  else if (!route) refreshHome();
});

// Geri sayım ve gece yarısı yenilemesi
setInterval(() => {
  const d = istanbulDate();
  if (d !== today) { today = d; if (route !== 'dokuz-kapi') show(current()); toast('Yeni günün bulmacaları hazır! 🎉'); return; }
  const t = countdown();
  $$('.countdown-val').forEach(el => { el.textContent = t; });
}, 1000);

renderAccountButton();
if (!window.OYUN_VERISI) app.innerHTML = '<div class="wrap"><p>Oyun verileri yüklenemedi. Sayfayı yenilemeyi dene.</p></div>';
else {
  initLegacy();
  start(show);
  initApi();
}
window.BBOV_APP = { currentSession };
