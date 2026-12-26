// Üst menüdeki hesap düğmesi, Google ile giriş ve hesap penceresi.
import { LIVE } from '../core/config.js';
import { api, auth, apiPost, setUser, syncScores, refreshMe } from '../core/api.js';
import { esc, fmt, toast, openModal, closeModal, $ } from '../core/ui.js';
import { GOOGLE_G } from './icons.js';
import { href } from '../core/router.js';

let gis = null;
function loadGis() {
  if (gis) return gis;
  gis = new Promise(resolve => {
    if (window.google && google.accounts && google.accounts.id) return resolve(true);
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => resolve(true); s.onerror = () => resolve(false);
    document.head.appendChild(s);
  });
  return gis;
}
async function onCredential(resp) {
  if (!resp || !resp.credential) return;
  const r = await apiPost('/api/auth/google', { credential: resp.credential });
  if (r && r.ok && r.data && r.data.user) {
    closeModal(); setUser(r.data.user);
    toast('Hoş geldin, ' + r.data.user.maskedName + '! 👋');
    await syncScores(true); await refreshMe();
  } else toast('Google ile giriş yapılamadı. Lütfen tekrar dene.');
}
async function renderGoogleButton(box) {
  const ok = await loadGis();
  if (!ok || !(window.google && google.accounts && google.accounts.id)) { box.innerHTML = '<p class="muted">Google giriş bileşeni yüklenemedi. Lütfen daha sonra tekrar dene.</p>'; return; }
  google.accounts.id.initialize({ client_id: api.config.googleClientId, callback: onCredential, ux_mode: 'popup', auto_select: false });
  box.innerHTML = '';
  google.accounts.id.renderButton(box, { type: 'standard', theme: document.documentElement.dataset.theme === 'dark' ? 'filled_black' : 'outline', size: 'large', text: 'signin_with', shape: 'pill', locale: 'tr' });
}
const PRIVACY = '<div class="note note-teal">🔒 Sıralamada adın her zaman maskeli görünür (ör. <em>Ö*** K***</em>). E-posta adresin ve tam adın saklanmaz, paylaşılmaz.</div>';

export function showLogin() {
  const enabled = api.available && api.config.googleEnabled && api.config.googleClientId;
  let h;
  if (!LIVE) h = '<p>Bu önizlemede giriş kapalı. Puanların bu cihazda saklanıyor.</p>';
  else if (enabled) h = '<p>Google hesabınla giriş yap; puanların hesabına kaydedilsin ve <strong>genel sıralamada</strong> yerini al.</p><div id="gsi-btn" class="gsi-btn"><p class="muted">Google yükleniyor…</p></div>';
  else if (api.checked && !api.available) h = '<p>Giriş servisine şu an ulaşılamıyor. Puanların bu cihazda kaydedilmeye devam ediyor.</p>';
  else if (!api.checked) h = '<p class="muted">Bağlantı kontrol ediliyor…</p>';
  else h = '<p>Google ile giriş henüz açılmadı. Puanların bu cihazda kaydediliyor; giriş açılınca hesabına aktarılır.</p>';
  openModal('Google ile giriş', h + PRIVACY + '<div class="btn-row"><button type="button" class="btn btn-ghost" data-close-modal>Tamam</button></div>');
  if (enabled) renderGoogleButton($('#gsi-btn'));
}

function showAccount() {
  const u = auth.user || {};
  const body = openModal('Hesabım', '<div class="acct-hero"><div class="avatar">' + esc((u.maskedName || '?').charAt(0)) + '</div><div><div class="acct-name">' + esc(u.maskedName) + '</div><div class="muted">Sıralamada böyle görünürsün</div></div></div>' +
    '<div class="stat-grid"><div><b>' + fmt(u.totalPoints) + '</b><span>Toplam puan</span></div><div><b>' + fmt(u.todayPoints) + '</b><span>Bugün</span></div><div><b>#' + fmt(u.rank) + '</b><span>Sıralama</span></div><div><b>' + fmt(u.gamesPlayed) + '</b><span>Oyun</span></div></div>' +
    '<form id="nick-form" class="nick-form"><label for="nick-input"><strong>Takma ad</strong> <span class="muted">(isteğe bağlı)</span></label>' +
    '<div class="nick-row"><input id="nick-input" type="text" maxlength="30" placeholder="Örn. Bulmaca Ustası" autocomplete="off"><button type="submit" class="btn btn-dark">Kaydet</button></div>' +
    '<p class="muted small">Takma adın da maskelenir (ör. <em>B*** U***</em>). Boş bırakıp kaydedersen Google adının maskeli hâline dönersin.</p></form>' + PRIVACY +
    '<div class="btn-row"><a class="btn btn-primary" href="' + href('siralama') + '" data-close-modal>🏆 Sıralamayı gör</a><button type="button" class="btn btn-ghost" id="btn-logout">Çıkış yap</button></div>');
  $('#nick-form', body).addEventListener('submit', async e => {
    e.preventDefault();
    const v = $('#nick-input', body).value;
    const r = await apiPost('/api/auth/nickname', { nickname: v });
    if (r && r.ok && r.data && r.data.user) { setUser(r.data.user); toast(v.trim() ? 'Takma adın kaydedildi: ' + r.data.user.maskedName : 'Maskeli Google adına dönüldü.'); showAccount(); }
    else toast('Takma ad kaydedilemedi.');
  });
  $('#btn-logout', body).addEventListener('click', async () => {
    await apiPost('/api/auth/logout', {});
    try { google.accounts.id.disableAutoSelect(); } catch (e) {}
    closeModal(); setUser(null); toast('Çıkış yapıldı.');
  });
}

export function renderAccountButton() {
  const box = $('#acct'); if (!box) return;
  if (auth.signedIn && auth.user) {
    box.innerHTML = '<button type="button" class="acct-btn signed" aria-label="Hesabım: ' + esc(auth.user.maskedName) + '"><span>' + esc(auth.user.maskedName) + '</span><span class="acct-pts">⭐ ' + fmt(auth.user.totalPoints) + '</span></button>';
    box.firstChild.addEventListener('click', showAccount);
  } else {
    box.innerHTML = '<button type="button" class="acct-btn" aria-label="Google ile giriş">' + GOOGLE_G + '<span class="acct-label">Giriş yap</span></button>';
    box.firstChild.addEventListener('click', showLogin);
  }
}
