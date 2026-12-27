/* Şeker Patlat — Macera bölümleri.
   map: 8 satır. '.' kare, '#' boşluk, 'i'/'I' buz (1/2 kat), 'b'/'B' balon (1/2 patlatma), 'x' buzlu balon.
   collect: { renk: adet }  renk: 0 kalp, 1 yıldız, 2 elmas, 3 yonca, 4 damla, 5 altıgen */
(function (root) {
  'use strict';
  var F = '........';
  function map() { var a = Array.prototype.slice.call(arguments); while (a.length < 8) a.push(F); return a; }

  var AREAS = ['Şeker Bahçesi', 'Balon Meydanı', 'Buz Diyarı', 'Gökkuşağı Tepesi'];

  var LEVELS = [
    // Şeker Bahçesi: temel hedefler
    { m: 20, c: 4, score: 4000, tip: 'Üç aynı şekeri yan yana getir. Hedef puana ulaş!' },
    { m: 20, c: 5, collect: { 0: 18 }, tip: 'Üstte istenen şekerleri patlat.' },
    { m: 22, c: 5, collect: { 2: 20, 4: 20 }, tip: '4\'lü eşleşme çizgili şeker yapar: bütün sırayı siler.' },
    { m: 22, c: 5, score: 8000, tip: 'L ya da T şekli bomba şeker yapar.' },
    { m: 22, c: 5, collect: { 3: 24, 1: 24 }, tip: '5\'li eşleşme gökkuşağı şekeri yapar. Bir şekerle takas et!' },
    // Balon Meydanı
    { m: 22, c: 5, balloon: true, tip: 'Balonun hemen yanında eşleşme yap, balon patlasın!', map: map(F, F, F, '..bbbb..', '..bbbb..') },
    { m: 22, c: 5, balloon: true, map: map(F, F, F, F, F, F, 'bbbbbbbb') },
    { m: 24, c: 5, balloon: true, map: map('b......b', '.b....b.', '..b..b..', '...bb...', '...bb...', '..b..b..', '.b....b.', 'b......b') },
    { m: 24, c: 5, balloon: true, collect: { 0: 20 }, map: map(F, F, 'b.b..b.b', F, 'b.b..b.b') },
    { m: 24, c: 5, balloon: true, tip: 'Büyük balonlar iki patlama ister.', map: map(F, F, F, '...BB...', '..BBBB..', '...BB...') },
    // Buz Diyarı
    { m: 24, c: 5, ice: true, tip: 'Buzun üstündeki şekerleri patlat, buz kırılsın.', map: map(F, F, '..iiii..', '..iiii..', '..iiii..', '..iiii..') },
    { m: 24, c: 5, ice: true, map: map(F, F, F, F, F, 'iiiiiiii', 'iiiiiiii', 'iiiiiiii') },
    { m: 24, c: 5, ice: true, map: map('##....##', '#......#', F, '...ii...', '..iiii..', '.iiiiii.', '#.iiii.#', '##.ii.##') },
    { m: 26, c: 5, ice: true, balloon: true, map: map(F, F, '.ibbbbi.', '.i....i.', '.i....i.', '.iiiiii.') },
    { m: 26, c: 5, ice: true, tip: 'Kalın buz iki kez kırılır.', map: map(F, F, F, F, F, '..IIII..', '..IIII..') },
    // Gökkuşağı Tepesi: karışık hedefler, şekilli tahtalar
    { m: 24, c: 5, collect: { 0: 25, 4: 25 }, score: 5000, map: map('#......#', F, F, '...##...', '...##...', F, F, '#......#') },
    { m: 26, c: 5, balloon: true, map: map('...##...', '...##...', F, 'bbbbbbbb', F, 'BB....BB') },
    { m: 28, c: 5, ice: true, map: map('I......I', '.i....i.', '..i..i..', '...II...', '...II...', '..i..i..', '.i....i.', 'I......I') },
    { m: 26, c: 6, collect: { 1: 22, 2: 22, 4: 22 }, tip: 'Artık altı renk var. İki özel şekeri birbiriyle takas et!' },
    { m: 28, c: 5, ice: true, balloon: true, map: map(F, F, 'xx....xx', F, '..xxxx..', F, 'ii....ii', 'ii....ii') }
  ];

  // 21. bölümden sonrası: bölüm numarasından üretilir (herkes aynı bölümü görür).
  function generated(n, L) {
    var rng = L.mulberry32(L.hashStr('seker-macera:' + n));
    function pick(a) { return a[Math.floor(rng() * a.length)]; }
    var kind = pick(['collect', 'balloon', 'ice', 'mix']);
    var colors = n > 30 && rng() < 0.3 ? 6 : 5;
    var lv = { m: 26, c: colors };
    var grid = [];
    for (var r = 0; r < 8; r++) { grid.push([]); for (var c = 0; c < 8; c++) grid[r].push('.'); }
    var holes = pick([[], [[0, 0]], [[0, 0], [0, 1], [1, 0]], [[3, 3], [3, 4], [4, 3], [4, 4]], []]);
    holes.forEach(function (h) { grid[h[0]][h[1]] = '#'; grid[h[0]][7 - h[1]] = '#'; });
    function paint(ch, count) {
      var placed = 0, guard = 0;
      while (placed < count && guard++ < 200) {
        var r = 2 + Math.floor(rng() * 6), c = Math.floor(rng() * 4);
        if (grid[r][c] !== '.') continue;
        grid[r][c] = ch; grid[r][7 - c] = ch; placed += 2;
      }
    }
    if (kind === 'collect') {
      var a = Math.floor(rng() * colors), b = (a + 1 + Math.floor(rng() * (colors - 1))) % colors;
      lv.collect = {}; lv.collect[a] = colors === 6 ? 24 : 30; lv.collect[b] = colors === 6 ? 24 : 30;
    }
    if (kind === 'balloon' || kind === 'mix') { lv.balloon = true; paint('b', kind === 'mix' ? 6 : 8); paint('B', 2 + (n % 3)); }
    if (kind === 'ice' || kind === 'mix') { lv.ice = true; paint('i', kind === 'mix' ? 10 : 14); paint('I', 2 + (n % 4)); }
    lv.map = grid.map(function (row) { return row.join(''); });
    return lv;
  }

  // İlk 40 bölümün hamle sayıları ve yıldız puanları [2★, 3★], otomatik oynatmayla ayarlandı.
  var MOVES = [18, 22, 24, 22, 25, 15, 17, 23, 19, 19, 15, 33, 22, 16, 17, 24, 17, 39, 30, 30, 33, 22, 39, 24, 15, 23, 23, 26, 22, 42, 21, 23, 27, 36, 23, 26, 42, 29, 27, 35];
  var STARS = [[14000,21500],[11500,15000],[12500,16000],[13000,15500],[14000,18000],[7500,10000],[9500,13500],[13500,18500],[11500,15500],[11000,15000],[10500,15000],[20000,25500],[12000,15500],[10000,15500],[12000,16000],[11500,14000],[9500,13000],[27000,33500],[12000,14500],[18500,23000],[16500,21500],[15500,19000],[24000,30000],[14500,18000],[8500,11500],[15500,18500],[15000,18500],[16000,21500],[16000,20500],[20000,25000],[10000,13500],[17500,23000],[19000,24500],[12000,14000],[15000,18000],[14500,20500],[20000,25000],[18500,23500],[17500,24000],[11500,13500]];

  function get(n) {
    var L = root.SEKER_LOGIC;
    var base = LEVELS[n - 1] || generated(n, L);
    var lv = {};
    Object.keys(base).forEach(function (k) { lv[k] = base[k]; });
    lv.n = n;
    lv.m = MOVES[n - 1] || 28;
    lv.area = AREAS[Math.floor((n - 1) / 5) % AREAS.length];
    lv.stars = STARS[n - 1] || [15000, 20000];
    return lv;
  }

  var api = { get: get, AREAS: AREAS, HAND: LEVELS.length, STARS: STARS };
  root.SEKER_LEVELS = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
