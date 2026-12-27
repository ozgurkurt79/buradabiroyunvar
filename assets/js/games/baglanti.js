// Bağlantı Kur: 16 kelimeyi 4 gruba ayır. Kayıt biçimi eski siteyle aynı.
import { SITE } from '../core/config.js';
import { esc, $, $$ } from '../core/ui.js';
import { puzzleNo, shuffled, hashStr } from './shell.js';

const EMOJI = ['🟨', '🟩', '🟦', '🟪'];
const solvedByPlayer = s => s.history.filter(h => !h.wrong && !h.revealed).length;

export default {
  id: 'baglanti',
  poolLen: data => data.baglanti.length,
  newState(data, idx, today) {
    const words = data.baglanti[idx].groups.flatMap(g => g.words);
    return { idx, order: shuffled(words, hashStr(today + ':' + idx + ':' + Math.random())), solved: [], mistakes: 0, history: [], finished: false, selected: [] };
  },
  render(ctx) {
    const s = ctx.sess.state, pz = ctx.data.baglanti[s.idx];
    const inGroup = w => s.solved.some(gi => pz.groups[gi].words.includes(w));
    const remaining = s.order.filter(w => !inGroup(w));
    const solved = s.solved.map(gi => { const g = pz.groups[gi]; return '<div class="bk-group l' + g.level + '"><b>' + esc(g.title) + '</b><span>' + g.words.map(esc).join(', ') + '</span></div>'; }).join('');
    const grid = remaining.length ? '<div class="bk-grid">' + remaining.map(w => '<button type="button" class="bk-word' + (s.selected.includes(w) ? ' sel' : '') + '" aria-pressed="' + s.selected.includes(w) + '" data-word="' + esc(w) + '"' + (s.finished ? ' disabled' : '') + '>' + esc(w) + '</button>').join('') + '</div>' : '';
    const dots = [0, 1, 2, 3].map(i => '<i class="dot' + (i < 4 - s.mistakes ? '' : ' lost') + '"></i>').join('');
    const controls = s.finished ? '' : '<div class="bk-lives">Kalan hata hakkı: ' + dots + '</div><div class="btn-row">' +
      '<button type="button" class="btn btn-ghost btn-sm" id="bk-shuffle">🔀 Karıştır</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="bk-clear"' + (s.selected.length ? '' : ' disabled') + '>Seçimi temizle</button>' +
      '<button type="button" class="btn btn-dark btn-sm" id="bk-submit"' + (s.selected.length === 4 ? '' : ' disabled') + '>Gönder</button></div>';
    ctx.mount('<p class="message" id="bk-msg" aria-live="polite">' + (s.finished ? '' : 'Ortak özelliği olan 4 kelimeyi bul.') + '</p><div class="bk-solved">' + solved + '</div>' + grid + controls + '<div id="bk-result"></div>');
    const msg = (t, cls) => { const m = $('#bk-msg'); if (m) { m.textContent = t; m.className = 'message' + (cls ? ' ' + cls : ''); } };

    if (s.finished) {
      const won = s.mistakes < 4;
      const rows = s.history.filter(h => !h.revealed).map(h => h.wrong
        ? h.words.map(w => { const g = pz.groups.find(x => x.words.includes(w)); return EMOJI[g ? g.level : 0]; }).join('')
        : EMOJI[h.level].repeat(4));
      const shareText = 'Bağlantı Kur ' + ctx.tag + (won ? '' : ' · ' + solvedByPlayer(s) + '/4') + '\n' + rows.join('\n') + '\n' + SITE;
      ctx.result($('#bk-result'), {
        title: won ? (s.mistakes === 0 ? '🌟 Kusursuz!' : '🎉 Tebrikler!') : '😔 Hata hakkın bitti',
        lines: [(won ? '4 grubu da buldun. ' : 'Doğru gruplar yukarıda gösterildi. ') + 'Hata sayısı: <strong>' + s.mistakes + '</strong>'],
        shareText
      });
      return;
    }
    const gridEl = $('.bk-grid', ctx.app);
    if (gridEl) gridEl.addEventListener('click', e => {
      const b = e.target.closest('[data-word]'); if (!b) return;
      const w = b.dataset.word, i = s.selected.indexOf(w);
      if (i >= 0) s.selected.splice(i, 1); else if (s.selected.length < 4) s.selected.push(w); else return;
      ctx.save(); ctx.rerender();
    });
    $('#bk-shuffle').addEventListener('click', () => { s.order = shuffled(s.order); ctx.save(); ctx.rerender(); });
    $('#bk-clear').addEventListener('click', () => { s.selected = []; ctx.save(); ctx.rerender(); });
    $('#bk-submit').addEventListener('click', () => {
      if (s.selected.length !== 4) return;
      const sel = s.selected.slice(), key = sel.slice().sort().join('|');
      let match = -1, best = 0;
      pz.groups.forEach((g, gi) => {
        if (s.solved.includes(gi)) return;
        const ov = sel.filter(w => g.words.includes(w)).length;
        if (ov === 4) match = gi;
        best = Math.max(best, ov);
      });
      if (match >= 0) {
        s.selected = [];
        s.solved.push(match); s.history.push({ level: pz.groups[match].level, words: sel });
        if (s.solved.length === 4) s.finished = true;
        ctx.save(); ctx.rerender();
        if (!s.finished) msg('Doğru! ' + pz.groups[match].title, 'good');
        return;
      }
      // Aynı yanlış grup ikinci kez hak yemez. Seçim korunur ki tek kelime değiştirip yeniden denenebilsin.
      if (s.history.some(h => h.wrong && h.key === key)) return msg('Bunu daha önce denedin! Hakkın eksilmedi.', 'warn');
      s.mistakes++; s.history.push({ wrong: true, key, words: sel });
      if (s.mistakes >= 4) {
        pz.groups.forEach((g, gi) => { if (!s.solved.includes(gi)) { s.solved.push(gi); s.history.push({ level: g.level, words: g.words, revealed: true }); } });
        s.finished = true; s.selected = [];
      }
      ctx.save(); ctx.rerender();
      msg(s.finished ? 'Hata hakkın bitti.' : best === 3 ? '1 kelime uzaktasın!' : 'Yanlış grup.', 'warn');
      if (!s.finished) $$('.bk-word', ctx.app).forEach(b => { if (sel.includes(b.dataset.word)) b.classList.add('shake'); });
    });
  }
};
