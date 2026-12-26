// Sunucuyla konuşma: giriş, puan gönderme, sıralama. Adresler eski siteyle birebir aynı (/api/...).
import { GAMES, DAILY_TOTAL, LIVE } from './config.js';
import { get, set, daily } from './store.js';
import { istanbulDate } from './time.js';
import { gamePoints, gameWon, gameMeta, allDates } from './progress.js';
import { toast } from './ui.js';

export const api = { checked: !LIVE, available: false, config: { googleEnabled: false, googleClientId: '' } };
export const auth = { signedIn: false, user: null };
const listeners = new Set();
export const onChange = fn => listeners.add(fn);
const emit = () => listeners.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });

export function apiFetch(path, opts = {}) {
  if (!LIVE || typeof fetch !== 'function') return Promise.resolve(null);
  return fetch(path, { ...opts, credentials: 'same-origin', cache: 'no-store' }).then(r => {
    if ((r.headers.get('content-type') || '').indexOf('application/json') < 0) return null;
    return r.json().then(data => ({ status: r.status, ok: r.ok, data }), () => null);
  }).catch(() => null);
}
export const apiPost = (path, body) => apiFetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });

const wait = ms => new Promise(r => setTimeout(r, ms));
// Sunucu ilk istekte geç cevap verirse bir kez daha dener.
export async function initApi() {
  if (!LIVE) { emit(); return; }
  for (let attempt = 0; attempt < 2; attempt++) {
    const [cfg, me] = await Promise.all([apiFetch('/api/config'), apiFetch('/api/auth/me')]);
    if (cfg && cfg.ok && cfg.data) { api.available = true; api.config = cfg.data; }
    if (me && me.ok && me.data) { auth.signedIn = !!me.data.signedIn; auth.user = me.data.user || null; }
    if (api.available) break;
    if (attempt === 0) await wait(2500);
  }
  api.checked = true;
  emit();
  if (auth.signedIn) syncScores(true);
}
export async function refreshMe() {
  const r = await apiFetch('/api/auth/me');
  if (r && r.ok && r.data) { auth.signedIn = !!r.data.signedIn; auth.user = r.data.user || null; emit(); }
}
export function setUser(user) { auth.signedIn = !!user; auth.user = user || null; emit(); }

let syncing = false;
export async function syncScores(all = false) {
  if (!auth.signedIn || syncing) return;
  const synced = get('synced', {});
  const dates = all ? allDates() : [istanbulDate()];
  const jobs = [];
  dates.forEach(d => GAMES.forEach(g => {
    const s = daily(g.id, d), p = gamePoints(g.id, s);
    if (p == null || synced[d + ':' + g.id]) return;
    jobs.push({ date: d, game: g.id, points: p, won: gameWon(g.id, s), meta: gameMeta(g.id, s) });
  }));
  if (!jobs.length) return;
  syncing = true;
  let bonus = 0, savedAny = false;
  try {
    for (const j of jobs) {
      const r = await apiPost('/api/score', { gameKey: j.game, puzzleDate: j.date, points: j.points, won: j.won, meta: j.meta });
      if (!r) continue;
      if (r.status === 401) { auth.signedIn = false; auth.user = null; break; }
      if (r.ok || r.status === 400) synced[j.date + ':' + j.game] = true; // 400: tarih aralık dışı, tekrar denenmez
      if (r.ok && r.data) {
        if (r.data.saved) savedAny = true;
        bonus += r.data.bonusAwarded || 0;
        if (auth.user) Object.assign(auth.user, { totalPoints: r.data.totalPoints, gamesPlayed: r.data.gamesPlayed, todayPoints: r.data.todayPoints, rank: r.data.rank });
      }
    }
  } finally {
    set('synced', synced); syncing = false; emit();
  }
  if (bonus) toast('🎉 ' + DAILY_TOTAL + '/' + DAILY_TOTAL + ' tamamlandı! +' + bonus + ' bonus puan sıralamana eklendi.');
  else if (savedAny && all) toast('Puanların hesabına eşitlendi ✓');
}
