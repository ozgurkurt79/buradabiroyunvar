/* Burada Bir Oyun Var — 5. Oyun: Şeker Patlat (Candy tarzı eşleştirme)
   8×8 tahta, 6 özgün SVG şeker, kaydırma / dokun-seç, çizgili-bomba-gökkuşağı şekerleri ve kombolar,
   Günün Bölümü (25 hamle, 3 yıldız) ve Serbest Oyna (artan seviyeler). */
(function () {
  'use strict';

  var SITE = 'https://www.buradabiroyunvar.com';
  var N = 8, TYPES = 6;
  var DAILY_MOVES = 25;
  var STARS = [1600, 2400, 3400];
  var NAMES = ['Kırmızı Kalp', 'Turuncu Yıldız', 'Sarı Elmas', 'Yeşil Yonca', 'Mavi Damla', 'Mor Altıgen'];
  var COLORS = ['#f0414f', '#ff8a1f', '#f6c316', '#45b84a', '#2f86ea', '#9b4fd6'];
  var DARKS = ['#b3202f', '#c25c05', '#b88a05', '#257a2c', '#1657ad', '#6a2aa0'];

  var ctx = null;
  var G = null;          // aktif oyun
  var mode = 'daily';    // 'daily' | 'free'
  var busy = false;
  var selected = null;
  var token = 0;
  var hintTimer = null, hintCells = [];
  var uidSeq = 1;
  var els = {};          // uid -> element
  var reduced = false;
  try { reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function lsGet(k, def) { try { var v = localStorage.getItem('bbov:' + k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } }
  function lsSet(k, v) { try { localStorage.setItem('bbov:' + k, JSON.stringify(v)); } catch (e) {} }
  function fmt(n) { try { return Number(n || 0).toLocaleString('tr-TR'); } catch (e) { return String(n); } }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, reduced ? Math.min(ms, 60) : ms); }); }
  function toast(msg) {
    var t = document.getElementById('toast'); if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._sk); toast._sk = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }
  function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* ---------- Ses (Web Audio) ---------- */
  var actx = null;
  function soundOn() { return lsGet('seker:sound', true) !== false; }
  function ac() {
    if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (actx.state === 'suspended') { try { actx.resume(); } catch (e) {} }
    return actx;
  }
  function tone(freq, dur, type, vol, delay, to) {
    var a = ac(); if (!a) return;
    var t0 = a.currentTime + (delay || 0);
    var o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.15, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.03);
  }
  function noise(dur, vol, delay, f0, f1) {
    var a = ac(); if (!a) return;
    var t0 = a.currentTime + (delay || 0);
    var len = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = a.createBufferSource(); src.buffer = buf;
    var f = a.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(f0 || 800, t0); f.frequency.exponentialRampToValueAtTime(f1 || 3000, t0 + dur);
    var g = a.createGain(); g.gain.value = vol || 0.2;
    src.connect(f); f.connect(g); g.connect(a.destination); src.start(t0);
  }
  var SCALE = [523, 587, 659, 784, 880, 988, 1175, 1319, 1568];
  function sndPop(cascade) { if (!soundOn()) return; var f = SCALE[Math.min(SCALE.length - 1, Math.max(0, cascade - 1))]; tone(f, 0.13, 'triangle', 0.16, 0, f * 1.5); tone(f * 2, 0.08, 'sine', 0.06, 0.02); }
  function sndSwap() { if (!soundOn()) return; tone(420, 0.08, 'sine', 0.08, 0, 620); }
  function sndBad() { if (!soundOn()) return; tone(220, 0.12, 'square', 0.05, 0, 160); }
  function sndStripe() { if (!soundOn()) return; noise(0.32, 0.22, 0, 500, 4500); tone(900, 0.25, 'sawtooth', 0.05, 0, 1800); }
  function sndBomb() { if (!soundOn()) return; noise(0.4, 0.3, 0, 200, 900); tone(140, 0.38, 'sine', 0.3, 0, 45); }
  function sndRainbow() { if (!soundOn()) return; [0, 1, 2, 3, 4, 5].forEach(function (i) { tone(600 + i * 180, 0.18, 'sine', 0.1, i * 0.05, 900 + i * 220); }); noise(0.45, 0.12, 0, 1500, 6000); }
  function sndSpecialMade() { if (!soundOn()) return; tone(880, 0.1, 'triangle', 0.12, 0, 1320); tone(1320, 0.14, 'triangle', 0.1, 0.08, 1760); }
  function sndShuffle() { if (!soundOn()) return; noise(0.5, 0.15, 0, 3000, 400); }
  function sndFanfare(win) {
    if (!soundOn()) return;
    var notes = win ? [523, 659, 784, 1047, 784, 1047, 1319] : [523, 494, 440, 392];
    notes.forEach(function (f, i) { tone(f, 0.24, 'triangle', 0.18, i * 0.13); });
  }
  function sndStar() { if (!soundOn()) return; tone(1568, 0.2, 'sine', 0.14, 0); tone(2093, 0.25, 'sine', 0.1, 0.06); }

  /* ---------- Şeker SVG'leri ---------- */
  function shapePath(t) {
    switch (t) {
      case 0: return '<path d="M50 86 C20 64 8 48 8 32 C8 18 19 9 31 9 C40 9 47 14 50 21 C53 14 60 9 69 9 C81 9 92 18 92 32 C92 48 80 64 50 86 Z"/>';
      case 1: return '<path d="M50 6 L62 35 L93 37 L69 57 L77 88 L50 71 L23 88 L31 57 L7 37 L38 35 Z" stroke-linejoin="round"/>';
      case 2: return '<path d="M50 5 L91 50 L50 95 L9 50 Z" stroke-linejoin="round"/>';
      case 3: return '<g><circle cx="50" cy="29" r="17"/><circle cx="30" cy="54" r="17"/><circle cx="70" cy="54" r="17"/><path d="M47 60 Q44 80 56 93 L52 93 Q40 80 43 62 Z"/></g>';
      case 4: return '<path d="M50 5 C50 5 86 45 86 63 A36 36 0 0 1 14 63 C14 45 50 5 50 5 Z"/>';
      default: return '<path d="M50 6 L88 28 L88 72 L50 94 L12 72 L12 28 Z" stroke-linejoin="round"/>';
    }
  }
  function candySvg(t, sp) {
    var id = 'skg' + t + (sp || '');
    var defs = '<defs><radialGradient id="' + id + '" cx="38%" cy="30%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".35" stop-color="' + COLORS[t] + '"/><stop offset="1" stop-color="' + DARKS[t] + '"/></radialGradient>' +
      (sp === 'rb' ? '<linearGradient id="skrb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff4d6d"/><stop offset=".2" stop-color="#ff9f1c"/><stop offset=".4" stop-color="#ffe14d"/><stop offset=".6" stop-color="#3ddc84"/><stop offset=".8" stop-color="#3d8bff"/><stop offset="1" stop-color="#b45cff"/></linearGradient>' : '') + '</defs>';
    var body;
    if (sp === 'rb') {
      body = '<circle cx="50" cy="50" r="43" fill="url(#skrb)" stroke="#fff" stroke-width="4"/>' +
        '<circle cx="50" cy="50" r="43" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="2"/>' +
        '<g fill="#fff" opacity=".92"><circle cx="50" cy="27" r="6"/><circle cx="70" cy="40" r="6"/><circle cx="63" cy="64" r="6"/><circle cx="37" cy="64" r="6"/><circle cx="30" cy="40" r="6"/><circle cx="50" cy="47" r="7"/></g>' +
        '<ellipse cx="36" cy="30" rx="12" ry="6" fill="#fff" opacity=".6" transform="rotate(-35 36 30)"/>';
    } else {
      body = '<g fill="url(#' + id + ')" stroke="' + DARKS[t] + '" stroke-width="3">' + shapePath(t) + '</g>' +
        '<ellipse cx="37" cy="30" rx="11" ry="6" fill="#fff" opacity=".62" transform="rotate(-30 37 30)"/>';
      if (sp === 'sh') body += '<g class="sk-stripes" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".9"><path d="M22 38 H78"/><path d="M18 50 H82"/><path d="M22 62 H78"/></g>';
      if (sp === 'sv') body += '<g class="sk-stripes" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".9"><path d="M38 22 V78"/><path d="M50 18 V82"/><path d="M62 22 V78"/></g>';
      if (sp === 'bw') body += '<g class="sk-wrap"><rect x="9" y="9" width="82" height="82" rx="20" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="10 7"/><rect x="9" y="9" width="82" height="82" rx="20" fill="none" stroke="' + DARKS[t] + '" stroke-width="2" opacity=".6"/></g><circle cx="50" cy="50" r="9" fill="#fff" opacity=".85"/>';
    }
    return '<svg viewBox="0 0 100 100" aria-hidden="true">' + defs + body + '</svg>';
  }

  /* ---------- Tahta mantığı ---------- */
  function mk(t, sp) { return { t: t, sp: sp || '', uid: uidSeq++ }; }
  function isRB(p) { return p && p.sp === 'rb'; }
  function cloneBoard(b) { return b.map(function (row) { return row.map(function (p) { return p ? { t: p.t, sp: p.sp, uid: p.uid } : null; }); }); }
  function serialize(b) { return b.map(function (row) { return row.map(function (p) { return p ? [p.t, p.sp] : null; }); }); }
  function deserialize(s) { return s.map(function (row) { return row.map(function (a) { return a ? mk(a[0], a[1]) : null; }); }); }

  function findRuns(b) {
    var runs = [];
    for (var r = 0; r < N; r++) {
      var c = 0;
      while (c < N) {
        var p = b[r][c];
        if (!p || isRB(p)) { c++; continue; }
        var e = c + 1;
        while (e < N && b[r][e] && !isRB(b[r][e]) && b[r][e].t === p.t) e++;
        if (e - c >= 3) { var cells = []; for (var k = c; k < e; k++) cells.push([r, k]); runs.push({ dir: 'h', t: p.t, cells: cells }); }
        c = e;
      }
    }
    for (var c2 = 0; c2 < N; c2++) {
      var r2 = 0;
      while (r2 < N) {
        var q = b[r2][c2];
        if (!q || isRB(q)) { r2++; continue; }
        var e2 = r2 + 1;
        while (e2 < N && b[e2][c2] && !isRB(b[e2][c2]) && b[e2][c2].t === q.t) e2++;
        if (e2 - r2 >= 3) { var cells2 = []; for (var k2 = r2; k2 < e2; k2++) cells2.push([k2, c2]); runs.push({ dir: 'v', t: q.t, cells: cells2 }); }
        r2 = e2;
      }
    }
    return runs;
  }
  function hasMatches(b) { return findRuns(b).length > 0; }
  function key(r, c) { return r * N + c; }

  function groups(b) {
    var runs = findRuns(b);
    var parent = runs.map(function (_, i) { return i; });
    function f(i) { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; }
    var owner = {};
    runs.forEach(function (run, i) {
      run.cells.forEach(function (rc) {
        var k = key(rc[0], rc[1]);
        if (owner[k] != null) { parent[f(i)] = f(owner[k]); } else owner[k] = i;
      });
    });
    var map = {};
    runs.forEach(function (run, i) { var g = f(i); (map[g] = map[g] || []).push(run); });
    return Object.keys(map).map(function (g) {
      var rs = map[g], cells = {}, hasH = false, hasV = false, maxLen = 0;
      rs.forEach(function (run) { if (run.dir === 'h') hasH = true; else hasV = true; maxLen = Math.max(maxLen, run.cells.length); run.cells.forEach(function (rc) { cells[key(rc[0], rc[1])] = rc; }); });
      return { runs: rs, cells: Object.keys(cells).map(function (k) { return cells[k]; }), cross: hasH && hasV, maxLen: maxLen, t: rs[0].t };
    });
  }

  function swapCells(b, a, c) { var t = b[a[0]][a[1]]; b[a[0]][a[1]] = b[c[0]][c[1]]; b[c[0]][c[1]] = t; }
  function adjacent(a, c) { return Math.abs(a[0] - c[0]) + Math.abs(a[1] - c[1]) === 1; }
  function isSpecialCombo(p, q) { return p && q && (p.sp || q.sp) && p.sp && q.sp; }

  function swapValid(b, a, c) {
    var p = b[a[0]][a[1]], q = b[c[0]][c[1]];
    if (!p || !q) return false;
    if (isRB(p) || isRB(q)) return true;
    if (isSpecialCombo(p, q)) return true;
    swapCells(b, a, c);
    var ok = hasMatches(b);
    swapCells(b, a, c);
    return ok;
  }
  function findValidMoves(b) {
    var out = [];
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
      if (c + 1 < N && swapValid(b, [r, c], [r, c + 1])) out.push([[r, c], [r, c + 1]]);
      if (r + 1 < N && swapValid(b, [r, c], [r + 1, c])) out.push([[r, c], [r + 1, c]]);
    }
    return out;
  }

  function generateBoard(rng) {
    for (var attempt = 0; attempt < 200; attempt++) {
      var b = [];
      for (var r = 0; r < N; r++) {
        b.push([]);
        for (var c = 0; c < N; c++) {
          var t, guard = 0;
          do {
            t = Math.floor(rng() * TYPES);
            guard++;
          } while (guard < 50 && ((c >= 2 && b[r][c - 1].t === t && b[r][c - 2].t === t) || (r >= 2 && b[r - 1][c].t === t && b[r - 2][c].t === t)));
          b[r].push(mk(t));
        }
      }
      if (!hasMatches(b) && findValidMoves(b).length) return b;
    }
    return b;
  }

  function shuffleBoard(b, rng) {
    var pieces = [];
    b.forEach(function (row) { row.forEach(function (p) { if (p) pieces.push(p); }); });
    for (var attempt = 0; attempt < 300; attempt++) {
      for (var i = pieces.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = pieces[i]; pieces[i] = pieces[j]; pieces[j] = t; }
      var k = 0, nb = [];
      for (var r = 0; r < N; r++) { nb.push([]); for (var c = 0; c < N; c++) nb[r].push(b[r][c] ? pieces[k++] : null); }
      if (!hasMatches(nb) && findValidMoves(nb).length) return nb;
    }
    return generateBoard(rng);
  }

  /* ---------- Oyun durumu ---------- */
  function freeLevelMoves(level) { return 25; }
  function freeLevelTarget(level) { return 1800 + (level - 1) * 350; }

  function newGame(m, date, level) {
    var rng = m === 'daily' ? mulberry32(hashStr('seker-patlat:' + date + ':' + ctx.puzzleNo(date))) : Math.random;
    var g = {
      mode: m, date: date, level: level || 1,
      board: generateBoard(rng),
      score: 0,
      moves: m === 'daily' ? DAILY_MOVES : freeLevelMoves(level || 1),
      movesUsed: 0,
      target: m === 'daily' ? STARS[1] : freeLevelTarget(level || 1),
      finished: false, won: false,
      bestCombo: 1, specials: 0
    };
    return g;
  }
  function dailyRecord(g) {
    return { v: 1, mode: 'daily', date: g.date, finished: !!g.finished, score: g.score, moves: g.moves, movesUsed: g.movesUsed, stars: starsFor(g.score), bestCombo: g.bestCombo, board: serialize(g.board) };
  }
  function saveState() {
    if (!G) return;
    if (G.mode === 'daily') lsSet('d:seker:' + G.date, dailyRecord(G));
    else lsSet('seker:free', { v: 1, level: G.level, score: G.score, moves: G.moves, movesUsed: G.movesUsed, finished: G.finished, won: G.won, bestLevel: freeBest(), board: serialize(G.board) });
  }
  function freeBest() { return lsGet('seker:bestLevel', 1) || 1; }
  function starsFor(score) { return score >= STARS[2] ? 3 : score >= STARS[1] ? 2 : score >= STARS[0] ? 1 : 0; }
  function loadDaily() {
    var d = ctx.today();
    var rec = lsGet('d:seker:' + d, null);
    if (rec && rec.v === 1 && rec.board && rec.board.length === N) {
      G = { mode: 'daily', date: d, level: 1, board: deserialize(rec.board), score: rec.score || 0, moves: rec.moves == null ? DAILY_MOVES : rec.moves, movesUsed: rec.movesUsed || 0, target: STARS[1], finished: !!rec.finished, won: false, bestCombo: rec.bestCombo || 1, specials: 0 };
      if (!G.finished && G.moves <= 0) G.finished = true;
    } else {
      G = newGame('daily', d);
      saveState();
    }
  }
  function loadFree(forceNew) {
    var saved = forceNew ? null : lsGet('seker:free', null);
    if (saved && saved.v === 1 && saved.board && saved.board.length === N && !saved.finished) {
      G = { mode: 'free', date: ctx.today(), level: saved.level || 1, board: deserialize(saved.board), score: saved.score || 0, moves: saved.moves, movesUsed: saved.movesUsed || 0, target: freeLevelTarget(saved.level || 1), finished: false, won: false, bestCombo: 1, specials: 0 };
    } else {
      var lvl = saved && saved.finished && saved.won ? (saved.level || 1) + 1 : (saved && saved.level) || 1;
      if (forceNew && G && G.mode === 'free') lvl = G.finished && G.won ? G.level + 1 : G.level;
      G = newGame('free', ctx.today(), lvl);
      saveState();
    }
  }

  /* ---------- Görünüm ---------- */
  function app() { return document.getElementById('app'); }
  function shell(inner) {
    var no = ctx.puzzleNo(ctx.today());
    var label = mode === 'daily' ? 'Günün Bölümü #' + no : 'Serbest Oyna · Seviye ' + (G ? G.level : 1);
    return '<div class="game sk-game" data-game="seker">' +
      '<a class="back-link" href="#/">← Tüm oyunlar</a>' +
      '<div class="game-head"><div><h1>🍬 Şeker Patlat</h1><div class="sub">' + label + ' · ' + esc(ctx.turkishDate(ctx.today())) + '</div></div>' +
      '<div class="sk-head-actions"><button type="button" class="btn btn-ghost btn-sm" id="sk-sound" aria-pressed="' + (soundOn() ? 'true' : 'false') + '">' + (soundOn() ? '🔊 Ses Açık' : '🔇 Ses Kapalı') + '</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-sk-help>Nasıl oynanır?</button></div></div>' +
      '<div class="mode-bar sk-modes" role="tablist">' +
      '<button type="button" role="tab" data-sk-mode="daily" data-mode="daily" class="' + (mode === 'daily' ? 'active' : '') + '">📅 Günün Bölümü</button>' +
      '<button type="button" role="tab" data-sk-mode="free" data-mode="practice" class="' + (mode === 'free' ? 'active' : '') + '">🎲 Serbest Oyna</button>' +
      '</div>' +
      (mode === 'free' ? '<div class="practice-note"><span>Serbest mod: günlük puanın etkilenmez. Seviyeler giderek zorlaşır.</span><button type="button" class="btn btn-sm btn-dark" id="sk-restart">↺ Seviyeyi Yeniden Başlat</button></div>' : '') +
      inner +
      '<div class="countdown">Yeni oyunlara kalan süre: <strong class="countdown-val">' + ctx.countdown() + '</strong></div>' +
      '</div>';
  }

  function starsHtml(score, target3) {
    var th = G.mode === 'daily' ? STARS : [Math.round(G.target * 0.7), G.target, Math.round(G.target * 1.4)];
    var pct = Math.min(100, score / th[2] * 100);
    return '<div class="sk-stars-bar" aria-label="Yıldız ilerlemesi"><div class="sk-stars-fill" id="sk-fill" style="width:' + pct + '%"></div>' +
      th.map(function (v, i) { return '<span class="sk-star-mark' + (score >= v ? ' on' : '') + '" data-star="' + i + '" style="left:' + (v / th[2] * 100) + '%" title="' + fmt(v) + '">★</span>'; }).join('') + '</div>' +
      '<div class="sk-star-labels">' + th.map(function (v, i) { return '<span>' + (i + 1) + '★ ' + fmt(v) + '</span>'; }).join('') + '</div>';
  }

  function render() {
    els = {};
    var h = '<div class="sk-hud">' +
      '<div class="sk-hud-box"><div class="k">Hamle</div><div class="v" id="sk-moves">' + G.moves + '</div></div>' +
      '<div class="sk-hud-box sk-score-box"><div class="k">Puan</div><div class="v" id="sk-score">' + fmt(G.score) + '</div></div>' +
      '<div class="sk-hud-box"><div class="k">' + (G.mode === 'daily' ? 'Hedef (2★)' : 'Hedef') + '</div><div class="v">' + fmt(G.target) + '</div></div>' +
      '</div>' +
      '<div class="sk-progress">' + starsHtml(G.score) + '</div>' +
      '<div class="sk-board-wrap"><div class="sk-board" id="sk-board" role="grid" aria-label="Şeker tahtası"></div><div class="sk-fx" id="sk-fx" aria-hidden="true"></div></div>' +
      '<div class="sk-tools"><button type="button" class="btn btn-ghost btn-sm" id="sk-hint">💡 İpucu</button><span class="sk-tip">Şekeri komşusuna doğru kaydır ya da iki komşu şekere sırayla dokun.</span></div>' +
      '<div id="sk-result"></div>';
    app().innerHTML = shell(h);
    buildBoardDom();
    bindUi();
    if (G.finished) showResult();
    else { resetHint(); ensurePlayable(true); }
  }

  function cellSize() { var b = document.getElementById('sk-board'); return b ? b.clientWidth / N : 40; }
  function place(el, r, c, animate) {
    var s = cellSize();
    if (!animate) el.style.transition = 'none';
    el.style.width = s + 'px'; el.style.height = s + 'px';
    el.style.transform = 'translate(' + (c * s) + 'px,' + (r * s) + 'px)';
    if (!animate) { void el.offsetWidth; el.style.transition = ''; }
  }
  function makeEl(p, r, c) {
    var el = document.createElement('div');
    el.className = 'sk-candy t' + p.t + (p.sp ? ' sp-' + p.sp : '');
    el.setAttribute('data-r', r); el.setAttribute('data-c', c);
    el.setAttribute('data-uid', p.uid);
    el.setAttribute('role', 'gridcell');
    el.setAttribute('aria-label', (p.sp === 'rb' ? 'Gökkuşağı Şekeri' : NAMES[p.t] + (p.sp === 'sh' || p.sp === 'sv' ? ' (Çizgili)' : p.sp === 'bw' ? ' (Bomba)' : '')) + ', satır ' + (r + 1) + ', sütun ' + (c + 1));
    el.innerHTML = candySvg(p.sp === 'rb' ? 0 : p.t, p.sp);
    els[p.uid] = el;
    return el;
  }
  function buildBoardDom() {
    var b = document.getElementById('sk-board'); if (!b) return;
    b.innerHTML = '';
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
      var bg = document.createElement('div');
      bg.className = 'sk-cell' + ((r + c) % 2 ? ' alt' : '');
      bg.style.left = (c * 100 / N) + '%'; bg.style.top = (r * 100 / N) + '%';
      b.appendChild(bg);
    }
    for (var r2 = 0; r2 < N; r2++) for (var c2 = 0; c2 < N; c2++) {
      var p = G.board[r2][c2]; if (!p) continue;
      var el = makeEl(p, r2, c2);
      b.appendChild(el); place(el, r2, c2, false);
    }
  }
  function syncPositions(animate) {
    var b = document.getElementById('sk-board'); if (!b) return;
    var seen = {};
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
      var p = G.board[r][c]; if (!p) continue;
      seen[p.uid] = true;
      var el = els[p.uid];
      if (!el || !el.parentNode) { el = makeEl(p, r, c); b.appendChild(el); place(el, r - 1, c, false); }
      el.setAttribute('data-r', r); el.setAttribute('data-c', c);
      var want = 'sk-candy t' + p.t + (p.sp ? ' sp-' + p.sp : '');
      if (el.className.indexOf('sp-' + p.sp) < 0 || el.getAttribute('data-sp') !== p.sp) {
        el.className = want; el.innerHTML = candySvg(p.sp === 'rb' ? 0 : p.t, p.sp); el.setAttribute('data-sp', p.sp);
        if (p.sp) { el.classList.add('born'); }
      }
      place(el, r, c, animate);
    }
    Object.keys(els).forEach(function (u) { if (!seen[u]) { var e = els[u]; if (e && e.parentNode && !e.classList.contains('pop')) e.parentNode.removeChild(e); if (!e || !e.classList.contains('pop')) delete els[u]; } });
  }
  window.addEventListener('resize', function () { if (document.getElementById('sk-board') && G) syncPositions(false); });

  function updateHud() {
    var m = document.getElementById('sk-moves'), s = document.getElementById('sk-score');
    if (m) m.textContent = G.moves;
    if (s) s.textContent = fmt(G.score);
    var fill = document.getElementById('sk-fill');
    var th = G.mode === 'daily' ? STARS : [Math.round(G.target * 0.7), G.target, Math.round(G.target * 1.4)];
    if (fill) fill.style.width = Math.min(100, G.score / th[2] * 100) + '%';
    document.querySelectorAll('.sk-star-mark').forEach(function (st, i) {
      if (G.score >= th[i] && !st.classList.contains('on')) { st.classList.add('on'); sndStar(); }
    });
  }

  function fxFloat(r, c, text, cls) {
    var fx = document.getElementById('sk-fx'); if (!fx) return;
    var s = cellSize();
    var d = document.createElement('div');
    d.className = 'sk-float' + (cls ? ' ' + cls : '');
    d.textContent = text;
    d.style.left = ((c + 0.5) * s) + 'px'; d.style.top = ((r + 0.5) * s) + 'px';
    fx.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 1100);
  }
  function fxBanner(text, cls) {
    var fx = document.getElementById('sk-fx'); if (!fx) return;
    var d = document.createElement('div');
    d.className = 'sk-banner' + (cls ? ' ' + cls : '');
    d.textContent = text;
    fx.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 1200);
  }
  function fxBurst(r, c, color) {
    var fx = document.getElementById('sk-fx'); if (!fx || reduced) return;
    var s = cellSize();
    for (var i = 0; i < 5; i++) {
      var p = document.createElement('i');
      p.className = 'sk-particle';
      p.style.background = color;
      p.style.left = ((c + 0.5) * s) + 'px'; p.style.top = ((r + 0.5) * s) + 'px';
      var ang = Math.random() * Math.PI * 2, dist = s * (0.5 + Math.random() * 0.7);
      p.style.setProperty('--dx', Math.cos(ang) * dist + 'px'); p.style.setProperty('--dy', Math.sin(ang) * dist + 'px');
      fx.appendChild(p);
      (function (pp) { setTimeout(function () { if (pp.parentNode) pp.parentNode.removeChild(pp); }, 650); })(p);
    }
  }
  function fxBeam(kind, idx) {
    var fx = document.getElementById('sk-fx'); if (!fx) return;
    var s = cellSize();
    var d = document.createElement('div');
    d.className = 'sk-beam ' + kind;
    if (kind === 'row') { d.style.top = (idx * s) + 'px'; d.style.height = s + 'px'; d.style.left = '0'; d.style.width = '100%'; }
    else { d.style.left = (idx * s) + 'px'; d.style.width = s + 'px'; d.style.top = '0'; d.style.height = '100%'; }
    fx.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 500);
  }

  /* ---------- Etkileşim ---------- */
  function bindUi() {
    document.querySelectorAll('[data-sk-mode]').forEach(function (b) {
      b.addEventListener('click', function () { switchMode(b.getAttribute('data-sk-mode')); });
    });
    var s = document.getElementById('sk-sound');
    if (s) s.addEventListener('click', function () { lsSet('seker:sound', !soundOn()); if (soundOn()) sndPop(1); render(); });
    var hp = document.querySelector('[data-sk-help]');
    if (hp) hp.addEventListener('click', function () { ctx.help('seker'); });
    var hint = document.getElementById('sk-hint');
    if (hint) hint.addEventListener('click', function () { showHint(); });
    var rs = document.getElementById('sk-restart');
    if (rs) rs.addEventListener('click', function () { if (busy) return; var lvl = G.level; G = newGame('free', ctx.today(), lvl); saveState(); render(); });
    var board = document.getElementById('sk-board');
    if (!board) return;
    var start = null;
    board.addEventListener('pointerdown', function (e) {
      if (busy || G.finished) return;
      var cell = cellFromEvent(e);
      if (!cell) return;
      ac();
      start = { cell: cell, x: e.clientX, y: e.clientY, done: false, id: e.pointerId };
      try { board.setPointerCapture(e.pointerId); } catch (err) {}
      resetHint();
    });
    board.addEventListener('pointermove', function (e) {
      if (!start || start.done || busy) return;
      var dx = e.clientX - start.x, dy = e.clientY - start.y;
      var th = Math.max(10, cellSize() * 0.28);
      if (Math.abs(dx) < th && Math.abs(dy) < th) return;
      start.done = true;
      var t = Math.abs(dx) > Math.abs(dy) ? [start.cell[0], start.cell[1] + (dx > 0 ? 1 : -1)] : [start.cell[0] + (dy > 0 ? 1 : -1), start.cell[1]];
      clearSelection();
      if (t[0] < 0 || t[0] >= N || t[1] < 0 || t[1] >= N) return;
      trySwap(start.cell, t);
    });
    function up(e) {
      if (!start) return;
      var st = start; start = null;
      if (st.done || busy || G.finished) return;
      var cell = cellFromEvent(e) || st.cell;
      if (!selected) { setSelection(st.cell); return; }
      if (selected[0] === st.cell[0] && selected[1] === st.cell[1]) { clearSelection(); return; }
      if (adjacent(selected, st.cell)) { var a = selected; clearSelection(); trySwap(a, st.cell); return; }
      setSelection(st.cell);
    }
    board.addEventListener('pointerup', up);
    board.addEventListener('pointercancel', function () { start = null; });
  }
  function cellFromEvent(e) {
    var b = document.getElementById('sk-board'); if (!b) return null;
    var rect = b.getBoundingClientRect();
    var s = rect.width / N;
    var c = Math.floor((e.clientX - rect.left) / s), r = Math.floor((e.clientY - rect.top) / s);
    if (r < 0 || r >= N || c < 0 || c >= N) return null;
    return [r, c];
  }
  function elAt(r, c) { var p = G.board[r][c]; return p ? els[p.uid] : null; }
  function setSelection(cell) { clearSelection(); selected = cell; var el = elAt(cell[0], cell[1]); if (el) el.classList.add('selected'); }
  function clearSelection() { if (selected) { var el = elAt(selected[0], selected[1]); if (el) el.classList.remove('selected'); } selected = null; }

  function animateSwap(a, c) {
    var ea = elAt(a[0], a[1]), ec = elAt(c[0], c[1]);
    if (ea) { ea.classList.add('moving'); place(ea, c[0], c[1], true); }
    if (ec) { ec.classList.add('moving'); place(ec, a[0], a[1], true); }
    return sleep(170).then(function () { if (ea) ea.classList.remove('moving'); if (ec) ec.classList.remove('moving'); });
  }

  function trySwap(a, c) {
    if (busy || !G || G.finished) return Promise.resolve(false);
    if (!adjacent(a, c)) return Promise.resolve(false);
    var b = G.board;
    if (!b[a[0]][a[1]] || !b[c[0]][c[1]]) return Promise.resolve(false);
    busy = true;
    clearHint();
    var myTok = token;
    var valid = swapValid(b, a, c);
    sndSwap();
    return animateSwap(a, c).then(function () {
      if (myTok !== token) return false;
      if (!valid) {
        sndBad();
        var ea = elAt(a[0], a[1]), ec = elAt(c[0], c[1]);
        return animateSwap(a, c).then(function () {
          [ea, ec].forEach(function (el) { if (el) { el.classList.add('shake'); setTimeout(function () { el.classList.remove('shake'); }, 350); } });
          busy = false; resetHint(); return false;
        });
      }
      swapCells(b, a, c);
      syncPositions(false);
      G.moves--; G.movesUsed++;
      updateHud();
      return resolveTurn(a, c).then(function () {
        if (myTok !== token) return true;
        saveState();
        checkEnd();
        busy = false;
        if (!G.finished) { ensurePlayable(false); resetHint(); }
        return true;
      });
    }).catch(function (err) { busy = false; if (window.console) console.error(err); return false; });
  }

  /* ---------- Patlatma ve özel şekerler ---------- */
  function resolveTurn(a, c) {
    var b = G.board;
    var p = a ? b[a[0]][a[1]] : null, q = c ? b[c[0]][c[1]] : null;
    var cascade = 0;
    var pre = null;
    // Özel + özel veya gökkuşağı takası
    if (p && q && (isRB(p) || isRB(q) || (p.sp && q.sp))) {
      pre = specialSwapClear(a, c);
    }
    return step(pre, a, c);

    function step(forced, sa, sc) {
      cascade++;
      var clear = {};      // key -> {r,c, mult}
      var create = [];     // {r,c,sp,t}
      var activatedSounds = {};
      var queue = [];
      function mark(r, cc) { if (r < 0 || r >= N || cc < 0 || cc >= N) return; var k = key(r, cc); if (!clear[k] && b[r][cc]) { clear[k] = [r, cc]; queue.push([r, cc]); } }

      if (forced) {
        forced.cells.forEach(function (rc) { mark(rc[0], rc[1]); });
        forced.sounds.forEach(function (s) { activatedSounds[s] = true; });
        if (forced.convert) forced.convert.forEach(function (cv) { if (b[cv.r][cv.c]) { b[cv.r][cv.c].sp = cv.sp; } });
        if (forced.convert) syncPositions(false);
        forced.label && fxBanner(forced.label, 'combo');
      } else {
        var gs = groups(b);
        if (!gs.length) return Promise.resolve();
        gs.forEach(function (g) {
          var sp = '', pos = null;
          if (g.cross) sp = 'bw';
          else if (g.maxLen >= 5) sp = 'rb';
          else if (g.maxLen >= 4) {
            var run4 = g.runs.filter(function (r) { return r.cells.length >= 4; })[0] || g.runs[0];
            // yatay 4'lü → dikey çizgili (sütunu temizler), dikey 4'lü → yatay çizgili
            sp = run4.dir === 'h' ? 'sh' : 'sv';
          }
          if (sp) {
            pos = pickCreatePos(g, sa, sc);
            create.push({ r: pos[0], c: pos[1], sp: sp, t: sp === 'rb' ? 0 : g.t });
          }
          g.cells.forEach(function (rc) { if (!(pos && rc[0] === pos[0] && rc[1] === pos[1])) mark(rc[0], rc[1]); });
        });
      }
      // zincirleme özel şeker aktivasyonu
      var activated = {};
      while (queue.length) {
        var rc = queue.shift();
        var k = key(rc[0], rc[1]);
        if (activated[k]) continue;
        var piece = b[rc[0]][rc[1]];
        if (!piece || !piece.sp) continue;
        activated[k] = true;
        if (piece.sp === 'sh') { activatedSounds.stripe = true; fxBeam('row', rc[0]); for (var x = 0; x < N; x++) mark(rc[0], x); }
        else if (piece.sp === 'sv') { activatedSounds.stripe = true; fxBeam('col', rc[1]); for (var y = 0; y < N; y++) mark(y, rc[1]); }
        else if (piece.sp === 'bw') { activatedSounds.bomb = true; for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) mark(rc[0] + dy, rc[1] + dx); }
        else if (piece.sp === 'rb') {
          activatedSounds.rainbow = true;
          var col = randomColorOnBoard();
          for (var y2 = 0; y2 < N; y2++) for (var x2 = 0; x2 < N; x2++) { var pp = b[y2][x2]; if (pp && !isRB(pp) && pp.t === col) mark(y2, x2); }
        }
      }
      var keys = Object.keys(clear);
      var gained = 0;
      keys.forEach(function (kk) {
        var cell = clear[kk], pc = b[cell[0]][cell[1]];
        gained += 40 + (pc && pc.sp ? 60 : 0);
      });
      gained += create.length * 60;
      gained *= cascade;
      var prevStars = starsFor(G.score);
      G.score += gained;
      G.bestCombo = Math.max(G.bestCombo, cascade);
      // görsel patlama
      keys.forEach(function (kk) {
        var cell = clear[kk], pc = b[cell[0]][cell[1]];
        var el = pc && els[pc.uid];
        if (el) { el.classList.add('pop'); (function (e) { setTimeout(function () { if (e.parentNode) e.parentNode.removeChild(e); delete els[pc.uid]; }, 260); })(el); }
        if (pc) fxBurst(cell[0], cell[1], pc.sp === 'rb' ? '#fff' : COLORS[pc.t]);
      });
      if (keys.length) {
        var mid = clear[keys[Math.floor(keys.length / 2)]];
        fxFloat(mid[0], mid[1], '+' + fmt(gained));
      }
      if (cascade >= 2) fxBanner('KOMBO x' + cascade + '!', 'kombo');
      if (activatedSounds.rainbow) sndRainbow(); else if (activatedSounds.bomb) sndBomb(); else if (activatedSounds.stripe) sndStripe();
      sndPop(cascade);
      keys.forEach(function (kk) { var cell = clear[kk]; b[cell[0]][cell[1]] = null; });
      create.forEach(function (cr) { b[cr.r][cr.c] = mk(cr.t, cr.sp); G.specials++; });
      updateHud();
      return sleep(250).then(function () {
        if (create.length) { syncPositions(false); sndSpecialMade(); }
        gravity();
        syncPositions(true);
        return sleep(300);
      }).then(function () {
        return step(null, null, null);
      });
    }
  }

  function pickCreatePos(g, sa, sc) {
    var inG = function (x) { return x && g.cells.some(function (rc) { return rc[0] === x[0] && rc[1] === x[1]; }); };
    if (inG(sc)) return sc;
    if (inG(sa)) return sa;
    if (g.cross) {
      for (var i = 0; i < g.cells.length; i++) {
        var rc = g.cells[i];
        var inH = g.runs.some(function (r) { return r.dir === 'h' && r.cells.some(function (z) { return z[0] === rc[0] && z[1] === rc[1]; }); });
        var inV = g.runs.some(function (r) { return r.dir === 'v' && r.cells.some(function (z) { return z[0] === rc[0] && z[1] === rc[1]; }); });
        if (inH && inV) return rc;
      }
    }
    var longest = g.runs.slice().sort(function (a, b) { return b.cells.length - a.cells.length; })[0];
    return longest.cells[Math.floor(longest.cells.length / 2)];
  }

  function randomColorOnBoard() {
    var counts = [0, 0, 0, 0, 0, 0];
    G.board.forEach(function (row) { row.forEach(function (p) { if (p && !isRB(p)) counts[p.t]++; }); });
    var best = 0; counts.forEach(function (v, i) { if (v > counts[best]) best = i; });
    return best;
  }

  function specialSwapClear(a, c) {
    var b = G.board, p = b[a[0]][a[1]], q = b[c[0]][c[1]];
    var cells = [], convert = [], sounds = [], label = '';
    function add(r, cc) { if (r >= 0 && r < N && cc >= 0 && cc < N) cells.push([r, cc]); }
    function all() { for (var r = 0; r < N; r++) for (var cc = 0; cc < N; cc++) cells.push([r, cc]); }
    function ofColor(t) { var out = []; for (var r = 0; r < N; r++) for (var cc = 0; cc < N; cc++) { var x = b[r][cc]; if (x && !isRB(x) && x.t === t) out.push([r, cc]); } return out; }
    var rbCount = (isRB(p) ? 1 : 0) + (isRB(q) ? 1 : 0);
    if (rbCount === 2) { all(); sounds.push('rainbow'); label = 'GÖKKUŞAĞI FIRTINASI!'; return { cells: cells, convert: convert, sounds: sounds, label: label }; }
    if (rbCount === 1) {
      var rb = isRB(p) ? a : c, other = isRB(p) ? q : p, otherPos = isRB(p) ? c : a;
      sounds.push('rainbow');
      cells.push(rb);
      if (other.sp === 'sh' || other.sp === 'sv' || other.sp === 'bw') {
        var list = ofColor(other.t);
        list.forEach(function (rc, i) {
          convert.push({ r: rc[0], c: rc[1], sp: other.sp === 'bw' ? 'bw' : (i % 2 ? 'sh' : 'sv') });
        });
        list.forEach(function (rc) { cells.push(rc); });
        cells.push(otherPos);
        label = other.sp === 'bw' ? 'GÖKKUŞAĞI + BOMBA!' : 'GÖKKUŞAĞI + ÇİZGİLİ!';
      } else {
        ofColor(other.t).forEach(function (rc) { cells.push(rc); });
        label = 'GÖKKUŞAĞI!';
      }
      return { cells: cells, convert: convert, sounds: sounds, label: label };
    }
    var ps = p.sp, qs = q.sp;
    var pStripe = ps === 'sh' || ps === 'sv', qStripe = qs === 'sh' || qs === 'sv';
    var r = c[0], cc = c[1];
    if (pStripe && qStripe) {
      for (var x = 0; x < N; x++) add(r, x);
      for (var y = 0; y < N; y++) add(y, cc);
      fxBeam('row', r); fxBeam('col', cc);
      sounds.push('stripe'); label = 'ÇİZGİ KOMBOSU!';
    } else if ((pStripe && qs === 'bw') || (ps === 'bw' && qStripe)) {
      for (var d = -1; d <= 1; d++) {
        for (var x2 = 0; x2 < N; x2++) add(r + d, x2);
        for (var y2 = 0; y2 < N; y2++) add(y2, cc + d);
        fxBeam('row', r + d); fxBeam('col', cc + d);
      }
      sounds.push('bomb'); label = 'DEV ÇİZGİ KOMBOSU!';
    } else if (ps === 'bw' && qs === 'bw') {
      for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) add(r + dy, cc + dx);
      sounds.push('bomb'); label = 'MEGA BOMBA!';
    } else {
      cells.push(a, c);
    }
    return { cells: cells, convert: convert, sounds: sounds, label: label };
  }

  function gravity() {
    var b = G.board;
    for (var c = 0; c < N; c++) {
      var write = N - 1;
      for (var r = N - 1; r >= 0; r--) {
        if (b[r][c]) { if (write !== r) { b[write][c] = b[r][c]; b[r][c] = null; } write--; }
      }
      for (var rr = write; rr >= 0; rr--) b[rr][c] = mk(Math.floor(Math.random() * TYPES));
    }
  }

  /* ---------- İpucu, karıştırma, bitiş ---------- */
  function clearHint() { clearTimeout(hintTimer); hintCells.forEach(function (rc) { var el = elAt(rc[0], rc[1]); if (el) el.classList.remove('hint'); }); hintCells = []; }
  function resetHint() { clearHint(); if (!G || G.finished) return; var myTok = token; hintTimer = setTimeout(function () { if (myTok === token) showHint(); }, 5000); }
  function showHint() {
    if (!G || G.finished || busy || !document.getElementById('sk-board')) return;
    clearHint();
    var mv = findValidMoves(G.board);
    if (!mv.length) { ensurePlayable(false); return; }
    // özel şeker içeren hamleleri tercih et
    mv.sort(function (m1, m2) { return score(m2) - score(m1); });
    function score(m) { return (G.board[m[0][0]][m[0][1]].sp ? 1 : 0) + (G.board[m[1][0]][m[1][1]].sp ? 1 : 0); }
    var m = mv[0];
    m.forEach(function (rc) { var el = elAt(rc[0], rc[1]); if (el) el.classList.add('hint'); hintCells.push(rc); });
    resetHintLater();
  }
  function resetHintLater() { var myTok = token; clearTimeout(hintTimer); hintTimer = setTimeout(function () { if (myTok === token) { hintCells.forEach(function (rc) { var el = elAt(rc[0], rc[1]); if (el) el.classList.remove('hint'); }); hintCells = []; resetHint(); } }, 3500); }

  function ensurePlayable(silent) {
    if (!G || G.finished) return;
    if (hasMatches(G.board)) { // beklenmedik eşleşme (ör. yüklenen kayıt) → çöz
      busy = true;
      var myTok = token;
      resolveTurn(null, null).then(function () { if (myTok !== token) return; busy = false; saveState(); checkEnd(); if (!G.finished) ensurePlayable(true); });
      return;
    }
    if (findValidMoves(G.board).length) return;
    G.board = shuffleBoard(G.board, Math.random);
    syncPositions(false);
    document.querySelectorAll('.sk-candy').forEach(function (el) { el.classList.add('born'); });
    sndShuffle();
    toast('Hamle kalmadı, tahta karıştırıldı!');
    saveState();
  }

  function checkEnd() {
    if (!G || G.finished) return;
    if (G.mode === 'free' && G.score >= G.target) { G.finished = true; G.won = true; if (G.level + 1 > freeBest()) lsSet('seker:bestLevel', G.level + 1); }
    if (G.moves <= 0) { G.finished = true; if (G.mode === 'free') G.won = G.score >= G.target; if (G.mode === 'daily') G.moves = 0; }
    if (G.finished) {
      saveState();
      clearHint();
      var stars = G.mode === 'daily' ? starsFor(G.score) : (G.won ? 1 : 0);
      sndFanfare(G.mode === 'daily' ? stars >= 1 : G.won);
      setTimeout(function () { showResult(); var r = document.getElementById('sk-result'); if (r && r.scrollIntoView) r.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 500);
      var hint = document.getElementById('sk-hint'); if (hint) hint.disabled = true;
      document.getElementById('sk-board').classList.add('done');
    }
  }

  function starIcons(n) { var s = ''; for (var i = 0; i < 3; i++) s += i < n ? '⭐' : '☆'; return s; }
  function shareText() {
    var no = ctx.puzzleNo(G.date);
    var st = starsFor(G.score);
    return '🍬 Şeker Patlat #' + no + '\n' + starIcons(st) + ' ' + fmt(G.score) + ' puan\n🎯 Hedef: ' + fmt(STARS[1]) + ' · ' + G.movesUsed + ' hamle\n' + SITE;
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
    var box = document.getElementById('sk-result'); if (!box || !G.finished) return;
    var h = '<div class="result sk-result">';
    if (G.mode === 'daily') {
      var st = starsFor(G.score);
      var titles = ['Hedefe ulaşamadın!', 'Güzel! 1 yıldız', 'Harika! Hedef tamam, 2 yıldız', 'Muhteşem! 3 yıldız 🌟'];
      h += '<h2>' + titles[st] + '</h2><div class="sk-result-stars">' + starIcons(st) + '</div><div class="big">' + fmt(G.score) + ' puan</div>' +
        '<p>1★ ' + fmt(STARS[0]) + ' · 2★ ' + fmt(STARS[1]) + ' · 3★ ' + fmt(STARS[2]) + ' · Günlük puan: <strong>+' + dailyPointsText(G.score, G.movesUsed) + '</strong></p>';
      var share = shareText();
      h += '<div class="share-preview">' + esc(share) + '</div><div class="btn-row"><button type="button" class="btn btn-primary" data-share data-share-text="' + esc(share) + '">📤 Sonucu Paylaş</button>' +
        '<button type="button" class="btn btn-ghost" data-sk-mode="free">🎲 Serbest Oyna</button><a class="btn btn-ghost" href="#/">Ana Sayfa</a></div>';
    } else {
      h += '<h2>' + (G.won ? '🎉 Seviye ' + G.level + ' tamamlandı!' : 'Hamleler bitti!') + '</h2><div class="big">' + fmt(G.score) + ' puan</div>' +
        '<p>Seviye ' + G.level + ' hedefi: <strong>' + fmt(G.target) + '</strong> · Serbest oyun puan kazandırmaz.</p>' +
        '<div class="btn-row">' + (G.won ? '<button type="button" class="btn btn-primary" id="sk-next">Seviye ' + (G.level + 1) + ' →</button>' : '<button type="button" class="btn btn-primary" id="sk-retry">🔁 Tekrar Dene</button>') +
        '<button type="button" class="btn btn-ghost" data-sk-mode="daily">📅 Günün Bölümü</button><a class="btn btn-ghost" href="#/">Ana Sayfa</a></div>';
    }
    h += '</div>';
    box.innerHTML = h;
    box.querySelectorAll('[data-sk-mode]').forEach(function (b) { b.addEventListener('click', function () { switchMode(b.getAttribute('data-sk-mode')); }); });
    box.querySelectorAll('[data-share]').forEach(function (b) { b.addEventListener('click', function () { ctx.share(b.getAttribute('data-share-text') || ''); }); });
    var nx = document.getElementById('sk-next');
    if (nx) nx.addEventListener('click', function () { G = newGame('free', ctx.today(), G.level + 1); saveState(); render(); });
    var rt = document.getElementById('sk-retry');
    if (rt) rt.addEventListener('click', function () { G = newGame('free', ctx.today(), G.level); saveState(); render(); });
  }

  function switchMode(m) {
    if (m === mode && G && !busy) { return; }
    token++; busy = false; selected = null; clearHint();
    mode = m;
    if (m === 'daily') loadDaily(); else loadFree(false);
    render();
  }

  function enter() {
    token++; busy = false; selected = null; clearHint();
    mode = 'daily';
    loadDaily();
    render();
  }
  function leave() { token++; busy = false; clearHint(); saveState(); }

  window.BBOV_SEKER = {
    init: function (c) { ctx = c; },
    enter: enter,
    leave: leave,
    _state: function () { return G; },
    _moves: function () { return G ? findValidMoves(G.board) : []; },
    _busy: function () { return busy; },
    _swap: function (a, c) { return trySwap(a, c); },
    _stars: starsFor,
    _points: dailyPointsText,
    _groups: function () { return G ? groups(G.board) : []; }
  };
})();
