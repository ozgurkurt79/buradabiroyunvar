/* Şeker Patlat — sesler (Web Audio ile üretilir, dosya yok) ve parçacık efektleri (canvas). */
(function (root) {
  'use strict';

  var reduced = false;
  try { reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  /* ---------- Ses ---------- */
  var actx = null, master = null;
  function soundOn() { try { return localStorage.getItem('bbov:seker:sound') !== 'false'; } catch (e) { return true; } }
  function setSound(v) { try { localStorage.setItem('bbov:seker:sound', JSON.stringify(!!v)); } catch (e) {} }
  function ac() {
    if (!soundOn()) return null;
    if (!actx) {
      try {
        actx = new (window.AudioContext || window.webkitAudioContext)();
        var comp = actx.createDynamicsCompressor(); comp.connect(actx.destination);
        master = actx.createGain(); master.gain.value = 0.8; master.connect(comp);
      } catch (e) { return null; }
    }
    if (actx.state === 'suspended') { try { actx.resume(); } catch (e) {} }
    return actx;
  }
  function tone(freq, dur, type, vol, delay, to) {
    var a = ac(); if (!a) return;
    var t0 = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.15, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.03);
  }
  function noise(dur, vol, delay, f0, f1, q) {
    var a = ac(); if (!a) return;
    var t0 = a.currentTime + (delay || 0), len = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = a.createBufferSource(); src.buffer = buf;
    var f = a.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q || 1.2;
    f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    var g = a.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(master); src.start(t0);
  }
  // Her zincirde bir nota yükselir
  var SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1567.98];
  var sounds = {
    pop: function (cascade) {
      var f = SCALE[Math.min(SCALE.length - 1, Math.max(0, cascade - 1))];
      tone(f, 0.16, 'sine', 0.2, 0, f * 1.02); tone(f * 4, 0.05, 'sine', 0.05); tone(f * 1.5, 0.12, 'triangle', 0.08, 0.05);
      noise(0.05, 0.25, 0, 1800, 900, 2);
    },
    select: function () { tone(740, 0.06, 'sine', 0.08, 0, 880); },
    swap: function () { noise(0.1, 0.18, 0, 600, 1800, 3); tone(380, 0.09, 'sine', 0.07, 0, 640); },
    bad: function () { tone(196, 0.1, 'triangle', 0.14, 0, 150); tone(165, 0.14, 'triangle', 0.14, 0.09, 120); },
    land: function () { tone(180, 0.07, 'sine', 0.08, 0, 90); },
    stripe: function () { noise(0.34, 0.3, 0, 500, 5000); tone(500, 0.28, 'sawtooth', 0.05, 0, 2200); },
    bomb: function () { noise(0.45, 0.45, 0, 700, 90, 0.7); tone(150, 0.45, 'sine', 0.45, 0, 38); },
    rainbow: function () { for (var i = 0; i < 9; i++) tone(SCALE[i] * 1.5, 0.22, 'sine', 0.09, i * 0.045); noise(0.55, 0.14, 0, 1500, 7000); },
    special: function () { tone(880, 0.1, 'triangle', 0.14, 0, 1320); tone(1320, 0.12, 'triangle', 0.11, 0.07, 1760); tone(1760, 0.18, 'sine', 0.08, 0.14); },
    balloon: function () { noise(0.09, 0.8, 0, 2600, 500, 0.8); tone(320, 0.1, 'square', 0.07, 0, 90); },
    squeak: function () { tone(520, 0.12, 'sine', 0.12, 0, 900); },
    ice: function () { noise(0.14, 0.4, 0, 5200, 3200, 4); tone(2400, 0.08, 'triangle', 0.06, 0.02, 1500); },
    shuffle: function () { noise(0.5, 0.2, 0, 3000, 400); },
    star: function (i) { var f = [1046.5, 1318.5, 1567.98][i || 0]; tone(f, 0.35, 'sine', 0.16); tone(f * 2, 0.3, 'sine', 0.06, 0.05); },
    praise: function (n) { [0, 1, 2].forEach(function (i) { tone(SCALE[Math.min(8, n + i)], 0.14, 'triangle', 0.1, i * 0.06); }); },
    win: function () { [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5].forEach(function (f, i) { tone(f, 0.26, 'triangle', 0.18, i * 0.12); tone(f / 2, 0.26, 'sine', 0.08, i * 0.12); }); },
    lose: function () { [392, 349.23, 311.13, 261.63].forEach(function (f, i) { tone(f, 0.3, 'triangle', 0.14, i * 0.18); }); }
  };
  function play(name, arg) { if (soundOn() && sounds[name]) sounds[name](arg); }
  function buzz(p) { if (soundOn() && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } }

  /* ---------- Parçacıklar ---------- */
  // canvas tahtadan bir miktar taşar; koordinatlar "kare" birimindedir.
  function Layer(canvas, cells, bleed) {
    var self = this, g = canvas.getContext('2d'), parts = [], raf = 0, last = 0, unit = 40;
    function fit() {
      var w = canvas.clientWidth, dpr = Math.min(2, window.devicePixelRatio || 1);
      if (!w) return false;
      if (canvas.width !== Math.round(w * dpr)) { canvas.width = canvas.height = Math.round(w * dpr); }
      unit = w / (cells + bleed * 2);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      return true;
    }
    function px(v) { return (v + bleed) * unit; }
    function star(x, y, r, rot) {
      g.beginPath();
      for (var i = 0; i < 8; i++) { var a = rot + i * Math.PI / 4, rr = i % 2 ? r * 0.35 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      g.closePath(); g.fill();
    }
    function frame(now) {
      var dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
      if (!fit()) { raf = 0; return; }
      g.clearRect(0, 0, canvas.width, canvas.height);
      parts = parts.filter(function (p) {
        p.age += dt;
        if (p.age < 0) return true;
        var k = p.age / p.life;
        if (k >= 1) return false;
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.gr * dt; p.rot += p.spin * dt;
        g.save();
        g.globalAlpha = k < 0.7 ? 1 : (1 - k) / 0.3;
        g.fillStyle = g.strokeStyle = p.color;
        var x = px(p.x), y = px(p.y), s = p.size * unit;
        if (p.kind === 'ring') { g.globalAlpha = 1 - k; g.lineWidth = Math.max(1, s * 0.25 * (1 - k)); g.beginPath(); g.arc(x, y, s * (0.3 + 3 * Math.sqrt(k)), 0, 7); g.stroke(); }
        else if (p.kind === 'star') { star(x, y, s * (1 - k * 0.5), p.rot); }
        else if (p.kind === 'shard') { g.translate(x, y); g.rotate(p.rot); g.beginPath(); g.moveTo(-s, -s * 0.4); g.lineTo(s, 0); g.lineTo(-s * 0.3, s * 0.8); g.closePath(); g.fill(); }
        else if (p.kind === 'bolt') {
          g.globalAlpha = 1 - k; g.lineCap = 'round'; g.lineJoin = 'round'; g.shadowColor = p.color; g.shadowBlur = 10;
          g.beginPath(); g.moveTo(x, y);
          var tx = px(p.tx), ty = px(p.ty);
          for (var i = 1; i < 6; i++) g.lineTo(x + (tx - x) * i / 6 + (Math.random() - 0.5) * unit * 0.45, y + (ty - y) * i / 6 + (Math.random() - 0.5) * unit * 0.45);
          g.lineTo(tx, ty); g.lineWidth = unit * 0.14; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = unit * 0.05; g.stroke();
        } else if (p.kind === 'beam') {
          var w = unit * (1 - k) * 1.05, len = Math.min(1, k * 2.6) * cells * unit, horiz = p.dir === 'row';
          g.globalAlpha = 1 - k * k; g.shadowColor = '#fff'; g.shadowBlur = 14; g.fillStyle = '#fff';
          if (horiz) g.fillRect(x - len, y - w / 2, len * 2, w); else g.fillRect(x - w / 2, y - len, w, len * 2);
        } else { g.translate(x, y); g.rotate(p.rot); g.fillRect(-s, -s * 0.55, s * 2, s * 1.1); }
        g.restore();
        return true;
      });
      raf = parts.length ? requestAnimationFrame(frame) : 0;
      if (!parts.length) g.clearRect(0, 0, canvas.width, canvas.height);
    }
    function add(p) {
      if (reduced) return;
      p.age = p.age || 0; p.vx = p.vx || 0; p.vy = p.vy || 0; p.gr = p.gr || 0; p.rot = p.rot || 0; p.spin = p.spin || 0;
      if (parts.length < 700) parts.push(p);
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    }
    function spray(x, y, color, n, kind, speed, size, gravity, life) {
      for (var i = 0; i < n; i++) {
        var a = Math.random() * 6.283, v = speed * (0.35 + Math.random() * 0.8);
        add({ kind: kind, x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.25, gr: gravity, color: color, size: size * (0.6 + Math.random() * 0.7), life: life * (0.7 + Math.random() * 0.5), rot: a, spin: (Math.random() - 0.5) * 12 });
      }
    }
    self.burst = function (r, c, color, light) { spray(c + 0.5, r + 0.5, color, 6, 'shard', 4.5, 0.11, 13, 0.55); spray(c + 0.5, r + 0.5, light || '#fff', 3, 'star', 2.6, 0.17, 1, 0.5); };
    self.sparkle = function (r, c, color) { spray(c + 0.5, r + 0.5, color || '#fff6b0', 10, 'star', 2.8, 0.18, 0, 0.6); };
    self.ice = function (r, c) { spray(c + 0.5, r + 0.5, '#d8f4ff', 8, 'shard', 4, 0.13, 14, 0.6); };
    self.pop = function (r, c, color) { spray(c + 0.5, r + 0.4, color, 14, 'bit', 6, 0.1, 9, 0.7); self.ring(r, c, '#fff', 0.3); };
    self.ring = function (r, c, color, size) { add({ kind: 'ring', x: c + 0.5, y: r + 0.5, color: color || '#fff', size: size || 0.5, life: 0.45 }); };
    self.beam = function (dir, i, at) { add({ kind: 'beam', dir: dir, x: dir === 'row' ? at : i + 0.5, y: dir === 'row' ? i + 0.5 : at, color: '#fff', size: 1, life: 0.42 }); };
    self.bolt = function (from, to, color, delay) { add({ kind: 'bolt', x: from[1] + 0.5, y: from[0] + 0.5, tx: to[1] + 0.5, ty: to[0] + 0.5, color: color, size: 1, life: 0.35, age: -(delay || 0) }); };
    self.confetti = function () {
      var cols = ['#ff4f5e', '#ffd23f', '#44bd50', '#2f8cf0', '#a256dc', '#ff8a1f'];
      for (var i = 0; i < 130; i++) add({ kind: 'bit', x: Math.random() * cells, y: -0.5 - Math.random() * 2, vx: (Math.random() - 0.5) * 2, vy: 1 + Math.random() * 3, gr: 3, color: cols[i % 6], size: 0.09 + Math.random() * 0.07, life: 1.6 + Math.random(), rot: Math.random() * 6, spin: (Math.random() - 0.5) * 14, age: -Math.random() * 0.5 });
    };
    self.clear = function () { parts = []; };
  }

  root.SEKER_FX = { play: play, buzz: buzz, soundOn: soundOn, setSound: setSound, unlock: ac, Layer: Layer, reduced: reduced };
})(window);
