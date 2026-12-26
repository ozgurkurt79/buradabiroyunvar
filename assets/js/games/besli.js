// Günün 5'lisi: 5 hızlı soru. Kayıt biçimi eski siteyle aynı.
import { SITE } from '../core/config.js';
import { esc, $, $$ } from '../core/ui.js';
import { puzzleNo } from './shell.js';

const TITLES = ['Yarın yeniden dene!', 'Fena değil!', 'İyi gidiyorsun!', 'Güzel sonuç!', 'Harika!', 'Mükemmel, 5/5! 🌟'];

export default {
  id: 'besli',
  poolLen: data => data.besli.length,
  newState: (data, idx) => ({ idx, answers: [], finished: false, score: 0, revealed: false }),
  render(ctx) {
    const s = ctx.sess.state, set = ctx.data.besli[s.idx];
    let qi = Math.min(s.answers.length, 4);
    if (s.revealed && s.answers.length) qi = s.answers.length - 1;
    const prog = '<div class="q-progress">' + [0, 1, 2, 3, 4].map(i => {
      const a = s.answers[i];
      return '<i class="' + (a ? (a.correct ? 'ok' : 'bad') : (i === s.answers.length && !s.finished ? 'cur' : '')) + '"></i>';
    }).join('') + '</div>';

    if (s.finished && !s.revealed) {
      ctx.mount(prog + '<div id="bs-result"></div>');
      ctx.result($('#bs-result'), {
        title: TITLES[s.score], big: s.score + '/5',
        shareText: "Günün 5'lisi " + (ctx.sess.practice ? '(Serbest)' : '#' + puzzleNo(ctx.sess.date)) + '\n' + s.answers.map(a => a.correct ? '🟩' : '⬜').join('') + ' ' + s.score + '/5\n' + SITE
      });
      return;
    }
    const q = set.questions[qi], ans = s.answers[qi];
    const opts = q.options.map((o, i) => {
      let cls = 'q-opt';
      if (ans) { if (i === q.answer) cls += ' correct'; else if (i === ans.choice) cls += ' wrong'; }
      return '<button type="button" class="' + cls + '" data-opt="' + i + '"' + (ans ? ' disabled' : '') + '><span class="letter">' + 'ABCD'[i] + '</span><span>' + esc(o) + '</span></button>';
    }).join('');
    const note = ans ? '<div class="q-note"><strong>' + (ans.correct ? 'Doğru! ' : 'Doğru cevap: ' + esc(q.options[q.answer]) + '. ') + '</strong>' + esc(q.note) + '</div>' +
      '<div class="btn-row"><button type="button" class="btn btn-primary" id="bs-next">' + (qi === 4 ? 'Sonucu gör' : 'Sonraki soru →') + '</button></div>' : '';
    ctx.mount(prog + '<div class="q-card"><p class="q-num">Soru ' + (qi + 1) + ' / 5</p><p class="q-text">' + esc(q.q) + '</p><div class="q-opts">' + opts + '</div>' + note + '</div>');

    $$('[data-opt]', ctx.app).forEach(b => b.addEventListener('click', () => {
      if (s.answers.length !== qi) return;
      const choice = Number(b.dataset.opt), correct = choice === q.answer;
      s.answers.push({ choice, correct });
      if (correct) s.score++;
      s.revealed = true;
      ctx.save(); ctx.rerender();
    }));
    const nx = $('#bs-next');
    if (nx) nx.addEventListener('click', () => {
      s.revealed = false;
      if (s.answers.length >= 5) s.finished = true;
      ctx.save(); ctx.rerender();
    });
  }
};
