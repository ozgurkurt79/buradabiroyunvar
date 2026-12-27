// Erişilebilirlik: renk körü modu, hareketleri azaltma ve oyunlarda klavyeyle gezinme.
import { get, set } from './store.js';
import { openModal, $$ } from './ui.js';

const OPTS = [
  ['cb', 'Renk körü modu', 'Renkli grupların ve doğru/yanlış işaretlerinin yanına şekil ve simge ekler.'],
  ['rm', 'Hareketleri azalt', 'Kayma, sallanma ve patlama gibi animasyonları kapatır.']
];

function apply() { OPTS.forEach(([k]) => document.documentElement.classList.toggle(k, !!get('a11y:' + k, false))); }

export function showA11y() {
  const b = openModal('Erişilebilirlik', OPTS.map(([k, t, d]) =>
    `<label class="a11y-opt"><input type="checkbox" data-a11y="${k}"${get('a11y:' + k, false) ? ' checked' : ''}><span><b>${t}</b><small>${d}</small></span></label>`).join('') +
    `<p class="muted">Oyunlar klavyeyle de oynanır: <b>Tab</b> ile seçeneklere geç, <b>ok tuşlarıyla</b> kelime ve sayı kutuları arasında dolaş, <b>Enter</b> ya da <b>Boşluk</b> ile seç. Günün 5'lisinde <b>1–4</b> ya da <b>A–D</b> tuşları şıkkı seçer.</p>`);
  $$('[data-a11y]', b).forEach(i => i.addEventListener('change', () => { set('a11y:' + i.dataset.a11y, i.checked); apply(); }));
}

// Izgaralarda ok tuşlarıyla odak taşıma
const GRIDS = '.bk-grid, .sy-tiles, .sy-ops, .q-opts, .arc-games, .dk-grid';
function cols(el) {
  const t = getComputedStyle(el).gridTemplateColumns;
  const n = t && t !== 'none' ? t.split(' ').filter(Boolean).length : 0;
  return n || (el.classList.contains('q-opts') ? 1 : 99);
}
function onKey(e) {
  const m = document.getElementById('modal');
  if (m && m.open) return;
  const t = e.target;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
  // Günün 5'lisi: 1–4 / A–D
  const opts = $$('.q-opts [data-opt]:not([disabled])');
  if (opts.length && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.length === 1) {
    const k = e.key.toLowerCase(), i = '1234'.includes(k) ? '1234'.indexOf(k) : 'abcd'.indexOf(k);
    if (i >= 0 && opts[i]) { e.preventDefault(); opts[i].click(); return; }
  }
  if (!/^Arrow(Left|Right|Up|Down)$/.test(e.key)) return;
  const grid = t.closest && t.closest(GRIDS);
  if (!grid) return;
  const items = [...grid.querySelectorAll('button:not([disabled]), a[href]')];
  const i = items.indexOf(t); if (i < 0) return;
  const c = Math.min(cols(grid), items.length);
  const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -c, ArrowDown: c }[e.key];
  const n = items[i + d];
  if (n) { e.preventDefault(); n.focus(); }
}

export function initA11y() {
  apply();
  document.addEventListener('keydown', onKey);
}
