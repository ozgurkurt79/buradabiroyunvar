// Ana sayfa.
import { GAMES, DAILY_TOTAL, BONUS, SITE, LIVE } from '../core/config.js';
import { daily } from '../core/store.js';
import { istanbulDate, turkishDate, countdown, shortDate } from '../core/time.js';
import { status, completedCount, streak, dayPoints, localTotal, gamePoints, summary } from '../core/progress.js';
import { api, auth, apiFetch } from '../core/api.js';
import { href } from '../core/router.js';
import { esc, fmt, share, $ } from '../core/ui.js';
import { ICONS } from '../ui/icons.js';
import { showLogin } from '../ui/account.js';
import { puzzleNo } from '../games/shell.js';

const BADGE = { new: '<span class="badge badge-new">Oyna</span>', progress: '<span class="badge badge-progress">Devam ediyor</span>', done: '<span class="badge badge-done">Çözüldü ✓</span>' };

export function lbRow(e) {
  const medal = e.rank === 1 ? '🥇' : e.rank === 2 ? '🥈' : e.rank === 3 ? '🥉' : e.rank;
  return `<div class="lb-row${e.isMe ? ' me' : ''}"><div class="lb-rank">${medal}</div><div class="lb-name">${esc(e.maskedName)}${e.isMe ? ' <span class="you">Sen</span>' : ''}</div><div class="lb-games">${fmt(e.gamesPlayed)} oyun</div><div class="lb-pts">${fmt(e.points)} <small>puan</small></div></div>`;
}

function dayShareText(today) {
  const lines = ['🎲 Burada Bir Oyun Var · #' + puzzleNo(today), '📅 ' + shortDate(today)];
  let done = 0;
  GAMES.forEach(g => { const s = daily(g.id, today), p = gamePoints(g.id, s); if (p != null) done++; lines.push(g.name + ': ' + summary(g.id, s) + (p != null ? ' · +' + p : '')); });
  const dp = dayPoints(today);
  lines.push('⭐ Bugünkü puan: ' + dp.total + (dp.bonus ? ` (${DAILY_TOTAL}/${DAILY_TOTAL} bonus +${dp.bonus} dahil)` : '') + ' · ' + done + '/' + DAILY_TOTAL);
  lines.push('🔥 Seri: ' + streak(today));
  lines.push(SITE);
  return lines.join('\n');
}

function miniLeaderboard() {
  const el = $('#lb-mini'), cta = $('#lb-cta');
  if (!el) return;
  if (cta) {
    cta.innerHTML = auth.signedIn ? '' : '<p class="muted small">' + (api.available ? '<button type="button" class="link-btn" data-login>Google ile giriş yap</button> ve puanlarınla sıralamaya katıl. ' : '') + 'Sıralamada adlar her zaman maskeli görünür.</p>';
    const b = $('[data-login]', cta); if (b) b.addEventListener('click', showLogin);
  }
  if (!LIVE) { el.innerHTML = '<p class="muted">Sıralama, site yayındayken görünür. Puanların bu cihazda saklanıyor.</p>'; return; }
  if (!api.checked) { el.innerHTML = '<p class="muted">Sıralama yükleniyor…</p>'; return; }
  if (!api.available) { el.innerHTML = '<p class="muted">Sıralamaya şu an ulaşılamıyor.</p>'; return; }
  el.innerHTML = '<p class="muted">Sıralama yükleniyor…</p>';
  apiFetch('/api/leaderboard?period=all').then(r => {
    const box = $('#lb-mini'); if (!box) return;
    if (!r || !r.ok || !r.data) { box.innerHTML = '<p class="muted">Sıralamaya şu an ulaşılamıyor.</p>'; return; }
    const list = (r.data.entries || []).slice(0, 3);
    box.innerHTML = list.length ? list.map(lbRow).join('') : '<p class="muted">Sıralama henüz boş. İlk sırayı sen al! 🥇</p>';
  });
}

export function renderHome(app) {
  const today = istanbulDate(), done = completedCount(today), no = puzzleNo(today), dp = dayPoints(today);
  const total = auth.signedIn && auth.user ? auth.user.totalPoints : localTotal();
  const todayPts = auth.signedIn && auth.user ? Math.max(auth.user.todayPoints || 0, dp.total) : dp.total;
  app.innerHTML = `
<section class="hero band">
  <div class="wrap hero-grid">
    <div>
      <p class="eyebrow">📅 ${esc(turkishDate(today))} · Bulmaca #${no}</p>
      <h1>Bugün hangi oyunu çözelim?</h1>
      <p class="lead">Her gün Türkiye saatiyle gece yarısı yenilenen ${DAILY_TOTAL} Türkçe oyun. Birkaç dakikanı ayır, serini koru, sonucunu arkadaşlarınla paylaş.</p>
    </div>
    <div class="stats">
      <div class="stat wide"><span>Bugün</span><b>${done}<small>/${DAILY_TOTAL}</small></b><div class="bar"><i style="width:${done * 100 / DAILY_TOTAL}%"></i></div></div>
      <div class="stat"><span>Günlük seri</span><b>🔥 ${streak(today)}</b></div>
      <div class="stat"><span>Yeni oyunlara</span><b class="countdown-val">${countdown()}</b></div>
      <div class="stat"><span>Bugünkü puan</span><b>⭐ ${fmt(todayPts)}</b>${dp.bonus ? `<em>${DAILY_TOTAL}/${DAILY_TOTAL} bonus +${BONUS} dahil</em>` : ''}</div>
      <div class="stat"><span>Toplam puan</span><b>${fmt(total)}</b><em>${auth.signedIn && auth.user ? 'Sıralama: #' + fmt(auth.user.rank) : 'Bu cihazda'}</em></div>
    </div>
  </div>
</section>
<section class="wrap cards">
  ${GAMES.map(g => `<a class="card" href="${href(g.route)}" style="--c:${g.color};--cs:${g.soft}">
    <div class="card-art">${ICONS[g.id]}</div>
    <div class="card-body"><h2>${g.name}</h2><p>${g.desc}</p><div class="card-meta">${BADGE[status(g.id, today)]}<span class="chip">#${no}</span></div></div>
  </a>`).join('')}
</section>
<section class="wrap">
  <a class="panel dk-promo" href="${href('dokuz-kapi')}">
    <svg viewBox="0 0 64 64" aria-hidden="true">${[0, 1, 2].map(y => [0, 1, 2].map(x => `<rect x="${5 + x * 19}" y="${3 + y * 20}" width="15" height="18" rx="3.5" fill="${['#fff', '#ffd23f', '#ff4f5e', '#7fb2ff'][(x + y * 2) % 4]}" stroke="#1d1a2f" stroke-width="2.5"/>`).join('')).join('')}</svg>
    <div><h2>Dokuz Kapı <span class="badge badge-new">Yeni</span></h2><p>Büyük mü, küçük mü? Kart tahmin oyunu; tek başına ya da oda koduyla 2–6 kişi.</p></div>
  </a>
</section>
<section class="wrap home-row">
  <div class="panel lb-panel">
    <div class="panel-head"><div><h2>🏆 Genel sıralama</h2><p class="muted">Günün bulmacalarından puan topla, sıralamada yerini gör.</p></div><a class="btn btn-primary" href="${href('siralama')}">Sıralamayı gör →</a></div>
    <div class="lb-mini" id="lb-mini"></div><div id="lb-cta"></div>
  </div>
  <div class="panel share-panel">
    <h2>Günün özeti</h2>
    <p class="muted">${done > 0 ? `Bugün ${done} oyunu tamamladın. Sonucunu paylaş!` : 'Oyunları tamamladıkça günün özetini buradan paylaşabilirsin.'}</p>
    <button type="button" class="btn btn-dark" id="share-day"${done === 0 ? ' disabled' : ''}>📤 Günün özetini paylaş</button>
    <div id="install-box" class="install-box" hidden><p><b>📲 Telefona ekle</b> Oyunlar ana ekrandaki simgeden açılsın, internet yokken de oynansın.</p><button type="button" class="btn btn-ghost btn-sm" data-install>Telefona ekle</button></div>
  </div>
</section>
<section class="wrap how">
  <h2>Nasıl işliyor?</h2>
  <div class="how-grid">
    <div><b>🕛 Her gün yeni</b>Bulmacalar Türkiye saatiyle gece yarısı değişir; herkes aynı gün aynı bulmacayı çözer.</div>
    <div><b>🎲 Serbest oyna</b>Günün bulmacası bitince önceki günlerin bulmacalarından ek turlar oyna; günlük sonucun korunur.</div>
    <div><b>🔥 Seri</b>${DAILY_TOTAL} oyunu da bitirdiğin ardışık günler serini büyütür.</div>
    <div><b>⭐ Puan</b>Günün bulmacaları puan kazandırır; ${DAILY_TOTAL}/${DAILY_TOTAL} yaparsan +${BONUS} bonus.</div>
    <div><b>📚 Arşiv</b>Kaçırdığın günleri <a href="${href('arsiv')}">geçmiş bulmacalar</a> sayfasında çöz.</div>
  </div>
</section>`;
  $('#share-day').addEventListener('click', () => share(dayShareText(today)));
  miniLeaderboard();
}
export const refreshHome = miniLeaderboard;
