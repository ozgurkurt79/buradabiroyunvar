/* Burada Bir Oyun Var — 5. Oyun: Şeker Patlat.
   Günün Bölümü (25 hamle, 3 yıldız, puanlı) ve Macera (hedefli bölümler, puansız).
   Kurallar logic.js, bölümler levels.js, çizimler art.js, ses ve efektler fx.js içinde. */
(function () {
  'use strict';

  var L = window.SEKER_LOGIC, LV = window.SEKER_LEVELS, ART = window.SEKER_ART, FX = window.SEKER_FX;
  var SITE = 'https://www.buradabiroyunvar.com';
  var N = 8, BLEED = 1, MAP_PAGE = 20;
  var DAILY_MOVES = 25;
  var STARS = [5000, 8000, 12000];  // 28 Aralık 2026'dan itibaren; core/progress.js ile aynı tutulmalı
  var OLD_STARS = [1600, 2400, 3400], NEW_STARS = STARS;
  var reduced = FX.reduced;

  var ctx = null;
  var G = null;            // aktif oyun
  var mode = 'daily';      // 'daily' | 'free' (Macera)
  var screen = 'play';     // 'play' | 'map'
  var mapPage = 0;
  var busy = false, selected = null, cursor = null, token = 0, hintTimer = 0;
  var els = {};            // uid -> element
  var fx = null;
  var shown = { score: 0, moves: 0, got: null, ice: 0, balloons: 0 };  // ekranda görünen değerler

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function lsGet(k, def) { try { var v = localStorage.getItem('bbov:' + k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } }
  function lsSet(k, v) { try { localStorage.setItem('bbov:' + k, JSON.stringify(v)); } catch (e) {} }
  function fmt(n) { try { return Number(n || 0).toLocaleString('tr-TR'); } catch (e) { return String(n); } }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, reduced ? Math.min(ms, 60) : ms); }); }
  function $(id) { return document.getElementById(id); }
  function toast(msg) {
    var t = $('toast'); if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._sk); toast._sk = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }

  /* ---------- Kayıt ---------- */
  function progress() {
    var p = lsGet('seker:macera', null);
    if (!p || p.v !== 1) {
      // eski "Serbest Oyna" seviyesine kadar gelmiş oyuncular oradan devam eder
      p = { v: 1, unlocked: Math.max(1, Number(lsGet('seker:bestLevel', 1)) || 1), stars: {}, hammers: 3, cur: null };
    }
    return p;
  }
  function saveProgress(p) { lsSet('seker:macera', p); }
  function starsFor(score) { return score >= STARS[2] ? 3 : score >= STARS[1] ? 2 : score >= STARS[0] ? 1 : 0; }

  function saveState() {
    if (!G) return;
    if (G.mode === 'daily') {
      lsSet('d:seker:' + G.date, { v: 1, mode: 'daily', date: G.date, finished: !!G.finished, score: G.score, moves: G.moves, movesUsed: G.movesUsed, stars: starsFor(G.score), bestCombo: G.bestCombo, board: L.serialize(G.S) });
    } else {
      var p = progress();
      p.cur = G.finished || G.intro ? null : { n: G.level.n, board: L.serialize(G.S), ice: G.S.ice, moves: G.moves, movesUsed: G.movesUsed, score: G.score, got: G.got };
      saveProgress(p);
    }
  }

  function loadDaily() {
    var d = ctx.today();
    STARS = d < '2026-12-28' ? OLD_STARS : NEW_STARS;
    var rec = lsGet('d:seker:' + d, null);
    var seed = L.hashStr('seker-patlat:' + d + ':' + ctx.puzzleNo(d));
    var S = L.create({ rng: L.mulberry32(seed) });
    G = { mode: 'daily', date: d, S: S, score: 0, moves: DAILY_MOVES, movesUsed: 0, finished: false, bestCombo: 1, got: [0, 0, 0, 0, 0, 0] };
    if (rec && rec.v === 1 && rec.board && rec.board.length === N) {
      S.board = L.deserialize(rec.board);
      G.score = rec.score || 0; G.moves = rec.moves == null ? DAILY_MOVES : rec.moves; G.movesUsed = rec.movesUsed || 0; G.bestCombo = rec.bestCombo || 1;
      G.finished = !!rec.finished || G.moves <= 0;
      // yarım kalmış bir kayıt (boş kare) varsa doldur
      S.board.forEach(function (row) { for (var c = 0; c < N; c++) if (!row[c]) row[c] = L.mk(Math.floor(Math.random() * 6)); });
    } else saveState();
  }

  function startLevel(n, resume) {
    var lv = LV.get(n);
    var S = L.create({ colors: lv.c, map: lv.map, rng: Math.random });
    G = { mode: 'free', level: lv, S: S, score: 0, moves: lv.m, movesUsed: 0, finished: false, won: false, bestCombo: 1, got: [0, 0, 0, 0, 0, 0], intro: true };
    var cur = resume && progress().cur;
    if (cur && cur.n === n && cur.board) {
      S.board = L.deserialize(cur.board); S.ice = cur.ice;
      G.score = cur.score; G.moves = cur.moves; G.movesUsed = cur.movesUsed; G.got = cur.got; G.intro = false;
    }
    screen = 'play';
  }

  function goalList() {
    if (!G || G.mode !== 'free') return [];
    var lv = G.level, out = [];
    Object.keys(lv.collect || {}).forEach(function (t) { out.push({ type: 'color', t: +t, need: lv.collect[t] }); });
    if (lv.balloon) out.push({ type: 'balloon' });
    if (lv.ice) out.push({ type: 'ice' });
    if (lv.score) out.push({ type: 'score', need: lv.score });
    return out;
  }
  function goalsMet() {
    return goalList().every(function (g) {
      if (g.type === 'color') return G.got[g.t] >= g.need;
      if (g.type === 'balloon') return L.balloonsLeft(G.S) === 0;
      if (g.type === 'ice') return L.iceLeft(G.S) === 0;
      return G.score >= g.need;
    });
  }

  /* ---------- Görünüm ---------- */
  function app() { return $('app'); }

  var ICON = {
    sound: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M4 9v6h4l5 5V4L8 9H4zm11.5-1.3v8.6a4.5 4.5 0 0 0 0-8.6zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg>',
    mute: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M4 9v6h4l5 5V4L8 9H4z"/><path stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M16 9l6 6M22 9l-6 6"/></svg>',
    help: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" d="M8.5 8.5a3.5 3.5 0 1 1 5 3.2c-1 .5-1.5 1.2-1.5 2.3"/><circle cx="12" cy="19.5" r="2" fill="currentColor"/></svg>',
    hammer: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M13 3l8 8-3 3-2.500-2.500L6 21a2.100 2.100 0 0 1-3-3l9.500-9.500L10 6z"/></svg>',
    map: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M9 3 3 5.500v15.5l6-2.500 6 2.500 6-2.500V3l-6 2.500L9 3zm0 2.200 6 2.500v11.100l-6-2.500V5.200z"/></svg>'
  };

  function shell(inner) {
    var label = mode === 'daily' ? 'Günün Bölümü #' + ctx.puzzleNo(ctx.today()) + ' · ' + ctx.turkishDate(ctx.today())
      : screen === 'map' ? 'Macera haritası' : 'Macera · Bölüm ' + G.level.n + ' · ' + G.level.area;
    var on = FX.soundOn();
    return '<div class="wrap game sk-game" data-game="seker">' +
      '<a class="back" href="#/">← Tüm oyunlar</a>' +
      '<div class="sk-head"><div class="sk-title"><h1>Şeker Patlat</h1><p>' + esc(label) + '</p></div>' +
      '<div class="sk-head-actions"><button type="button" class="sk-icon" id="sk-sound" aria-pressed="' + on + '" aria-label="' + (on ? 'Sesi kapat' : 'Sesi aç') + '" title="Ses">' + (on ? ICON.sound : ICON.mute) + '</button>' +
      '<button type="button" class="sk-icon" data-sk-help aria-label="Nasıl oynanır?" title="Nasıl oynanır?">' + ICON.help + '</button></div></div>' +
      '<div class="mode-bar sk-modes" role="tablist">' +
      '<button type="button" role="tab" aria-selected="' + (mode === 'daily') + '" data-sk-mode="daily" data-mode="daily" class="' + (mode === 'daily' ? 'active' : '') + '">📅 Günün Bölümü</button>' +
      '<button type="button" role="tab" aria-selected="' + (mode === 'free') + '" data-sk-mode="free" data-mode="practice" class="' + (mode === 'free' ? 'active' : '') + '">🗺️ Macera</button>' +
      '</div>' + inner +
      '<p class="countdown">Yeni oyunlara kalan süre: <strong class="countdown-val">' + ctx.countdown() + '</strong></p>' +
      '</div>';
  }

  function miniPiece(t, sp, hp) { return '<i class="sk-mini">' + ART.piece(t, sp || '', hp) + '</i>'; }
  function goalIcon(g) {
    if (g.type === 'color') return miniPiece(g.t);
    if (g.type === 'balloon') return miniPiece(0, 'bl', 1);
    if (g.type === 'ice') return '<i class="sk-mini sk-ice-ico"></i>';
    return '<i class="sk-mini sk-score-ico">★</i>';
  }
  function goalLeft(g) {
    if (g.type === 'color') return Math.max(0, g.need - shown.got[g.t]);
    if (g.type === 'balloon') return shown.balloons;
    if (g.type === 'ice') return shown.ice;
    return Math.max(0, g.need - shown.score);
  }
  function goalName(g) {
    return g.type === 'color' ? ART.NAMES[g.t] + ' patlat' : g.type === 'balloon' ? 'Balonları patlat' : g.type === 'ice' ? 'Buzları kır' : 'Puan topla';
  }

  function thresholds() { return G.mode === 'daily' ? STARS : [1, G.level.stars[0], G.level.stars[1]]; }

  function hud() {
    var h = '<div class="sk-hud"><div class="sk-mascot" id="sk-mascot">' + ART.mascot() + '</div>';
    if (G.mode === 'daily') {
      h += '<div class="sk-mid"><div class="sk-scoreline"><span>Puan</span><b id="sk-score">' + fmt(shown.score) + '</b></div>' + starBar() +
        '<span>Hedef 2★: ' + fmt(STARS[1]) + '</span></div>';
    } else {
      h += '<div class="sk-mid"><span>Hedefler</span><div class="sk-goals" id="sk-goals">' + goalList().map(function (g, i) {
        var left = goalLeft(g);
        return '<div class="sk-goal' + (left <= 0 ? ' done' : '') + '" data-goal="' + i + '" title="' + esc(goalName(g)) + '">' + goalIcon(g) + '<b>' + (left <= 0 ? '✓' : fmt(left)) + '</b></div>';
      }).join('') + '</div><span>Puan: <i id="sk-score">' + fmt(shown.score) + '</i></span></div>';
    }
    return h + '<div class="sk-moves"><span>Hamle</span><b id="sk-moves">' + shown.moves + '</b></div></div>';
  }
  function cheer(mood) {
    var m = $('sk-mascot'); if (!m) return;
    clearTimeout(cheer.t);
    m.classList.remove('happy', 'sad'); void m.offsetWidth; m.classList.add(mood);
    if (mood === 'happy') cheer.t = setTimeout(function () { m.classList.remove('happy'); }, 900);
  }
  function starBar() {
    var th = thresholds(), top = th[2];
    return '<div class="sk-stars-bar" aria-label="Yıldız ilerlemesi"><div class="sk-stars-fill" id="sk-fill" style="width:' + Math.min(100, shown.score / top * 100) + '%"></div>' +
      th.map(function (v, i) { return '<span class="sk-star-mark' + (shown.score >= v ? ' on' : '') + '" style="left:' + (v / top * 100) + '%" title="' + (i + 1) + ' yıldız: ' + fmt(v) + '">★</span>'; }).join('') + '</div>';
  }

  function render() {
    els = {}; fx = null; selected = null; cursor = null;
    clearTimeout(hintTimer);
    if (mode === 'free' && screen === 'map') return renderMap();
    shown = { score: G.score, moves: G.moves, got: G.got.slice(), ice: L.iceLeft(G.S), balloons: L.balloonsLeft(G.S) };
    var tools = '<div class="sk-tools">' +
      (G.mode === 'free' ? '<button type="button" class="btn btn-ghost btn-sm" id="sk-tomap">' + ICON.map + ' Harita</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" id="sk-hammer" aria-pressed="false">' + ICON.hammer + ' Tokmak <span class="sk-count">' + progress().hammers + '</span></button>' : '') +
      '<button type="button" class="btn btn-ghost btn-sm" id="sk-hint">💡 İpucu</button>' +
      (G.mode === 'free' ? '<button type="button" class="btn btn-ghost btn-sm" id="sk-restart" aria-label="Bölümü yeniden başlat" title="Yeniden başlat">↺</button>' : '') +
      '</div>';
    var inner = '<div class="sk-play">' + hud() +
      '<div class="sk-stage" id="sk-stage"><div class="sk-board" id="sk-board" role="grid" tabindex="0" aria-label="Meyve tahtası. Ok tuşlarıyla gez, Enter ile seç, sonra ok tuşuyla yer değiştir."></div>' +
      '<canvas class="sk-canvas" id="sk-canvas" aria-hidden="true"></canvas><div class="sk-over" id="sk-over" aria-live="polite"></div></div>' +
      tools + '</div>' +
      (G.mode === 'daily' && !G.finished && !G.movesUsed ? '<p class="sk-tip">Meyveyi komşusuna doğru kaydır. 4\'lü, L ve 5\'li eşleşmeler özel meyve yapar.</p>' : '') +
      '<div id="sk-result"></div>';
    app().innerHTML = shell(inner);
    bindHead();
    buildBoard();
    fx = new FX.Layer($('sk-canvas'), N, BLEED);
    bindBoard();
    if (G.finished) { $('sk-board').classList.add('done'); showResult(); }
    else if (G.intro) showIntro();
    else { ensurePlayable(); resetHint(); }
  }

  function bindHead() {
    Array.prototype.forEach.call(app().querySelectorAll('[data-sk-mode]'), function (b) {
      b.addEventListener('click', function () { switchMode(b.getAttribute('data-sk-mode')); });
    });
    $('sk-sound').addEventListener('click', function () {
      FX.setSound(!FX.soundOn()); FX.play('select');
      var on = FX.soundOn(), b = $('sk-sound');
      b.innerHTML = on ? ICON.sound : ICON.mute; b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Sesi kapat' : 'Sesi aç');
    });
    app().querySelector('[data-sk-help]').addEventListener('click', function () { ctx.help('seker'); });
  }

  /* ---------- Tahta ---------- */
  function pos(r, c) { return 'translate(' + (c * 100) + '%,' + (r * 100) + '%)'; }
  function label(p, r, c) {
    var n = p.sp === 'bl' ? 'Balon' : p.sp === 'rb' ? 'Gökkuşağı çiçeği' : ART.NAMES[p.t] + (p.sp === 'sh' || p.sp === 'sv' ? ' (çizgili)' : p.sp === 'bw' ? ' (bomba)' : '');
    return n + ', satır ' + (r + 1) + ', sütun ' + (c + 1) + (G.S.ice[r][c] ? ', buzlu' : '');
  }
  function place(el, r, c) { el.style.transform = pos(r, c); el.setAttribute('data-r', r); el.setAttribute('data-c', c); }
  function dress(el, p) {
    el.className = 'sk-piece t' + p.t + (p.sp ? ' sp-' + p.sp : '');
    el.innerHTML = '<div class="sk-in">' + ART.piece(p.t, p.sp, p.hp) + '</div>';
    el.style.setProperty('--blink', (-Math.random() * 5).toFixed(2) + 's');
  }
  function makeEl(p, r, c) {
    var el = document.createElement('div');
    el.setAttribute('role', 'gridcell');
    el.setAttribute('data-uid', p.uid);
    dress(el, p);
    place(el, r, c);
    el.setAttribute('aria-label', label(p, r, c));
    els[p.uid] = el;
    $('sk-board').appendChild(el);
    return el;
  }
  function buildBoard() {
    var b = $('sk-board'), S = G.S;
    ART.defs();
    b.innerHTML = '';
    for (var er = 0; er < N; er++) for (var ec = 0; ec < N; ec++) {
      if (S.hole[er][ec]) continue;
      var edge = document.createElement('div'); edge.className = 'sk-edge'; edge.style.transform = pos(er, ec); b.appendChild(edge);
    }
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
      if (S.hole[r][c]) continue;
      var bg = document.createElement('div');
      bg.className = 'sk-cell' + ((r + c) % 2 ? ' alt' : '');
      bg.style.transform = pos(r, c);
      b.appendChild(bg);
      if (S.ice[r][c]) {
        var ice = document.createElement('div');
        ice.className = 'sk-ice l' + S.ice[r][c]; ice.id = 'sk-ice-' + r + '-' + c;
        ice.style.transform = pos(r, c);
        b.appendChild(ice);
      }
    }
    for (var r2 = 0; r2 < N; r2++) for (var c2 = 0; c2 < N; c2++) if (S.board[r2][c2]) makeEl(S.board[r2][c2], r2, c2);
    var cur = document.createElement('div'); cur.className = 'sk-cursor'; cur.id = 'sk-cursor'; b.appendChild(cur);
  }
  // Ekrandaki taşları modelle eşitle (etiketler dahil)
  function syncBoard() {
    var seen = {};
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
      var p = G.S.board[r][c]; if (!p) continue;
      seen[p.uid] = true;
      var el = els[p.uid] || makeEl(p, r, c);
      place(el, r, c);
      el.setAttribute('aria-label', label(p, r, c));
    }
    Object.keys(els).forEach(function (u) { if (!seen[u]) { if (els[u].parentNode) els[u].parentNode.removeChild(els[u]); delete els[u]; } });
  }
  function elAt(r, c) { var p = G.S.board[r] && G.S.board[r][c]; return p ? els[p.uid] : null; }

  function over(html, cls, ms) {
    var o = $('sk-over'); if (!o) return null;
    var d = document.createElement('div'); d.className = cls; d.innerHTML = html; o.appendChild(d);
    if (ms) setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, ms);
    return d;
  }
  function praise(text, cls) {
    var o = $('sk-over'); if (!o) return;
    Array.prototype.forEach.call(o.querySelectorAll('.sk-banner'), function (x) { x.parentNode.removeChild(x); });
    over(esc(text), 'sk-banner' + (cls ? ' ' + cls : ''), 1100);
  }
  function floatScore(r, c, value, big) {
    var d = over('+' + fmt(value), 'sk-float' + (big ? ' big' : ''), 1000);
    if (d) { d.style.left = (Math.max(0.8, Math.min(N - 0.8, c + 0.5)) * 100 / N) + '%'; d.style.top = ((r + 0.5) * 100 / N) + '%'; }
  }
  function shake(big) {
    var s = $('sk-stage'); if (!s || reduced) return;
    s.classList.remove('quake', 'quake-big'); void s.offsetWidth; s.classList.add(big ? 'quake-big' : 'quake');
  }

  /* ---------- Gösterge ---------- */
  function updateHud() {
    var m = $('sk-moves'), s = $('sk-score');
    if (m) { if (m.textContent !== String(shown.moves)) bump(m); m.textContent = shown.moves; m.parentNode.classList.toggle('low', shown.moves <= 5 && !G.finished); }
    if (s) s.textContent = fmt(shown.score);
    if (G.mode === 'daily') {
      var th = thresholds(), fill = $('sk-fill');
      if (fill) fill.style.width = Math.min(100, shown.score / th[2] * 100) + '%';
      Array.prototype.forEach.call(app().querySelectorAll('.sk-star-mark'), function (st, i) {
        if (shown.score >= th[i] && !st.classList.contains('on')) { st.classList.add('on'); FX.play('star', i); }
      });
    } else {
      goalList().forEach(function (g, i) {
        var box = app().querySelector('[data-goal="' + i + '"]'); if (!box) return;
        var left = goalLeft(g), v = box.querySelector('b'), text = left <= 0 ? '✓' : fmt(left);
        if (v.textContent !== text) { v.textContent = text; bump(box); }
        box.classList.toggle('done', left <= 0);
      });
    }
  }
  function bump(el) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }

  /* ---------- Hamle oynatma ---------- */
  function playEffects(step) {
    var zapDelay = 0;
    step.fx.forEach(function (f) {
      if (f.type === 'row') { fx.beam('row', f.i, 4); FX.play('stripe'); shake(false); }
      else if (f.type === 'col') { fx.beam('col', f.i, 4); FX.play('stripe'); shake(false); }
      else if (f.type === 'boom') { fx.ring(f.r, f.c, '#ffd23f', f.size * 0.75); fx.ring(f.r, f.c, '#fff', f.size * 0.5); FX.play('bomb'); FX.buzz(40); shake(true); }
      else if (f.type === 'storm') { FX.play('rainbow'); FX.play('bomb'); FX.buzz([30, 40, 60]); shake(true); for (var i = 0; i < 6; i++) fx.ring(f.r, f.c, ART.COLORS[i], 0.6 + i * 0.45); }
      else if (f.type === 'zap') {
        FX.play('rainbow'); FX.buzz(30); zapDelay = 260;
        f.to.forEach(function (t, i) { fx.bolt(f.from, t, ART.COLORS[i % 6], i * 0.012); });
      }
    });
    return zapDelay;
  }

  function animateStep(step, tok) {
    var converted = step.converted.length;
    if (converted) {
      step.converted.forEach(function (cv) {
        var el = els[cv.uid]; if (!el) return;
        dress(el, { t: cv.t, sp: cv.sp });
        el.classList.add('born');
      });
      FX.play('special');
    }
    if (step.label) praise(step.label, 'combo');
    return sleep(converted ? 320 : 0).then(function () {
      if (tok !== token) return;
      var delay = playEffects(step);
      return sleep(delay).then(function () {
        if (tok !== token) return;
        var sumR = 0, sumC = 0;
        step.cleared.forEach(function (x) {
          sumR += x.r; sumC += x.c;
          var el = els[x.uid];
          if (el) { el.classList.add('pop'); delete els[x.uid]; setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 240); }
          fx.burst(x.r, x.c, x.sp === 'rb' ? '#ffd23f' : ART.COLORS[x.t], x.sp === 'rb' ? '#fff' : ART.LIGHT[x.t]);
          if (x.sp !== 'rb') shown.got[x.t]++;
        });
        step.balloons.forEach(function (z) {
          var el = els[z.uid];
          if (z.hp <= 0) {
            fx.pop(z.r, z.c, '#ff6fae'); FX.play('balloon'); FX.buzz(15);
            shown.balloons = Math.max(0, shown.balloons - 1);
            if (el) { el.classList.add('pop'); delete els[z.uid]; setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 240); }
          } else if (el) { dress(el, { t: 0, sp: 'bl', hp: z.hp }); el.classList.add('wobble'); FX.play('squeak'); }
        });
        step.ice.forEach(function (z) {
          var el = $('sk-ice-' + z.r + '-' + z.c);
          fx.ice(z.r, z.c); FX.play('ice');
          if (!z.left) shown.ice = Math.max(0, shown.ice - 1);
          if (el) { if (z.left) el.className = 'sk-ice l' + z.left; else el.parentNode.removeChild(el); }
        });
        if (step.cleared.length) {
          FX.play('pop', step.cascade);
          if (step.cascade >= 2 || step.cleared.length >= 5) cheer('happy');
          var n = step.cleared.length;
          floatScore(Math.round(sumR / n), Math.round(sumC / n), step.gained, step.gained >= 500);
          if (!step.label && step.cascade >= 2) {
            var words = ['Güzel!', 'Harika!', 'Süper!', 'Muhteşem!', 'Efsane!'];
            praise(words[Math.min(words.length - 1, step.cascade - 2)] + ' ×' + step.cascade);
            if (step.cascade >= 3) FX.play('praise', step.cascade - 3);
          }
        }
        shown.score += step.gained;
        updateHud();
        return sleep(170).then(function () {
          if (tok !== token) return;
          if (step.created.length) {
            step.created.forEach(function (x) {
              var el = makeEl({ uid: x.uid, t: x.t, sp: x.sp }, x.r, x.c);
              el.classList.add('born'); fx.sparkle(x.r, x.c);
            });
            FX.play('special');
          }
          return fall(step, tok);
        });
      });
    });
  }

  // Taşlar ivmelenerek düşer, yere değince esner
  function fall(step, tok) {
    var longest = 0;
    function drop(el, from, to, c) {
      var dist = to - from, dur = reduced ? 1 : Math.round(120 + 85 * Math.sqrt(dist));
      longest = Math.max(longest, dur);
      place(el, to, c);
      if (el.animate && !reduced) {
        el.animate([{ transform: pos(from, c) }, { transform: pos(to, c) }], { duration: dur, easing: 'cubic-bezier(.45,0,.85,.6)' });
        var inner = el.firstChild;
        if (inner && inner.animate) inner.animate([
          { transform: 'scale(1,1)' }, { transform: 'scale(1.16,.8)', offset: 0.35 }, { transform: 'scale(.93,1.09)', offset: 0.7 }, { transform: 'scale(1,1)' }
        ], { duration: 260, delay: dur, easing: 'ease-out' });
      }
    }
    step.falls.forEach(function (f) { var el = els[f.uid]; if (el) drop(el, f.from, f.to, f.c); });
    step.spawns.forEach(function (s) {
      var el = makeEl({ uid: s.uid, t: s.t, sp: '' }, s.to, s.c);
      drop(el, s.from, s.to, s.c);
    });
    return sleep(longest + 60).then(function () { if (tok === token && longest) FX.play('land'); });
  }

  function playSteps(steps, tok) {
    return steps.reduce(function (chain, step) {
      return chain.then(function () { if (tok === token) return animateStep(step, tok); });
    }, Promise.resolve());
  }

  // Hamle önce modele işlenir ve kaydedilir, sonra oynatılır
  function apply(steps) {
    steps.forEach(function (st) {
      G.score += st.gained;
      G.bestCombo = Math.max(G.bestCombo, st.cascade);
      st.cleared.forEach(function (x) { if (x.sp !== 'rb') G.got[x.t]++; });
    });
  }

  function trySwap(a, c) {
    if (busy || !G || G.finished || G.intro || !L.adjacent(a, c)) return Promise.resolve(false);
    var ea = elAt(a[0], a[1]), ec = elAt(c[0], c[1]);
    if (!ea || !ec || !L.movable(G.S.board[a[0]][a[1]]) || !L.movable(G.S.board[c[0]][c[1]])) {
      var blocked = elAt(c[0], c[1]) || ea;
      if (blocked) { blocked.classList.remove('wobble'); void blocked.offsetWidth; blocked.classList.add('wobble'); FX.play('bad'); }
      return Promise.resolve(false);
    }
    busy = true; clearHint(); clearSelection();
    var tok = token;
    var steps = L.move(G.S, a, c, Math.random);
    FX.play('swap');
    function swapAnim(x, y, from, to) {
      place(x, to[0], to[1]); place(y, from[0], from[1]);
      x.classList.add('moving'); y.classList.add('moving');
      return sleep(170).then(function () { x.classList.remove('moving'); y.classList.remove('moving'); });
    }
    if (!steps) {
      return swapAnim(ea, ec, a, c).then(function () {
        if (tok !== token) return false;
        FX.play('bad');
        return swapAnim(ea, ec, c, a).then(function () { if (tok === token) { busy = false; resetHint(); } return false; });
      });
    }
    G.moves--; G.movesUsed++;
    apply(steps);
    return turn(steps, tok, swapAnim(ea, ec, a, c).then(function () { if (tok === token) { shown.moves = G.moves; updateHud(); } }));
  }

  function turn(steps, tok, before) {
    var end = evaluate();
    saveState();
    return (before || Promise.resolve()).then(function () {
      if (tok !== token) return false;
      shown.moves = G.moves; updateHud();
      return playSteps(steps, tok).then(function () {
        if (tok !== token) return true;
        if (!(G.party && G.party.length)) syncBoard(); // şölen varsa model ondan sonrasını gösteriyor
        if (end) return finish(tok).then(function () { return true; });
        busy = false; ensurePlayable(); resetHint();
        return true;
      });
    }).catch(function (err) {
      if (window.console) console.error(err);
      if (tok === token) { busy = false; render(); }
      return false;
    });
  }

  // Bölüm bitti mi? Sonucu hemen belirler (animasyondan önce kaydedilsin)
  function evaluate() {
    if (G.mode === 'daily') {
      if (G.moves > 0) return false;
      G.moves = 0; G.finished = true; return true;
    }
    var won = goalsMet();
    if (!won && G.moves > 0) return false;
    G.finished = true; G.won = won;
    if (won) {
      var party = G.moves > 0 ? L.party(G.S, Math.min(G.moves, 12), Math.random) : [];
      G.party = party;
      apply(party);
      G.starCount = G.score >= G.level.stars[1] ? 3 : G.score >= G.level.stars[0] ? 2 : 1;
      var p = progress(), n = G.level.n, before = p.stars[n] || 0;
      p.stars[n] = Math.max(before, G.starCount);
      p.unlocked = Math.max(p.unlocked, n + 1);
      if (G.starCount === 3 && before < 3) { p.hammers = Math.min(9, p.hammers + 1); G.gift = true; }
      saveProgress(p);
      if (n + 1 > (Number(lsGet('seker:bestLevel', 1)) || 1)) lsSet('seker:bestLevel', n + 1);
    }
    return true;
  }

  function finish(tok) {
    var board = $('sk-board');
    var chain = Promise.resolve();
    if (G.mode === 'free' && G.won) {
      praise('Bölüm tamam!', 'win'); cheer('happy');
      FX.play('win'); FX.buzz([20, 60, 20]); fx.confetti();
      chain = sleep(900).then(function () {
        if (tok !== token || !G.party || !G.party.length) return;
        var left = G.moves;
        shown.moves = left; updateHud();
        return playSteps(G.party, tok).then(function () { if (tok === token) syncBoard(); });
      });
    } else {
      var good = G.mode === 'daily' && starsFor(G.score) >= 1;
      praise(G.mode === 'daily' ? 'Hamleler bitti!' : 'Hamle kalmadı', good ? 'win' : '');
      cheer(good ? 'happy' : 'sad');
      FX.play(good ? 'win' : 'lose'); if (good) fx.confetti();
      chain = sleep(700);
    }
    return chain.then(function () {
      if (tok !== token) return;
      busy = false;
      board.classList.add('done');
      var h = $('sk-hint'); if (h) h.disabled = true;
      var hm = $('sk-hammer'); if (hm) hm.disabled = true;
      updateHud();
      showResult();
      var r = $('sk-result'); if (r && r.scrollIntoView) r.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
    });
  }

  function ensurePlayable() {
    if (!G || G.finished || G.intro) return;
    var tok = token;
    if (L.hasMatches(G.S)) { // beklenmedik eşleşme (ör. eski kayıt) → çöz
      busy = true;
      var steps = L.resolve(G.S, null, null, null, Math.random);
      apply(steps);
      turn(steps, tok);
      return;
    }
    if (L.findValidMoves(G.S).length) return;
    L.shuffle(G.S, Math.random);
    Object.keys(els).forEach(function (u) { els[u].parentNode.removeChild(els[u]); delete els[u]; });
    syncBoard();
    Object.keys(els).forEach(function (u) { els[u].classList.add('born'); });
    FX.play('shuffle'); toast('Hamle kalmadı, tahta karıştırıldı!');
    saveState();
  }

  /* ---------- İpucu ---------- */
  function clearHint() { clearTimeout(hintTimer); Array.prototype.forEach.call(document.querySelectorAll('.sk-piece.hint'), function (e) { e.classList.remove('hint'); }); }
  function resetHint() { clearHint(); if (!G || G.finished || G.intro) return; var tok = token; hintTimer = setTimeout(function () { if (tok === token) showHint(); }, 6000); }
  function showHint() {
    if (!G || G.finished || G.intro || busy || !$('sk-board')) return;
    clearHint();
    var mv = L.findValidMoves(G.S);
    if (!mv.length) return ensurePlayable();
    var weight = function (m) { var p = G.S.board[m[0][0]][m[0][1]], q = G.S.board[m[1][0]][m[1][1]]; return (p.sp ? 1 : 0) + (q.sp ? 1 : 0); };
    mv.sort(function (x, y) { return weight(y) - weight(x); });
    mv[0].forEach(function (rc) { var el = elAt(rc[0], rc[1]); if (el) el.classList.add('hint'); });
    var tok = token;
    hintTimer = setTimeout(function () { if (tok === token) resetHint(); }, 3500);
  }

  /* ---------- Etkileşim ---------- */
  var hammerOn = false;
  function setHammer(v) {
    hammerOn = v;
    var b = $('sk-hammer'); if (b) { b.setAttribute('aria-pressed', v); b.classList.toggle('btn-dark', v); b.classList.toggle('btn-ghost', !v); }
    var s = $('sk-stage'); if (s) s.classList.toggle('hammering', v);
  }
  function useHammer(cell) {
    var p = progress();
    if (p.hammers <= 0 || busy || G.finished || G.intro || !G.S.board[cell[0]][cell[1]]) return;
    setHammer(false); busy = true; clearHint();
    var tok = token;
    p.hammers--; saveProgress(p);
    var cnt = app().querySelector('.sk-count'); if (cnt) cnt.textContent = p.hammers;
    var steps = L.smash(G.S, cell[0], cell[1], Math.random);
    fx.ring(cell[0], cell[1], '#fff', 0.7); FX.play('bomb'); FX.buzz(30); shake(false);
    apply(steps);
    turn(steps, tok);
  }

  function cellFrom(e) {
    var b = $('sk-board'); if (!b) return null;
    var rect = b.getBoundingClientRect(), s = rect.width / N;
    var c = Math.floor((e.clientX - rect.left) / s), r = Math.floor((e.clientY - rect.top) / s);
    if (r < 0 || r >= N || c < 0 || c >= N) return null;
    return [r, c];
  }
  function setSelection(cell) {
    clearSelection();
    var el = elAt(cell[0], cell[1]);
    if (!el || !L.movable(G.S.board[cell[0]][cell[1]])) { if (el) { el.classList.remove('wobble'); void el.offsetWidth; el.classList.add('wobble'); FX.play('squeak'); } return; }
    selected = cell; el.classList.add('selected'); FX.play('select');
  }
  function clearSelection() { if (selected) { var el = elAt(selected[0], selected[1]); if (el) el.classList.remove('selected'); } selected = null; }
  function tap(cell) {
    if (hammerOn) return useHammer(cell);
    if (!selected) return setSelection(cell);
    if (selected[0] === cell[0] && selected[1] === cell[1]) return clearSelection();
    if (L.adjacent(selected, cell)) { var a = selected; clearSelection(); return trySwap(a, cell); }
    setSelection(cell);
  }

  function bindBoard() {
    var board = $('sk-board'), start = null;
    hammerOn = false;
    board.addEventListener('pointerdown', function (e) {
      FX.unlock();
      if (busy || G.finished || G.intro) return;
      var cell = cellFrom(e); if (!cell) return;
      e.preventDefault();
      cursor = null; drawCursor();
      start = { cell: cell, x: e.clientX, y: e.clientY, done: false };
      try { board.setPointerCapture(e.pointerId); } catch (err) {}
      resetHint();
    });
    board.addEventListener('pointermove', function (e) {
      if (!start || start.done || busy || hammerOn) return;
      var dx = e.clientX - start.x, dy = e.clientY - start.y;
      var th = Math.max(10, board.clientWidth / N * 0.3);
      if (Math.abs(dx) < th && Math.abs(dy) < th) return;
      start.done = true;
      var t = Math.abs(dx) > Math.abs(dy) ? [start.cell[0], start.cell[1] + (dx > 0 ? 1 : -1)] : [start.cell[0] + (dy > 0 ? 1 : -1), start.cell[1]];
      clearSelection();
      if (t[0] >= 0 && t[0] < N && t[1] >= 0 && t[1] < N) trySwap(start.cell, t);
    });
    board.addEventListener('pointerup', function () {
      if (!start) return;
      var st = start; start = null;
      if (!st.done && !busy && !G.finished) tap(st.cell);
    });
    board.addEventListener('pointercancel', function () { start = null; });
    board.addEventListener('keydown', function (e) {
      var d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
      if (!d && e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      if (busy || G.finished || G.intro) return;
      if (!cursor) { cursor = [3, 3]; drawCursor(); return; }
      if (!d) { tap(cursor.slice()); return; }
      var next = [cursor[0] + d[0], cursor[1] + d[1]];
      if (next[0] < 0 || next[0] >= N || next[1] < 0 || next[1] >= N) return;
      if (selected && selected[0] === cursor[0] && selected[1] === cursor[1]) { var a = selected; clearSelection(); trySwap(a, next); }
      cursor = next; drawCursor();
    });
    var hint = $('sk-hint'); if (hint) hint.addEventListener('click', function () { FX.unlock(); showHint(); });
    var hm = $('sk-hammer');
    if (hm) hm.addEventListener('click', function () {
      if (busy || G.finished || G.intro) return;
      if (!hammerOn && progress().hammers <= 0) return toast('Tokmağın kalmadı. Bir bölümü 3 yıldızla bitir, yenisini kazan!');
      setHammer(!hammerOn); if (hammerOn) toast('Tokmakla patlatmak istediğin meyveye dokun. Hamle harcanmaz.');
    });
    var mp = $('sk-tomap'); if (mp) mp.addEventListener('click', openMap);
    var rs = $('sk-restart'); if (rs) rs.addEventListener('click', function () { token++; busy = false; startLevel(G.level.n); saveState(); render(); });
  }
  function drawCursor() {
    var el = $('sk-cursor'); if (!el) return;
    el.classList.toggle('on', !!cursor);
    if (cursor) {
      el.style.transform = pos(cursor[0], cursor[1]);
      var p = G.S.board[cursor[0]][cursor[1]];
      $('sk-board').setAttribute('aria-label', p ? label(p, cursor[0], cursor[1]) : 'Boş kare');
    }
  }

  /* ---------- Bölüm başı ve sonuç ---------- */
  function showIntro() {
    var lv = G.level;
    var d = over('<div class="sk-card"><p class="sk-kicker">' + esc(lv.area) + '</p><h2>Bölüm ' + lv.n + '</h2>' +
      '<div class="sk-intro-goals">' + goalList().map(function (g) {
        return '<div>' + goalIcon(g) + '<b>' + (g.type === 'color' || g.type === 'score' ? fmt(g.need) : g.type === 'balloon' ? shown.balloons : shown.ice) + '</b><span>' + esc(goalName(g)) + '</span></div>';
      }).join('') + '</div><p class="sk-intro-moves">' + lv.m + ' hamle</p>' + (lv.tip ? '<p class="sk-intro-tip">' + esc(lv.tip) + '</p>' : '') +
      '<button type="button" class="btn btn-primary" id="sk-start">Başla ▶</button></div>', 'sk-modal');
    if (!d) return;
    $('sk-start').addEventListener('click', function () {
      FX.unlock(); FX.play('special');
      G.intro = false; d.parentNode.removeChild(d);
      Object.keys(els).forEach(function (u) { els[u].classList.add('born'); });
      saveState(); ensurePlayable(); resetHint();
    });
  }

  function starIcons(n) { var s = ''; for (var i = 0; i < 3; i++) s += i < n ? '⭐' : '☆'; return s; }
  function bigStars(n) { var s = '<div class="sk-bigstars" aria-label="' + n + ' yıldız">'; for (var i = 0; i < 3; i++) s += '<span class="' + (i < n ? 'on' : '') + '" style="animation-delay:' + (0.15 + i * 0.28) + 's">★</span>'; return s + '</div>'; }
  function shareText() {
    return '🍬 Şeker Patlat #' + ctx.puzzleNo(G.date) + '\n' + starIcons(starsFor(G.score)) + ' ' + fmt(G.score) + ' puan\n🎯 Hedef: ' + fmt(STARS[1]) + ' · ' + G.movesUsed + ' hamle\n' + SITE;
  }
  function dailyPointsText(score, movesUsed) {
    var st = starsFor(score);
    if (st === 3) return 100;
    if (st === 2) return 80;
    if (st === 1) return 60;
    if (!movesUsed) return 0;
    return Math.max(15, Math.min(45, Math.round(15 + 30 * Math.min(1, score / STARS[0]))));
  }
  function showResult() {
    var box = $('sk-result'); if (!box || !G.finished) return;
    var h = '<div class="result sk-result">';
    if (G.mode === 'daily') {
      var st = starsFor(G.score);
      var titles = ['Hedefe ulaşamadın!', 'Güzel! 1 yıldız', 'Harika! Hedef tamam, 2 yıldız', 'Muhteşem! 3 yıldız 🌟'];
      var share = shareText();
      h += '<h2>' + titles[st] + '</h2>' + bigStars(st) + '<div class="big">' + fmt(G.score) + ' puan</div>' +
        '<p>1★ ' + fmt(STARS[0]) + ' · 2★ ' + fmt(STARS[1]) + ' · 3★ ' + fmt(STARS[2]) + ' · Günlük puan: <strong>+' + dailyPointsText(G.score, G.movesUsed) + '</strong></p>' +
        '<div class="share-preview">' + esc(share) + '</div><div class="btn-row"><button type="button" class="btn btn-primary" data-share>📤 Sonucu Paylaş</button>' +
        '<button type="button" class="btn btn-ghost" data-go="free">🗺️ Macera\'ya geç</button><a class="btn btn-ghost" href="#/">Ana Sayfa</a></div>';
    } else if (G.won) {
      h += '<h2>Bölüm ' + G.level.n + ' tamamlandı! 🎉</h2>' + bigStars(G.starCount) + '<div class="big">' + fmt(G.score) + ' puan</div>' +
        '<p>' + (G.gift ? 'Üç yıldız ödülü: <strong>+1 Tokmak</strong>. ' : '') + 'Macera bölümleri sıralama puanı vermez.</p>' +
        '<div class="btn-row"><button type="button" class="btn btn-primary" data-go="next">Bölüm ' + (G.level.n + 1) + ' →</button>' +
        '<button type="button" class="btn btn-ghost" data-go="retry">🔁 Tekrar oyna</button><button type="button" class="btn btn-ghost" data-go="map">Harita</button></div>';
    } else {
      var left = goalList().map(function (g) {
        var n = g.type === 'color' ? Math.max(0, g.need - G.got[g.t]) : g.type === 'balloon' ? L.balloonsLeft(G.S) : g.type === 'ice' ? L.iceLeft(G.S) : Math.max(0, g.need - G.score);
        return n ? '<span class="sk-miss">' + goalIcon(g) + fmt(n) + '</span>' : '';
      }).join('');
      h += '<h2>Az kaldı!</h2><p>Eksik kalan:</p><div class="sk-missing">' + left + '</div>' +
        '<div class="btn-row"><button type="button" class="btn btn-primary" data-go="retry">🔁 Tekrar dene</button><button type="button" class="btn btn-ghost" data-go="map">Harita</button></div>';
    }
    box.innerHTML = h + '</div>';
    var sh = box.querySelector('[data-share]');
    if (sh) sh.addEventListener('click', function () { ctx.share(shareText()); });
    Array.prototype.forEach.call(box.querySelectorAll('[data-go]'), function (b) {
      b.addEventListener('click', function () {
        var go = b.getAttribute('data-go');
        if (go === 'free') return switchMode('free');
        if (go === 'map') return openMap();
        token++; busy = false;
        startLevel(go === 'next' ? G.level.n + 1 : G.level.n); render();
        window.scrollTo(0, 0);
      });
    });
  }

  /* ---------- Harita ---------- */
  function openMap() {
    token++; busy = false; clearHint(); saveState();
    screen = 'map';
    mapPage = Math.floor(((G && G.mode === 'free' ? G.level.n : progress().unlocked) - 1) / MAP_PAGE);
    render();
    window.scrollTo(0, 0);
  }
  function renderMap() {
    var p = progress(), total = 0;
    Object.keys(p.stars).forEach(function (k) { total += p.stars[k]; });
    var first = mapPage * MAP_PAGE + 1, nodes = '';
    for (var n = first; n < first + MAP_PAGE; n++) {
      var open = n <= p.unlocked, st = p.stars[n] || 0;
      if ((n - 1) % 5 === 0) nodes += '<h2 class="sk-area a' + (Math.floor((n - 1) / 5) % 4) + '">' + esc(LV.AREAS[Math.floor((n - 1) / 5) % 4]) + '</h2>';
      nodes += '<button type="button" class="sk-node a' + (Math.floor((n - 1) / 5) % 4) + (n === p.unlocked ? ' current' : '') + '" data-level="' + n + '"' + (open ? '' : ' disabled') +
        ' aria-label="Bölüm ' + n + (open ? ', ' + st + ' yıldız' : ', kilitli') + '"><b>' + (open ? n : '🔒') + '</b><span>' + (open ? '★★★'.slice(0, st) + '<i>' + '★★★'.slice(st) + '</i>' : '&nbsp;') + '</span></button>';
    }
    var cur = p.cur;
    app().innerHTML = shell('<div class="sk-map-head"><p><strong>' + total + '</strong> ★ topladın · <strong>' + p.hammers + '</strong> tokmak</p>' +
      '<button type="button" class="btn btn-primary" data-level="' + (cur ? cur.n : p.unlocked) + '">' + (cur ? 'Bölüm ' + cur.n + '\'e devam et' : 'Bölüm ' + p.unlocked + ' ▶') + '</button></div>' +
      '<div class="sk-map">' + nodes + '</div>' +
      '<div class="btn-row">' + (mapPage > 0 ? '<button type="button" class="btn btn-ghost btn-sm" data-page="-1">← Önceki</button>' : '') +
      (first + MAP_PAGE <= p.unlocked ? '<button type="button" class="btn btn-ghost btn-sm" data-page="1">Sonraki →</button>' : '') + '</div>');
    bindHead();
    Array.prototype.forEach.call(app().querySelectorAll('[data-level]'), function (b) {
      b.addEventListener('click', function () { FX.unlock(); FX.play('select'); token++; busy = false; startLevel(+b.getAttribute('data-level'), true); render(); });
    });
    Array.prototype.forEach.call(app().querySelectorAll('[data-page]'), function (b) {
      b.addEventListener('click', function () { mapPage += +b.getAttribute('data-page'); render(); });
    });
  }

  /* ---------- Giriş / çıkış ---------- */
  function switchMode(m) {
    if (m === mode && !(m === 'free' && screen === 'play')) return;
    if (m === mode && m === 'free') return openMap();
    token++; busy = false; clearHint(); saveState();
    mode = m;
    if (m === 'daily') { screen = 'play'; loadDaily(); render(); }
    else {
      var p = progress();
      if (p.cur) { startLevel(p.cur.n, true); render(); }
      else { G = null; screen = 'map'; mapPage = Math.floor((p.unlocked - 1) / MAP_PAGE); render(); }
    }
  }
  function enter() {
    token++; busy = false; clearHint();
    mode = 'daily'; screen = 'play';
    loadDaily();
    render();
  }
  function leave() { token++; busy = false; clearHint(); saveState(); G = null; }

  window.BBOV_SEKER = {
    init: function (c) { ctx = c; },
    enter: enter,
    leave: leave,
    _state: function () { return G; },
    _moves: function () { return G ? L.findValidMoves(G.S) : []; },
    _busy: function () { return busy; },
    _swap: trySwap,
    _level: function (n) { token++; busy = false; mode = 'free'; startLevel(n); render(); },
    _stars: starsFor,
    _points: dailyPointsText
  };
})();
