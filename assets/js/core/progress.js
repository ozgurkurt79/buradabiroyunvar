// Günlük ilerleme, seri ve puan hesapları. Puan kuralları sunucudakiyle aynı tutulmalı.
import { GAMES, DAILY_TOTAL, BONUS } from './config.js';
import { daily, eachDaily } from './store.js';
import { shiftDate } from './time.js';
import { fmt } from './ui.js';

// Oyun yalnızca açılıp hamle yapılmadıysa "başlamamış" sayılır.
export function hasStarted(game, s) {
  if (!s) return false;
  if (s.finished) return true;
  if (game === 'baglanti') return (s.history || []).length > 0 || (s.solved || []).length > 0 || (s.mistakes || 0) > 0;
  if (game === 'sayi') return (s.steps || []).length > 0 || (s.history || []).length > 0;
  if (game === 'besli') return (s.answers || []).length > 0;
  if (game === 'seker') return (s.movesUsed || 0) > 0;
  if (game === 'alarm') { // botların hamlesi sayılmaz
    const m = s.match || {};
    return (m.eliminated || []).includes(0) || (m.log || []).some(l => / Sen (\d|Pas|Yön|Atlat)/.test(l.m));
  }
  return true;
}
export function status(game, date) {
  const s = daily(game, date);
  if (!hasStarted(game, s)) return 'new';
  return s.finished ? 'done' : 'progress';
}
export const completedCount = date => GAMES.filter(g => status(g.id, date) === 'done').length;

export function streak(today) {
  let d = today, n = 0;
  if (completedCount(d) < DAILY_TOTAL) d = shiftDate(d, -1);
  while (completedCount(d) === DAILY_TOTAL && n < 3650) { n++; d = shiftDate(d, -1); }
  return n;
}
export function runStreak(dates, today) {
  const set = new Set(dates); let max = 0, run = 0, prev = null;
  [...dates].sort().forEach(d => { run = prev && shiftDate(prev, 1) === d ? run + 1 : 1; max = Math.max(max, run); prev = d; });
  let cur = 0, d = set.has(today) ? today : shiftDate(today, -1);
  while (set.has(d)) { cur++; d = shiftDate(d, -1); }
  return { cur, max };
}

// Günün Bölümü yıldız eşikleri. Eski eşikler neredeyse her oyunda 3 yıldız veriyordu; geçmiş günler eski eşikle kalır.
// assets/seker/game.js ile aynı tutulmalı.
export const sekerLimits = date => date && date < '2026-12-28' ? [1600, 2400, 3400] : [5000, 8000, 12000];
export const sekerStars = (sc, date) => sekerLimits(date).filter(v => sc >= v).length;
const solvedByPlayer = s => (s.history || []).filter(h => !h.wrong && !h.revealed).length;

export function gamePoints(game, s) {
  if (!s || !s.finished) return null;
  switch (game) {
    case 'alarm': return ({ 1: 120, 2: 75, 3: 45, 4: 20 })[s.place] || 20;
    case 'baglanti': return s.mistakes >= 4 ? 15 * Math.min(4, solvedByPlayer(s)) : [100, 85, 70, 55][Math.max(0, Math.min(3, s.mistakes))];
    case 'sayi': { const d = Math.abs(s.best - s.target); return d === 0 ? 100 : d <= 5 ? 75 : d <= 10 ? 50 : d <= 25 ? 25 : 0; }
    case 'besli': return 20 * Math.max(0, Math.min(5, s.score || 0));
    case 'seker': {
      const sc = Number(s.score || 0), stars = sekerStars(sc, s.date);
      if (stars) return [60, 80, 100][stars - 1];
      if (!(s.movesUsed > 0)) return 0;
      return Math.max(15, Math.min(45, Math.round(15 + 30 * Math.min(1, sc / sekerLimits(s.date)[0]))));
    }
  }
  return 0;
}
export function gameWon(game, s) {
  if (!s || !s.finished) return false;
  return game === 'alarm' ? s.place === 1 : game === 'baglanti' ? s.mistakes < 4 :
    game === 'sayi' ? Math.abs(s.best - s.target) === 0 : game === 'besli' ? s.score === 5 :
    game === 'seker' ? sekerStars(s.score || 0, s.date) >= 2 : false;
}
export function gameMeta(game, s) {
  if (game === 'alarm') return { place: s.place || 4, players: s.players || 4 };
  if (game === 'baglanti') return { mistakes: s.mistakes, solved: solvedByPlayer(s) };
  if (game === 'sayi') return { diff: Math.abs(s.best - s.target) };
  if (game === 'besli') return { correct: s.score || 0 };
  if (game === 'seker') { const sc = Number(s.score || 0); return { score: sc, stars: sekerStars(sc, s.date), moves: s.movesUsed || 0 }; }
  return {};
}
export function dayPoints(date) {
  let sum = 0, done = 0;
  GAMES.forEach(g => { const p = gamePoints(g.id, daily(g.id, date)); if (p != null) { sum += p; done++; } });
  const bonus = done === DAILY_TOTAL ? BONUS : 0;
  return { total: sum + bonus, bonus, done };
}
export function allDates() {
  const set = new Set();
  GAMES.forEach(g => eachDaily(g.id).forEach(([d]) => set.add(d)));
  return [...set];
}
export const localTotal = () => allDates().reduce((a, d) => a + dayPoints(d).total, 0);

export function summary(game, s) {
  if (!s || !s.finished) return hasStarted(game, s) ? 'Devam ediyor' : 'Oynanmadı';
  if (game === 'alarm') { const p = s.place || 4; return ({ 1: '🏆', 2: '🥈', 3: '🥉', 4: '🚨' })[p] + ' ' + p + '. sıra'; }
  if (game === 'baglanti') return s.mistakes < 4 ? '4/4 grup · ' + s.mistakes + ' hata' : solvedByPlayer(s) + '/4 grup';
  if (game === 'sayi') { const d = Math.abs(s.best - s.target); return d === 0 ? '🎯 Tam İsabet' : '±' + d; }
  if (game === 'besli') return s.score + '/5';
  if (game === 'seker') { const sc = s.score || 0; return ['☆☆☆', '⭐☆☆', '⭐⭐☆', '⭐⭐⭐'][sekerStars(sc, s.date)] + ' ' + fmt(sc); }
  return '';
}
