/* Şeker Patlat — özgün şeker karakterleri (SVG). Renk geçişleri sayfaya bir kez eklenir. */
(function (root) {
  'use strict';

  var COLORS = ['#f4455a', '#ff8a1f', '#f8c51c', '#44bd50', '#2f8cf0', '#a256dc'];
  var LIGHT = ['#ffa3ae', '#ffc27a', '#ffec8a', '#a6eaa8', '#9bd0ff', '#dcb0ff'];
  var DARK = ['#a8152b', '#b85300', '#a77a00', '#1d7429', '#12549e', '#642596'];
  var NAMES = ['Kırmızı Kalp', 'Turuncu Yıldız', 'Sarı Elmas', 'Yeşil Yonca', 'Mavi Damla', 'Mor Petek'];

  var SHAPES = [
    'M50 89C24 72 7 55 7 34 7 19 18 10 31 10c9 0 15 4 19 11 4-7 10-11 19-11 13 0 24 9 24 24 0 21-17 38-43 55z',
    'M50 5c4 0 7 3 9 8l7 17 19 2c9 1 12 9 6 15L77 60l4 19c2 10-6 15-14 10L50 79 33 89c-8 5-16 0-14-10l4-19L9 47c-6-6-3-14 6-15l19-2 7-17c2-5 5-8 9-8z',
    'M42 9q8-7 16 0l33 33q7 8 0 16L58 91q-8 7-16 0L9 58q-7-8 0-16z',
    'M50 8c13 0 22 10 21 22 12-2 23 8 23 21 0 14-12 24-25 20 0 13-8 22-19 22s-19-9-19-22C18 75 6 65 6 51c0-13 11-23 23-21C28 18 37 8 50 8z',
    'M50 5c8 11 37 38 37 57a37 33 0 0 1-74 0C13 43 42 16 50 5z',
    'M42 7q8-4 16 0l28 16q8 5 8 14v28q0 9-8 14L58 95q-8 4-16 0L14 79q-8-5-8-14V37q0-9 8-14z'
  ];
  var FACE_Y = [42, 52, 50, 50, 62, 50];

  function eye(x, y) {
    return '<ellipse cx="' + x + '" cy="' + y + '" rx="7.2" ry="8.4" fill="#fff"/><circle cx="' + (x + 0.8) + '" cy="' + (y + 1) + '" r="4.6" fill="#231b33"/><circle cx="' + (x + 2.4) + '" cy="' + (y - 1.2) + '" r="1.7" fill="#fff"/>';
  }
  function face(t) {
    var y = FACE_Y[t];
    var eyes = '<g class="sk-eyes" style="transform-origin:50px ' + y + 'px">' + (t === 1 ? eye(39, y) + '<path d="M55 ' + (y + 1) + 'q6-7 12 0" fill="none" stroke="#231b33" stroke-width="4" stroke-linecap="round"/>' : eye(39, y) + eye(61, y)) + '</g>';
    var my = y + 13, mouth;
    if (t === 4) mouth = '<ellipse cx="50" cy="' + (my + 2) + '" rx="4.6" ry="5.4" fill="#5a1030"/>';
    else if (t === 0 || t === 3) mouth = '<path d="M41 ' + my + 'q9 14 18 0z" fill="#5a1030" stroke="#5a1030" stroke-width="2" stroke-linejoin="round"/><path d="M46 ' + (my + 5) + 'q4 -3 8 0q-4 4 -8 0z" fill="#ff7a93"/>';
    else if (t === 5) mouth = '<path d="M42 ' + (my + 2) + 'q10 8 18 -2" fill="none" stroke="#3d0f50" stroke-width="4" stroke-linecap="round"/>';
    else mouth = '<path d="M43 ' + my + 'q7 8 14 0" fill="none" stroke="#4a1c10" stroke-width="4" stroke-linecap="round"/>';
    var cheeks = '<g fill="#ff5c8a" opacity=".38"><ellipse cx="27" cy="' + (y + 11) + '" rx="6" ry="3.8"/><ellipse cx="73" cy="' + (y + 11) + '" rx="6" ry="3.8"/></g>';
    return eyes + mouth + cheeks;
  }

  function body(t) {
    var d = SHAPES[t];
    return '<path d="' + d + '" fill="url(#skg' + t + ')" stroke="' + DARK[t] + '" stroke-width="3.5" stroke-linejoin="round"/>' +
      '<path d="' + d + '" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3" transform="translate(50 50) scale(.86) translate(-50 -50)"/>' +
      '<ellipse cx="33" cy="26" rx="11" ry="6" fill="#fff" opacity=".7" transform="rotate(-32 33 26)"/><circle cx="46" cy="19" r="3" fill="#fff" opacity=".6"/>';
  }

  function piece(t, sp, hp) {
    var s = '<svg viewBox="0 0 100 100" aria-hidden="true">';
    if (sp === 'bl') return s + balloon(hp) + '</svg>';
    if (sp === 'rb') {
      return s + '<circle class="sk-halo" cx="50" cy="50" r="47" fill="url(#skhalo)"/>' +
        '<circle cx="50" cy="50" r="40" fill="#3b2a66" stroke="#fff" stroke-width="4"/>' +
        '<g class="sk-swirl">' + [0, 1, 2, 3, 4, 5].map(function (i) {
          return '<path d="M50 50C58 38 70 32 82 34A36 36 0 0 0 58 16C46 24 44 38 50 50z" fill="' + COLORS[i] + '" transform="rotate(' + (i * 60) + ' 50 50)"/>';
        }).join('') + '</g>' + eye(41, 48) + eye(59, 48) + '<path d="M43 61q7 8 14 0" fill="none" stroke="#231b33" stroke-width="4" stroke-linecap="round"/>' +
        '<ellipse cx="36" cy="28" rx="11" ry="6" fill="#fff" opacity=".65" transform="rotate(-35 36 28)"/></svg>';
    }
    if (sp === 'bw') s += '<circle class="sk-halo" cx="50" cy="50" r="49" fill="url(#skhalo' + t + ')"/>';
    s += body(t);
    if (sp === 'sh' || sp === 'sv') {
      s += '<clipPath id="skc' + t + sp + '"><path d="' + SHAPES[t] + '"/></clipPath>' +
        '<g class="sk-stripes" clip-path="url(#skc' + t + sp + ')" stroke="#fff" stroke-width="7" opacity=".92"' + (sp === 'sv' ? ' transform="rotate(90 50 50)"' : '') + '><path d="M0 24H100M0 80H100M0 92H100"/></g>' +
        '<g class="sk-arrows" fill="#fff" stroke="' + DARK[t] + '" stroke-width="2.5" stroke-linejoin="round"' + (sp === 'sv' ? ' transform="rotate(90 50 50)"' : '') + '><path d="M13 40L2 50l11 10z"/><path d="M87 40l11 10-11 10z"/></g>';
    }
    s += face(t);
    if (sp === 'bw') {
      s += '<circle cx="50" cy="50" r="46" fill="none" stroke="#2a1f45" stroke-width="4" stroke-dasharray="13 9" class="sk-ring"/>' +
        '<path d="M72 16q6-8 12-6" fill="none" stroke="#2a1f45" stroke-width="4" stroke-linecap="round"/><path class="sk-spark" d="M86 1l3 7 7 1-6 5 2 7-6-4-6 4 2-7-5-5 7-1z" fill="#ffd23f" stroke="#e8412f" stroke-width="2"/>';
    }
    return s + '</svg>';
  }

  function balloon(hp) {
    var fill = hp > 1 ? 'url(#skbal2)' : 'url(#skbal1)', line = hp > 1 ? '#0b6f77' : '#c2185b';
    return '<path d="M50 80q-7 7 1 12t-2 7" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".85"/>' +
      '<ellipse cx="50" cy="42" rx="35" ry="38" fill="' + fill + '" stroke="' + line + '" stroke-width="3.5"/>' +
      '<path d="M43 79h14l-4 7h-6z" fill="' + line + '"/>' +
      (hp > 1 ? '<ellipse cx="50" cy="42" rx="27" ry="30" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="8 7" opacity=".8"/>' : '') +
      '<ellipse cx="34" cy="24" rx="9" ry="13" fill="#fff" opacity=".6" transform="rotate(35 34 24)"/>' +
      '<g class="sk-eyes" style="transform-origin:50px 45px"><circle cx="40" cy="45" r="4.4" fill="#2a1238"/><circle cx="60" cy="45" r="4.4" fill="#2a1238"/></g>' +
      '<path d="M43 58q7-5 14 0" fill="none" stroke="#2a1238" stroke-width="3.5" stroke-linecap="round"/>';
  }

  function defs() {
    if (typeof document === 'undefined' || document.getElementById('sk-defs')) return;
    var g = '';
    for (var t = 0; t < 6; t++) {
      g += '<radialGradient id="skg' + t + '" cx="38%" cy="28%" r="80%"><stop offset="0" stop-color="' + LIGHT[t] + '"/><stop offset=".45" stop-color="' + COLORS[t] + '"/><stop offset="1" stop-color="' + DARK[t] + '"/></radialGradient>';
      g += '<radialGradient id="skhalo' + t + '"><stop offset=".55" stop-color="#fff" stop-opacity=".95"/><stop offset=".75" stop-color="' + LIGHT[t] + '" stop-opacity=".8"/><stop offset="1" stop-color="' + COLORS[t] + '" stop-opacity="0"/></radialGradient>';
    }
    g += '<radialGradient id="skhalo"><stop offset=".6" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>';
    g += '<radialGradient id="skbal1" cx="35%" cy="28%" r="80%"><stop offset="0" stop-color="#ffd1e6"/><stop offset=".55" stop-color="#ff6fae"/><stop offset="1" stop-color="#d81b72"/></radialGradient>';
    g += '<radialGradient id="skbal2" cx="35%" cy="28%" r="80%"><stop offset="0" stop-color="#d2fbff"/><stop offset=".55" stop-color="#3fd0d9"/><stop offset="1" stop-color="#0d8791"/></radialGradient>';
    var holder = document.createElement('div');
    holder.innerHTML = '<svg id="sk-defs" width="0" height="0" style="position:absolute;overflow:hidden" aria-hidden="true"><defs>' + g + '</defs></svg>';
    document.body.appendChild(holder.firstChild);
  }

  root.SEKER_ART = { COLORS: COLORS, LIGHT: LIGHT, DARK: DARK, NAMES: NAMES, piece: piece, defs: defs };
})(window);
