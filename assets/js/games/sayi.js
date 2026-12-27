// Sayı Avı: 6 sayıyla hedefe ulaş. Kayıt biçimi eski siteyle aynı.
import { SITE } from '../core/config.js';
import { esc, $, $$ } from '../core/ui.js';
import { puzzleNo } from './shell.js';

const OPS = ['+', '−', '×', '÷'];
const closest = (arr, t) => arr.reduce((b, v) => Math.abs(v - t) < Math.abs(b - t) ? v : b, arr[0]);
const freshTiles = p => p.numbers.map((n, i) => ({ id: i, v: n, src: true }));
function rating(d) {
  if (d === 0) return ['🎯', 'Tam isabet'];
  if (d <= 5) return ['🟩', 'Çok yakın'];
  if (d <= 10) return ['🟨', 'Yakın'];
  return ['⬛', 'Uzak'];
}

export default {
  id: 'sayi',
  poolLen: data => data.sayi.length,
  newState(data, idx) {
    const p = data.sayi[idx];
    return { idx, target: p.target, tiles: freshTiles(p), nextId: 6, steps: [], history: [], best: closest(p.numbers, p.target), finished: false, gaveUp: false, sel: null, op: null };
  },
  render(ctx) {
    const s = ctx.sess.state, p = ctx.data.sayi[s.idx], d = Math.abs(s.best - s.target);
    const hint = s.sel == null ? 'Bir sayı seç.' : !s.op ? 'Bir işlem seç.' : 'İkinci sayıyı seç.';
    const tiles = '<div class="sy-tiles">' + s.tiles.map(t => '<button type="button" class="sy-tile' + (t.src ? '' : ' made') + (s.sel === t.id ? ' sel' : '') + '" aria-pressed="' + (s.sel === t.id) + '" data-tile="' + t.id + '"' + (s.finished ? ' disabled' : '') + '>' + t.v + '</button>').join('') + '</div>';
    const ops = '<div class="sy-ops">' + OPS.map(o => '<button type="button" class="sy-op' + (s.op === o ? ' sel' : '') + '" aria-pressed="' + (s.op === o) + '" data-op="' + o + '"' + (s.finished || s.sel == null ? ' disabled' : '') + ' aria-label="' + ({ '+': 'artı', '−': 'eksi', '×': 'çarpı', '÷': 'bölü' })[o] + '">' + o + '</button>').join('') + '</div>';
    const steps = '<div class="sy-steps">' + (s.steps.length ? s.steps.map(st => '<div>' + esc(st.text) + '</div>').join('') : '<p class="muted">İşlemlerin burada listelenecek.</p>') + '</div>';
    const controls = s.finished ? '' : '<div class="btn-row">' +
      '<button type="button" class="btn btn-ghost btn-sm" id="sy-undo"' + (s.history.length ? '' : ' disabled') + '>↩ Geri al</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="sy-reset"' + (s.history.length ? '' : ' disabled') + '>↺ Sıfırla</button>' +
      '<button type="button" class="btn btn-dark btn-sm" id="sy-finish">Bitir</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="sy-giveup">Pes et</button></div>';
    ctx.mount('<div class="sy-target"><span>Hedef</span><b>' + s.target + '</b></div>' +
      '<p class="message" id="sy-msg" aria-live="polite">' + (s.finished ? '' : hint) + '</p>' + tiles + ops + steps +
      '<p class="sy-best">En yakın sonucun: <b>' + s.best + '</b>' + (d ? ' (±' + d + ')' : ' 🎯') + '</p>' + controls + '<div id="sy-result"></div>');

    if (s.finished) {
      const [em, label] = rating(d);
      ctx.result($('#sy-result'), {
        title: em + ' ' + label, big: String(s.best),
        lines: ['Hedef <strong>' + s.target + '</strong>' + (d ? ' · Fark: <strong>' + d + '</strong>' : ' · Tebrikler!') + (s.gaveUp ? ' · Pes ettin' : ''),
          '<strong>Örnek çözüm:</strong> ' + esc(p.solution), p.steps.map(esc).join(' · ')],
        shareText: 'Sayı Avı ' + ctx.tag + '\nHedef: ' + s.target + ' · Sonuç: ' + s.best + '\n' + em + ' ' + label + (d ? ' (±' + d + ')' : '') + ' · ' + s.steps.length + ' işlem\n' + SITE
      });
      return;
    }
    const redo = () => { ctx.save(); ctx.rerender(); };
    $('.sy-tiles', ctx.app).addEventListener('click', e => {
      const b = e.target.closest('[data-tile]'); if (!b) return;
      const id = Number(b.dataset.tile);
      if (s.sel == null) { s.sel = id; return redo(); }
      if (!s.op) { s.sel = s.sel === id ? null : id; return redo(); }
      if (s.sel === id) { s.op = null; return redo(); }
      const a = s.tiles.find(t => t.id === s.sel), c = s.tiles.find(t => t.id === id);
      let res, err = '';
      if (s.op === '+') res = a.v + c.v;
      else if (s.op === '−') { res = a.v - c.v; if (res <= 0) err = 'Sonuç pozitif olmalı.'; }
      else if (s.op === '×') res = a.v * c.v;
      else if (c.v === 0 || a.v % c.v !== 0) err = 'Bölme sonucu tam sayı olmalı.';
      else res = a.v / c.v;
      if (err) { const m = $('#sy-msg'); m.textContent = err; m.className = 'message warn'; return; }
      s.history.push({ tiles: s.tiles.map(t => ({ ...t })), steps: s.steps.slice(), nextId: s.nextId });
      s.steps.push({ text: a.v + ' ' + s.op + ' ' + c.v + ' = ' + res });
      s.tiles = s.tiles.filter(t => t.id !== a.id && t.id !== c.id);
      s.tiles.push({ id: s.nextId++, v: res, src: false });
      if (Math.abs(res - s.target) < Math.abs(s.best - s.target)) s.best = res;
      s.sel = null; s.op = null;
      if (res === s.target) s.finished = true;
      redo();
    });
    $$('[data-op]', ctx.app).forEach(b => b.addEventListener('click', () => { if (s.sel != null) { s.op = b.dataset.op; redo(); } }));
    $('#sy-undo').addEventListener('click', () => { const h = s.history.pop(); if (!h) return; Object.assign(s, { tiles: h.tiles, steps: h.steps, nextId: h.nextId, sel: null, op: null }); redo(); });
    $('#sy-reset').addEventListener('click', () => { Object.assign(s, { tiles: freshTiles(p), nextId: 6, steps: [], history: [], sel: null, op: null }); redo(); });
    // Günü yanlışlıkla bitirmemek için ikinci bir dokunuşla onay istenir
    const confirmTap = (id, run) => {
      const b = $(id);
      b.addEventListener('click', () => {
        if (b.dataset.sure) return run();
        const text = b.textContent;
        b.dataset.sure = '1'; b.textContent = 'Emin misin?';
        const m = $('#sy-msg'); m.textContent = 'Bulmaca bitecek. Onaylamak için aynı düğmeye tekrar dokun.'; m.className = 'message warn';
        setTimeout(() => { delete b.dataset.sure; b.textContent = text; if (m.textContent.startsWith('Bulmaca bitecek')) { m.textContent = hint; m.className = 'message'; } }, 3500);
      });
    };
    confirmTap('#sy-finish', () => { s.finished = true; redo(); });
    confirmTap('#sy-giveup', () => { s.finished = true; s.gaveUp = true; redo(); });
  }
};
