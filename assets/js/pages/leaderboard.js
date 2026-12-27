// Genel sıralama sayfası.
import { DAILY_TOTAL, LIVE } from '../core/config.js';
import { istanbulDate } from '../core/time.js';
import { dayPoints, localTotal } from '../core/progress.js';
import { api, auth, apiFetch } from '../core/api.js';
import { esc, fmt, $, $$ } from '../core/ui.js';
import { showLogin } from '../ui/account.js';
import { lbRow } from './home.js';

let period = 'all';
const RULES = `<details class="panel rules"><summary>Puanlama nasıl hesaplanır?</summary><div class="rules-grid">
<div><b>Alarm Kartı</b><ul><li>Günün maçı: 3 bota karşı</li><li>1. olup kazanan: 120</li><li>2.: 75 · 3.: 45</li><li>İlk elenen: 20</li></ul></div>
<div><b>Bağlantı Kur</b><ul><li>0 hata: 100 · 1 hata: 85</li><li>2 hata: 70 · 3 hata: 55</li><li>Bitirememe: bulunan her grup 15</li></ul></div>
<div><b>Sayı Avı</b><ul><li>Tam isabet: 100</li><li>±1–5: 75 · ±6–10: 50</li><li>±11–25: 25 · daha uzak: 0</li></ul></div>
<div><b>Günün 5'lisi</b><ul><li>Her doğru cevap: 20</li><li>En fazla: 100</li></ul></div>
<div><b>Şeker Patlat</b><ul><li>Günün bölümü: 25 hamle</li><li>3★ (12.000+): 100 · 2★ (8.000+): 80</li><li>1★ (5.000+): 60 · altı: 15–45</li></ul></div>
</div><p class="note note-yellow">🏅 Aynı gün ${DAILY_TOTAL} oyunun hepsini bitirirsen <strong>+50 puan</strong>.</p>
<p class="muted small">Yalnızca günün bulmacası (Alarm Kartı'nda günün maçı) puan kazandırır; her biri bir kez sayılır. Serbest turlar alıştırmadır. Günler Türkiye saatine göre, "Bu hafta" pazartesi başlar.</p></details>`;

function load() {
  const rows = $('#lb-rows'); if (!rows) return;
  if (!LIVE) { rows.innerHTML = '<p class="muted lb-empty">Sıralama, site yayındayken burada görünür. Puanların bu cihazda saklanıyor.</p>'; return; }
  if (!api.checked) { rows.innerHTML = '<p class="muted lb-empty">Yükleniyor…</p>'; return; }
  if (!api.available) { rows.innerHTML = '<p class="muted lb-empty">Sıralamaya şu an ulaşılamıyor. Lütfen daha sonra tekrar dene.</p>'; return; }
  const want = period;
  rows.innerHTML = '<p class="muted lb-empty">Yükleniyor…</p>';
  apiFetch('/api/leaderboard?period=' + encodeURIComponent(want)).then(r => {
    const box = $('#lb-rows'); if (!box || want !== period) return;
    if (!r || !r.ok || !r.data) { box.innerHTML = '<p class="muted lb-empty">Sıralamaya şu an ulaşılamıyor. Lütfen daha sonra tekrar dene.</p>'; return; }
    const list = r.data.entries || [];
    box.innerHTML = list.length ? list.map(lbRow).join('') : '<p class="muted lb-empty">Bu dönemde henüz puan kazanan yok. İlk sırayı sen al! 🥇</p>';
    const me = r.data.me, out = $('#lb-me-out');
    if (out) out.innerHTML = me && !list.some(e => e.isMe) ? '<p class="muted">Senin sıran:</p>' + lbRow(me) : '';
  });
}

export function renderLeaderboard(app) {
  const dp = dayPoints(istanbulDate()), u = auth.signedIn && auth.user ? auth.user : null;
  app.innerHTML = `
<section class="band band-teal"><div class="wrap narrow">
  <p class="eyebrow">🏆 Maskeli genel sıralama</p><h1>Genel sıralama</h1><p class="lead">Günün bulmacalarını çöz, puan topla, zirveye oyna.</p>
  <div class="stats stats-3">
    <div class="stat"><span>Bugünkü puan</span><b>⭐ ${fmt(u ? Math.max(u.todayPoints || 0, dp.total) : dp.total)}</b></div>
    <div class="stat"><span>Toplam puan</span><b>${fmt(u ? u.totalPoints : localTotal())}</b></div>
    <div class="stat"><span>${u ? 'Sıralaman' : 'Hesap'}</span>${u ? `<b>#${fmt(u.rank)}</b><em>${esc(u.maskedName)}</em>` : '<button type="button" class="btn btn-dark" data-login>Giriş yap</button>'}</div>
  </div>
</div></section>
<section class="wrap narrow">
  <div class="tabs" role="tablist">${[['all', 'Tüm zamanlar'], ['week', 'Bu hafta'], ['today', 'Bugün']].map(([id, n]) => `<button type="button" role="tab" data-period="${id}" class="${id === period ? 'active' : ''}">${n}</button>`).join('')}</div>
  <div class="panel lb-table"><div class="lb-row lb-head"><div>#</div><div>Oyuncu</div><div>Çözülen</div><div>Puan</div></div><div id="lb-rows"></div></div>
  <div id="lb-me-out"></div>
  <p class="note note-teal">🔒 Sıralamada tüm adlar maskeli görünür; e-posta ve kimlik bilgileri saklanmaz, paylaşılmaz.</p>
  ${RULES}
</section>`;
  $$('[data-login]', app).forEach(b => b.addEventListener('click', showLogin));
  $$('[data-period]', app).forEach(b => b.addEventListener('click', () => {
    period = b.dataset.period;
    $$('[data-period]', app).forEach(x => x.classList.toggle('active', x === b));
    load();
  }));
  load();
}
export const refreshLeaderboard = load;
