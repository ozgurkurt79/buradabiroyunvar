/* Şeker Patlat — özgün bahçe çizimleri (SVG): parlak meyveler, gökkuşağı çiçeği, balonlar ve bahçıvan kirpi.
   Renk geçişleri sayfaya bir kez eklenir. Renk sırası kayıtlarla uyumlu: kırmızı, turuncu, sarı, yeşil, mavi, mor. */
(function (root) {
  'use strict';

  var COLORS = ['#ef3147', '#ff8c1a', '#ffd21f', '#63c132', '#2e86f0', '#a04ad8'];
  var LIGHT = ['#ff9a9c', '#ffd08a', '#fff59a', '#d3f58a', '#a8d8ff', '#e2b0ff'];
  var DARK = ['#a50d2a', '#c25400', '#b98600', '#327d14', '#1a4fa8', '#5d1d94'];
  var NAMES = ['Çilek', 'Portakal', 'Limon', 'Armut', 'Yaban mersini', 'Üzüm'];

  var GRAPES = [[29, 39], [51, 35], [72, 41], [39, 58], [61, 59], [50, 77]];
  function circle(x, y, r) { return 'M' + (x - r) + ' ' + y + 'a' + r + ' ' + r + ' 0 1 0 ' + (2 * r) + ' 0a' + r + ' ' + r + ' 0 1 0 ' + (-2 * r) + ' 0z'; }

  // Gövde dış hatları (çizgili şerit bunların içine kırpılır)
  var SHAPES = [
    'M50 93C30 84 9 63 10 42c1-15 14-22 27-19 5-5 21-5 26 0 13-3 26 4 27 19 1 21-20 42-40 51z',
    circle(50, 52, 41),
    'M7 66c3-4 7-3 9-9C16 35 34 17 56 16c7 0 11-1 15-5 4-5 11-6 15-2s3 11-2 15c-4 4-4 7-4 14-1 22-19 42-42 44-7 0-11 1-15 5-4 5-12 6-16 2s-3-9 0-23z',
    'M50 17c11 0 14 10 15 19 1 9 19 16 19 33 0 16-14 25-34 25S16 85 16 69c0-17 18-24 19-33 1-9 4-19 15-19z',
    circle(50, 54, 39),
    GRAPES.map(function (g) { return circle(g[0], g[1], 16); }).join('')
  ];

  function leaf(x, y, rot, s) {
    return '<g transform="translate(' + x + ' ' + y + ') rotate(' + rot + ') scale(' + (s || 1) + ')"><path d="M0 0C6-12 20-15 30-7 22 5 9 8 0 0z" fill="url(#skleaf)" stroke="#2c6b14" stroke-width="2"/><path d="M3 0Q14-4 24-6" fill="none" stroke="#d8f7a8" stroke-width="1.6" stroke-linecap="round"/></g>';
  }
  function gloss(x, y, rx, ry, rot) {
    return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="url(#skgloss)" transform="rotate(' + rot + ' ' + x + ' ' + y + ')"/>';
  }
  function solid(t) { return '<path d="' + SHAPES[t] + '" fill="url(#skg' + t + ')" stroke="' + DARK[t] + '" stroke-width="3" stroke-linejoin="round"/>'; }

  var FRUIT = [
    function () { // çilek
      var seeds = [[29, 44], [50, 46], [71, 44], [38, 58], [62, 58], [29, 60], [71, 60], [50, 70], [40, 77], [60, 77]].map(function (p) {
        return '<path d="M' + p[0] + ' ' + (p[1] - 3.4) + 'q3.4 3.6 0 6.8q-3.4-3.2 0-6.8z" fill="#ffe58a" stroke="#9c0f2a" stroke-width=".8"/>';
      }).join('');
      return solid(0) + seeds + gloss(27, 38, 12, 8, -30) +
        '<path d="M50 30C42 38 30 37 24 30c6-2 9-4 11-8-6-2-9-6-9-9 9 0 14 2 18 6 0-6 2-10 6-13 4 3 6 7 6 13 4-4 9-6 18-6 0 3-3 7-9 9 2 4 5 6 11 8-6 7-18 8-26 0z" fill="url(#skleaf)" stroke="#2c6b14" stroke-width="2.4" stroke-linejoin="round"/>';
    },
    function () { // portakal dilimi
      var seg = '';
      for (var i = 0; i < 8; i++) seg += '<path d="M52 49.2L61.5 24.5A29 29 0 0 1 77.5 40.5z" transform="rotate(' + (i * 45) + ' 50 52)" fill="url(#skpulp)" stroke="url(#skpulp)" stroke-width="3" stroke-linejoin="round"/>';
      return solid(1) + '<circle cx="50" cy="52" r="33.5" fill="#fff3d0"/>' + seg + '<circle cx="50" cy="52" r="4" fill="#fff3d0"/>' + gloss(30, 30, 15, 8, -40);
    },
    function () { // limon
      return solid(2) + '<g fill="#e0a800" opacity=".55"><circle cx="62" cy="62" r="1.8"/><circle cx="70" cy="52" r="1.6"/><circle cx="52" cy="71" r="1.6"/><circle cx="66" cy="70" r="1.3"/></g>' +
        gloss(38, 36, 17, 9, -42) + leaf(20, 30, -50, 1.05);
    },
    function () { // armut
      return '<path d="M50 20q-1-10 7-15" fill="none" stroke="#7a4a1c" stroke-width="5" stroke-linecap="round"/>' + solid(3) +
        '<g fill="#3f8f18" opacity=".45"><circle cx="63" cy="70" r="1.6"/><circle cx="70" cy="62" r="1.3"/><circle cx="55" cy="79" r="1.4"/></g>' +
        gloss(32, 66, 9, 15, 25) + gloss(45, 29, 5, 9, 25) + leaf(55, 12, -12, 0.95);
    },
    function () { // yaban mersini
      return solid(4) + '<path d="M50 24l4 9 10-3-5 9 8 6-11 1-1 10-5-9-5 9-1-10-11-1 8-6-5-9 10 3z" fill="#2a63bb" stroke="#123b80" stroke-width="2.4" stroke-linejoin="round"/>' +
        '<circle cx="50" cy="38" r="4" fill="#0f2f68"/>' + gloss(30, 46, 8, 16, 30) + '<circle cx="66" cy="76" r="6" fill="#fff" opacity=".18"/>' + leaf(62, 18, -25, 0.95);
    },
    function () { // üzüm
      var balls = GRAPES.map(function (g) { return '<circle cx="' + g[0] + '" cy="' + g[1] + '" r="16" fill="url(#skg5)" stroke="' + DARK[5] + '" stroke-width="2.4"/>' + gloss(g[0] - 6, g[1] - 6, 6, 4, -35); }).join('');
      return '<path d="M50 28q-2-13 8-21" fill="none" stroke="#7a4a1c" stroke-width="5" stroke-linecap="round"/>' + balls + leaf(52, 15, -8, 1.05);
    }
  ];

  function balloon(hp) {
    var fill = hp > 1 ? 'url(#skbal2)' : 'url(#skbal1)', line = hp > 1 ? '#0b6f77' : '#c2185b';
    return '<path d="M50 80q-7 7 1 12t-2 7" fill="none" stroke="#6b4a2a" stroke-width="2.5" stroke-linecap="round"/>' +
      '<ellipse cx="50" cy="42" rx="35" ry="38" fill="' + fill + '" stroke="' + line + '" stroke-width="3.5"/>' +
      '<path d="M43 79h14l-4 7h-6z" fill="' + line + '"/>' +
      (hp > 1 ? '<ellipse cx="50" cy="42" rx="26" ry="29" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="8 7" opacity=".85"/>' : '') +
      gloss(35, 26, 10, 16, 35) + '<circle cx="66" cy="62" r="4" fill="#fff" opacity=".45"/>';
  }

  // Beşli eşleşme: gökkuşağı çiçeği
  function flower() {
    var petals = '';
    for (var i = 0; i < 6; i++) petals += '<path d="M50 50C33 36 34 9 50 7s17 29 0 43z" transform="rotate(' + (i * 60) + ' 50 50)" fill="' + COLORS[i] + '" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>';
    return '<circle class="sk-halo" cx="50" cy="50" r="49" fill="url(#skhalo)"/><g class="sk-swirl">' + petals + '</g>' +
      '<circle cx="50" cy="50" r="18" fill="url(#skgold)" stroke="#a86a00" stroke-width="2.5"/>' + gloss(44, 43, 7, 5, -35) +
      '<path d="M50 39l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#fff"/>';
  }

  function piece(t, sp, hp) {
    var s = '<svg viewBox="0 0 100 100" aria-hidden="true">';
    if (sp === 'bl') return s + balloon(hp) + '</svg>';
    if (sp === 'rb') return s + flower() + '</svg>';
    if (sp === 'bw') s += '<circle class="sk-halo" cx="50" cy="52" r="50" fill="url(#skhalo' + t + ')"/>';
    s += FRUIT[t]();
    if (sp === 'sh' || sp === 'sv') {
      var turn = sp === 'sv' ? ' transform="rotate(90 50 52)"' : '';
      s += '<clipPath id="skc' + t + sp + '"><path d="' + SHAPES[t] + '"/></clipPath>' +
        '<g clip-path="url(#skc' + t + sp + ')"><path class="sk-stripes" d="M0 36H100M0 52H100M0 68H100" stroke="#fff" stroke-width="7" opacity=".9"' + turn + '/></g>' +
        '<path d="M14 40L1 52l13 12zM86 40l13 12-13 12z" fill="#fff" stroke="' + DARK[t] + '" stroke-width="2.5" stroke-linejoin="round"' + turn + '/>';
    }
    if (sp === 'bw') {
      s += '<circle cx="50" cy="52" r="46" fill="none" stroke="#5a3410" stroke-width="4.5" stroke-dasharray="13 9" class="sk-ring"/>' +
        '<path class="sk-spark" d="M84 2l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1z" fill="#ffd23f" stroke="#e8412f" stroke-width="2.5" stroke-linejoin="round"/>';
    }
    return s + '</svg>';
  }

  // Bahçıvan kirpi: hamlelere tepki veren özgün karakter
  function mascot() {
    var spikes = 'M14 66L5 57l12-2-9-12 14 1-4-15 14 7 2-15 11 12 8-13 6 14 12-10 1 15 14-5-6 14 13 3-11 9 9 9-12 3';
    return '<svg class="sk-hog" viewBox="0 0 100 100" aria-hidden="true">' +
      '<path d="' + spikes + 'C80 88 66 96 50 96S18 86 14 66z" fill="#8a5a33" stroke="#4f2f16" stroke-width="3" stroke-linejoin="round"/>' +
      '<ellipse cx="50" cy="68" rx="28" ry="25" fill="#f6d3a4" stroke="#4f2f16" stroke-width="2.5"/>' +
      '<g class="sk-hog-eyes"><circle cx="39" cy="62" r="5" fill="#2a1a10"/><circle cx="61" cy="62" r="5" fill="#2a1a10"/><circle cx="40.8" cy="60" r="1.8" fill="#fff"/><circle cx="62.8" cy="60" r="1.8" fill="#fff"/></g>' +
      '<ellipse cx="50" cy="71" rx="6" ry="4.5" fill="#3b2417"/>' +
      '<path class="sk-hog-mouth" d="M41 79q9 9 18 0" fill="none" stroke="#3b2417" stroke-width="3" stroke-linecap="round"/>' +
      '<path class="sk-hog-frown" d="M42 84q8-7 16 0" fill="none" stroke="#3b2417" stroke-width="3" stroke-linecap="round"/>' +
      '<g fill="#ff7b8f" opacity=".5"><ellipse cx="31" cy="73" rx="6" ry="4"/><ellipse cx="69" cy="73" rx="6" ry="4"/></g>' +
      '<g stroke="#a8741a" stroke-width="2.5" stroke-linejoin="round"><ellipse cx="50" cy="40" rx="42" ry="10" fill="#ffd86b"/><path d="M29 39C29 18 39 13 50 13s21 5 21 26c-12 5-30 5-42 0z" fill="#ffe289"/></g>' +
      '<path d="M30 33c12 5 28 5 40 0l1 6c-12 5-30 5-42 0z" fill="#e8455b"/>' +
      '<g transform="translate(70 27)"><g fill="#fff" stroke="#c9c9d8" stroke-width="1"><circle cx="0" cy="-6" r="4.5"/><circle cx="6" cy="-1" r="4.5"/><circle cx="4" cy="6" r="4.5"/><circle cx="-4" cy="6" r="4.5"/><circle cx="-6" cy="-1" r="4.5"/></g><circle r="3.8" fill="#ffc21a"/></g></svg>';
  }

  function radial(id, a, b, c, mid) {
    return '<radialGradient id="' + id + '" cx="36%" cy="28%" r="80%"><stop offset="0" stop-color="' + a + '"/><stop offset="' + (mid || '.45') + '" stop-color="' + b + '"/><stop offset="1" stop-color="' + c + '"/></radialGradient>';
  }
  function defs() {
    if (typeof document === 'undefined' || document.getElementById('sk-defs')) return;
    var g = '';
    for (var t = 0; t < 6; t++) {
      g += radial('skg' + t, LIGHT[t], COLORS[t], DARK[t]);
      g += '<radialGradient id="skhalo' + t + '"><stop offset=".55" stop-color="#fff" stop-opacity=".95"/><stop offset=".75" stop-color="' + LIGHT[t] + '" stop-opacity=".85"/><stop offset="1" stop-color="' + COLORS[t] + '" stop-opacity="0"/></radialGradient>';
    }
    g += '<radialGradient id="skhalo"><stop offset=".6" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>';
    g += '<linearGradient id="skgloss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity=".12"/></linearGradient>';
    g += '<linearGradient id="skleaf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a5e84a"/><stop offset="1" stop-color="#3a9a1d"/></linearGradient>';
    g += radial('skpulp', '#ffe39a', '#ffad2e', '#f57c00') + radial('skgold', '#fff8c2', '#ffd21f', '#e08f00');
    g += radial('skbal1', '#ffd1e6', '#ff6fae', '#d81b72', '.55') + radial('skbal2', '#d2fbff', '#3fd0d9', '#0d8791', '.55');
    var holder = document.createElement('div');
    holder.innerHTML = '<svg id="sk-defs" width="0" height="0" style="position:absolute;overflow:hidden" aria-hidden="true"><defs>' + g + '</defs></svg>';
    document.body.appendChild(holder.firstChild);
  }

  root.SEKER_ART = { COLORS: COLORS, LIGHT: LIGHT, DARK: DARK, NAMES: NAMES, piece: piece, mascot: mascot, defs: defs };
})(window);
