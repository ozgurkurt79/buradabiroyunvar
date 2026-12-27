// İstatistikler penceresi.
import { GAMES, DAILY_TOTAL } from '../core/config.js';
import { eachDaily } from '../core/store.js';
import { istanbulDate } from '../core/time.js';
import { completedCount, runStreak, sekerStars, allDates } from '../core/progress.js';
import { openModal, fmt, $$ } from '../core/ui.js';

const dec = (a, b) => b ? (a / b).toFixed(1).replace('.', ',') : '–';
const grid = items => '<div class="stat-grid">' + items.map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join('') + '</div>';
const bars = (label, arr, names) => { const mx = Math.max(1, ...arr); return `<h3>${label}</h3><div class="dist">` + arr.map((v, i) => `<div class="dist-row"><span>${names[i]}</span><div class="dist-bar" style="width:${Math.max(8, Math.round(100 * v / mx))}%">${v}</div></div>`).join('') + '</div>'; };
const finished = g => eachDaily(g).filter(([, s]) => s.finished);

function body(tab) {
  const today = istanbulDate();
  const tabs = [['genel', 'Genel'], ...GAMES.map(g => [g.id, g.name])];
  let h = '<div class="tabs small">' + tabs.map(([id, n]) => `<button type="button" data-stat-tab="${id}" class="${id === tab ? 'active' : ''}">${n}</button>`).join('') + '</div>';
  if (tab === 'genel') {
    const done = GAMES.reduce((a, g) => a + finished(g.id).length, 0);
    const full = allDates().filter(d => completedCount(d) === DAILY_TOTAL);
    const st = runStreak(full, today);
    h += grid([['Tamamlanan oyun', done], [`Tam gün (${DAILY_TOTAL}/${DAILY_TOTAL})`, full.length], ['Günlük seri', st.cur], ['En uzun seri', st.max]]);
    h += `<p class="muted">Seri, ${DAILY_TOTAL} oyunun hepsini bitirdiğin ardışık günleri sayar. Serbest turlar sayılmaz.</p>`;
  } else if (tab === 'alarm') {
    const f = finished('alarm'), dist = [0, 0, 0, 0]; let sum = 0;
    f.forEach(([, s]) => { const p = s.place || 4; dist[p - 1]++; sum += p; });
    const st = runStreak(f.filter(([, s]) => s.place === 1).map(([d]) => d), today);
    h += grid([['Oynanan maç', f.length], ['Şampiyonluk', dist[0]], ['İlk 2', dist[0] + dist[1]], ['Ort. sıra', dec(sum, f.length)]]) + bars('Sıralama dağılımı', dist, ['1.', '2.', '3.', '4.']) + `<p class="muted">Günün maçı sayılır. Şampiyonluk serisi: ${st.cur} · en uzun: ${st.max}</p>`;
  } else if (tab === 'baglanti') {
    const f = finished('baglanti'), won = f.filter(([, s]) => s.mistakes < 4);
    h += grid([['Oynanan', f.length], ['Tamamlanan', won.length], ['Hatasız', won.filter(([, s]) => s.mistakes === 0).length], ['Ort. hata', dec(won.reduce((a, [, s]) => a + s.mistakes, 0), won.length)]]);
  } else if (tab === 'sayi') {
    const f = finished('sayi'), diffs = f.map(([, s]) => Math.abs(s.best - s.target)), exact = diffs.filter(d => d === 0).length;
    h += grid([['Oynanan', f.length], ['Tam isabet', exact], ['Çok yakın', diffs.filter(d => d > 0 && d <= 5).length], ['İsabet %', f.length ? Math.round(100 * exact / f.length) : 0]]);
  } else if (tab === 'besli') {
    const f = finished('besli'), sum = f.reduce((a, [, s]) => a + s.score, 0);
    h += grid([['Oynanan', f.length], ['Ort. doğru', dec(sum, f.length)], ['5/5', f.filter(([, s]) => s.score === 5).length], ['Toplam doğru', sum]]);
  } else if (tab === 'seker') {
    const f = finished('seker'), sc = f.map(([, s]) => s.score || 0), dist = [0, 0, 0, 0];
    f.forEach(([d, s]) => dist[sekerStars(s.score || 0, d)]++);
    h += grid([['Oynanan', f.length], ['Ort. puan', f.length ? fmt(Math.round(sc.reduce((a, b) => a + b, 0) / f.length)) : '–'], ['En iyi puan', f.length ? fmt(Math.max(...sc)) : '–'], ['Hedef tamam (2★+)', dist[2] + dist[3]]]) + bars('Yıldız dağılımı', dist, ['0★', '1★', '2★', '3★']);
  }
  return h;
}
export function showStats(tab = 'genel') {
  const b = openModal('İstatistikler', body(tab));
  $$('[data-stat-tab]', b).forEach(x => x.addEventListener('click', () => showStats(x.dataset.statTab)));
}
