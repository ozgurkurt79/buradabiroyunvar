// Alarm Kartı ve Şeker Patlat için bağlantı katmanı (Şeker Patlat'ın motoru assets/seker/ altında).
// Bu iki oyunun kendi motorları (assets/legacy/) çevrimiçi oda sunucusuyla konuştuğu için oyun kuralları olduğu gibi korunur;
// görünümleri yeni tasarımın CSS dosyalarından gelir. Buradan sonuç ekranına puan şeridi eklenir ve puanlar gönderilir.
import { istanbulDate, turkishDate, countdown } from '../core/time.js';
import { syncScores } from '../core/api.js';
import { share } from '../core/ui.js';
import { showHelp } from '../ui/help.js';
import { puzzleNo, pointsBanner, withPoints, bindLogin } from './shell.js';

const ENGINES = { alarm: () => window.BBOV_ALARM, seker: () => window.BBOV_SEKER };
let active = null, observer = null;

const isPractice = () => !!document.querySelector('.mode-bar [data-mode="practice"].active');

function decorate() {
  const el = document.querySelector('.game[data-game]');
  if (!el || !ENGINES[el.dataset.game]) return;
  const game = el.dataset.game;
  el.querySelectorAll('.result').forEach(res => {
    if (res.querySelector('.points')) return;
    if (game === 'seker' && isPractice()) return; // Macera bölümleri kendi sonuç metnini gösterir
    const html = pointsBanner(game, isPractice());
    if (!html) return;
    const t = document.createElement('div'); t.innerHTML = html;
    const banner = t.firstChild, sp = res.querySelector('.share-preview');
    if (sp) res.insertBefore(banner, sp); else res.appendChild(banner);
    bindLogin(banner);
    if (!isPractice()) {
      syncScores(false);
      if (sp) sp.textContent = withPoints(sp.textContent, game, false);
    }
  });
}

export function initLegacy() {
  const ctx = game => ({
    today: () => istanbulDate(), puzzleNo, turkishDate, countdown,
    help: () => showHelp(game),
    share: text => share(withPoints(text, game, isPractice()))
  });
  Object.keys(ENGINES).forEach(id => { const e = ENGINES[id](); if (e) e.init(ctx(id)); });
}
export const hasEngine = id => !!(ENGINES[id] && ENGINES[id]());

export function enterLegacy(id, query) {
  leaveLegacy();
  const e = ENGINES[id] && ENGINES[id]();
  if (!e) return false;
  active = id;
  e.enter(query);
  observer = new MutationObserver(decorate);
  observer.observe(document.getElementById('app'), { childList: true, subtree: true });
  decorate();
  return true;
}
export function leaveLegacy() {
  if (observer) { observer.disconnect(); observer = null; }
  if (active) { const e = ENGINES[active](); if (e) e.leave(); active = null; }
}
