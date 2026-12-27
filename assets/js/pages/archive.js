// Arşiv: kaçırılan günlerin Bağlantı Kur, Sayı Avı ve Günün 5'lisi bulmacaları. Puan vermez.
import { gameById } from '../core/config.js';
import { istanbulDate, shiftDate, turkishDate } from '../core/time.js';
import { href } from '../core/router.js';
import { esc } from '../core/ui.js';
import { puzzleNo, archiveStatus } from '../games/shell.js';

export const ARCHIVE_GAMES = ['baglanti', 'sayi', 'besli'];
const MARK = { new: 'Oyna', progress: 'Devam et', done: '✓ Bitti' };
const PAGE = 14;

export function renderArchive(app, query = '') {
  const today = istanbulDate(), last = puzzleNo(today) - 1;
  const page = Math.max(0, parseInt(new URLSearchParams(query).get('sayfa') || '0', 10) || 0);
  const days = [];
  for (let k = 1 + page * PAGE; k <= last && days.length < PAGE; k++) days.push(shiftDate(today, -k));
  const total = days.length ? days.map(d => ARCHIVE_GAMES.filter(g => archiveStatus(g, d) === 'done').length).reduce((a, b) => a + b, 0) : 0;
  const rows = days.map(d => `<li class="arc-day">
    <div class="arc-date"><b>#${puzzleNo(d)}</b><span>${esc(turkishDate(d))}</span></div>
    <div class="arc-games">${ARCHIVE_GAMES.map(id => {
      const g = gameById(id), st = archiveStatus(id, d);
      return `<a class="arc-btn ${st}" style="--c:${g.color};--cs:${g.soft}" href="${href(g.route, 'tarih=' + d)}" aria-label="${esc(g.name)}, ${esc(turkishDate(d))}: ${MARK[st]}"><span>${esc(g.name)}</span><em>${MARK[st]}</em></a>`;
    }).join('')}</div></li>`).join('');
  const more = 1 + (page + 1) * PAGE <= last;
  app.innerHTML = `<section class="wrap arc">
  <a class="back" href="${href('')}">← Tüm oyunlar</a>
  <h1>📚 Geçmiş bulmacalar</h1>
  <p class="lead">Kaçırdığın günlerin Bağlantı Kur, Sayı Avı ve Günün 5'lisi bulmacalarını burada çözebilirsin. Arşiv turları puana ve sıralamaya sayılmaz; günün bulmacası her zaman ana sayfada.</p>
  ${days.length ? `<p class="muted">Bu sayfada ${days.length * ARCHIVE_GAMES.length} bulmacadan ${total} tanesini bitirdin.</p><ol class="arc-list">${rows}</ol>` : '<p class="note">Arşiv yarından itibaren dolmaya başlayacak.</p>'}
  <div class="btn-row">${page > 0 ? `<a class="btn btn-ghost" href="${href('arsiv', page > 1 ? 'sayfa=' + (page - 1) : '')}">← Daha yeni günler</a>` : ''}${more ? `<a class="btn btn-ghost" href="${href('arsiv', 'sayfa=' + (page + 1))}">Daha eski günler →</a>` : ''}</div>
</section>`;
}
