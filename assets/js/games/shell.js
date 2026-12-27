// Oyunların ortak kabuğu: günün bulmacası / serbest oyna, kaydetme, sonuç paneli ve puan şeridi.
import { DAILY_TOTAL, BONUS, gameById, LIVE } from '../core/config.js';
import { daily, saveDaily, get, set } from '../core/store.js';
import { istanbulDate, daySerial, turkishDate, countdown } from '../core/time.js';
import { gamePoints, dayPoints } from '../core/progress.js';
import { api, auth, syncScores } from '../core/api.js';
import { href } from '../core/router.js';
import { esc, fmt, share, $, $$ } from '../core/ui.js';
import { showHelp } from '../ui/help.js';
import { showLogin } from '../ui/account.js';

export const DATA = () => window.OYUN_VERISI;
export const puzzleNo = date => daySerial(date) - daySerial(DATA().epoch) + 1;
export function pickIndex(date, len) { const i = (puzzleNo(date) - 1) % len; return i < 0 ? i + len : i; }
// Bugünden önce yayınlanmış bulmacaların sırası (bugünkü hariç). Serbest oyna yalnızca bunlardan seçer,
// böylece gelecek günlerin bulmacaları önceden görünmez.
export function pastIndices(today, len) {
  const no = puzzleNo(today), cur = pickIndex(today, len), out = new Set();
  for (let n = Math.max(1, no - len); n < no; n++) { const i = (n - 1) % len; if (i !== cur) out.add(i); }
  return [...out];
}
// Arşiv: geçmiş bir günün bulmacası. Kayıt ayrı tutulur, puan vermez.
export const archiveState = (game, date) => get('a:' + game + ':' + date);
export const isArchiveDate = d => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d) && puzzleNo(d) >= 1 && d < istanbulDate();
export function archiveStatus(game, date) {
  const s = daily(game, date) || archiveState(game, date);
  return !s ? 'new' : s.finished ? 'done' : 'progress';
}
export function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function shuffled(arr, seed) {
  const r = typeof seed === 'number' ? mulberry32(seed) : Math.random, a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function pointsBanner(game, practice, archive) {
  if (archive) return '<div class="points practice"><b>📚 Arşiv turu</b><span>Geçmiş günlerin bulmacaları puana ve sıralamaya sayılmaz.</span></div>';
  if (practice) return '<div class="points practice"><b>🎲 Serbest oyna: alıştırma</b><span>Serbest turlar puana ve sıralamaya sayılmaz. Puan için günün bulmacasını oyna.</span></div>';
  const today = istanbulDate(), p = gamePoints(game, daily(game, today));
  if (p == null) return '';
  const dp = dayPoints(today);
  let h = '<div class="points"><b>+' + p + ' puan</b><span>Bugünkü puanın: <strong>' + fmt(dp.total) + '</strong> · ' + dp.done + '/' + DAILY_TOTAL + ' oyun tamamlandı</span>';
  h += dp.bonus ? '<span class="bonus">🎉 ' + DAILY_TOTAL + '/' + DAILY_TOTAL + ' bonusu: <strong>+' + BONUS + ' puan</strong></span>'
    : '<span>' + DAILY_TOTAL + ' oyunu da bitir, <strong>+' + BONUS + ' bonus</strong> kazan!</span>';
  if (LIVE && !auth.signedIn) h += '<span>' + (api.available ? '<button type="button" class="link-btn" data-login>Google ile giriş yap</button>, puanların sıralamaya eklensin.' : 'Puanların bu cihazda saklanıyor.') + '</span>';
  return h + '</div>';
}
export function pointsLine(game) {
  const today = istanbulDate(), p = gamePoints(game, daily(game, today));
  if (p == null) return '';
  const dp = dayPoints(today);
  return '⭐ Puan: +' + p + (dp.bonus ? ' · ' + DAILY_TOTAL + '/' + DAILY_TOTAL + ' Bonus: +' + dp.bonus : '') + ' · Bugün: ' + dp.total;
}
export function withPoints(text, game, practice) {
  if (practice) return text;
  const line = pointsLine(game); if (!line || text.includes('⭐ Puan:')) return text;
  const i = text.lastIndexOf('\nhttp');
  return i >= 0 ? text.slice(0, i) + '\n' + line + text.slice(i) : text + '\n' + line;
}
export function bindLogin(root) { $$('[data-login]', root).forEach(b => b.addEventListener('click', showLogin)); }

// Küçük oyunlar için ortak oturum yönetimi
const practiceStore = {}, practiceNo = {};
let session = null;
export const currentSession = () => session;
export function leaveGame() { session = null; }

function sessionLabel(s) { return (s.practice ? 'Serbest tur #' + s.practiceNo : 'Bulmaca #' + puzzleNo(s.date) + (s.archive ? ' (arşiv)' : '')) + ' · ' + turkishDate(s.date); }

export function gameHead(id, sub) {
  const g = gameById(id);
  return '<a class="back" href="' + href('') + '">← Tüm oyunlar</a>' +
    '<div class="game-head"><div><h1>' + g.name + '</h1><p class="sub">' + esc(sub) + '</p></div><button type="button" class="btn btn-ghost btn-sm" data-help>Nasıl oynanır?</button></div>';
}

export function play(app, mod, opts = {}) {
  const today = istanbulDate(), data = DATA(), len = mod.poolLen(data);
  if (opts.archive) {
    const d = opts.archive;
    let s = daily(mod.id, d) || archiveState(mod.id, d);
    if (!s) { s = mod.newState(data, pickIndex(d, len), d); set('a:' + mod.id + ':' + d, s); }
    session = { game: mod.id, practice: false, archive: true, date: d, state: s };
  } else if (opts.practice) {
    if (!practiceStore[mod.id] || opts.next) {
      practiceNo[mod.id] = (practiceNo[mod.id] || 0) + 1;
      const dailyIdx = pickIndex(today, len), avoid = practiceStore[mod.id] ? practiceStore[mod.id].idx : -1;
      let pool = pastIndices(today, len);
      if (pool.length > 1) pool = pool.filter(i => i !== avoid);
      if (!pool.length) pool = [...Array(len).keys()].filter(i => i !== dailyIdx);
      const idx = pool[Math.floor(Math.random() * pool.length)];
      practiceStore[mod.id] = { idx, state: mod.newState(data, idx, today) };
    }
    session = { game: mod.id, practice: true, practiceNo: practiceNo[mod.id], date: today, state: practiceStore[mod.id].state };
  } else {
    let s = daily(mod.id, today);
    if (!s) { s = mod.newState(data, pickIndex(today, len), today); saveDaily(mod.id, today, s); }
    session = { game: mod.id, practice: false, date: today, state: s };
  }
  const sess = session, g = gameById(mod.id);
  const ctx = {
    sess, data, app,
    tag: sess.practice ? '(Serbest)' : '#' + puzzleNo(sess.date) + (sess.archive ? ' (arşiv)' : ''),
    save() {
      if (sess.practice) return;
      if (sess.archive) { if (!daily(mod.id, sess.date)) set('a:' + mod.id + ':' + sess.date, sess.state); return; }
      const wasDone = !!(daily(mod.id, sess.date) || {}).finished;
      saveDaily(mod.id, sess.date, sess.state);
      if (sess.state.finished && !wasDone) syncScores(false);
    },
    rerender() { if (session === sess) mod.render(ctx); },
    mount(inner) {
      // Yeniden çizimde klavye odağını aynı düğmede tut
      const act = document.activeElement, keep = act && app.contains(act) && act !== app
        ? ['data-word', 'data-tile', 'data-op', 'data-opt', 'id'].map(k => act.getAttribute(k) != null ? '[' + k + '="' + String(act.getAttribute(k)).replace(/["\\]/g, '\\$&') + '"]' : '').find(Boolean) : '';
      app.innerHTML = '<div class="wrap game" data-game="' + mod.id + '" style="--c:' + g.color + ';--cs:' + g.soft + '">' +
        gameHead(mod.id, sessionLabel(sess)) +
        (sess.archive ? '<div class="note note-teal row-note"><span>📚 Arşivden ' + esc(turkishDate(sess.date)) + ' bulmacası. Puan vermez.</span><a class="btn btn-sm btn-dark" href="' + href('arsiv') + '">Arşive dön</a></div>' :
        '<div class="tabs tabs-full" role="tablist"><button type="button" role="tab" data-mode="daily" class="' + (sess.practice ? '' : 'active') + '">Günün bulmacası</button>' +
        '<button type="button" role="tab" data-mode="practice" class="' + (sess.practice ? 'active' : '') + '">Serbest oyna</button></div>') +
        (sess.practice ? '<div class="note note-teal row-note"><span>Serbest mod: günlük sonucun etkilenmez.</span><button type="button" class="btn btn-sm btn-dark" data-next>Başka bulmaca</button></div>' : '') +
        inner +
        '<p class="countdown">Yeni oyunlara kalan süre: <strong class="countdown-val">' + countdown() + '</strong></p></div>';
      $('[data-help]', app).addEventListener('click', () => showHelp(mod.id));
      $$('[data-mode]', app).forEach(b => b.addEventListener('click', () => {
        const p = b.dataset.mode === 'practice';
        if (p !== sess.practice) play(app, mod, { practice: p });
      }));
      const nx = $('[data-next]', app);
      if (nx) nx.addEventListener('click', () => play(app, mod, { practice: true, next: true }));
      if (keep) { const el = app.querySelector(keep); if (el && !el.disabled) el.focus({ preventScroll: true }); }
    },
    // Sonuç paneli: başlık, büyük satır, açıklamalar ve paylaşım metni
    result(box, { title, big = '', lines = [], shareText }) {
      const text = withPoints(shareText, mod.id, sess.practice || sess.archive);
      box.innerHTML = '<div class="result"><h2>' + title + '</h2>' + (big ? '<div class="big">' + big + '</div>' : '') +
        lines.map(l => '<p>' + l + '</p>').join('') + pointsBanner(mod.id, sess.practice, sess.archive) +
        '<div class="share-preview">' + esc(text) + '</div><div class="btn-row">' +
        '<button type="button" class="btn btn-primary" data-share>📤 Sonucu paylaş</button>' +
        (sess.archive ? '<a class="btn btn-ghost" href="' + href('arsiv') + '">📚 Arşive dön</a>' : sess.practice ? '<button type="button" class="btn btn-ghost" data-next2>Başka bulmaca</button>' : '<button type="button" class="btn btn-ghost" data-practice>🎲 Serbest oyna</button>') +
        '<a class="btn btn-ghost" href="' + href('') + '">Ana sayfa</a></div></div>';
      $('[data-share]', box).addEventListener('click', () => share(text));
      const pr = $('[data-practice]', box); if (pr) pr.addEventListener('click', () => play(app, mod, { practice: true }));
      const n2 = $('[data-next2]', box); if (n2) n2.addEventListener('click', () => play(app, mod, { practice: true, next: true }));
      bindLogin(box);
    }
  };
  mod.render(ctx);
}
