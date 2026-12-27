/* Şeker Patlat — oyun kuralları (ekrandan bağımsız).
   Her hamle önce burada tamamen hesaplanır, ekrana oynatılacak adımlar listesi döner.
   Böylece animasyon yarıda kalsa bile kayıtlı tahta her zaman tutarlıdır. */
(function (root) {
  'use strict';

  var N = 8;

  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  var uid = 1;
  function mk(t, sp) { return { t: t, sp: sp || '', uid: uid++ }; }
  function isRB(p) { return !!p && p.sp === 'rb'; }
  // Balon (engel): yerinden oynamaz, eşleşmeye girmez; yanında patlama olunca hava kaybeder.
  function isBalloon(p) { return !!p && p.sp === 'bl'; }
  function isStripe(s) { return s === 'sh' || s === 'sv'; }
  function movable(p) { return !!p && !isBalloon(p); }
  function matchable(p) { return !!p && !isRB(p) && !isBalloon(p); }
  function inside(r, c) { return r >= 0 && r < N && c >= 0 && c < N; }
  function key(r, c) { return r * N + c; }

  /* Oyun durumu: board[r][c] = taş | null, hole[r][c] = tahta dışı, ice[r][c] = 0..2 */
  function emptyGrid(v) { var g = []; for (var r = 0; r < N; r++) { g.push([]); for (var c = 0; c < N; c++) g[r].push(v); } return g; }

  function findRuns(S) {
    var b = S.board, runs = [];
    function scan(dir) {
      for (var i = 0; i < N; i++) {
        var j = 0;
        while (j < N) {
          var p = dir === 'h' ? b[i][j] : b[j][i];
          if (!matchable(p)) { j++; continue; }
          var e = j + 1;
          while (e < N) { var q = dir === 'h' ? b[i][e] : b[e][i]; if (!matchable(q) || q.t !== p.t) break; e++; }
          if (e - j >= 3) { var cells = []; for (var k = j; k < e; k++) cells.push(dir === 'h' ? [i, k] : [k, i]); runs.push({ dir: dir, t: p.t, cells: cells }); }
          j = e;
        }
      }
    }
    scan('h'); scan('v');
    return runs;
  }
  function hasMatches(S) { return findRuns(S).length > 0; }

  // Kesişen dizileri tek grup yap (L / T şekilleri)
  function groups(S) {
    var runs = findRuns(S);
    var parent = runs.map(function (_, i) { return i; });
    function f(i) { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; }
    var owner = {};
    runs.forEach(function (run, i) {
      run.cells.forEach(function (rc) {
        var k = key(rc[0], rc[1]);
        if (owner[k] != null) parent[f(i)] = f(owner[k]); else owner[k] = i;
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

  function swapValid(S, a, c) {
    if (!inside(a[0], a[1]) || !inside(c[0], c[1]) || !adjacent(a, c)) return false;
    var b = S.board, p = b[a[0]][a[1]], q = b[c[0]][c[1]];
    if (!movable(p) || !movable(q)) return false;
    if (isRB(p) || isRB(q) || (p.sp && q.sp)) return true;
    swapCells(b, a, c);
    var ok = hasMatches(S);
    swapCells(b, a, c);
    return ok;
  }
  function findValidMoves(S) {
    var out = [];
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
      if (c + 1 < N && swapValid(S, [r, c], [r, c + 1])) out.push([[r, c], [r, c + 1]]);
      if (r + 1 < N && swapValid(S, [r, c], [r + 1, c])) out.push([[r, c], [r + 1, c]]);
    }
    return out;
  }

  // Yeni tahta. Düz (engelsiz, 6 renk) tahtada üretim sırası eski sürümle aynıdır: günün tahtası değişmez.
  function newBoard(S, rng) {
    for (var attempt = 0; attempt < 200; attempt++) {
      var b = S.board = emptyGrid(null);
      for (var r = 0; r < N; r++) {
        for (var c = 0; c < N; c++) {
          if (S.hole[r][c]) continue;
          if (S.balloon && S.balloon[r][c]) { b[r][c] = mk(0, 'bl'); b[r][c].hp = S.balloon[r][c]; continue; }
          var t, guard = 0;
          do {
            t = Math.floor(rng() * S.colors);
            guard++;
          } while (guard < 50 && ((c >= 2 && matchable(b[r][c - 1]) && matchable(b[r][c - 2]) && b[r][c - 1].t === t && b[r][c - 2].t === t) ||
            (r >= 2 && matchable(b[r - 1][c]) && matchable(b[r - 2][c]) && b[r - 1][c].t === t && b[r - 2][c].t === t)));
          b[r][c] = mk(t);
        }
      }
      if (!hasMatches(S) && findValidMoves(S).length) break;
    }
    return S.board;
  }

  function create(opts) {
    opts = opts || {};
    var S = { colors: opts.colors || 6, hole: emptyGrid(false), ice: emptyGrid(0), balloon: emptyGrid(0), board: null };
    if (opts.map) {
      opts.map.forEach(function (row, r) {
        for (var c = 0; c < N; c++) {
          var ch = row.charAt(c);
          if (ch === '#') S.hole[r][c] = true;
          else if (ch === 'i') S.ice[r][c] = 1;
          else if (ch === 'I') S.ice[r][c] = 2;
          else if (ch === 'b') S.balloon[r][c] = 1;
          else if (ch === 'B') S.balloon[r][c] = 2;
          else if (ch === 'x') { S.balloon[r][c] = 1; S.ice[r][c] = 1; }
        }
      });
    }
    if (!opts.noBoard) newBoard(S, opts.rng || Math.random);
    return S;
  }

  function shuffle(S, rng) {
    var pieces = [], slots = [];
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) if (movable(S.board[r][c])) { pieces.push(S.board[r][c]); slots.push([r, c]); }
    for (var attempt = 0; attempt < 300; attempt++) {
      for (var i = pieces.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = pieces[i]; pieces[i] = pieces[j]; pieces[j] = t; }
      slots.forEach(function (s, k) { S.board[s[0]][s[1]] = pieces[k]; });
      if (!hasMatches(S) && findValidMoves(S).length) return true;
    }
    // Karıştırma yetmediyse renkleri yeniden dağıt
    for (var a2 = 0; a2 < 300; a2++) {
      slots.forEach(function (s) { var p = S.board[s[0]][s[1]]; if (!p.sp) p.t = Math.floor(rng() * S.colors); });
      if (!hasMatches(S) && findValidMoves(S).length) return true;
    }
    return false;
  }

  function colorCounts(S) {
    var counts = [0, 0, 0, 0, 0, 0];
    S.board.forEach(function (row) { row.forEach(function (p) { if (matchable(p)) counts[p.t]++; }); });
    return counts;
  }
  function commonColor(S) { var counts = colorCounts(S), best = 0; counts.forEach(function (v, i) { if (v > counts[best]) best = i; }); return best; }
  function cellsOfColor(S, t) { var out = []; for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) { var x = S.board[r][c]; if (matchable(x) && x.t === t) out.push([r, c]); } return out; }

  // İki özel şeker (ya da gökkuşağı) takas edildiğinde ne patlar?
  function comboFor(S, a, c, rng) {
    var b = S.board, p = b[a[0]][a[1]], q = b[c[0]][c[1]];
    if (!(p && q && (isRB(p) || isRB(q) || (p.sp && q.sp)))) return null;
    var out = { cells: [], convert: [], fx: [], label: '', spent: [] };
    function add(r, cc) { if (inside(r, cc)) out.cells.push([r, cc]); }
    var rbCount = (isRB(p) ? 1 : 0) + (isRB(q) ? 1 : 0);
    if (rbCount === 2) {
      for (var r0 = 0; r0 < N; r0++) for (var c0 = 0; c0 < N; c0++) add(r0, c0);
      out.spent.push(a, c); out.label = 'GÖKKUŞAĞI FIRTINASI!'; out.fx.push({ type: 'storm', r: c[0], c: c[1] });
      return out;
    }
    if (rbCount === 1) {
      var rb = isRB(p) ? a : c, other = isRB(p) ? q : p, otherPos = isRB(p) ? c : a;
      var list = cellsOfColor(S, other.t);
      out.spent.push(rb);
      out.pieceBased = true; // hedefler taşlara bağlı: takastan sonra yerleri güncellenir
      add(rb[0], rb[1]);
      if (isStripe(other.sp) || other.sp === 'bw') {
        list.forEach(function (rc, i) { out.convert.push({ r: rc[0], c: rc[1], sp: other.sp === 'bw' ? 'bw' : (i % 2 ? 'sh' : 'sv') }); });
        add(otherPos[0], otherPos[1]);
        out.label = other.sp === 'bw' ? 'GÖKKUŞAĞI + BOMBA!' : 'GÖKKUŞAĞI + ÇİZGİLİ!';
      } else out.label = 'GÖKKUŞAĞI!';
      list.forEach(function (rc) { add(rc[0], rc[1]); });
      out.fx.push({ type: 'zap', from: rb, to: list });
      return out;
    }
    var r = c[0], cc = c[1];
    if (isStripe(p.sp) && isStripe(q.sp)) {
      for (var x = 0; x < N; x++) add(r, x);
      for (var y = 0; y < N; y++) add(y, cc);
      out.fx.push({ type: 'row', i: r }, { type: 'col', i: cc }); out.label = 'ÇİZGİ KOMBOSU!';
    } else if ((isStripe(p.sp) && q.sp === 'bw') || (p.sp === 'bw' && isStripe(q.sp))) {
      for (var d = -1; d <= 1; d++) {
        for (var x2 = 0; x2 < N; x2++) add(r + d, x2);
        for (var y2 = 0; y2 < N; y2++) add(y2, cc + d);
        if (r + d >= 0 && r + d < N) out.fx.push({ type: 'row', i: r + d });
        if (cc + d >= 0 && cc + d < N) out.fx.push({ type: 'col', i: cc + d });
      }
      out.label = 'DEV ÇİZGİ KOMBOSU!';
    } else {
      for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) add(r + dy, cc + dx);
      out.fx.push({ type: 'boom', r: r, c: cc, size: 2 }); out.label = 'MEGA BOMBA!';
    }
    out.spent.push(a, c);
    return out;
  }

  function pickCreatePos(S, g, sa, sc) {
    var plain = function (rc) { return !S.board[rc[0]][rc[1]].sp; };
    var find = function (x) { return x && g.cells.filter(function (rc) { return rc[0] === x[0] && rc[1] === x[1] && plain(rc); })[0]; };
    var hit = find(sc) || find(sa);
    if (hit) return hit;
    if (g.cross) {
      var has = function (dir, rc) { return g.runs.some(function (r) { return r.dir === dir && r.cells.some(function (z) { return z[0] === rc[0] && z[1] === rc[1]; }); }); };
      for (var i = 0; i < g.cells.length; i++) if (has('h', g.cells[i]) && has('v', g.cells[i]) && plain(g.cells[i])) return g.cells[i];
    }
    var longest = g.runs.slice().sort(function (a, b) { return b.cells.length - a.cells.length; })[0].cells;
    var mid = longest[Math.floor(longest.length / 2)];
    if (plain(mid)) return mid;
    return g.cells.filter(plain)[0] || null;
  }

  /* Bir patlama dalgası. forced: takas kombosu. Dönen adım: ne patladı, ne oluştu, puan. */
  function blast(S, forced, sa, sc, cascade, rng) {
    var b = S.board;
    var clear = {}, order = [], queue = [], creates = [], fx = [], hitBalloon = {};
    var step = { cascade: cascade, cleared: [], created: [], converted: [], ice: [], balloons: [], fx: fx, label: '', gained: 0 };
    function mark(r, c) {
      if (!inside(r, c) || !b[r][c]) return;
      var k = key(r, c);
      if (isBalloon(b[r][c])) { hitBalloon[k] = [r, c]; return; }
      if (!clear[k]) { clear[k] = [r, c]; order.push(k); queue.push([r, c]); }
    }
    var done = {};
    if (forced) {
      forced.spent.forEach(function (rc) { done[key(rc[0], rc[1])] = true; });
      forced.convert.forEach(function (cv) { var p = b[cv.r][cv.c]; if (p) { p.sp = cv.sp; step.converted.push({ r: cv.r, c: cv.c, uid: p.uid, sp: cv.sp, t: p.t }); } });
      forced.fx.forEach(function (f) { fx.push(f); });
      forced.cells.forEach(function (rc) { mark(rc[0], rc[1]); });
      step.label = forced.label;
    } else {
      var gs = groups(S);
      if (!gs.length) return null;
      gs.forEach(function (g) {
        var sp = '', pos = null;
        if (g.maxLen >= 5) sp = 'rb';
        else if (g.cross) sp = 'bw';
        else if (g.maxLen >= 4) {
          var run4 = g.runs.filter(function (r) { return r.cells.length >= 4; })[0];
          sp = run4.dir === 'h' ? 'sh' : 'sv';
        }
        if (sp) {
          pos = pickCreatePos(S, g, sa, sc);
          if (pos) creates.push({ r: pos[0], c: pos[1], sp: sp, t: sp === 'rb' ? 0 : g.t });
        }
        g.cells.forEach(function (rc) { if (!(pos && rc[0] === pos[0] && rc[1] === pos[1])) mark(rc[0], rc[1]); });
      });
    }
    // zincirleme özel şeker patlamaları
    while (queue.length) {
      var rc = queue.shift(), k = key(rc[0], rc[1]), piece = b[rc[0]][rc[1]];
      if (done[k] || !piece || !piece.sp) continue;
      done[k] = true;
      if (piece.sp === 'sh') { fx.push({ type: 'row', i: rc[0] }); for (var x = 0; x < N; x++) mark(rc[0], x); }
      else if (piece.sp === 'sv') { fx.push({ type: 'col', i: rc[1] }); for (var y = 0; y < N; y++) mark(y, rc[1]); }
      else if (piece.sp === 'bw') { fx.push({ type: 'boom', r: rc[0], c: rc[1], size: 1 }); for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) mark(rc[0] + dy, rc[1] + dx); }
      else if (piece.sp === 'rb') {
        var list = cellsOfColor(S, commonColor(S));
        fx.push({ type: 'zap', from: rc, to: list });
        list.forEach(function (z) { mark(z[0], z[1]); });
      }
    }
    // patlayanların yanındaki balonlar
    order.forEach(function (k) {
      var rc = clear[k];
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
        var r = rc[0] + d[0], c = rc[1] + d[1];
        if (inside(r, c) && isBalloon(b[r][c])) hitBalloon[key(r, c)] = [r, c];
      });
    });

    var gained = 0;
    order.forEach(function (k) {
      var rc = clear[k], p = b[rc[0]][rc[1]];
      gained += 40 + (p.sp ? 60 : 0);
      step.cleared.push({ r: rc[0], c: rc[1], uid: p.uid, t: p.t, sp: p.sp });
    });
    gained += creates.length * 60;
    Object.keys(hitBalloon).forEach(function (k) {
      var rc = hitBalloon[k], p = b[rc[0]][rc[1]];
      p.hp--;
      gained += 60;
      step.balloons.push({ r: rc[0], c: rc[1], uid: p.uid, hp: p.hp });
    });
    // buz: üzerinde patlama olan karede bir kat kırılır
    var iceHit = order.map(function (k) { return clear[k]; }).concat(creates.map(function (c) { return [c.r, c.c]; }))
      .concat(step.balloons.filter(function (z) { return z.hp <= 0; }).map(function (z) { return [z.r, z.c]; }));
    var seenIce = {};
    iceHit.forEach(function (rc) {
      var k = key(rc[0], rc[1]);
      if (seenIce[k] || !S.ice[rc[0]][rc[1]]) return;
      seenIce[k] = true;
      S.ice[rc[0]][rc[1]]--;
      gained += 30;
      step.ice.push({ r: rc[0], c: rc[1], left: S.ice[rc[0]][rc[1]] });
    });
    step.gained = gained * cascade;

    order.forEach(function (k) { var rc = clear[k]; b[rc[0]][rc[1]] = null; });
    step.balloons.forEach(function (z) { if (z.hp <= 0) b[z.r][z.c] = null; });
    creates.forEach(function (cr) {
      var p = mk(cr.t, cr.sp);
      b[cr.r][cr.c] = p;
      step.created.push({ r: cr.r, c: cr.c, uid: p.uid, t: p.t, sp: p.sp });
    });
    return step;
  }

  // Yer çekimi: taşlar sütunda aşağı kayar; boşluk ve balonların üzerinden atlar.
  function gravity(S, rng) {
    var b = S.board, falls = [], spawns = [];
    for (var c = 0; c < N; c++) {
      var slots = [];
      for (var r = N - 1; r >= 0; r--) if (!S.hole[r][c] && !isBalloon(b[r][c])) slots.push(r);
      var pieces = [];
      slots.forEach(function (r) { if (b[r][c]) pieces.push({ p: b[r][c], from: r }); });
      var fresh = 0;
      slots.forEach(function (r, i) {
        if (i < pieces.length) {
          b[r][c] = pieces[i].p;
          if (pieces[i].from !== r) falls.push({ uid: pieces[i].p.uid, c: c, from: pieces[i].from, to: r });
        } else {
          var p = mk(Math.floor(rng() * S.colors));
          b[r][c] = p;
          fresh++;
          spawns.push({ uid: p.uid, c: c, t: p.t, from: -fresh, to: r });
        }
      });
    }
    return { falls: falls, spawns: spawns };
  }

  function resolve(S, forced, sa, sc, rng, startCascade) {
    var steps = [], cascade = startCascade || 0;
    for (var guard = 0; guard < 60; guard++) {
      var step = blast(S, forced, sa, sc, ++cascade, rng);
      if (!step) break;
      var g = gravity(S, rng);
      step.falls = g.falls; step.spawns = g.spawns;
      steps.push(step);
      forced = null; sa = sc = null;
    }
    return steps;
  }

  // Oyuncunun hamlesi. Geçersizse null.
  function move(S, a, c, rng) {
    if (!swapValid(S, a, c)) return null;
    var forced = comboFor(S, a, c, rng);
    swapCells(S.board, a, c);
    // gökkuşağı hedefleri takastan önceki yerleşime göre seçildi; taşlar artık yer değiştirdi
    if (forced && forced.pieceBased) {
      var sw = function (rc) { return rc[0] === a[0] && rc[1] === a[1] ? c : rc[0] === c[0] && rc[1] === c[1] ? a : rc; };
      forced.cells = forced.cells.map(sw);
      forced.spent = forced.spent.map(sw);
      forced.convert.forEach(function (cv) { var n = sw([cv.r, cv.c]); cv.r = n[0]; cv.c = n[1]; });
      forced.fx.forEach(function (f) { if (f.type === 'zap') { f.from = sw(f.from); f.to = f.to.map(sw); } });
    }
    return resolve(S, forced, a, c, rng);
  }

  // Tek taşı patlat (Tokmak yardımcısı)
  function smash(S, r, c, rng) {
    var p = S.board[r] && S.board[r][c];
    if (!p) return null;
    return resolve(S, { cells: [[r, c]], convert: [], fx: [], spent: [], label: '' }, null, null, rng);
  }

  // Bölüm bittiğinde kalan hamleler çizgili şekere dönüşüp patlar ("Şeker Şöleni")
  function party(S, count, rng) {
    var plain = [];
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) { var p = S.board[r][c]; if (matchable(p) && !p.sp) plain.push([r, c]); }
    var chosen = [];
    while (chosen.length < count && plain.length) chosen.push(plain.splice(Math.floor(rng() * plain.length), 1)[0]);
    var convert = chosen.map(function (rc, i) { return { r: rc[0], c: rc[1], sp: i % 2 ? 'sh' : 'sv' }; });
    var specials = [];
    for (var r2 = 0; r2 < N; r2++) for (var c2 = 0; c2 < N; c2++) { var q = S.board[r2][c2]; if (q && q.sp && !isBalloon(q)) specials.push([r2, c2]); }
    var cells = chosen.concat(specials);
    if (!cells.length) return [];
    return resolve(S, { cells: cells, convert: convert, fx: [], spent: [], label: 'ŞEKER ŞÖLENİ!' }, null, null, rng);
  }

  function serialize(S) { return S.board.map(function (row) { return row.map(function (p) { return p ? (p.sp === 'bl' ? [0, 'bl', p.hp] : [p.t, p.sp]) : null; }); }); }
  function deserialize(rows) { return rows.map(function (row) { return row.map(function (a) { if (!a) return null; var p = mk(a[0], a[1]); if (a[1] === 'bl') p.hp = a[2] || 1; return p; }); }); }

  function iceLeft(S) { var n = 0; S.ice.forEach(function (row) { row.forEach(function (v) { if (v) n++; }); }); return n; }
  function balloonsLeft(S) { var n = 0; S.board.forEach(function (row) { row.forEach(function (p) { if (isBalloon(p)) n++; }); }); return n; }

  var api = {
    N: N, create: create, newBoard: newBoard, move: move, smash: smash, party: party, resolve: resolve, shuffle: shuffle,
    swapValid: swapValid, findValidMoves: findValidMoves, hasMatches: hasMatches, serialize: serialize, deserialize: deserialize,
    iceLeft: iceLeft, balloonsLeft: balloonsLeft, mulberry32: mulberry32, hashStr: hashStr, emptyGrid: emptyGrid, mk: mk,
    isBalloon: isBalloon, movable: movable, adjacent: adjacent
  };
  root.SEKER_LOGIC = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
