/* Burada Bir Oyun Var — 1. Oyun: Alarm Kartı (v4)
   Özgün çizgi karakter, soda içirme + 7 farklı geğirme sesi, gizli 9–25 eşiği,
   Ani Ölüm / Eleme modu, 2 kişilik Yön/Atlat kuralı ve çevrimiçi oda sistemi. */
(function () {
  'use strict';

  var SITE = 'https://www.buradabiroyunvar.com';
  var BOT_NAMES = ['Bot Pati', 'Bot Mırmır', 'Bot Zıpzıp', 'Bot Fındık', 'Bot Lokum'];
  var BOT_AVATAR = ['🐱', '🐶', '🐰', '🦊', '🐼'];
  var HUMAN_AVATAR = ['🙂', '😎', '🤠', '🥳', '🤩', '😇'];
  var POINTS = { 1: 120, 2: 75, 3: 45, 4: 20 };
  var CARD_LABEL = { pas: 'Pas', yon: 'Yön Değiştir', atlat: 'Atlat' };
  var CARD_ICON = { pas: '✋', yon: '🔄', atlat: '⏭️' };
  var BURP_BUBBLES = ['BÖÖÖĞ!!', 'GEEĞĞ!!', 'BÖĞĞ!!', 'HÖÖĞ!!', 'BÜÜÜĞ!!', 'GÖÖĞ!!', 'PÖÖĞ!!'];

  var ASSET_PATHS = {
    character: {
      idle: '/assets/alarm/character-idle.png',
      drink: '/assets/alarm/character-drink.png',
      burp: '/assets/alarm/character-burp.png'
    },
    sfx: {
      sodaOpen: '/assets/alarm/sfx/soda-open.mp3',
      burps: [
        '/assets/alarm/sfx/burp-1.mp3',
        '/assets/alarm/sfx/burp-2.mp3',
        '/assets/alarm/sfx/burp-3.mp3',
        '/assets/alarm/sfx/burp-4.mp3',
        '/assets/alarm/sfx/burp-5.mp3',
        '/assets/alarm/sfx/burp-6.mp3',
        '/assets/alarm/sfx/burp-7.mp3'
      ]
    }
  };
  var customAssets = { character: {}, sfx: { sodaOpen: null, burps: [] } };

  var ctx = null;
  var M = null;          // yerel / günlük / bot / aynı-cihaz maçı
  var token = 0;         // zamanlayıcıları geçersiz kılmak için
  var ui = {
    setup: null,         // 'bots' | 'friends' | null
    friendsSub: 'online',// 'online' | 'local'
    names: null,
    count: 4,
    endMode: 'elimination', // 'sudden_death' | 'elimination'
    onlineName: '',
    joinCode: '',
    onlineError: '',
    onlineBusy: false
  };
  var charState = 'idle'; // 'idle' | 'drink' | 'burp'
  var charTimer = null;
  var burpBubbleText = 'BÖÖÖĞ!!';
  var lastBurpIndex = -1;
  var alarmScrolled = null;

  // Çevrimiçi oda durumu
  var online = {
    code: null,
    playerId: null,
    room: null,
    pollTimer: null,
    lastSeq: 0,
    busy: false,
    copied: ''
  };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function lsGet(k, def) { try { var v = localStorage.getItem('bbov:' + k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } }
  function lsSet(k, v) { try { localStorage.setItem('bbov:' + k, JSON.stringify(v)); } catch (e) {} }
  function ssGet(k, def) { try { var v = sessionStorage.getItem('bbov:' + k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } }
  function ssSet(k, v) { try { if (v == null) sessionStorage.removeItem('bbov:' + k); else sessionStorage.setItem('bbov:' + k, JSON.stringify(v)); } catch (e) {} }

  /* ---------- Özel varlık manifesti (404 üretmeden opsiyonel PNG/MP3 desteği) ---------- */
  function loadAssetManifest() {
    try {
      fetch('/assets/alarm/assets.json', { cache: 'no-cache' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (cfg) {
          if (!cfg || typeof cfg !== 'object') return;
          if (cfg.character) {
            ['idle', 'drink', 'burp'].forEach(function (st) {
              var val = cfg.character[st];
              if (!val) return;
              var src = typeof val === 'string' ? (val.indexOf('/') === 0 ? val : '/assets/alarm/' + val) : ASSET_PATHS.character[st];
              var img = new Image();
              img.onload = function () { customAssets.character[st] = src; if (document.querySelector('.ak-game')) render(); };
              img.src = src;
            });
          }
          if (cfg.sfx) {
            if (cfg.sfx.sodaOpen) {
              customAssets.sfx.sodaOpen = typeof cfg.sfx.sodaOpen === 'string'
                ? (cfg.sfx.sodaOpen.indexOf('/') === 0 ? cfg.sfx.sodaOpen : '/assets/alarm/sfx/' + cfg.sfx.sodaOpen)
                : ASSET_PATHS.sfx.sodaOpen;
            }
            if (Array.isArray(cfg.sfx.burps)) {
              cfg.sfx.burps.forEach(function (val, idx) {
                if (!val || idx < 0 || idx >= 7) return;
                customAssets.sfx.burps[idx] = typeof val === 'string'
                  ? (val.indexOf('/') === 0 ? val : '/assets/alarm/sfx/' + val)
                  : ASSET_PATHS.sfx.burps[idx];
              });
            }
          }
        })
        .catch(function () {});
    } catch (e) {}
  }

  /* ---------- Rastgelelik ---------- */
  function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function rnd() {
    if (M && M.seeded) { var r = mulberry32(M.rngState >>> 0); var v = r(); M.rngState = (M.rngState + 0x6D2B79F5) >>> 0; return v; }
    return Math.random();
  }
  function newThreshold() { return Math.floor(rnd() * 17) + 9; } // 9..25 dahil (gizli)

  /* ---------- Deste ---------- */
  function buildDeck() {
    var d = [], v, i;
    for (v = 1; v <= 5; v++) for (i = 0; i < 6; i++) d.push({ t: 'n', v: v });
    for (i = 0; i < 6; i++) d.push({ t: 'pas' });
    for (i = 0; i < 5; i++) d.push({ t: 'yon' });
    for (i = 0; i < 5; i++) d.push({ t: 'atlat' });
    return d;
  }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function draw() {
    if (!M.deck.length) {
      if (!M.discard.length) return null;
      M.deck = shuffle(M.discard); M.discard = [];
      log('🔀 Deste bitti, atılan kartlar karıştırılıp yeni deste yapıldı.');
    }
    return M.deck.pop();
  }
  function refill(p) { while (p.hand.length < 4) { var c = draw(); if (!c) break; p.hand.push(c); } }

  /* ---------- Ses Efektleri (Soda açma + 7 benzersiz tekrarsız geğirme) ---------- */
  var actx = null;
  function soundOn() { return lsGet('alarm:sound', true) !== false; }
  function audio() {
    if (!actx) { try { var C = window.AudioContext || window.webkitAudioContext; if (C) actx = new C(); } catch (e) { actx = null; } }
    if (actx && actx.state === 'suspended') { try { actx.resume(); } catch (e) {} }
    return actx;
  }
  function tone(freq, dur, type, gain, delay, slideTo) {
    var a = audio(); if (!a) return;
    var t0 = a.currentTime + (delay || 0);
    var o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain || 0.2, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(a.destination);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function noiseBurst(dur, freq, q, gain, delay) {
    var a = audio(); if (!a) return;
    var t0 = a.currentTime + (delay || 0);
    var len = Math.max(1, Math.floor(a.sampleRate * dur));
    var buf = a.createBuffer(1, len, a.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    var src = a.createBufferSource();
    src.buffer = buf;
    var flt = a.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(freq || 3200, t0);
    flt.Q.setValueAtTime(q || 1.2, t0);
    var g = a.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain || 0.16, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt); flt.connect(g); g.connect(a.destination);
    src.start(t0); src.stop(t0 + dur + 0.04);
  }
  function tryPlayCustomAudio(url, fallbackFn) {
    if (!url) { fallbackFn(); return; }
    try {
      var el = new Audio(url);
      el.volume = 0.9;
      var p = el.play();
      if (p && p.catch) p.catch(function () { fallbackFn(); });
    } catch (e) { fallbackFn(); }
  }
  function sndCard() { if (!soundOn()) return; tone(680, 0.075, 'triangle', 0.11, 0, 1080); }
  function sndSodaSynth() {
    // 1) Kapak / açma halkası tıkı + 2) Köpüren pısst + 3) Kısa yudum gluk
    tone(1850, 0.032, 'square', 0.07, 0, 820);
    tone(540, 0.04, 'triangle', 0.12, 0.006, 260);
    noiseBurst(0.24, 3800, 1.1, 0.18, 0.018);
    noiseBurst(0.16, 6200, 1.8, 0.09, 0.05);
    tone(230, 0.08, 'sine', 0.14, 0.13, 410);
    tone(390, 0.09, 'sine', 0.13, 0.20, 195);
  }
  function sndSodaOpen() {
    if (!soundOn()) return;
    tryPlayCustomAudio(customAssets.sfx.sodaOpen, sndSodaSynth);
  }

  // 7 farklı benzersiz geğirme profili
  var BURP_VARIANTS = [
    // 0: Derin bas geğirme
    { base: 84, mid: 66, end: 52, dur: 0.74, lfo: 23, lfoAmt: 14, form1: 340, form2: 720, type: 'sawtooth', double: false, noise: 0.07 },
    // 1: Kısa cırtlak karikatür geğirmesi
    { base: 148, mid: 208, end: 112, dur: 0.36, lfo: 32, lfoAmt: 22, form1: 580, form2: 1120, type: 'sawtooth', double: false, noise: 0.05 },
    // 2: Uzun yuvarlanan geğirme
    { base: 102, mid: 78, end: 58, dur: 1.04, lfo: 17, lfoAmt: 18, form1: 440, form2: 880, type: 'sawtooth', double: false, noise: 0.09 },
    // 3: Çift geğirme (Bö-Bööğ)
    { base: 94, mid: 74, end: 56, dur: 0.52, lfo: 25, lfoAmt: 16, form1: 400, form2: 820, type: 'sawtooth', double: true, noise: 0.08 },
    // 4: Yükselen komik geğirme
    { base: 78, mid: 168, end: 94, dur: 0.58, lfo: 28, lfoAmt: 19, form1: 620, form2: 1250, type: 'square', double: false, noise: 0.06 },
    // 5: Gırtlaklı hırıltılı geğirme
    { base: 68, mid: 58, end: 46, dur: 0.70, lfo: 39, lfoAmt: 24, form1: 300, form2: 640, type: 'sawtooth', double: false, noise: 0.11 },
    // 6: Yankılı komik geğirme
    { base: 118, mid: 92, end: 68, dur: 0.64, lfo: 21, lfoAmt: 15, form1: 490, form2: 980, type: 'sawtooth', double: false, noise: 0.08 }
  ];

  function pickBurpIndex(prevIdx) {
    var pool = [];
    for (var i = 0; i < BURP_VARIANTS.length; i++) if (i !== prevIdx) pool.push(i);
    var chosen = pool[Math.floor(Math.random() * pool.length)];
    lastBurpIndex = chosen;
    return chosen;
  }

  function playBurpPart(a, cfg, startOffset, durScale, pitchScale) {
    var t0 = a.currentTime + startOffset;
    var dur = cfg.dur * durScale;
    var o1 = a.createOscillator();
    var o2 = a.createOscillator();
    var lfo = a.createOscillator();
    var lfoGain = a.createGain();
    var f1 = a.createBiquadFilter();
    var f2 = a.createBiquadFilter();
    var master = a.createGain();

    o1.type = cfg.type;
    o2.type = 'triangle';
    o1.frequency.setValueAtTime(cfg.base * pitchScale, t0);
    o1.frequency.linearRampToValueAtTime(cfg.mid * pitchScale, t0 + dur * 0.45);
    o1.frequency.exponentialRampToValueAtTime(Math.max(30, cfg.end * pitchScale), t0 + dur);

    o2.frequency.setValueAtTime(cfg.base * 0.5 * pitchScale, t0);
    o2.frequency.exponentialRampToValueAtTime(Math.max(25, cfg.end * 0.5 * pitchScale), t0 + dur);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(cfg.lfo, t0);
    lfoGain.gain.setValueAtTime(cfg.lfoAmt, t0);
    lfo.connect(lfoGain);
    lfoGain.connect(o1.frequency);

    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(cfg.form1, t0);
    f1.Q.setValueAtTime(2.6, t0);

    f2.type = 'peaking';
    f2.frequency.setValueAtTime(cfg.form2, t0);
    f2.gain.setValueAtTime(8, t0);
    f2.Q.setValueAtTime(2.0, t0);

    master.gain.setValueAtTime(0.0001, t0);
    master.gain.exponentialRampToValueAtTime(0.28, t0 + 0.03);
    master.gain.setValueAtTime(0.25, t0 + dur * 0.7);
    master.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    o1.connect(f1); o2.connect(f1);
    f1.connect(f2); f2.connect(master); master.connect(a.destination);

    o1.start(t0); o2.start(t0); lfo.start(t0);
    o1.stop(t0 + dur + 0.05); o2.stop(t0 + dur + 0.05); lfo.stop(t0 + dur + 0.05);
    noiseBurst(dur * 0.85, cfg.form2, 1.5, cfg.noise, startOffset + 0.02);
  }

  function sndBurpSynth(idx) {
    var a = audio(); if (!a) return;
    var cfg = BURP_VARIANTS[idx % BURP_VARIANTS.length];
    if (cfg.double) {
      playBurpPart(a, cfg, 0, 0.42, 1.18);
      playBurpPart(a, cfg, cfg.dur * 0.42 + 0.08, 0.95, 0.92);
    } else {
      playBurpPart(a, cfg, 0, 1, 1);
    }
  }

  function sndBurp(forcedIdx) {
    var idx = (typeof forcedIdx === 'number' && forcedIdx >= 0 && forcedIdx < 7)
      ? forcedIdx
      : pickBurpIndex(lastBurpIndex);
    lastBurpIndex = idx;
    burpBubbleText = BURP_BUBBLES[idx % BURP_BUBBLES.length];
    if (!soundOn()) return idx;
    var customUrl = customAssets.sfx.burps[idx] || null;
    tryPlayCustomAudio(customUrl, function () { sndBurpSynth(idx); });
    return idx;
  }

  function sndWin() { if (!soundOn()) return; [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.22, 'triangle', 0.18, i * 0.13); }); }

  /* ---------- Karakter Animasyonu (Özgün SVG + Opsiyonel PNG Yer Tutucu) ---------- */
  function setCharState(st, autoIdleMs) {
    if (charTimer) { clearTimeout(charTimer); charTimer = null; }
    charState = st;
    if (autoIdleMs) {
      charTimer = setTimeout(function () {
        if (charState === st) {
          charState = 'idle';
          var el = document.getElementById('ak-char');
          if (el) { el.classList.remove('st-drink'); el.classList.add('st-idle'); }
          var wrap = document.getElementById('ak-char-art');
          if (wrap) wrap.innerHTML = characterArtHtml('idle');
        }
      }, autoIdleMs);
    }
  }

  function characterSvg(state) {
    // %100 özgün, telifsiz, hafif göbekli çizgi karakter ("Soda Dostu")
    var isDrink = state === 'drink';
    var isBurp = state === 'burp';
    var faceFill = isBurp ? '#ffb090' : '#ffcf9e';
    var cheekFill = isBurp ? '#ff595e' : '#ff8e7a';
    var bellyRy = isBurp ? 50 : isDrink ? 48 : 45;
    var headShift = isBurp ? 'translate(0,-4) rotate(-5 110 78)' : isDrink ? 'translate(0,2) rotate(4 110 78)' : '';

    var eyes = isBurp
      ? '<circle cx="95" cy="70" r="9.5" fill="#fff" stroke="#2b2118" stroke-width="2.6"/><circle cx="123" cy="70" r="9.5" fill="#fff" stroke="#2b2118" stroke-width="2.6"/>' +
        '<circle cx="97" cy="68" r="3.4" fill="#2b2118"/><circle cx="121" cy="72" r="3.4" fill="#2b2118"/>' +
        '<path d="M84 56 L102 61 M134 56 L116 61" stroke="#5c3a21" stroke-width="3.2" stroke-linecap="round"/>'
      : isDrink
      ? '<path d="M87 71 Q95 63 103 71" fill="none" stroke="#2b2118" stroke-width="3.2" stroke-linecap="round"/>' +
        '<path d="M115 71 Q123 63 131 71" fill="none" stroke="#2b2118" stroke-width="3.2" stroke-linecap="round"/>'
      : '<circle cx="95" cy="70" r="8.5" fill="#fff" stroke="#2b2118" stroke-width="2.5"/><circle cx="123" cy="70" r="8.5" fill="#fff" stroke="#2b2118" stroke-width="2.5"/>' +
        '<circle cx="97" cy="70" r="3.6" fill="#2b2118"/><circle cx="125" cy="70" r="3.6" fill="#2b2118"/>' +
        '<circle cx="98.5" cy="68.5" r="1.2" fill="#fff"/><circle cx="126.5" cy="68.5" r="1.2" fill="#fff"/>';

    var mouth = isBurp
      ? '<ellipse cx="109" cy="96" rx="18" ry="15" fill="#7c1616" stroke="#2b2118" stroke-width="3"/>' +
        '<ellipse cx="109" cy="105" rx="10" ry="5.5" fill="#ff758f"/>' +
        '<path d="M96 86 Q109 90 122 86" fill="#fff"/>'
      : isDrink
      ? '<ellipse cx="111" cy="94" rx="9" ry="7.5" fill="#7c1616" stroke="#2b2118" stroke-width="2.6"/>' +
        '<circle cx="88" cy="88" r="9" fill="' + faceFill + '" stroke="#2b2118" stroke-width="2.2"/>'
      : '<path d="M93 90 Q109 104 125 89" fill="none" stroke="#2b2118" stroke-width="3.2" stroke-linecap="round"/>' +
        '<path d="M101 94 Q109 99 117 94" fill="#ff758f" opacity=".65"/>';

    // Soda şişesi: idle'da sağ elde, drink'te ağza eğilmiş, burp'ta yana savrulmuş
    var bottle = isDrink
      ? '<g transform="translate(132,74) rotate(-58)">' +
          '<rect x="-11" y="6" width="22" height="44" rx="8" fill="#2dc653" stroke="#1b4332" stroke-width="2.6"/>' +
          '<rect x="-11" y="21" width="22" height="14" fill="#ffd166" stroke="#1b4332" stroke-width="2"/>' +
          '<rect x="-5.5" y="-6" width="11" height="14" rx="3" fill="#2dc653" stroke="#1b4332" stroke-width="2.4"/>' +
          '<circle cx="0" cy="-10" r="4" fill="#fff" opacity=".9"/>' +
          '<circle cx="-7" cy="-15" r="3" fill="#fff" opacity=".85"/>' +
          '<circle cx="7" cy="-17" r="2.5" fill="#90e0ef" opacity=".9"/>' +
        '</g>'
      : isBurp
      ? '<g transform="translate(168,128) rotate(32)">' +
          '<rect x="-10" y="6" width="20" height="40" rx="7" fill="#2dc653" stroke="#1b4332" stroke-width="2.5"/>' +
          '<rect x="-10" y="19" width="20" height="12" fill="#ffd166" stroke="#1b4332" stroke-width="1.8"/>' +
          '<rect x="-5" y="-5" width="10" height="13" rx="3" fill="#2dc653" stroke="#1b4332" stroke-width="2.3"/>' +
        '</g>'
      : '<g transform="translate(166,106) rotate(12)">' +
          '<rect x="-11" y="8" width="22" height="44" rx="8" fill="#2dc653" stroke="#1b4332" stroke-width="2.6"/>' +
          '<rect x="-11" y="23" width="22" height="13" fill="#ffd166" stroke="#1b4332" stroke-width="2"/>' +
          '<text x="0" y="33" font-size="8.5" font-weight="900" text-anchor="middle" fill="#1b4332" font-family="Nunito,sans-serif">SODA</text>' +
          '<rect x="-5.5" y="-5" width="11" height="15" rx="3" fill="#2dc653" stroke="#1b4332" stroke-width="2.4"/>' +
          '<rect x="-6.5" y="-8" width="13" height="4.5" rx="2" fill="#ef476f" stroke="#2b2118" stroke-width="1.8"/>' +
        '</g>';

    var fx = '';
    if (isDrink) {
      fx = '<g class="ak-fizz">' +
        '<circle cx="132" cy="48" r="5" fill="#90e0ef" stroke="#0077b6" stroke-width="1.5"/>' +
        '<circle cx="146" cy="36" r="3.5" fill="#fff" stroke="#0077b6" stroke-width="1.3"/>' +
        '<circle cx="122" cy="34" r="3" fill="#caf0f8" stroke="#0077b6" stroke-width="1.2"/>' +
        '<text x="156" y="54" font-size="13" font-weight="900" fill="#0077b6" font-family="Nunito,sans-serif">PISST!</text>' +
        '</g>';
    } else if (isBurp) {
      fx = '<g class="ak-burp-cloud">' +
        '<path d="M126 92 C142 78 164 82 172 95 C186 92 204 102 200 118 C212 128 202 146 184 142 C174 154 152 150 146 138 C134 140 124 128 130 116 C122 108 122 98 126 92 Z" fill="#d8f3dc" stroke="#2d6a4f" stroke-width="2.8" opacity=".95"/>' +
        '<text x="166" y="122" font-size="15" font-weight="900" text-anchor="middle" fill="#1b4332" font-family="Nunito,sans-serif">' + esc(burpBubbleText) + '</text>' +
        '</g>';
    }

    return '<svg class="ak-char-svg" viewBox="0 0 220 210" aria-hidden="true">' +
      '<defs><radialGradient id="akBgHalo" cx="50%" cy="45%" r="50%"><stop offset="0%" stop-color="' + (isBurp ? '#ffd6cc' : isDrink ? '#d4f5ff' : '#fff0c8') + '"/><stop offset="100%" stop-color="rgba(255,255,255,0)"/></radialGradient></defs>' +
      '<circle cx="110" cy="108" r="94" fill="url(#akBgHalo)"/>' +
      // Hafif göbekli gövde (polo tişört)
      '<ellipse cx="110" cy="158" rx="60" ry="' + bellyRy + '" fill="#2a9d8f" stroke="#2b2118" stroke-width="3.2"/>' +
      '<path d="M62 176 Q110 192 158 176 L154 196 Q110 206 66 196 Z" fill="#264653" stroke="#2b2118" stroke-width="2.6"/>' +
      '<rect x="98" y="182" width="24" height="12" rx="3" fill="#ffd166" stroke="#2b2118" stroke-width="2.2"/>' +
      // Yaka
      '<path d="M84 118 L110 136 L136 118 L128 111 L110 123 L92 111 Z" fill="#ffd166" stroke="#2b2118" stroke-width="2.4" stroke-linejoin="round"/>' +
      // Sol kol (göbek üstünde)
      '<path d="M56 144 Q42 158 64 166" fill="none" stroke="#2a9d8f" stroke-width="18" stroke-linecap="round"/>' +
      '<path d="M56 144 Q42 158 64 166" fill="none" stroke="#2b2118" stroke-width="3" stroke-linecap="round"/>' +
      '<circle cx="67" cy="166" r="10.5" fill="' + faceFill + '" stroke="#2b2118" stroke-width="2.6"/>' +
      // Sağ kol (şişeyi tutan)
      (isDrink
        ? '<path d="M158 134 Q168 112 146 96" fill="none" stroke="#2a9d8f" stroke-width="17" stroke-linecap="round"/>' +
          '<circle cx="144" cy="96" r="10" fill="' + faceFill + '" stroke="#2b2118" stroke-width="2.6"/>'
        : '<path d="M158 140 Q176 142 168 128" fill="none" stroke="#2a9d8f" stroke-width="17" stroke-linecap="round"/>' +
          '<circle cx="166" cy="130" r="10.5" fill="' + faceFill + '" stroke="#2b2118" stroke-width="2.6"/>') +
      // Kafa
      '<g transform="' + headShift + '">' +
        '<circle cx="72" cy="76" r="9.5" fill="' + faceFill + '" stroke="#2b2118" stroke-width="2.6"/>' +
        '<circle cx="148" cy="76" r="9.5" fill="' + faceFill + '" stroke="#2b2118" stroke-width="2.6"/>' +
        '<ellipse cx="110" cy="75" rx="39" ry="42" fill="' + faceFill + '" stroke="#2b2118" stroke-width="3.2"/>' +
        // Komik saç tutamı
        '<path d="M84 39 Q94 18 110 33 Q122 15 133 37 Q118 33 108 38 Q97 32 84 39 Z" fill="#5c3a21" stroke="#2b2118" stroke-width="2.4" stroke-linejoin="round"/>' +
        // Yanaklar
        '<ellipse cx="83" cy="84" rx="7.5" ry="4.5" fill="' + cheekFill + '" opacity=".65"/>' +
        '<ellipse cx="137" cy="84" rx="7.5" ry="4.5" fill="' + cheekFill + '" opacity=".65"/>' +
        eyes +
        // Burun
        '<ellipse cx="109" cy="80" rx="6.5" ry="5" fill="#f4b183" stroke="#2b2118" stroke-width="2.2"/>' +
        mouth +
      '</g>' +
      bottle + fx +
      '</svg>';
  }

  function characterArtHtml(state) {
    var custom = customAssets.character[state];
    if (custom) {
      return '<img class="ak-char-img" src="' + esc(custom) + '" alt="Soda karakteri (' + esc(state) + ')">';
    }
    return characterSvg(state);
  }

  /* ---------- Yardımcılar ---------- */
  function aliveCount() { return M.players.filter(function (p) { return p.alive; }).length; }
  function nextAlive(from, steps) {
    var n = M.players.length, i = from, found = 0;
    for (var k = 0; k < n * 4; k++) {
      i = (i + M.dir + n) % n;
      if (M.players[i].alive) { found++; if (found === steps) return i; }
    }
    return from;
  }
  function pname(i) { return M.players[i].name; }
  function log(msg, cls) { M.log.push({ m: msg, c: cls || '' }); if (M.log.length > 40) M.log.shift(); }
  function cardName(c) { return c.t === 'n' ? String(c.v) : CARD_LABEL[c.t]; }
  function dirText(dir) { return (dir == null ? M.dir : dir) === 1 ? 'Saat Yönü ↻' : 'Ters Yön ↺'; }
  function humanIdx() { for (var i = 0; i < M.players.length; i++) if (!M.players[i].bot) return i; return -1; }
  function endModeLabel(em) {
    return em === 'sudden_death' ? '⚡ İlk Patlamada Biter (Ani Ölüm)' : '🏆 Son Kişi Kalana Kadar (Eleme)';
  }

  function persist() {
    if (!M) return;
    if (M.mode === 'daily') lsSet('d:alarm:' + M.date, dailyRecord());
    else lsSet('alarm:free:' + M.mode, M);
  }
  function dailyRecord() {
    return { v: 2, mode: 'daily', finished: !!M.finished, place: M.place || null, players: M.players.length, match: M };
  }

  /* ---------- Maç kurulumu (Yerel / Bot / Günlük) ---------- */
  function makePlayers(mode, count, names) {
    var ps = [], i;
    if (mode === 'friends') {
      for (i = 0; i < count; i++) ps.push({ name: (names && names[i] && names[i].trim()) ? names[i].trim().slice(0, 16) : 'Oyuncu ' + (i + 1), bot: false, avatar: HUMAN_AVATAR[i], hand: [], alive: true, place: null });
    } else {
      ps.push({ name: 'Sen', bot: false, avatar: '🙂', hand: [], alive: true, place: null });
      for (i = 1; i < count; i++) ps.push({ name: BOT_NAMES[i - 1], bot: true, avatar: BOT_AVATAR[i - 1], hand: [], alive: true, place: null });
    }
    return ps;
  }
  function newMatch(mode, date, count, names, seedStr, endMode) {
    setCharState('idle');
    M = {
      v: 2, mode: mode, date: date, seeded: !!seedStr, rngState: seedStr ? hashStr(seedStr) : 0,
      endMode: mode === 'daily' ? 'elimination' : (endMode || 'elimination'),
      players: makePlayers(mode, count, names), deck: [], discard: [], turn: 0, dir: 1,
      presses: 0, threshold: 9, round: 1, pending: null, phase: 'play', curtainFor: null,
      log: [], eliminated: [], finished: false, place: null, champion: null, loser: null,
      lastCard: null, lastBy: null, thresholds: []
    };
    M.deck = shuffle(buildDeck());
    M.players.forEach(function (p) { refill(p); });
    M.threshold = newThreshold(); M.thresholds.push(M.threshold);
    M.turn = Math.floor(rnd() * M.players.length);
    log('🥤 Oyun başladı! Herkese 4 kart dağıtıldı. Karakteri geğirten kaybeder!');
    log('🎲 İlk sıra: ' + pname(M.turn) + ' · ' + dirText());
    if (mode === 'friends') showCurtain();
    persist();
  }
  function showCurtain() {
    if (M.mode !== 'friends' || M.finished) return;
    var p = M.players[M.turn];
    if (p && !p.bot && p.alive && M.phase !== 'paused' && M.phase !== 'over') { M.phase = 'curtain'; M.curtainFor = M.turn; }
  }

  /* ---------- Tur akışı ---------- */
  function advanceTurn(steps, prevTurn) {
    M.turn = nextAlive(prevTurn, steps || 1);
    M.pending = null;
    M.phase = 'play';
    if (M.mode === 'friends' && M.turn !== prevTurn) showCurtain();
    persist();
  }

  function playCard(idx) {
    if (!M || M.phase !== 'play' || M.finished) return;
    var pi = M.turn, p = M.players[pi];
    if (!p.alive) return;
    if (p.bot === false && M.mode !== 'friends' && pi !== humanIdx()) return;
    var c = p.hand[idx];
    if (!c) return;
    p.hand.splice(idx, 1);
    M.discard.push(c);
    M.lastCard = c; M.lastBy = pi;
    sndCard();
    refill(p);
    if (c.t === 'n') {
      log('🃏 ' + p.name + ' ' + c.v + ' kartını oynadı → ' + c.v + ' kez soda içirecek.');
      M.pending = { player: pi, total: c.v, left: c.v };
      M.phase = 'press';
      persist(); render();
      if (p.bot) scheduleBotPress(token);
      return;
    }
    if (c.t === 'pas') {
      log('✋ ' + p.name + ' Pas oynadı; soda içirmeden sıra geçti.');
      advanceTurn(1, pi);
    } else if (c.t === 'yon') {
      if (aliveCount() === 2) {
        log('🔄 ' + p.name + ' Yön Değiştir oynadı (2 kişi kaldığı için özel etki kapalı; sıra rakibe geçti).');
        advanceTurn(1, pi);
      } else {
        M.dir = -M.dir;
        log('🔄 ' + p.name + ' Yön Değiştir oynadı → ' + dirText() + '.');
        advanceTurn(1, pi);
      }
    } else if (c.t === 'atlat') {
      if (aliveCount() === 2) {
        log('⏭️ ' + p.name + ' Atlat oynadı (2 kişi kaldığı için özel etki kapalı; sıra rakibe geçti).');
        advanceTurn(1, pi);
      } else {
        var skipped = nextAlive(pi, 1);
        log('⏭️ ' + p.name + ' Atlat oynadı; ' + pname(skipped) + ' atlandı.');
        advanceTurn(2, pi);
      }
    }
    render();
    scheduleBot(token);
  }

  function pressOnce() {
    M.presses++;
    if (M.pending) M.pending.left--;
    if (M.presses >= M.threshold) {
      triggerBurp();
      return true;
    }
    sndSodaOpen();
    setCharState('drink', 420);
    return false;
  }

  function afterPressesDone() {
    var pi = M.pending.player;
    M.pending = null;
    advanceTurn(1, pi);
    render();
    scheduleBot(token);
  }

  function humanPress() {
    if (!M || M.phase !== 'press' || !M.pending) return;
    var p = M.players[M.pending.player];
    if (p.bot) return;
    audio();
    var boomed = pressOnce();
    if (boomed) { persist(); render(); return; }
    if (M.pending.left <= 0) { persist(); afterPressesDone(); return; }
    persist(); render();
  }

  function triggerBurp() {
    var pi = M.pending ? M.pending.player : M.turn;
    var p = M.players[pi];
    p.alive = false;
    M.eliminated.push(pi);
    M.pending = null;
    sndBurp();
    setCharState('burp');
    log('💨 ' + burpBubbleText + ' ' + p.name + ' karakteri geğirtti!', 'boom');

    var hi = humanIdx();
    if (M.endMode === 'sudden_death') {
      p.place = M.players.length;
      M.loser = pi;
      M.players.forEach(function (pl, i) { if (i !== pi) pl.place = 1; });
      if (M.mode !== 'friends') M.place = (pi === hi) ? M.players.length : 1;
      M.finished = true;
      M.phase = 'over';
      log('💥 Ani Ölüm: ' + p.name + ' kaybetti!', 'win');
      if (M.mode !== 'friends' && pi !== hi) setTimeout(sndWin, 1100);
    } else {
      p.place = M.players.length - M.eliminated.length + 1;
      if (M.mode !== 'friends' && pi === hi) M.place = p.place;
      if (aliveCount() <= 1) {
        var champ = M.players.filter(function (x) { return x.alive; })[0];
        if (champ) { champ.place = 1; M.champion = M.players.indexOf(champ); }
        if (M.mode !== 'friends' && champ && !champ.bot) { M.place = 1; setTimeout(sndWin, 1100); }
        M.finished = true;
        M.phase = 'over';
        log('🏆 Şampiyon: ' + (champ ? champ.name : '—') + '!', 'win');
      } else {
        M.phase = 'paused';
        M.pausedBy = pi;
      }
    }
    persist();
  }

  function continueAfterElimination() {
    if (!M || M.phase !== 'paused') return;
    var pi = M.pausedBy;
    setCharState('idle');
    M.round++;
    M.presses = 0;
    M.threshold = newThreshold(); M.thresholds.push(M.threshold);
    M.lastCard = null;
    var n = M.players.length, i = pi, nxt = pi;
    for (var k = 0; k < n; k++) { i = (i + M.dir + n) % n; if (M.players[i].alive) { nxt = i; break; } }
    M.turn = nxt;
    M.phase = 'play';
    log('🔁 ' + M.round + '. tur: Sayaç sıfırlandı, sıra ' + pname(nxt) + ' oyuncusunda.');
    if (M.mode === 'friends') showCurtain();
    persist(); render();
    scheduleBot(token);
  }

  /* ---------- Botlar ---------- */
  function scheduleBot(tk) {
    if (!M || M.finished) return;
    if (M.phase !== 'play') return;
    var p = M.players[M.turn];
    if (!p.bot || !p.alive) return;
    setTimeout(function () {
      if (tk !== token || !M || M.phase !== 'play' || !M.players[M.turn].bot) return;
      playCard(botChoose());
    }, 950);
  }
  function scheduleBotPress(tk) {
    setTimeout(function () {
      if (tk !== token || !M || M.phase !== 'press' || !M.pending) return;
      var p = M.players[M.pending.player];
      if (!p.bot) return;
      var boomed = pressOnce();
      if (boomed) { persist(); render(); return; }
      if (M.pending.left <= 0) { persist(); afterPressesDone(); return; }
      persist(); render();
      scheduleBotPress(tk);
    }, 560);
  }
  function botChoose() {
    var p = M.players[M.turn], hand = p.hand, x = M.presses;
    var idxSpecial = [], idxSmall = [], idxBig = [], i;
    for (i = 0; i < hand.length; i++) {
      if (hand[i].t !== 'n') idxSpecial.push(i);
      else if (hand[i].v <= 2) idxSmall.push(i);
      else idxBig.push(i);
    }
    function pick(a) { return a[Math.floor(rnd() * a.length)]; }
    var r = rnd();
    if (x >= 13) {
      if (idxSpecial.length && r < 0.85) return pick(idxSpecial);
      if (idxSmall.length) return pick(idxSmall);
    } else if (x >= 8) {
      if (idxSpecial.length && r < 0.5) return pick(idxSpecial);
      if (idxSmall.length && r < 0.75) return pick(idxSmall);
    } else if (x >= 5) {
      if (idxSpecial.length && r < 0.25) return pick(idxSpecial);
    }
    return Math.floor(rnd() * hand.length);
  }

  /* ---------- Çevrimiçi Oda API ---------- */
  function apiFetch(url, opts) {
    opts = opts || {};
    var headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
    return fetch(url, Object.assign({}, opts, { headers: headers })).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) {
          var err = new Error(data.error || ('http_' + res.status));
          err.code = data.error || ('http_' + res.status);
          throw err;
        }
        return data;
      });
    });
  }
  function errMsgTr(code) {
    var map = {
      room_not_found: 'Bu koda sahip bir oda bulunamadı.',
      room_already_started: 'Bu odada oyun zaten başlamış.',
      room_full: 'Oda dolu (en fazla 6 oyuncu).',
      need_two_players: 'Başlamak için en az 2 oyuncu gerekli.',
      only_host: 'Bu işlemi yalnızca oda kurucusu yapabilir.',
      not_your_turn: 'Şu an senin sıran değil.',
      invalid_phase: 'Bu hamle şu an geçerli değil.'
    };
    return map[code] || 'Sunucuyla iletişim kurulamadı. Lütfen tekrar dene.';
  }
  function stopPolling() {
    if (online.pollTimer) { clearInterval(online.pollTimer); online.pollTimer = null; }
  }
  function startPolling() {
    stopPolling();
    if (!online.code || !online.playerId) return;
    online.pollTimer = setInterval(function () {
      if (!online.code || !document.querySelector('.ak-game')) return;
      pollRoom();
    }, 1300);
  }
  function applyOnlineRoom(room, triggerFx) {
    if (!room) return;
    var prevSeq = online.lastSeq || 0;
    online.room = room;
    online.lastSeq = room.eventSeq || 0;
    if (triggerFx && room.lastEvent && room.eventSeq > prevSeq) {
      var ev = room.lastEvent;
      if (ev.type === 'sip') {
        sndSodaOpen();
        setCharState('drink', 420);
      } else if (ev.type === 'burp') {
        sndBurp(typeof ev.burpIndex === 'number' ? ev.burpIndex : undefined);
        setCharState('burp');
      } else if (ev.type === 'play') {
        sndCard();
      } else if (ev.type === 'next_round' || ev.type === 'start') {
        setCharState('idle');
      }
    } else if (room.phase === 'paused' || room.phase === 'over') {
      if (charState !== 'burp' && room.eliminated && room.eliminated.length) setCharState('burp');
    } else if (room.phase === 'play' && charState === 'burp') {
      setCharState('idle');
    }
    render();
  }
  function pollRoom() {
    if (!online.code || !online.playerId) return;
    apiFetch('/api/alarm/rooms/' + encodeURIComponent(online.code) + '?playerId=' + encodeURIComponent(online.playerId))
      .then(function (data) { if (data && data.room) applyOnlineRoom(data.room, true); })
      .catch(function (e) {
        if (e && e.code === 'room_not_found') {
          leaveOnlineRoom();
          ui.onlineError = 'Oda süresi dolmuş veya kapatılmış.';
          render();
        }
      });
  }
  function createOnlineRoom() {
    if (ui.onlineBusy) return;
    ui.onlineBusy = true; ui.onlineError = ''; render();
    var nm = (ui.onlineName || '').trim() || 'Oyuncu 1';
    apiFetch('/api/alarm/rooms', {
      method: 'POST',
      body: JSON.stringify({ name: nm, endMode: ui.endMode, maxPlayers: 6 })
    }).then(function (data) {
      ui.onlineBusy = false;
      online.code = data.code;
      online.playerId = data.playerId;
      online.lastSeq = data.room.eventSeq || 0;
      ssSet('alarm:online', { code: data.code, playerId: data.playerId, name: nm });
      applyOnlineRoom(data.room, false);
      startPolling();
    }).catch(function (e) {
      ui.onlineBusy = false;
      ui.onlineError = errMsgTr(e && e.code);
      render();
    });
  }
  function joinOnlineRoom() {
    if (ui.onlineBusy) return;
    var code = (ui.joinCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 4) { ui.onlineError = 'Lütfen geçerli bir oda kodu gir.'; render(); return; }
    ui.onlineBusy = true; ui.onlineError = ''; render();
    var nm = (ui.onlineName || '').trim() || 'Misafir';
    apiFetch('/api/alarm/rooms/' + encodeURIComponent(code) + '/join', {
      method: 'POST',
      body: JSON.stringify({ name: nm })
    }).then(function (data) {
      ui.onlineBusy = false;
      online.code = data.code;
      online.playerId = data.playerId;
      online.lastSeq = data.room.eventSeq || 0;
      ssSet('alarm:online', { code: data.code, playerId: data.playerId, name: nm });
      applyOnlineRoom(data.room, false);
      startPolling();
    }).catch(function (e) {
      ui.onlineBusy = false;
      ui.onlineError = errMsgTr(e && e.code);
      render();
    });
  }
  function updateOnlineSettings(newEndMode) {
    if (!online.code || !online.playerId || online.busy) return;
    online.busy = true;
    apiFetch('/api/alarm/rooms/' + encodeURIComponent(online.code) + '/settings', {
      method: 'POST',
      body: JSON.stringify({ playerId: online.playerId, endMode: newEndMode })
    }).then(function (data) {
      online.busy = false;
      if (data && data.room) applyOnlineRoom(data.room, false);
    }).catch(function (e) {
      online.busy = false;
      ui.onlineError = errMsgTr(e && e.code);
      render();
    });
  }
  function startOnlineRoom() {
    if (!online.code || !online.playerId || online.busy) return;
    online.busy = true; ui.onlineError = ''; render();
    apiFetch('/api/alarm/rooms/' + encodeURIComponent(online.code) + '/start', {
      method: 'POST',
      body: JSON.stringify({ playerId: online.playerId })
    }).then(function (data) {
      online.busy = false;
      if (data && data.room) applyOnlineRoom(data.room, true);
    }).catch(function (e) {
      online.busy = false;
      ui.onlineError = errMsgTr(e && e.code);
      render();
    });
  }
  function onlineAction(payload) {
    if (!online.code || !online.playerId || online.busy) return;
    online.busy = true;
    if (payload.type === 'sip') audio();
    apiFetch('/api/alarm/rooms/' + encodeURIComponent(online.code) + '/action', {
      method: 'POST',
      body: JSON.stringify(Object.assign({ playerId: online.playerId }, payload))
    }).then(function (data) {
      online.busy = false;
      if (data && data.room) applyOnlineRoom(data.room, true);
    }).catch(function (e) {
      online.busy = false;
      ui.onlineError = errMsgTr(e && e.code);
      render();
    });
  }
  function leaveOnlineRoom() {
    stopPolling();
    online.code = null;
    online.playerId = null;
    online.room = null;
    online.lastSeq = 0;
    online.busy = false;
    ssSet('alarm:online', null);
    setCharState('idle');
  }

  /* ---------- Görünüm ---------- */
  function isOnlineActive() {
    return ui.setup === 'friends' && ui.friendsSub === 'online';
  }
  function modeOf() {
    if (online.room && ui.friendsSub === 'online') return 'friends';
    if (ui.setup) return ui.setup;
    return M ? M.mode : 'daily';
  }
  function shell(inner) {
    var no = ctx.puzzleNo(ctx.today());
    var mode = modeOf();
    var label = mode === 'daily' ? 'Günün Maçı #' + no : mode === 'bots' ? 'Botlarla Serbest Oyna' : 'Arkadaşlarla Oyna';
    return '<div class="game ak-game" data-game="alarm">' +
      '<a class="back-link" href="#/">← Tüm oyunlar</a>' +
      '<div class="game-head"><div><h1>🥤 Alarm Kartı</h1><div class="sub">' + label + ' · ' + esc(ctx.turkishDate(ctx.today())) + '</div></div>' +
      '<div class="ak-head-actions"><button type="button" class="btn btn-ghost btn-sm" id="ak-sound" aria-pressed="' + (soundOn() ? 'true' : 'false') + '">' + (soundOn() ? '🔊 Ses Açık' : '🔇 Ses Kapalı') + '</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-ak-help>Nasıl oynanır?</button></div></div>' +
      '<div class="mode-bar ak-modes" role="tablist">' +
      '<button type="button" role="tab" data-ak-mode="daily" data-mode="daily" class="' + (mode === 'daily' ? 'active' : '') + '">🏆 Günün Maçı</button>' +
      '<button type="button" role="tab" data-ak-mode="bots" data-mode="practice" class="' + (mode === 'bots' ? 'active' : '') + '">🤖 Botlarla Serbest</button>' +
      '<button type="button" role="tab" data-ak-mode="friends" data-mode="practice" class="' + (mode === 'friends' ? 'active' : '') + '">👥 Arkadaşlarla Oyna</button>' +
      '</div>' +
      (mode !== 'daily' ? '<div class="practice-note"><span>' + (mode === 'bots' ? 'Serbest mod: günlük sonucun ve puanın etkilenmez.' : 'Arkadaşlarla Oyna: oda koduyla çevrimiçi veya aynı cihazda oynayabilirsin.') + '</span></div>' : '') +
      inner +
      '<div class="countdown">Yeni oyunlara kalan süre: <strong class="countdown-val">' + ctx.countdown() + '</strong></div>' +
      '</div>';
  }

  function cardHtml(c, i, playable, twoLeft) {
    var specialDisabled = twoLeft && (c.t === 'yon' || c.t === 'atlat');
    var cls = 'ak-card ' + (c.t === 'n' ? 'num n' + c.v : 'special sp-' + c.t + (specialDisabled ? ' sp-disabled' : ''));
    var face = c.t === 'n'
      ? '<span class="ak-corner">' + c.v + '</span><span class="ak-big">' + c.v + '</span><span class="ak-corner br">' + c.v + '</span>'
      : '<span class="ak-corner">' + CARD_ICON[c.t] + '</span><span class="ak-ico">' + CARD_ICON[c.t] + '</span><span class="ak-lbl">' + CARD_LABEL[c.t] + '</span>' +
        (specialDisabled ? '<span class="ak-card-tag">2 kişi: etkisiz</span>' : '') +
        '<span class="ak-corner br">' + CARD_ICON[c.t] + '</span>';
    return '<button type="button" class="' + cls + (playable ? '' : ' locked') + '" data-ak-card="' + i + '"' + (playable ? '' : ' disabled aria-disabled="true"') + ' aria-label="' + esc(cardName(c)) + ' kartı">' + face + '</button>';
  }
  function backHtml() { return '<div class="ak-card back" aria-hidden="true"><span>🥤</span></div>'; }

  function endModePickerHtml(selected, attrName) {
    attrName = attrName || 'data-ak-endmode';
    return '<div class="ak-endmodes" role="radiogroup" aria-label="Oyun Sonu Modu">' +
      '<button type="button" role="radio" aria-checked="' + (selected === 'sudden_death') + '" ' + attrName + '="sudden_death" class="ak-em-opt' + (selected === 'sudden_death' ? ' active' : '') + '">' +
        '<strong>⚡ İlk Patlamada Biter</strong><span>Ani Ölüm — karakter geğirdiğinde oyun biter, o hamleyi yapan kaybeder.</span>' +
      '</button>' +
      '<button type="button" role="radio" aria-checked="' + (selected === 'elimination') + '" ' + attrName + '="elimination" class="ak-em-opt' + (selected === 'elimination' ? ' active' : '') + '">' +
        '<strong>🏆 Son Kişi Kalana Kadar</strong><span>Eleme Modu — geğirten elenir, sayaç gizlice sıfırlanır ve tek kazanan kalana dek sürer.</span>' +
      '</button>' +
    '</div>';
  }

  function characterStageHtml(opts) {
    // opts: { dir, round, presses, phase, pending, players, canTap, tapActorName, endMode }
    var st = (opts.phase === 'paused' || (opts.phase === 'over' && opts.hasBurped)) ? 'burp' : charState;
    var prompt;
    if (opts.phase === 'over') prompt = '💨 Oyun bitti!';
    else if (opts.phase === 'paused') prompt = '💨 ' + esc(burpBubbleText) + ' Karakter geğirdi!';
    else if (opts.phase === 'press' && opts.pending) {
      prompt = opts.canTap
        ? 'Karaktere ' + opts.pending.total + ' kez dokunup soda içir! (Kalan: ' + opts.pending.left + ')'
        : esc(opts.tapActorName) + ' soda içiriyor… (Kalan: ' + opts.pending.left + ')';
    } else if (opts.phase === 'curtain') prompt = 'Sıra bekleniyor…';
    else prompt = 'Kartını oyna, sonra karaktere dokunup soda içir';

    var danger = opts.presses >= 10;
    return '<div class="ak-alarm' + (st === 'burp' ? ' boomed' : '') + '">' +
      '<div class="ak-alarm-top"><span class="ak-dir">' + dirText(opts.dir) + '</span><span class="ak-round">' + opts.round + '. tur</span></div>' +
      '<div class="ak-count' + (danger ? ' hot' : '') + '"><span class="k">Bu tur içilen soda</span><span class="v" id="ak-count">' + opts.presses + '</span></div>' +
      '<button type="button" id="ak-char" class="ak-char st-' + st + (opts.canTap ? ' ready' : '') + '" ' + (opts.canTap ? '' : 'disabled') + ' aria-label="Karaktere soda içir">' +
        '<span class="ak-char-art" id="ak-char-art">' + characterArtHtml(st) + '</span>' +
        (opts.canTap ? '<span class="ak-tap-pill">🥤 Soda İçir (' + opts.pending.left + ')</span>' : '') +
      '</button>' +
      '<div class="ak-prompt' + (opts.canTap ? ' go' : '') + '" aria-live="polite">' + prompt + '</div>' +
      '</div>';
  }

  function playersHtml(players, turn, phase, finished, isOnline) {
    var showTurn = phase !== 'over';
    return '<div class="ak-players" style="--n:' + players.length + '">' + players.map(function (p, i) {
      var cls = 'ak-player' + (i === turn && showTurn && phase !== 'paused' ? ' turn' : '') + (p.alive ? '' : ' out') + (p.isMe ? ' me' : '');
      var cnt = isOnline ? p.cardCount : p.hand.length;
      var st = !p.alive ? (p.place ? 'Elendi · ' + p.place + '.' : 'Kaybetti') : (finished && p.place === 1 ? '🏆 Kazandı' : (i === turn && showTurn && phase !== 'paused' ? 'Sıra onda' : cnt + ' kart'));
      return '<div class="' + cls + '"><div class="ak-av">' + p.avatar + '</div><div class="ak-pn">' + esc(p.name) + (p.isMe ? ' (Sen)' : '') + '</div><div class="ak-ps">' + st + '</div></div>';
    }).join('') + '</div>';
  }

  function discardHtml(lastCard, lastByName) {
    var c = lastCard;
    if (!c) return '<div class="ak-discard"><div class="ak-card mini empty"></div><div class="ak-disc-t">Ortadaki kart</div></div>';
    var cls = 'ak-card mini ' + (c.t === 'n' ? 'num n' + c.v : 'special sp-' + c.t);
    var face = c.t === 'n' ? '<span class="ak-big">' + c.v + '</span>' : '<span class="ak-ico">' + CARD_ICON[c.t] + '</span><span class="ak-lbl">' + CARD_LABEL[c.t] + '</span>';
    return '<div class="ak-discard"><div class="' + cls + '">' + face + '</div><div class="ak-disc-t">' + esc(lastByName) + ' oynadı</div></div>';
  }

  function handHtml() {
    var hi = humanIdx();
    var owner, visible, playable = false, title;
    if (M.mode === 'friends') {
      owner = M.turn;
      visible = M.phase !== 'curtain';
      playable = M.phase === 'play';
      title = esc(pname(owner)) + ' · kartların';
    } else {
      owner = hi;
      visible = true;
      playable = M.phase === 'play' && M.turn === hi && M.players[hi].alive;
      title = 'Kartların';
    }
    var p = M.players[owner];
    var twoLeft = aliveCount() === 2;
    var cards;
    if (!p.alive && M.mode !== 'friends') cards = '<div class="ak-note">Elendin 😢 Kalan oyuncuları izleyebilirsin.</div>';
    else if (M.phase === 'over') cards = '<div class="ak-hand">' + p.hand.map(function (c, i) { return cardHtml(c, i, false, twoLeft); }).join('') + '</div>';
    else if (!visible) cards = '<div class="ak-hand">' + p.hand.map(backHtml).join('') + '</div>';
    else cards = '<div class="ak-hand">' + p.hand.map(function (c, i) { return cardHtml(c, i, playable, twoLeft); }).join('') + '</div>';
    var hint = '';
    if (playable) hint = 'Bir kart seç: sayı kartıysa karaktere değeri kadar dokunup soda içirirsin.';
    else if (M.phase === 'press' && M.pending && !M.players[M.pending.player].bot) hint = 'Karaktere ' + M.pending.left + ' kez daha dokunup soda içir!';
    else if (M.phase === 'play' && M.players[M.turn].bot) hint = esc(pname(M.turn)) + ' düşünüyor…';
    return '<div class="ak-handbox"><div class="ak-hand-title"><span>' + (M.mode === 'friends' ? title : 'Kartların') + '</span>' + discardHtml(M.lastCard, M.lastBy != null ? pname(M.lastBy) : '') + '</div>' + cards + '<div class="ak-hint">' + hint + '</div></div>';
  }

  function curtainHtml() {
    var p = M.players[M.curtainFor];
    return '<div class="ak-curtain"><div class="ak-curtain-in"><div class="ak-curtain-ico">🙈</div>' +
      '<h2>Sıra <span>' + esc(p.name) + '</span>\u2019de</h2>' +
      '<p>Diğer oyuncular ekrana bakmasın. Hazır olduğunda kartlarını göster.</p>' +
      '<button type="button" class="btn btn-primary" id="ak-reveal">🃏 Kartlarımı Göster</button></div></div>';
  }

  function pausedHtml(eliminatedName, remainingCount, btnId) {
    return '<div class="ak-banner boom"><div class="ak-banner-ico">💨</div><div><strong>' + esc(eliminatedName) + ' elendi!</strong> Karakteri geğirtti!' +
      '<div class="ak-banner-sub">Sayaç arka planda sıfırlandı — kalan oyuncu: ' + remainingCount + '</div></div>' +
      '<button type="button" class="btn btn-primary" id="' + btnId + '">Yeni Tura Devam Et →</button></div>';
  }

  function logHtml(logs) {
    var items = (logs || []).slice(-6).reverse();
    return '<details class="ak-log" open><summary>📜 Oyun günlüğü</summary><ol>' + items.map(function (l) { return '<li class="' + (l.c || '') + '">' + esc(l.m) + '</li>'; }).join('') + '</ol></details>';
  }

  function resultHtml() {
    var order = M.players.map(function (p, i) { return { p: p, i: i }; }).sort(function (a, b) { return (a.p.place || 9) - (b.p.place || 9); });
    var h = '<div class="result ak-result" id="ak-result">';
    if (M.endMode === 'sudden_death') {
      var loser = M.players[M.loser];
      h += '<h2>💥 ' + esc(loser ? loser.name : '') + ' karakteri geğirtti!</h2>' +
        '<p>Ani Ölüm modu: ' + esc(loser ? loser.name : '') + ' kaybetti, diğer oyuncular kazandı.</p>';
    } else if (M.mode === 'friends') {
      var champ = M.players[M.champion];
      h += '<h2>🏆 ' + esc(champ ? champ.name : '') + ' kazandı!</h2><p>Karakteri geğirtmeyen son oyuncu şampiyon oldu.</p>';
    } else {
      var pl = M.place || 4;
      var titles = { 1: '🏆 Şampiyon sensin!', 2: '🥈 İkinci oldun!', 3: '🥉 Üçüncü oldun!', 4: 'İlk elenen sen oldun' };
      h += '<h2>' + (titles[pl] || pl + '. oldun') + '</h2><div class="big">' + pl + '. sıra</div>';
      if (M.mode !== 'daily') h += '<p>Serbest oyun: puan kazandırmaz.</p>';
    }
    h += '<ol class="ak-ranking">' + order.map(function (o) {
      var badge = M.endMode === 'sudden_death' ? (o.i === M.loser ? '💨 Kaybetti' : '🏆 Kazandı') : (o.p.place === 1 ? '🏆' : o.p.place + '.');
      return '<li><span>' + badge + '</span> ' + o.p.avatar + ' ' + esc(o.p.name) + '</li>';
    }).join('') + '</ol>';
    var share = shareText();
    if (M.mode === 'daily') h += '<div class="share-preview">' + esc(share) + '</div>';
    h += '<div class="btn-row" style="margin-top:12px">';
    if (M.mode === 'daily') h += '<button type="button" class="btn btn-primary" data-share data-share-text="' + esc(share) + '">📤 Sonucu Paylaş</button><button type="button" class="btn btn-ghost" data-ak-go="bots">🎲 Botlarla Serbest Oyna</button>';
    else h += '<button type="button" class="btn btn-primary" data-ak-again>🔁 Tekrar Oyna</button><button type="button" class="btn btn-ghost" data-ak-setup>⚙️ Ayarları Değiştir</button>';
    h += '<a class="btn btn-ghost" href="#/">Ana Sayfa</a></div></div>';
    return h;
  }
  function shareText() {
    var medal = { 1: '🏆', 2: '🥈', 3: '🥉', 4: '💨' };
    var pl = M.place || 4;
    return '🥤 Alarm Kartı ' + (M.mode === 'daily' ? 'Günün Maçı #' + ctx.puzzleNo(M.date) : '(Serbest)') + '\n' +
      (medal[pl] || '💨') + ' ' + pl + '. sıra · ' + M.players.length + ' oyuncu\n' + SITE;
  }

  /* ---------- Çevrimiçi Oda Görünümleri ---------- */
  function onlineSetupHtml() {
    return '<div class="ak-setup ak-online-setup">' +
      '<div class="ak-subtabs" role="tablist">' +
        '<button type="button" role="tab" data-ak-fsub="online" class="active">🌐 Çevrimiçi Oda</button>' +
        '<button type="button" role="tab" data-ak-fsub="local">📱 Aynı Cihazda</button>' +
      '</div>' +
      (ui.onlineError ? '<div class="ak-err" role="alert">' + esc(ui.onlineError) + '</div>' : '') +
      '<div class="ak-room-grid">' +
        '<div class="ak-room-card">' +
          '<h3>🚀 Yeni Oda Kur</h3>' +
          '<p class="muted small">Benzersiz oda kodu oluştur, arkadaşlarınla paylaş ve birlikte oyna (2–6 kişi).</p>' +
          '<label class="ak-field"><span>Adın</span><input type="text" id="ak-create-name" maxlength="16" placeholder="Örn: Özgür" value="' + esc(ui.onlineName) + '" autocomplete="off"></label>' +
          '<div class="ak-field-lbl">Oyun Sonu Modu</div>' +
          endModePickerHtml(ui.endMode, 'data-ak-endmode') +
          '<div class="btn-row"><button type="button" class="btn btn-primary" id="ak-create-room"' + (ui.onlineBusy ? ' disabled' : '') + '>' + (ui.onlineBusy ? 'Oda kuruluyor…' : '🚀 Oda Kur') + '</button></div>' +
        '</div>' +
        '<div class="ak-room-card">' +
          '<h3>🚪 Odaya Katıl</h3>' +
          '<p class="muted small">Arkadaşının paylaştığı 6 haneli oda kodunu gir.</p>' +
          '<label class="ak-field"><span>Oda Kodu</span><input type="text" id="ak-join-code" maxlength="8" placeholder="Örn: K7M4P9" value="' + esc(ui.joinCode) + '" autocomplete="off" style="text-transform:uppercase;letter-spacing:.12em;font-weight:900"></label>' +
          '<label class="ak-field"><span>Adın</span><input type="text" id="ak-join-name" maxlength="16" placeholder="Örn: Deniz" value="' + esc(ui.onlineName) + '" autocomplete="off"></label>' +
          '<div class="btn-row"><button type="button" class="btn btn-primary" id="ak-join-room"' + (ui.onlineBusy ? ' disabled' : '') + '>' + (ui.onlineBusy ? 'Katılınıyor…' : '🚪 Odaya Katıl') + '</button></div>' +
        '</div>' +
      '</div>' +
      '</div>';
  }

  function onlineLobbyHtml(room) {
    var isHost = room.hostId === online.playerId;
    var inviteUrl = SITE + '/#/alarm-karti?room=' + encodeURIComponent(room.code);
    return '<div class="ak-setup ak-lobby">' +
      '<div class="ak-lobby-head">' +
        '<div><div class="muted small">Oda Kodu</div><div class="ak-code-badge">' + esc(room.code) + '</div></div>' +
        '<div class="ak-lobby-copy">' +
          '<button type="button" class="btn btn-ghost btn-sm" id="ak-copy-code">' + (online.copied === 'code' ? '✅ Kopyalandı' : '📋 Kodu Kopyala') + '</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" id="ak-copy-link" data-url="' + esc(inviteUrl) + '">' + (online.copied === 'link' ? '✅ Link Kopyalandı' : '🔗 Davet Linki') + '</button>' +
        '</div>' +
      '</div>' +
      (ui.onlineError ? '<div class="ak-err" role="alert">' + esc(ui.onlineError) + '</div>' : '') +
      '<div class="ak-field-lbl">Odadaki Oyuncular (' + room.players.length + '/' + (room.maxPlayers || 6) + ')</div>' +
      '<ul class="ak-lobby-players">' + room.players.map(function (p) {
        return '<li><span class="av">' + p.avatar + '</span><strong>' + esc(p.name) + '</strong>' +
          (p.isHost ? '<span class="ak-pill">👑 Kurucu</span>' : '') +
          (p.isMe ? '<span class="ak-pill me">Sen</span>' : '') + '</li>';
      }).join('') + '</ul>' +
      '<div class="ak-field-lbl">Oyun Sonu Modu</div>' +
      (isHost
        ? endModePickerHtml(room.endMode, 'data-ak-room-endmode')
        : '<div class="ak-mode-readonly">' + endModeLabel(room.endMode) + ' <span class="muted small">(Oda kurucusu belirler)</span></div>') +
      '<div class="btn-row" style="margin-top:14px">' +
        (isHost
          ? '<button type="button" class="btn btn-primary" id="ak-room-start"' + (room.players.length < 2 || online.busy ? ' disabled' : '') + '>' + (room.players.length < 2 ? 'En az 2 oyuncu bekleniyor…' : '▶ Oyunu Başlat') + '</button>'
          : '<div class="muted small">⏳ Oda kurucusu oyunu başlattığında maç otomatik açılacak…</div>') +
        '<button type="button" class="btn btn-ghost" id="ak-room-leave">Odadan Ayrıl</button>' +
      '</div>' +
      '</div>';
  }

  function onlineGameHtml(room) {
    var meIdx = -1;
    for (var i = 0; i < room.players.length; i++) if (room.players[i].isMe) { meIdx = i; break; }
    var me = meIdx >= 0 ? room.players[meIdx] : null;
    var isHost = room.hostId === online.playerId;
    var aliveCnt = room.players.filter(function (p) { return p.alive; }).length;
    var twoLeft = aliveCnt === 2;
    var canPlay = room.phase === 'play' && room.turn === meIdx && me && me.alive && !online.busy;
    var canTap = room.phase === 'press' && room.pending && room.pending.player === meIdx && !online.busy;
    var tapActorName = room.pending && room.players[room.pending.player] ? room.players[room.pending.player].name : '';

    var inner = '<div class="ak-room-bar"><span>🌐 Oda: <strong>' + esc(room.code) + '</strong></span><span>' + endModeLabel(room.endMode) + '</span><button type="button" class="btn btn-ghost btn-sm" id="ak-room-leave">Odadan Ayrıl</button></div>';
    if (ui.onlineError) inner += '<div class="ak-err" role="alert">' + esc(ui.onlineError) + '</div>';
    inner += playersHtml(room.players, room.turn, room.phase, room.finished, true);
    if (room.phase === 'paused' && room.pausedBy != null && room.players[room.pausedBy]) {
      inner += pausedHtml(room.players[room.pausedBy].name, aliveCnt, 'ak-room-next');
    }
    var stageHtml = characterStageHtml({
      dir: room.dir, round: room.round, presses: room.presses, phase: room.phase,
      pending: room.pending, players: room.players, canTap: canTap, tapActorName: tapActorName,
      endMode: room.endMode, hasBurped: room.eliminated && room.eliminated.length > 0
    });
    var handCards;
    if (!me) handCards = '<div class="ak-note">İzleyici modundasın.</div>';
    else if (!me.alive && room.phase !== 'over') handCards = '<div class="ak-note">Elendin 😢 Kalan oyuncuları canlı izliyorsun.</div>';
    else handCards = '<div class="ak-hand">' + (me.hand || []).map(function (c, idx) { return cardHtml(c, idx, canPlay, twoLeft); }).join('') + '</div>';

    var hint = '';
    if (canPlay) hint = 'Sıra sende! Bir kart seç.';
    else if (canTap) hint = 'Karaktere ' + room.pending.left + ' kez daha dokunup soda içir!';
    else if (room.phase === 'play' && room.players[room.turn]) hint = esc(room.players[room.turn].name) + ' kart seçiyor…';
    else if (room.phase === 'press' && tapActorName) hint = esc(tapActorName) + ' soda içiriyor…';

    var handBox = '<div class="ak-handbox"><div class="ak-hand-title"><span>Kartların</span>' +
      discardHtml(room.lastCard, room.lastBy != null && room.players[room.lastBy] ? room.players[room.lastBy].name : '') +
      '</div>' + handCards + '<div class="ak-hint">' + hint + '</div></div>';

    inner += '<div class="ak-stage">' + stageHtml + handBox + '</div>';
    inner += logHtml(room.log);

    if (room.finished) {
      var order = room.players.map(function (p, idx) { return { p: p, i: idx }; }).sort(function (a, b) { return (a.p.place || 9) - (b.p.place || 9); });
      var rh = '<div class="result ak-result" id="ak-result">';
      if (room.endMode === 'sudden_death') {
        var loser = room.players[room.loser];
        rh += '<h2>💥 ' + esc(loser ? loser.name : '') + ' karakteri geğirtti!</h2><p>Ani Ölüm modu: ' + esc(loser ? loser.name : '') + ' kaybetti, diğer oyuncular kazandı.</p>';
      } else {
        var champ = room.players[room.champion];
        rh += '<h2>🏆 ' + esc(champ ? champ.name : '') + ' kazandı!</h2><p>Karakteri geğirtmeyen son oyuncu şampiyon oldu.</p>';
      }
      rh += '<ol class="ak-ranking">' + order.map(function (o) {
        var badge = room.endMode === 'sudden_death' ? (o.i === room.loser ? '💨 Kaybetti' : '🏆 Kazandı') : (o.p.place === 1 ? '🏆' : o.p.place + '.');
        return '<li><span>' + badge + '</span> ' + o.p.avatar + ' ' + esc(o.p.name) + '</li>';
      }).join('') + '</ol>';
      rh += '<div class="btn-row" style="margin-top:12px">';
      if (isHost) rh += '<button type="button" class="btn btn-primary" id="ak-room-rematch">🔁 Aynı Odayla Tekrar Oyna</button>';
      else rh += '<span class="muted small">Oda kurucusu yeni maç başlatabilir.</span>';
      rh += '<button type="button" class="btn btn-ghost" id="ak-room-leave-end">Odadan Ayrıl</button></div></div>';
      inner += rh;
    }
    return inner;
  }

  function setupHtml(mode) {
    if (mode === 'friends' && ui.friendsSub === 'online') {
      if (online.room) return online.room.status === 'lobby' ? onlineLobbyHtml(online.room) : onlineGameHtml(online.room);
      return onlineSetupHtml();
    }
    var count = ui.count || 4;
    var h = '<div class="ak-setup">';
    if (mode === 'friends') {
      h += '<div class="ak-subtabs" role="tablist">' +
        '<button type="button" role="tab" data-ak-fsub="online">🌐 Çevrimiçi Oda</button>' +
        '<button type="button" role="tab" data-ak-fsub="local" class="active">📱 Aynı Cihazda</button>' +
      '</div>';
    }
    h += '<h2>' + (mode === 'bots' ? '🤖 Botlarla Serbest Oyna' : '📱 Aynı Cihazda Arkadaşlarla Oyna') + '</h2>' +
      '<p>' + (mode === 'bots' ? 'Kaç kişi oynasın? Sen + botlar.' : 'Kaç kişi oynayacaksınız? Cihazı sırayla birbirinize verin.') + '</p>' +
      '<div class="ak-counts" role="radiogroup" aria-label="Oyuncu sayısı">' + [2, 3, 4, 5, 6].map(function (n) { return '<button type="button" role="radio" aria-checked="' + (n === count) + '" data-ak-count="' + n + '" class="' + (n === count ? 'active' : '') + '">' + n + '<small>kişi</small></button>'; }).join('') + '</div>' +
      '<div class="ak-field-lbl">Oyun Sonu Modu</div>' +
      endModePickerHtml(ui.endMode, 'data-ak-endmode');
    if (mode === 'friends') {
      h += '<div class="ak-names">';
      for (var i = 0; i < count; i++) h += '<label><span>' + HUMAN_AVATAR[i] + '</span><input type="text" maxlength="16" data-ak-name="' + i + '" placeholder="Oyuncu ' + (i + 1) + '" value="' + esc(ui.names && ui.names[i] || '') + '" autocomplete="off"></label>';
      h += '</div>';
    } else {
      h += '<p class="muted small">Rakiplerin: ' + BOT_NAMES.slice(0, count - 1).map(function (b, i) { return BOT_AVATAR[i] + ' ' + b; }).join(', ') + '</p>';
    }
    h += '<div class="btn-row"><button type="button" class="btn btn-primary" id="ak-start">▶ Oyunu Başlat</button></div>' +
      '<ul class="ak-setup-rules">' +
        '<li>Herkese 4 kart dağıtılır; oynanan kartın yerine yenisi çekilir.</li>' +
        '<li>Sayı kartı oynayan, karaktere kartın değeri kadar dokunup soda içirir.</li>' +
        '<li>Gizli sınıra ulaşıldığında karakter geğirir!</li>' +
        '<li>✋ Pas · 🔄 Yön Değiştir · ⏭️ Atlat (2 kişi kaldığında Yön Değiştir ve Atlat özel etkisi devre dışı kalır).</li>' +
      '</ul></div>';
    return h;
  }

  function render() {
    var app = document.getElementById('app');
    if (!app) return;
    if (ui.setup) { app.innerHTML = shell(setupHtml(ui.setup)); bind(); return; }
    if (!M) { app.innerHTML = shell('<p>Yükleniyor…</p>'); bind(); return; }
    var inner = playersHtml(M.players, M.turn, M.phase, M.finished, false);
    if (M.phase === 'paused') inner += pausedHtml(pname(M.pausedBy), aliveCount(), 'ak-continue');
    var press = M.phase === 'press' && M.pending;
    var tapActor = press ? M.players[M.pending.player] : null;
    var canTap = !!(press && tapActor && !tapActor.bot);
    inner += '<div class="ak-stage">' +
      characterStageHtml({
        dir: M.dir, round: M.round, presses: M.presses, phase: M.phase,
        pending: M.pending, players: M.players, canTap: canTap,
        tapActorName: tapActor ? tapActor.name : '', endMode: M.endMode,
        hasBurped: M.eliminated && M.eliminated.length > 0
      }) +
      handHtml() + '</div>';
    if (M.phase === 'curtain') inner += curtainHtml();
    inner += logHtml(M.log);
    if (M.finished) inner += resultHtml();
    app.innerHTML = shell(inner);
    bind();
    if (M.finished) setTimeout(function () { var r = document.getElementById('ak-result'); if (r && alarmScrolled !== M) { alarmScrolled = M; r.scrollIntoView({ behavior: 'smooth', block: 'center' }); } }, 900);
  }

  function bind() {
    var s = document.getElementById('ak-sound');
    if (s) s.addEventListener('click', function () { lsSet('alarm:sound', !soundOn()); if (soundOn()) sndSodaOpen(); render(); });
    document.querySelectorAll('[data-ak-help]').forEach(function (b) { b.addEventListener('click', function () { ctx.help('alarm'); }); });
    document.querySelectorAll('[data-ak-mode]').forEach(function (b) {
      b.addEventListener('click', function () { switchMode(b.getAttribute('data-ak-mode')); });
    });
    document.querySelectorAll('[data-ak-fsub]').forEach(function (b) {
      b.addEventListener('click', function () {
        ui.friendsSub = b.getAttribute('data-ak-fsub');
        ui.onlineError = '';
        render();
      });
    });
    document.querySelectorAll('[data-ak-count]').forEach(function (b) {
      b.addEventListener('click', function () { readNames(); ui.count = Number(b.getAttribute('data-ak-count')); render(); });
    });
    document.querySelectorAll('[data-ak-endmode]').forEach(function (b) {
      b.addEventListener('click', function () { readNames(); readOnlineInputs(); ui.endMode = b.getAttribute('data-ak-endmode'); render(); });
    });
    document.querySelectorAll('[data-ak-room-endmode]').forEach(function (b) {
      b.addEventListener('click', function () { updateOnlineSettings(b.getAttribute('data-ak-room-endmode')); });
    });

    // Yerel başlatma
    var st = document.getElementById('ak-start');
    if (st) st.addEventListener('click', function () {
      readNames();
      var mode = ui.setup; ui.setup = null;
      token++;
      newMatch(mode, ctx.today(), ui.count || 4, ui.names, null, ui.endMode);
      render(); scheduleBot(token);
    });

    // Çevrimiçi oda aksiyonları
    var cr = document.getElementById('ak-create-room');
    if (cr) cr.addEventListener('click', function () { readOnlineInputs(); createOnlineRoom(); });
    var jr = document.getElementById('ak-join-room');
    if (jr) jr.addEventListener('click', function () { readOnlineInputs(); joinOnlineRoom(); });
    var cn = document.getElementById('ak-create-name');
    if (cn) cn.addEventListener('input', function () { ui.onlineName = cn.value; });
    var jn = document.getElementById('ak-join-name');
    if (jn) jn.addEventListener('input', function () { ui.onlineName = jn.value; });
    var jc = document.getElementById('ak-join-code');
    if (jc) jc.addEventListener('input', function () { ui.joinCode = jc.value.toUpperCase(); });

    var cpCode = document.getElementById('ak-copy-code');
    if (cpCode && online.code) cpCode.addEventListener('click', function () {
      try { navigator.clipboard.writeText(online.code); } catch (e) {}
      online.copied = 'code'; render();
      setTimeout(function () { if (online.copied === 'code') { online.copied = ''; render(); } }, 1800);
    });
    var cpLink = document.getElementById('ak-copy-link');
    if (cpLink) cpLink.addEventListener('click', function () {
      var u = cpLink.getAttribute('data-url') || '';
      try { navigator.clipboard.writeText(u); } catch (e) {}
      online.copied = 'link'; render();
      setTimeout(function () { if (online.copied === 'link') { online.copied = ''; render(); } }, 1800);
    });

    var rStart = document.getElementById('ak-room-start');
    if (rStart) rStart.addEventListener('click', startOnlineRoom);
    var rLeave = document.getElementById('ak-room-leave');
    if (rLeave) rLeave.addEventListener('click', function () { leaveOnlineRoom(); render(); });
    var rLeaveEnd = document.getElementById('ak-room-leave-end');
    if (rLeaveEnd) rLeaveEnd.addEventListener('click', function () { leaveOnlineRoom(); render(); });
    var rNext = document.getElementById('ak-room-next');
    if (rNext) rNext.addEventListener('click', function () { onlineAction({ type: 'next_round' }); });
    var rRematch = document.getElementById('ak-room-rematch');
    if (rRematch) rRematch.addEventListener('click', function () { onlineAction({ type: 'rematch' }); });

    // Kart ve karakter etkileşimi (hem yerel hem çevrimiçi)
    var inOnlineMatch = !!(ui.setup === 'friends' && ui.friendsSub === 'online' && online.room && online.room.status !== 'lobby');
    document.querySelectorAll('[data-ak-card]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.disabled) return;
        var idx = Number(b.getAttribute('data-ak-card'));
        if (inOnlineMatch) onlineAction({ type: 'play', cardIndex: idx });
        else playCard(idx);
      });
    });
    var ch = document.getElementById('ak-char');
    if (ch) ch.addEventListener('click', function () {
      if (ch.disabled) return;
      if (inOnlineMatch) onlineAction({ type: 'sip' });
      else humanPress();
    });

    var rv = document.getElementById('ak-reveal');
    if (rv) rv.addEventListener('click', function () { if (M && M.phase === 'curtain') { M.phase = 'play'; M.curtainFor = null; persist(); render(); } });
    var ct = document.getElementById('ak-continue');
    if (ct) ct.addEventListener('click', continueAfterElimination);
    document.querySelectorAll('[data-ak-again]').forEach(function (b) {
      b.addEventListener('click', function () {
        var mode = M.mode, cnt = M.players.length, em = M.endMode;
        var names = M.players.map(function (p) { return p.name.indexOf('Oyuncu ') === 0 ? '' : p.name; });
        token++;
        newMatch(mode, ctx.today(), cnt, names, null, em);
        render(); scheduleBot(token);
      });
    });
    document.querySelectorAll('[data-ak-setup]').forEach(function (b) {
      b.addEventListener('click', function () { ui.setup = M.mode; ui.count = M.players.length; ui.endMode = M.endMode || 'elimination'; if (M.mode === 'friends') ui.friendsSub = 'local'; token++; render(); });
    });
    document.querySelectorAll('[data-ak-go]').forEach(function (b) {
      b.addEventListener('click', function () { switchMode(b.getAttribute('data-ak-go')); });
    });
    document.querySelectorAll('[data-share]').forEach(function (b) { b.addEventListener('click', function () { ctx.share(b.getAttribute('data-share-text') || ''); }); });
  }

  function readNames() {
    var ins = document.querySelectorAll('[data-ak-name]');
    if (!ins.length) return;
    ui.names = ui.names || [];
    ins.forEach(function (inp) { ui.names[Number(inp.getAttribute('data-ak-name'))] = inp.value; });
  }
  function readOnlineInputs() {
    var cn = document.getElementById('ak-create-name');
    var jn = document.getElementById('ak-join-name');
    var jc = document.getElementById('ak-join-code');
    if (cn && cn.value.trim()) ui.onlineName = cn.value;
    else if (jn && jn.value.trim()) ui.onlineName = jn.value;
    if (jc) ui.joinCode = jc.value.toUpperCase();
  }

  function switchMode(mode) {
    token++;
    setCharState('idle');
    ui.onlineError = '';
    if (mode === 'daily') {
      stopPolling();
      ui.setup = null;
      loadDaily();
    } else if (mode === 'friends') {
      ui.setup = 'friends';
      M = null;
      if (online.code && online.playerId) { ui.friendsSub = 'online'; startPolling(); pollRoom(); }
    } else {
      stopPolling();
      var saved = lsGet('alarm:free:' + mode, null);
      if (saved && saved.players && !saved.finished) { M = saved; ui.setup = null; }
      else { ui.setup = mode; if (saved && saved.players) ui.count = saved.players.length; M = null; }
    }
    render();
    scheduleBot(token);
  }
  function loadDaily() {
    var d = ctx.today();
    var rec = lsGet('d:alarm:' + d, null);
    if (rec && rec.match && rec.match.players && rec.v >= 2) {
      M = rec.match;
      if (rec.finished && !M.finished) M.finished = true;
    } else {
      newMatch('daily', d, 4, null, 'alarm:' + d + ':' + ctx.puzzleNo(d), 'elimination');
    }
  }

  function enter(hashQuery) {
    token++;
    setCharState('idle');
    ui.onlineError = '';
    var params = new URLSearchParams(hashQuery || '');
    var inviteRoom = (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (inviteRoom.length >= 4) {
      ui.setup = 'friends';
      ui.friendsSub = 'online';
      ui.joinCode = inviteRoom;
      M = null;
      render();
      return;
    }
    var savedOnline = ssGet('alarm:online', null);
    if (savedOnline && savedOnline.code && savedOnline.playerId) {
      online.code = savedOnline.code;
      online.playerId = savedOnline.playerId;
      ui.onlineName = savedOnline.name || '';
      ui.setup = 'friends';
      ui.friendsSub = 'online';
      M = null;
      render();
      startPolling();
      pollRoom();
      return;
    }
    ui.setup = null;
    loadDaily();
    render();
    scheduleBot(token);
  }
  function leave() {
    token++;
    stopPolling();
  }

  window.addEventListener('keydown', function (e) {
    if (!document.querySelector('.ak-game')) return;
    var modal = document.getElementById('modal');
    if (modal && modal.open) return;
    if (e.key === ' ' || e.code === 'Space') {
      var ch = document.getElementById('ak-char');
      if (ch && !ch.disabled) { e.preventDefault(); ch.click(); }
    }
  });

  loadAssetManifest();

  window.BBOV_ALARM = {
    init: function (c) { ctx = c; },
    enter: enter,
    leave: leave,
    render: render,
    points: function (place) { return POINTS[place] || 20; },
    _debug: function () { return M; },
    _online: function () { return online; },
    _setThreshold: function (n) { if (M) { M.threshold = n; } },
    _burpCount: BURP_VARIANTS.length,
    _pickBurpIndex: function (prev) { return pickBurpIndex(prev); },
    _assetPaths: ASSET_PATHS
  };
})();
