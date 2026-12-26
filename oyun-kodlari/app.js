(function () {
  'use strict';

  var DATA = window.OYUN_VERISI;
  var SITE = 'https://www.buradabiroyunvar.com';
  var GAMES = [
    { id: 'alarm', route: 'alarm-karti', name: 'Alarm Kartı', desc: '4 kartla oyna, karaktere soda içir; karakteri geğirten kaybeder! 2–6 kişi ve çevrimiçi oda.', color: '#e8412f', soft: '#ffe0d9' },
    { id: 'baglanti', route: 'baglanti-kur', name: 'Bağlantı Kur', desc: '16 kelimeyi ortak özelliklerine göre 4 gruba ayır.', color: '#d9a521', soft: '#fbefc9' },
    { id: 'sayi', route: 'sayi-avi', name: 'Sayı Avı', desc: '6 sayıyla hedef sayıya ulaş. Tam isabet mümkün!', color: '#3f7fd1', soft: '#ddeafb' },
    { id: 'besli', route: 'gunun-beslisi', name: "Günün 5'lisi", desc: 'Dil, kültür ve mantıktan 5 hızlı soru.', color: '#9b6bd1', soft: '#ece0f8' },
    { id: 'seker', route: 'seker-patlat', name: 'Şeker Patlat', desc: 'Aynı şekerleri eşleştir, özel şekerler ve kombolarla puan topla! 8×8 tahta.', color: '#ec4f9b', soft: '#fde0ee' }
  ];
  var DAILY_TOTAL = GAMES.length;
  var LEVEL_NAMES = ['Kolay', 'Orta', 'Zor', 'Çok Zor'];
  var LEVEL_EMOJI = ['🟨', '🟩', '🟦', '🟪'];

  /* ---------- Türkçe yardımcılar ---------- */
  function trUpper(s) { return String(s).toLocaleUpperCase('tr-TR'); }
  var TR_LETTER = /^[ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ]$/;
  function isTurkishWord5(w) {
    var chars = Array.from(w);
    return chars.length === 5 && chars.every(function (c) { return TR_LETTER.test(c); });
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  /* ---------- Türkiye saati ---------- */
  var IST_OFFSET = 3 * 3600 * 1000;
  function istanbulDate(now) {
    var d = new Date((now || Date.now()) + IST_OFFSET);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function daySerial(dateStr) {
    var p = dateStr.split('-').map(Number);
    return Math.floor(Date.UTC(p[0], p[1] - 1, p[2]) / 86400000);
  }
  function dayIndex(dateStr) { return daySerial(dateStr) - daySerial(DATA.epoch); }
  function puzzleNo(dateStr) { return dayIndex(dateStr) + 1; }
  function pickIndex(dateStr, len) { var i = dayIndex(dateStr) % len; return i < 0 ? i + len : i; }
  function msToMidnight() {
    var t = Date.now() + IST_OFFSET;
    var dayMs = 86400000;
    return dayMs - (t % dayMs);
  }
  function fmtCountdown() {
    var ms = msToMidnight();
    var s = Math.floor(ms / 1000);
    return pad(Math.floor(s / 3600)) + ':' + pad(Math.floor((s % 3600) / 60)) + ':' + pad(s % 60);
  }
  function turkishDate(dateStr) {
    var p = dateStr.split('-').map(Number);
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2], 12));
    try { return new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d) + ' ' + new Intl.DateTimeFormat('tr-TR', { weekday: 'long', timeZone: 'UTC' }).format(d); }
    catch (e) { return dateStr; }
  }

  /* ---------- Depolama ---------- */
  var store = {
    get: function (k, def) {
      try { var v = localStorage.getItem('bbov:' + k); return v == null ? def : JSON.parse(v); } catch (e) { return def; }
    },
    set: function (k, v) { try { localStorage.setItem('bbov:' + k, JSON.stringify(v)); } catch (e) {} }
  };

  function dailyKey(game, dateStr) { return 'd:' + game + ':' + dateStr; }
  function loadDaily(game, dateStr) { return store.get(dailyKey(game, dateStr), null); }
  function saveDaily(game, dateStr, state) { store.set(dailyKey(game, dateStr), state); }

  /* ---------- Deterministik karıştırma ---------- */
  function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function shuffled(arr, seed) {
    var r = typeof seed === 'number' ? mulberry32(seed) : Math.random;
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  /* ---------- Genel durum ---------- */
  var today = istanbulDate();
  var app = document.getElementById('app');
  var session = null; // aktif oyun oturumu

  /* ---------- Paylaşım ---------- */
  var toastTimer;
  function toast(msg) {
    var t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2400);
  }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }
  function shareText(text) {
    if (navigator.share) {
      navigator.share({ text: text }).then(function () {}, function (err) {
        if (err && err.name === 'AbortError') return;
        copyFallback(text);
      });
      return;
    }
    copyFallback(text);
  }
  function copyFallback(text) {
    if (fallbackCopy(text)) { toast('Sonuç panoya kopyalandı ✓'); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('Sonuç panoya kopyalandı ✓'); }, function () {
        manualCopy(text);
      });
    } else {
      manualCopy(text);
    }
  }
  function manualCopy(text) {
    try { window.prompt('Sonucu kopyalamak için metni seçip kopyalayın:', text); } catch (e) { toast('Kopyalanamadı, lütfen elle kopyalayın.'); }
  }

  /* ---------- Modal ---------- */
  var modal = document.getElementById('modal');
  function openModal(title, html) {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = html;
    if (typeof modal.showModal === 'function') modal.showModal(); else modal.setAttribute('open', '');
  }
  function closeModal() { if (typeof modal.close === 'function') modal.close(); else modal.removeAttribute('open'); }
  document.getElementById('modal-close').addEventListener('click', closeModal);
  modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });

  /* ---------- Tema ---------- */
  function currentTheme() { return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('bbov:theme', t); } catch (e) {}
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#17130f' : '#fff8ee');
    var b = document.getElementById('btn-theme');
    b.setAttribute('aria-label', t === 'dark' ? 'Açık temaya geç' : 'Koyu temaya geç');
  }
  document.getElementById('btn-theme').addEventListener('click', function () { applyTheme(currentTheme() === 'dark' ? 'light' : 'dark'); });
  applyTheme(currentTheme());

  /* ---------- Oyun durumu özetleri ---------- */
  function gameStatus(game, dateStr) {
    var s = loadDaily(game, dateStr);
    if (!s) return 'new';
    return s.finished ? 'done' : 'progress';
  }
  function statusBadge(st) {
    if (st === 'done') return '<span class="badge badge-done">Çözüldü ✓</span>';
    if (st === 'progress') return '<span class="badge badge-progress">Devam Ediyor</span>';
    return '<span class="badge badge-new">Oyna</span>';
  }
  function completedCount(dateStr) {
    return GAMES.filter(function (g) { return gameStatus(g.id, dateStr) === 'done'; }).length;
  }
  function overallStreak() {
    var d = today;
    if (completedCount(d) < DAILY_TOTAL) d = shiftDate(d, -1);
    var n = 0;
    while (completedCount(d) === DAILY_TOTAL) { n++; d = shiftDate(d, -1); if (n > 3650) break; }
    return n;
  }
  function shiftDate(dateStr, days) {
    var s = daySerial(dateStr) + days;
    var d = new Date(s * 86400000);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }

  /* ---------- İstatistikler ---------- */
  function kelimeStats() {
    var played = 0, wins = 0, dist = [0, 0, 0, 0, 0, 0], days = [];
    eachStoredDaily('kelime', function (date, s) {
      if (!s.finished) return;
      played++; days.push(date);
      if (s.won) { wins++; dist[s.guesses.length - 1]++; }
    });
    var streak = consecutiveStreak(days.filter(function (d) {
      var s = loadDaily('kelime', d); return s && s.won;
    }));
    return { played: played, wins: wins, dist: dist, streak: streak.cur, max: streak.max };
  }
  function consecutiveStreak(dates) {
    var set = {}; dates.forEach(function (d) { set[d] = true; });
    var sorted = dates.slice().sort();
    var max = 0, run = 0, prev = null;
    sorted.forEach(function (d) {
      run = prev && shiftDate(prev, 1) === d ? run + 1 : 1;
      if (run > max) max = run;
      prev = d;
    });
    var cur = 0, d = today;
    if (!set[d]) d = shiftDate(d, -1);
    while (set[d]) { cur++; d = shiftDate(d, -1); }
    return { cur: cur, max: max };
  }
  function eachStoredDaily(game, fn) {
    try {
      var prefix = 'bbov:d:' + game + ':';
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf(prefix) === 0) {
          var date = k.slice(prefix.length);
          var s = store.get('d:' + game + ':' + date, null);
          if (s) fn(date, s);
        }
      }
    } catch (e) {}
  }
  function statsHtml(tab) {
    var tabs = [['genel', 'Genel']].concat(GAMES.map(function (g) { return [g.id, g.name]; }));
    var h = '<div class="stat-tabs">' + tabs.map(function (t) { return '<button type="button" data-stat-tab="' + t[0] + '" class="' + (t[0] === tab ? 'active' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>';
    function grid(items) { return '<div class="stat-grid">' + items.map(function (it) { return '<div><div class="v">' + it[1] + '</div><div class="k">' + it[0] + '</div></div>'; }).join('') + '</div>'; }
    if (tab === 'genel') {
      var totalDone = 0, fullDays = [];
      var dates = {};
      GAMES.forEach(function (g) { eachStoredDaily(g.id, function (d, s) { dates[d] = true; if (s.finished) totalDone++; }); });
      Object.keys(dates).forEach(function (d) { if (completedCount(d) === DAILY_TOTAL) fullDays.push(d); });
      var st = consecutiveStreak(fullDays);
      h += grid([['Tamamlanan oyun', totalDone], ['Tam gün (' + DAILY_TOTAL + '/' + DAILY_TOTAL + ')', fullDays.length], ['Günlük seri', st.cur], ['En uzun seri', st.max]]);
      h += '<p>Seri, bir günde ' + DAILY_TOTAL + ' oyunun hepsini tamamladığın ardışık günleri sayar. Serbest oyunlar istatistiklere dahil edilmez.</p>';
    } else if (tab === 'alarm') {
      var ap = 0, aw = 0, atop = 0, asum = 0, adist = [0, 0, 0, 0], awinDays = [];
      eachStoredDaily('alarm', function (d, s) { if (!s.finished) return; ap++; var pl = s.place || 4; adist[pl - 1]++; asum += pl; if (pl === 1) { aw++; awinDays.push(d); } if (pl <= 2) atop++; });
      var ast = consecutiveStreak(awinDays);
      h += grid([['Oynanan maç', ap], ['Şampiyonluk', aw], ['İlk 2', atop], ['Ort. sıra', ap ? (asum / ap).toFixed(1).replace('.', ',') : '–']]);
      var amx = Math.max.apply(null, adist.concat([1]));
      h += '<h3>Sıralama dağılımı</h3><div class="dist">' + adist.map(function (v, i) { return '<div class="dist-row"><span>' + (i + 1) + '.</span><div class="dist-bar" style="width:' + Math.max(8, Math.round(100 * v / amx)) + '%">' + v + '</div></div>'; }).join('') + '</div>';
      h += '<p>Günün Maçı (3 bota karşı) sonuçları sayılır. Şampiyonluk serisi: ' + ast.cur + ' · en uzun: ' + ast.max + '</p>';
    } else if (tab === 'baglanti') {
      var p = 0, won = 0, perfect = 0, mistakes = 0;
      eachStoredDaily('baglanti', function (d, s) { if (!s.finished) return; p++; if (s.solved.length === 4) { won++; mistakes += s.mistakes; if (s.mistakes === 0) perfect++; } });
      h += grid([['Oynanan', p], ['Tamamlanan', won], ['Hatasız', perfect], ['Ort. hata', won ? (mistakes / won).toFixed(1).replace('.', ',') : '–']]);
    } else if (tab === 'sayi') {
      var p2 = 0, exact = 0, close = 0;
      eachStoredDaily('sayi', function (d, s) { if (!s.finished) return; p2++; var diff = Math.abs(s.best - s.target); if (diff === 0) exact++; else if (diff <= 5) close++; });
      h += grid([['Oynanan', p2], ['Tam isabet', exact], ['Çok yakın', close], ['İsabet %', p2 ? Math.round(100 * exact / p2) : 0]]);
    } else if (tab === 'besli') {
      var p3 = 0, sum = 0, five = 0;
      eachStoredDaily('besli', function (d, s) { if (!s.finished) return; p3++; sum += s.score; if (s.score === 5) five++; });
      h += grid([['Oynanan', p3], ['Ort. puan', p3 ? (sum / p3).toFixed(1).replace('.', ',') : '–'], ['5/5', five], ['Toplam doğru', sum]]);
    } else if (tab === 'seker') {
      var sp = 0, ssum = 0, sbest = 0, s3 = 0, s2 = 0, sdist = [0, 0, 0, 0];
      eachStoredDaily('seker', function (d, s) { if (!s.finished) return; sp++; var sc = s.score || 0; var st = sc >= 3400 ? 3 : sc >= 2400 ? 2 : sc >= 1600 ? 1 : 0; sdist[st]++; ssum += sc; if (sc > sbest) sbest = sc; if (st === 3) s3++; if (st >= 2) s2++; });
      h += grid([['Oynanan', sp], ['Ort. puan', sp ? fmtNum(Math.round(ssum / sp)) : '–'], ['En iyi puan', sp ? fmtNum(sbest) : '–'], ['Hedef tamam (2★+)', s2]]);
      var smx = Math.max.apply(null, sdist.concat([1]));
      h += '<h3>Yıldız dağılımı</h3><div class="dist">' + sdist.map(function (v, i) { return '<div class="dist-row"><span>' + i + '★</span><div class="dist-bar" style="width:' + Math.max(8, Math.round(100 * v / smx)) + '%">' + v + '</div></div>'; }).join('') + '</div>';
      h += '<p>Günün Bölümü sonuçları sayılır. 3 yıldız alınan bölüm: ' + s3 + '</p>';
    }
    return h;
  }
  function showStats(tab) {
    openModal('İstatistikler', statsHtml(tab || 'genel'));
    bindStatTabs();
  }
  function bindStatTabs() {
    document.querySelectorAll('[data-stat-tab]').forEach(function (b) {
      b.addEventListener('click', function () {
        document.getElementById('modal-body').innerHTML = statsHtml(b.getAttribute('data-stat-tab'));
        bindStatTabs();
      });
    });
  }
  document.getElementById('btn-stats').addEventListener('click', function () { showStats('genel'); });

  /* ---------- Yardım ---------- */
  var HELP = {
    home: '<p>Her gün <strong>Türkiye saatiyle gece yarısı</strong> ' + DAILY_TOTAL + ' yeni oyun gelir. Tüm oyunları tamamlayıp günlük serini büyüt!</p>' +
      '<p><strong>Serbest Oyna</strong> ile günün bulmacası dışında ek turlar oynayabilirsin; bunlar günlük sonucunu değiştirmez.</p>',
    alarm: '<h3>🥤 Alarm Kartı</h3><ul><li>2–6 kişiyle oynanır; herkese 4 kart dağıtılır. Oynadığın kartın yerine desteden yeni bir kart çekersin.</li><li>Sayı kartı (1–5) oynarsan, ekrandaki <strong>çizgi karaktere</strong> kartın değeri kadar dokunup soda içirirsin.</li><li>Karakter arka planda belirlenen gizli bir sınıra ulaşınca <strong>geğirir</strong>!</li><li><strong>Oyun Sonu Modları:</strong> <em>İlk Patlamada Biter (Ani Ölüm)</em> modunda geğirten anında kaybeder; <em>Son Kişi Kalana Kadar (Eleme)</em> modunda geğirten elenir, sayaç gizlice sıfırlanır ve tek kazanan kalana kadar sürer.</li><li><strong>✋ Pas:</strong> soda içirmeden sırayı geçirirsin.</li><li><strong>🔄 Yön Değiştir</strong> ve <strong>⏭️ Atlat:</strong> 3+ kişide sırayla yön değiştirir / sonraki oyuncuyu atlar. Masada <strong>2 kişi</strong> kaldığında bu iki kartın özel etkisi devre dışı kalır ve sıra normal şekilde rakibe geçer.</li><li><strong>Arkadaşlarla Oyna:</strong> benzersiz oda kodu kurup arkadaşlarınla çevrimiçi veya aynı cihazda oynayabilirsin.</li></ul>',
    kelime: '<h3>Kelime Avı</h3><ul><li>5 harfli gizli Türkçe kelimeyi 6 denemede bul.</li><li><span class="legend"><span style="background:var(--correct);color:#fff">Yeşil</span></span> harf doğru yerde, <span class="legend"><span style="background:var(--present);color:#fff">Sarı</span></span> harf kelimede var ama yeri farklı, gri harf kelimede yok.</li><li>Kelimeleri ekran klavyesiyle ya da fiziksel klavyeyle yaz. Türkçe harfler (Ç, Ğ, İ, I, Ö, Ş, Ü) desteklenir.</li><li>Sözlük denetimini kapatarak listede olmayan 5 harfli kelimeleri de deneyebilirsin.</li></ul>',
    baglanti: '<h3>Bağlantı Kur</h3><ul><li>16 kelime arasında ortak bir özelliği olan 4 kelimelik gruplar var.</li><li>4 kelime seçip <strong>Gönder</strong>e bas. 4 hata hakkın var.</li><li>Gruplar zorluklarına göre renklenir: <span class="legend"><span style="background:var(--lvl0);color:var(--lvl0-ink)">Sarı · Kolay</span><span style="background:var(--lvl1);color:var(--lvl1-ink)">Yeşil · Orta</span><span style="background:var(--lvl2);color:var(--lvl2-ink)">Mavi · Zor</span><span style="background:var(--lvl3);color:var(--lvl3-ink)">Mor · Çok Zor</span></span></li><li>3 kelimen doğruysa "1 kelime uzaktasın!" uyarısı görürsün.</li></ul>',
    sayi: '<h3>Sayı Avı</h3><ul><li>Verilen 6 sayıyı kullanarak hedef sayıya ulaşmaya çalış.</li><li>Bir sayıya, bir işleme (+ − × ÷) ve ikinci sayıya dokun. Sonuç yeni bir sayı olarak eklenir.</li><li>Ara sonuçlar yalnızca pozitif tam sayı olabilir.</li><li>Her sayıyı en fazla bir kez kullanabilirsin; tüm sayıları kullanmak zorunda değilsin.</li><li>Bitirdiğinde ya da pes ettiğinde örnek bir çözüm gösterilir.</li></ul>',
    seker: '<h3>🍬 Şeker Patlat</h3><ul><li>8×8 tahtada aynı türden 3 veya daha fazla şekeri yan yana getirerek patlat.</li><li>Bir şekeri komşusuna doğru <strong>kaydır</strong> ya da önce bir şekere, sonra komşusuna <strong>dokun</strong>. Eşleşme oluşmazsa hamle geri alınır ve hak gitmez.</li><li><strong>4\'lü</strong> eşleşme <strong>Çizgili Şeker</strong> (tüm satırı veya sütunu temizler), <strong>L veya T</strong> şekli <strong>Bomba Şeker</strong> (3×3 alanı patlatır), <strong>5\'li düz</strong> eşleşme <strong>Gökkuşağı Şekeri</strong> oluşturur (yanındaki şekerle yer değiştirince o türdeki tüm şekerleri siler; iki gökkuşağı tüm tahtayı temizler).</li><li>İki özel şekeri birbiriyle değiştirerek büyük kombolar yapabilirsin. Zincirleme düşüşler <strong>Kombo x2, x3…</strong> çarpanı kazandırır.</li><li><strong>Günün Bölümü:</strong> 25 hamle; 1★ 1.600, 2★ 2.400 (hedef), 3★ 3.400 puan.</li><li><strong>Serbest Oyna:</strong> giderek zorlaşan seviyeler; günlük puanı etkilemez.</li><li>5 saniye hamle yapmazsan ipucu yanıp söner; hamle kalmazsa tahta otomatik karıştırılır.</li></ul>',
    besli: '<h3>Günün 5\'lisi</h3><ul><li>Dil, deyimler, coğrafya, tarih, bilim ve mantıktan 5 soru.</li><li>Her cevaptan sonra kısa bir açıklama görürsün.</li><li>Puanın 5 üzerinden hesaplanır.</li></ul>'
  };
  function showHelp(which) {
    var html = which === 'home' || !HELP[which] ? HELP.home + HELP.alarm + HELP.baglanti + HELP.sayi + HELP.besli + HELP.seker : HELP[which];
    openModal('Nasıl oynanır?', html);
  }
  function showAbout() {
    openModal('Hakkında', '<p><strong>Burada Bir Oyun Var</strong>, her gün Türkiye saatiyle yenilenen ücretsiz Türkçe zekâ ve kelime oyunları sunar.</p><p>İlerlemen, serilerin ve istatistiklerin yalnızca kendi tarayıcında (yerel depolama) saklanır; hiçbir sunucuya gönderilmez.</p><p>Tüm bulmacalar özenle hazırlanmıştır. Bir hata fark edersen bize bildirmekten çekinme.</p>');
  }
  document.getElementById('btn-help').addEventListener('click', function () { showHelp(session ? session.game : 'home'); });
  document.querySelectorAll('[data-open]').forEach(function (b) {
    b.addEventListener('click', function () { b.getAttribute('data-open') === 'about' ? showAbout() : showHelp('home'); });
  });

  /* ---------- İkonlar ---------- */
  function icon(id) {
    if (id === 'alarm') return '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="4" y="9" width="17" height="24" rx="3" fill="#fff" stroke="#2b2118" stroke-width="2" transform="rotate(-14 12 21)"/><text x="11" y="26" font-size="13" font-weight="900" text-anchor="middle" fill="#e8412f" font-family="Nunito, sans-serif" transform="rotate(-14 12 21)">3</text><rect x="17" y="6" width="17" height="24" rx="3" fill="#ffd166" stroke="#2b2118" stroke-width="2" transform="rotate(10 25 18)"/><text x="25.5" y="23" font-size="12" text-anchor="middle" transform="rotate(10 25 18)">⏭</text><circle cx="31" cy="35" r="11" fill="#8f1d12"/><circle cx="31" cy="32.5" r="10" fill="#e8412f" stroke="#fff" stroke-width="2"/><path d="M31 27.5a3.6 3.6 0 0 0-3.6 3.6v2.2l-1.2 1.6h9.6l-1.2-1.6v-2.2A3.6 3.6 0 0 0 31 27.5z" fill="#fff"/><path d="M19 24l-3-2M43 24l3-2M31 18v-3" stroke="#e8412f" stroke-width="2.2" stroke-linecap="round"/></svg>';
    if (id === 'seker') return '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M15 14C8 9 3 13 5 18l10-4z" fill="#ff8fb8" stroke="#b3205a" stroke-width="1.5"/><path d="M33 34c7 5 12 1 10-4l-10 4z" fill="#ff8fb8" stroke="#b3205a" stroke-width="1.5"/><circle cx="24" cy="24" r="12" fill="#ec4f9b" stroke="#b3205a" stroke-width="2"/><path d="M17 24c3-4 11-4 14 0" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".8"/><path d="M38 6l1.6 3.6L43 11l-3.4 1.6L38 16l-1.6-3.4L33 11l3.4-1.4z" fill="#f6c316"/><path d="M9 34l1.2 2.8L13 38l-2.8 1.2L9 42l-1.2-2.8L5 38l2.8-1.2z" fill="#3f7fd1"/></svg>';
    if (id === 'kelime') return '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="3" y="3" width="19" height="19" rx="5" fill="#4f9d5d"/><rect x="26" y="3" width="19" height="19" rx="5" fill="#d9a521"/><rect x="3" y="26" width="19" height="19" rx="5" fill="#fff" stroke="#cdb99f" stroke-width="2"/><rect x="26" y="26" width="19" height="19" rx="5" fill="#8d837a"/><text x="12.5" y="18" font-size="14" font-weight="900" text-anchor="middle" fill="#fff" font-family="Nunito, sans-serif">K</text><text x="35.5" y="18" font-size="14" font-weight="900" text-anchor="middle" fill="#fff" font-family="Nunito, sans-serif">A</text><text x="12.5" y="41" font-size="14" font-weight="900" text-anchor="middle" fill="#2b2118" font-family="Nunito, sans-serif">L</text><text x="35.5" y="41" font-size="14" font-weight="900" text-anchor="middle" fill="#fff" font-family="Nunito, sans-serif">E</text></svg>';
    if (id === 'baglanti') return '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="3" y="3" width="19" height="19" rx="5" fill="#f6d55c"/><rect x="26" y="3" width="19" height="19" rx="5" fill="#9ccb7f"/><rect x="3" y="26" width="19" height="19" rx="5" fill="#8fb4ea"/><rect x="26" y="26" width="19" height="19" rx="5" fill="#c3a3e3"/></svg>';
    if (id === 'sayi') return '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" fill="#3f7fd1"/><circle cx="24" cy="24" r="13" fill="#fff"/><circle cx="24" cy="24" r="6" fill="#f25c3d"/><text x="24" y="47" font-size="0" > </text></svg>';
    return '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="4" width="36" height="40" rx="6" fill="#9b6bd1"/><rect x="12" y="11" width="24" height="4" rx="2" fill="#fff"/><rect x="12" y="20" width="24" height="4" rx="2" fill="#fff" opacity=".85"/><rect x="12" y="29" width="16" height="4" rx="2" fill="#fff" opacity=".7"/><circle cx="34" cy="35" r="6" fill="#f6d55c"/><text x="34" y="39" font-size="9" font-weight="900" text-anchor="middle" fill="#3d3110" font-family="Nunito, sans-serif">?</text></svg>';
  }

  /* ---------- Ana sayfa ---------- */
  function renderHome() {
    session = null;
    var done = completedCount(today);
    var streak = overallStreak();
    var no = puzzleNo(today);
    var h = '<section class="hero">' +
      '<div><div class="eyebrow">📅 ' + esc(turkishDate(today)) + ' · Bulmaca #' + no + '</div>' +
      '<h1>Bugün <span>hangi oyunu</span> çözelim?</h1>' +
      '<p class="lead">Her gün Türkiye saatiyle gece yarısı yenilenen ' + DAILY_TOTAL + ' Türkçe oyun. Birkaç dakikanı ayır, serini koru, sonucunu arkadaşlarınla paylaş.</p></div>' +
      '<div class="hero-stats">' +
      '<div class="stat-pill"><div class="k">Bugün</div><div class="v">' + done + '<small>/' + DAILY_TOTAL + '</small></div><div class="progress"><span style="width:' + (done * 100 / DAILY_TOTAL) + '%"></span></div></div>' +
      '<div class="stat-pill"><div class="k">Günlük seri</div><div class="v">🔥 ' + streak + '</div></div>' +
      '<div class="stat-pill"><div class="k">Yeni oyunlara</div><div class="v countdown-val" style="font-size:1.2rem">' + fmtCountdown() + '</div></div>' +
      '</div></section>';
    h += '<section class="cards">' + GAMES.map(function (g) {
      var st = gameStatus(g.id, today);
      return '<a class="game-card" href="#/' + g.route + '" style="--c:' + g.color + ';--c-soft:' + g.soft + '">' +
        '<div class="game-icon">' + icon(g.id) + '</div>' +
        '<div><h2>' + g.name + '</h2><div class="desc">' + g.desc + '</div><div class="meta">' + statusBadge(st) + '<span class="chip">#' + no + '</span></div></div>' +
        '<div class="card-go" aria-hidden="true">›</div></a>';
    }).join('') + '</section>';
    h += '<section class="home-share"><p>' + (done > 0 ? 'Bugün ' + done + ' oyunu tamamladın. Günün özetini paylaş!' : 'Oyunları tamamladıkça günün özetini buradan paylaşabilirsin.') + '</p>' +
      '<button type="button" class="btn btn-primary" id="share-day"' + (done === 0 ? ' disabled' : '') + '>📤 Günün Özetini Paylaş</button></section>';
    h += '<section class="how"><h2>Nasıl işliyor?</h2><div class="how-grid">' +
      '<div class="how-item"><strong>🕛 Her gün yeni</strong>Bulmacalar Türkiye saatiyle gece yarısı değişir; herkes aynı gün aynı bulmacayı çözer.</div>' +
      '<div class="how-item"><strong>🎲 Serbest Oyna</strong>Günün bulmacası bitince ek turlar oyna; günlük sonucun korunur.</div>' +
      '<div class="how-item"><strong>🔥 Seri takibi</strong>' + DAILY_TOTAL + ' oyunu da bitirdiğin ardışık günler serini büyütür.</div>' +
      '<div class="how-item"><strong>📤 Tek dokunuşla paylaş</strong>Emoji skor kartını tek tuşla paylaş ya da kopyala.</div>' +
      '</div></section>';
    app.innerHTML = h;
    var sb = document.getElementById('share-day');
    if (sb) sb.addEventListener('click', function () { shareText(dayShareText()); });
  }

  function dayShareText() {
    var lines = ['🎲 Burada Bir Oyun Var · #' + puzzleNo(today), '📅 ' + shortDate(today)];
    GAMES.forEach(function (g) {
      var s = loadDaily(g.id, today);
      lines.push(g.name + ': ' + summaryFor(g.id, s));
    });
    lines.push('🔥 Seri: ' + overallStreak() + ' · ' + completedCount(today) + '/' + DAILY_TOTAL);
    lines.push(SITE);
    return lines.join('\n');
  }
  function shortDate(dateStr) { var p = dateStr.split('-'); return p[2] + '.' + p[1] + '.' + p[0]; }
  function alarmSummary(s) {
    var medal = { 1: '🏆', 2: '🥈', 3: '🥉', 4: '🚨' };
    var pl = s.place || 4;
    return (medal[pl] || '') + ' ' + pl + '. sıra';
  }
  function summaryFor(game, s) {
    if (!s || !s.finished) return s ? 'Devam ediyor' : 'Oynanmadı';
    if (game === 'alarm') return alarmSummary(s);
    if (game === 'kelime') return s.won ? s.guesses.length + '/6' : 'X/6';
    if (game === 'baglanti') return s.solved.length === 4 ? '4/4 grup · ' + s.mistakes + ' hata' : s.solved.length + '/4 grup';
    if (game === 'sayi') { var d = Math.abs(s.best - s.target); return d === 0 ? '🎯 Tam İsabet' : '±' + d; }
    if (game === 'besli') return s.score + '/5';
    if (game === 'seker') { var sst = (s.score || 0) >= 3400 ? 3 : (s.score || 0) >= 2400 ? 2 : (s.score || 0) >= 1600 ? 1 : 0; return ['☆☆☆', '⭐☆☆', '⭐⭐☆', '⭐⭐⭐'][sst] + ' ' + fmtNum(s.score || 0); }
    return '';
  }

  /* ---------- Oyun kabuğu ---------- */
  function gameInfo(id) { return GAMES.filter(function (g) { return g.id === id; })[0]; }
  function shellHtml(game, sess, inner) {
    var g = gameInfo(game);
    var label = sess.practice ? 'Serbest tur #' + sess.practiceNo : 'Bulmaca #' + puzzleNo(sess.date);
    return '<div class="game" data-game="' + game + '">' +
      '<a class="back-link" href="#/">← Tüm oyunlar</a>' +
      '<div class="game-head"><div><h1>' + g.name + '</h1><div class="sub">' + label + ' · ' + esc(turkishDate(sess.date)) + '</div></div>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-help="' + game + '">Nasıl oynanır?</button></div>' +
      '<div class="mode-bar" role="tablist">' +
      '<button type="button" role="tab" data-mode="daily" class="' + (!sess.practice ? 'active' : '') + '">Günün Bulmacası</button>' +
      '<button type="button" role="tab" data-mode="practice" class="' + (sess.practice ? 'active' : '') + '">Serbest Oyna</button>' +
      '</div>' +
      (sess.practice ? '<div class="practice-note"><span>Serbest mod: günlük sonucun etkilenmez.</span><button type="button" class="btn btn-sm btn-dark" data-new-practice>Başka Bulmaca</button></div>' : '') +
      inner +
      '<div class="countdown">Yeni oyunlara kalan süre: <strong class="countdown-val">' + fmtCountdown() + '</strong></div>' +
      '</div>';
  }
  function bindShell(sess) {
    document.querySelectorAll('[data-help]').forEach(function (b) { b.addEventListener('click', function () { showHelp(b.getAttribute('data-help')); }); });
    document.querySelectorAll('[data-mode]').forEach(function (b) {
      b.addEventListener('click', function () {
        var m = b.getAttribute('data-mode');
        if ((m === 'practice') === !!sess.practice) return;
        if (m === 'practice') startPractice(sess.game); else startDaily(sess.game);
      });
    });
    var nb = document.querySelector('[data-new-practice]');
    if (nb) nb.addEventListener('click', function () { startPractice(sess.game, true); });
  }
  function bindShareButtons() {
    document.querySelectorAll('[data-share]').forEach(function (b) {
      b.addEventListener('click', function () { shareText(b.getAttribute('data-share-text') || ''); });
    });
  }

  var practiceStore = {}; // bellekte: serbest tur durumu
  var practiceCounters = { kelime: 0, baglanti: 0, sayi: 0, besli: 0 };

  function startDaily(game) {
    var s = loadDaily(game, today);
    if (!s) { s = newState(game, pickIndex(today, poolLen(game))); saveDaily(game, today, s); }
    session = { game: game, practice: false, date: today, state: s };
    renderGame();
  }
  function startPractice(game, next) {
    var len = poolLen(game);
    var prev = practiceStore[game];
    if (!prev || next) {
      practiceCounters[game]++;
      var idx;
      var dailyIdx = pickIndex(today, len);
      var avoid = prev ? prev.idx : dailyIdx;
      do { idx = Math.floor(Math.random() * len); } while (len > 1 && (idx === avoid || idx === dailyIdx));
      practiceStore[game] = { idx: idx, no: practiceCounters[game], state: newState(game, idx) };
    }
    var p = practiceStore[game];
    session = { game: game, practice: true, practiceNo: p.no, date: today, state: p.state };
    renderGame();
  }
  function persist() {
    if (!session) return;
    if (!session.practice) saveDaily(session.game, session.date, session.state);
  }
  function poolLen(game) {
    if (game === 'kelime') return DATA.kelime.targets.length;
    if (game === 'baglanti') return DATA.baglanti.length;
    if (game === 'sayi') return DATA.sayi.length;
    return DATA.besli.length;
  }
  function newState(game, idx) {
    if (game === 'kelime') return { idx: idx, guesses: [], current: '', finished: false, won: false };
    if (game === 'baglanti') {
      var words = [];
      DATA.baglanti[idx].groups.forEach(function (g) { g.words.forEach(function (w) { words.push(w); }); });
      return { idx: idx, order: shuffled(words, hashStr(today + ':' + idx + ':' + Math.random())), solved: [], mistakes: 0, history: [], finished: false, selected: [] };
    }
    if (game === 'sayi') {
      var p = DATA.sayi[idx];
      return { idx: idx, target: p.target, tiles: p.numbers.map(function (n, i) { return { id: i, v: n, src: true }; }), nextId: 6, steps: [], history: [], best: closestTo(p.numbers, p.target), finished: false, gaveUp: false, sel: null, op: null };
    }
    return { idx: idx, answers: [], finished: false, score: 0, revealed: false };
  }
  function closestTo(arr, t) { return arr.reduce(function (b, v) { return Math.abs(v - t) < Math.abs(b - t) ? v : b; }, arr[0]); }

  function renderGame() {
    if (!session) return;
    if (session && session.game === 'alarm') return;
    if (session.game === 'kelime') renderKelime();
    else if (session.game === 'baglanti') renderBaglanti();
    else if (session.game === 'sayi') renderSayi();
    else renderBesli();
    bindShell(session);
    bindShareButtons();
  }

  function resultActions(shareStr, sess) {
    var h = '<div class="btn-row" style="margin-top:12px">' +
      '<button type="button" class="btn btn-primary" data-share data-share-text="' + esc(shareStr) + '">📤 Sonucu Paylaş</button>';
    if (!sess.practice) h += '<button type="button" class="btn btn-ghost" data-new-practice-2>🎲 Serbest Oyna</button>';
    else h += '<button type="button" class="btn btn-ghost" data-new-practice>Başka Bulmaca</button>';
    h += '<a class="btn btn-ghost" href="#/">Ana Sayfa</a></div>';
    return h;
  }
  function bindResultExtras() {
    var b = document.querySelector('[data-new-practice-2]');
    if (b) b.addEventListener('click', function () { startPractice(session.game); });
  }

  /* ================= KELİME AVI ================= */
  var DICT = null;
  function dictHas(w) {
    if (!DICT) { DICT = {}; DATA.kelime.dictionary.forEach(function (x) { DICT[x] = true; }); DATA.kelime.targets.forEach(function (t) { DICT[t.w] = true; }); }
    return !!DICT[w];
  }
  function scoreGuess(guess, answer) {
    var g = Array.from(guess), a = Array.from(answer), res = ['absent', 'absent', 'absent', 'absent', 'absent'], left = {};
    for (var i = 0; i < 5; i++) { if (g[i] === a[i]) res[i] = 'correct'; else left[a[i]] = (left[a[i]] || 0) + 1; }
    for (var j = 0; j < 5; j++) {
      if (res[j] === 'correct') continue;
      if (left[g[j]] > 0) { res[j] = 'present'; left[g[j]]--; }
    }
    return res;
  }
  var KB = [['E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', 'Ğ', 'Ü'], ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ş', 'İ'], ['ENTER', 'Z', 'C', 'V', 'B', 'N', 'M', 'Ö', 'Ç', '⌫']];

  function renderKelime() {
    var sess = session, s = sess.state;
    var target = DATA.kelime.targets[s.idx];
    var strict = store.get('strict', true);
    var board = '<div class="kw-board" id="kw-board">';
    for (var r = 0; r < 6; r++) {
      var guess = s.guesses[r];
      var letters = guess ? Array.from(guess) : (r === s.guesses.length && !s.finished ? Array.from(s.current) : []);
      var scores = guess ? scoreGuess(guess, target.w) : null;
      board += '<div class="kw-row" data-row="' + r + '">';
      for (var c = 0; c < 5; c++) {
        var L = letters[c] || '';
        var cls = 'kw-tile' + (L ? ' filled' : '') + (scores ? ' ' + scores[c] : '');
        board += '<div class="' + cls + '">' + esc(L) + '</div>';
      }
      board += '</div>';
    }
    board += '</div>';
    var keyState = {};
    s.guesses.forEach(function (gz) {
      var sc = scoreGuess(gz, target.w);
      Array.from(gz).forEach(function (ch, i) {
        var prev = keyState[ch];
        if (sc[i] === 'correct' || (sc[i] === 'present' && prev !== 'correct') || (!prev)) keyState[ch] = sc[i];
      });
    });
    var kb = '<div class="keyboard" id="keyboard">' + KB.map(function (row) {
      return '<div class="kb-row">' + row.map(function (k) {
        var wide = k === 'ENTER' || k === '⌫';
        var cls = 'kb-key' + (wide ? ' wide' : '') + (keyState[k] ? ' ' + keyState[k] : '');
        return '<button type="button" class="' + cls + '" data-key="' + k + '" aria-label="' + (k === '⌫' ? 'Sil' : k === 'ENTER' ? 'Gönder' : k) + '">' + (k === 'ENTER' ? 'ENTER' : k) + '</button>';
      }).join('') + '</div>';
    }).join('') + '</div>';
    var opts = '<div class="kb-opts"><label class="switch"><input type="checkbox" id="strict-toggle"' + (strict ? ' checked' : '') + '> Sözlük denetimi (yalnızca bilinen kelimeler)</label></div>';
    var inner = '<div class="message" id="kw-msg" aria-live="polite"></div>' + board + (s.finished ? '' : kb + opts) + '<div id="kw-result"></div>';
    app.innerHTML = shellHtml('kelime', sess, inner);
    if (s.finished) showKelimeResult();
    var kbEl = document.getElementById('keyboard');
    if (kbEl) kbEl.addEventListener('click', function (e) {
      var b = e.target.closest('[data-key]');
      if (b) handleKelimeKey(b.getAttribute('data-key'));
    });
    var st = document.getElementById('strict-toggle');
    if (st) st.addEventListener('change', function () { store.set('strict', st.checked); kwMsg(st.checked ? 'Sözlük denetimi açık.' : 'Sözlük denetimi kapalı: herhangi bir 5 harfli harf dizisi kabul edilir.', ''); });
  }
  function kwMsg(text, cls) {
    var m = document.getElementById('kw-msg');
    if (!m) return;
    m.textContent = text; m.className = 'message' + (cls ? ' ' + cls : '');
  }
  function handleKelimeKey(key) {
    if (!session || session.game !== 'kelime') return;
    var s = session.state;
    if (s.finished) return;
    if (key === 'ENTER') return submitKelime();
    if (key === '⌫' || key === 'BACKSPACE') { s.current = Array.from(s.current).slice(0, -1).join(''); persist(); updateKwCurrent(); return; }
    var L = trUpper(key);
    if (Array.from(L).length !== 1 || !TR_LETTER.test(L)) return;
    if (Array.from(s.current).length >= 5) return;
    s.current += L; persist(); updateKwCurrent();
  }
  function updateKwCurrent() {
    var s = session.state;
    var row = document.querySelector('.kw-row[data-row="' + s.guesses.length + '"]');
    if (!row) return;
    var letters = Array.from(s.current);
    Array.prototype.forEach.call(row.children, function (t, i) {
      t.textContent = letters[i] || '';
      t.classList.toggle('filled', !!letters[i]);
    });
  }
  function shakeRow(i) {
    var row = document.querySelector('.kw-row[data-row="' + i + '"]');
    if (!row) return;
    row.classList.remove('shake'); void row.offsetWidth; row.classList.add('shake');
  }
  function submitKelime() {
    var s = session.state;
    var guess = trUpper(s.current);
    if (Array.from(guess).length < 5) { kwMsg('Kelime 5 harfli olmalı.', 'warn'); shakeRow(s.guesses.length); return; }
    var strict = store.get('strict', true);
    if (strict && !dictHas(guess)) { kwMsg('Bu kelime sözlükte yok. Sözlük denetimini kapatarak yine de deneyebilirsin.', 'warn'); shakeRow(s.guesses.length); return; }
    var target = DATA.kelime.targets[s.idx];
    var rowIdx = s.guesses.length;
    s.guesses.push(guess);
    s.current = '';
    var won = guess === target.w;
    if (won) { s.finished = true; s.won = true; }
    else if (s.guesses.length >= 6) { s.finished = true; s.won = false; }
    persist();
    // animasyon: satırı yerinde güncelle
    var row = document.querySelector('.kw-row[data-row="' + rowIdx + '"]');
    var sc = scoreGuess(guess, target.w);
    Array.prototype.forEach.call(row.children, function (t, i) {
      setTimeout(function () {
        t.classList.add('reveal');
        setTimeout(function () { t.classList.add(sc[i]); }, 240);
      }, i * 220);
    });
    var total = 5 * 220 + 300;
    setTimeout(function () {
      if (!session || session.game !== 'kelime' || session.state !== s) return;
      updateKeyboardColors();
      if (s.finished) {
        if (won) { row.classList.add('win'); kwMsg(['Harika!', 'Muhteşem!', 'Çok iyi!', 'Güzel!', 'İyi iş!', 'Son anda!'][s.guesses.length - 1], 'good'); }
        else kwMsg('Kelime: ' + target.w, 'warn');
        setTimeout(function () { if (session && session.state === s) { renderKelime(); if (won) kwMsg(['Harika!', 'Muhteşem!', 'Çok iyi!', 'Güzel!', 'İyi iş!', 'Son anda!'][s.guesses.length - 1], 'good'); } }, won ? 700 : 300);
      }
    }, total);
  }
  function updateKeyboardColors() {
    var s = session.state, target = DATA.kelime.targets[s.idx], keyState = {};
    s.guesses.forEach(function (gz) {
      var sc = scoreGuess(gz, target.w);
      Array.from(gz).forEach(function (ch, i) {
        var prev = keyState[ch];
        if (sc[i] === 'correct' || (sc[i] === 'present' && prev !== 'correct') || !prev) keyState[ch] = sc[i];
      });
    });
    document.querySelectorAll('.kb-key').forEach(function (b) {
      var k = b.getAttribute('data-key');
      b.classList.remove('correct', 'present', 'absent');
      if (keyState[k]) b.classList.add(keyState[k]);
    });
  }
  function kelimeShareText(sess) {
    var s = sess.state, target = DATA.kelime.targets[s.idx];
    var head = 'Kelime Avı ' + (sess.practice ? '(Serbest)' : '#' + puzzleNo(sess.date)) + ' ' + (s.won ? s.guesses.length : 'X') + '/6';
    var grid = s.guesses.map(function (gz) { return scoreGuess(gz, target.w).map(function (x) { return x === 'correct' ? '🟩' : x === 'present' ? '🟨' : '⬛'; }).join(''); }).join('\n');
    return head + '\n' + grid + '\n' + SITE;
  }
  function showKelimeResult() {
    var sess = session, s = sess.state, target = DATA.kelime.targets[s.idx];
    var share = kelimeShareText(sess);
    var h = '<div class="result"><h2>' + (s.won ? '🎉 Tebrikler, bildin!' : '😔 Bu sefer olmadı') + '</h2>' +
      '<div class="big">' + esc(target.w) + '</div>' +
      '<p>' + esc(target.m || '') + '</p>' +
      '<p>' + (s.won ? s.guesses.length + '. denemede buldun.' : 'Kelimeyi 6 denemede bulamadın.') + '</p>' +
      '<div class="share-preview">' + esc(share) + '</div>' + resultActions(share, sess) + '</div>';
    document.getElementById('kw-result').innerHTML = h;
    bindResultExtras();
    bindPracticeButtons();
  }
  function bindPracticeButtons() {
    document.querySelectorAll('#kw-result [data-new-practice], #bk-result [data-new-practice], #sy-result [data-new-practice], #bs-result [data-new-practice], .result [data-new-practice]').forEach(function (b) {
      if (b._bound) return; b._bound = true;
      b.addEventListener('click', function () { startPractice(session.game, true); });
    });
  }

  document.addEventListener('keydown', function (e) {
    if (!session || session.game !== 'kelime') return;
    if (modal.open) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (e.key === 'Enter') { e.preventDefault(); handleKelimeKey('ENTER'); }
    else if (e.key === 'Backspace') { e.preventDefault(); handleKelimeKey('⌫'); }
    else if (e.key && Array.from(e.key).length === 1) {
      var L = trUpper(e.key);
      if (TR_LETTER.test(L)) { e.preventDefault(); handleKelimeKey(L); }
    }
  });

  /* ================= BAĞLANTI KUR ================= */
  function renderBaglanti() {
    var sess = session, s = sess.state;
    var pz = DATA.baglanti[s.idx];
    var solvedHtml = '<div class="bk-solved">' + s.solved.map(function (gi) {
      var g = pz.groups[gi];
      return '<div class="bk-group l' + g.level + '"><div class="t">' + esc(g.title) + '</div><div class="w">' + g.words.map(esc).join(', ') + '</div></div>';
    }).join('') + '</div>';
    var remaining = s.order.filter(function (w) { return !s.solved.some(function (gi) { return pz.groups[gi].words.indexOf(w) >= 0; }); });
    var grid = '';
    if (!s.finished || remaining.length) {
      grid = '<div class="bk-grid" id="bk-grid">' + remaining.map(function (w) {
        return '<button type="button" class="bk-word' + (s.selected.indexOf(w) >= 0 ? ' sel' : '') + '" data-word="' + esc(w) + '"' + (s.finished ? ' disabled' : '') + '>' + esc(w) + '</button>';
      }).join('') + '</div>';
    }
    var dots = '';
    for (var i = 0; i < 4; i++) dots += '<span class="dot' + (i < 4 - s.mistakes ? '' : ' lost') + '"></span>';
    var controls = s.finished ? '' : '<div class="bk-mistakes">Kalan hata hakkı: ' + dots + '</div>' +
      '<div class="btn-row"><button type="button" class="btn btn-ghost btn-sm" id="bk-shuffle">🔀 Karıştır</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="bk-clear"' + (s.selected.length ? '' : ' disabled') + '>Seçimi Temizle</button>' +
      '<button type="button" class="btn btn-dark btn-sm" id="bk-submit"' + (s.selected.length === 4 ? '' : ' disabled') + '>Gönder</button></div>';
    var inner = '<div class="message" id="bk-msg" aria-live="polite">' + (s.finished ? '' : 'Ortak özelliği olan 4 kelimeyi bul.') + '</div>' + solvedHtml + grid + controls + '<div id="bk-result"></div>';
    app.innerHTML = shellHtml('baglanti', sess, inner);
    if (s.finished) showBaglantiResult();
    var gridEl = document.getElementById('bk-grid');
    if (gridEl && !s.finished) gridEl.addEventListener('click', function (e) {
      var b = e.target.closest('[data-word]');
      if (!b) return;
      var w = b.getAttribute('data-word');
      var i = s.selected.indexOf(w);
      if (i >= 0) s.selected.splice(i, 1);
      else { if (s.selected.length >= 4) return; s.selected.push(w); }
      persist(); renderBaglanti();
    });
    var sh = document.getElementById('bk-shuffle');
    if (sh) sh.addEventListener('click', function () { s.order = shuffled(s.order); persist(); renderBaglanti(); });
    var cl = document.getElementById('bk-clear');
    if (cl) cl.addEventListener('click', function () { s.selected = []; persist(); renderBaglanti(); });
    var sb = document.getElementById('bk-submit');
    if (sb) sb.addEventListener('click', submitBaglanti);
  }
  function bkMsg(t, cls) { var m = document.getElementById('bk-msg'); if (m) { m.textContent = t; m.className = 'message' + (cls ? ' ' + cls : ''); } }
  function submitBaglanti() {
    var s = session.state, pz = DATA.baglanti[s.idx];
    if (s.selected.length !== 4 || s.finished) return;
    var sel = s.selected.slice();
    var matchIdx = -1, bestOverlap = 0;
    pz.groups.forEach(function (g, gi) {
      if (s.solved.indexOf(gi) >= 0) return;
      var ov = sel.filter(function (w) { return g.words.indexOf(w) >= 0; }).length;
      if (ov === 4) matchIdx = gi;
      if (ov > bestOverlap) bestOverlap = ov;
    });
    var key = sel.slice().sort().join('|');
    if (matchIdx >= 0) {
      s.solved.push(matchIdx);
      s.history.push({ level: pz.groups[matchIdx].level, words: sel });
      s.selected = [];
      if (s.solved.length === 4) s.finished = true;
      persist(); renderBaglanti();
      if (!s.finished) bkMsg('Doğru! ' + pz.groups[matchIdx].title, 'good');
      return;
    }
    var repeated = s.history.some(function (h) { return h.wrong && h.key === key; });
    s.mistakes++;
    s.history.push({ wrong: true, key: key, words: sel });
    var msg = repeated ? 'Bunu daha önce denedin!' : (bestOverlap === 3 ? '1 kelime uzaktasın!' : 'Yanlış grup.');
    if (s.mistakes >= 4) {
      // kalan grupları göster
      pz.groups.forEach(function (g, gi) { if (s.solved.indexOf(gi) < 0) { s.solved.push(gi); s.history.push({ level: g.level, words: g.words, revealed: true }); } });
      s.finished = true;
    }
    s.selected = [];
    persist(); renderBaglanti();
    bkMsg(s.finished ? 'Hata hakkın bitti.' : msg, 'warn');
    if (!s.finished) {
      document.querySelectorAll('.bk-word').forEach(function (b) { if (sel.indexOf(b.getAttribute('data-word')) >= 0) b.classList.add('shake'); });
    }
  }
  function baglantiShareText(sess) {
    var s = sess.state;
    var rows = s.history.filter(function (h) { return !h.revealed; }).map(function (h) {
      if (h.wrong) {
        // tahmindeki her kelimenin rengini bulmak için grup seviyesi
        var pz = DATA.baglanti[s.idx];
        return h.words.map(function (w) { var lv = 0; pz.groups.forEach(function (g) { if (g.words.indexOf(w) >= 0) lv = g.level; }); return LEVEL_EMOJI[lv]; }).join('');
      }
      return LEVEL_EMOJI[h.level] + LEVEL_EMOJI[h.level] + LEVEL_EMOJI[h.level] + LEVEL_EMOJI[h.level];
    });
    var won = s.solved.length === 4 && s.mistakes < 4;
    return 'Bağlantı Kur ' + (sess.practice ? '(Serbest)' : '#' + puzzleNo(sess.date)) + (won ? '' : ' · ' + (s.history.filter(function (h) { return !h.wrong && !h.revealed; }).length) + '/4') + '\n' + rows.join('\n') + '\n' + SITE;
  }
  function showBaglantiResult() {
    var sess = session, s = sess.state;
    var won = s.mistakes < 4;
    var share = baglantiShareText(sess);
    var h = '<div class="result"><h2>' + (won ? (s.mistakes === 0 ? '🌟 Kusursuz!' : '🎉 Tebrikler!') : '😔 Hata hakkın bitti') + '</h2>' +
      '<p>' + (won ? '4 grubu da buldun. ' : 'Doğru gruplar yukarıda gösterildi. ') + 'Hata sayısı: <strong>' + s.mistakes + '</strong></p>' +
      '<div class="share-preview">' + esc(share) + '</div>' + resultActions(share, sess) + '</div>';
    document.getElementById('bk-result').innerHTML = h;
    bindResultExtras(); bindPracticeButtons();
  }

  /* ================= SAYI AVI ================= */
  function renderSayi() {
    var sess = session, s = sess.state;
    var tiles = '<div class="sy-tiles" id="sy-tiles">' + s.tiles.map(function (t) {
      return '<button type="button" class="sy-tile' + (t.src ? '' : ' result') + (s.sel === t.id ? ' sel' : '') + '" data-tile="' + t.id + '"' + (s.finished ? ' disabled' : '') + '>' + t.v + '</button>';
    }).join('') + '</div>';
    var ops = '<div class="sy-ops">' + ['+', '−', '×', '÷'].map(function (o) {
      return '<button type="button" class="sy-op' + (s.op === o ? ' sel' : '') + '" data-op="' + o + '"' + (s.finished || s.sel == null ? ' disabled' : '') + ' aria-label="' + o + '">' + o + '</button>';
    }).join('') + '</div>';
    var steps = '<div class="sy-steps">' + (s.steps.length ? s.steps.map(function (st) { return '<div class="sy-step"><span>' + esc(st.text) + '</span></div>'; }).join('') : '<div class="empty">İşlemlerin burada listelenecek.</div>') + '</div>';
    var bestDiff = Math.abs(s.best - s.target);
    var best = '<div class="sy-best">Şu ana kadarki en yakın: <span>' + s.best + '</span>' + (bestDiff ? ' (±' + bestDiff + ')' : ' 🎯') + '</div>';
    var controls = s.finished ? '' : '<div class="btn-row" style="margin-top:12px">' +
      '<button type="button" class="btn btn-ghost btn-sm" id="sy-undo"' + (s.history.length ? '' : ' disabled') + '>↩ Geri Al</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="sy-reset"' + (s.history.length ? '' : ' disabled') + '>↺ Sıfırla</button>' +
      '<button type="button" class="btn btn-dark btn-sm" id="sy-finish">Bitir</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="sy-giveup">Pes Et</button></div>';
    var inner = '<div class="sy-target"><div><div class="lbl">Hedef</div></div><div class="num">' + s.target + '</div></div>' +
      '<div class="message" id="sy-msg" aria-live="polite">' + (s.finished ? '' : hintText(s)) + '</div>' +
      tiles + ops + steps + best + controls + '<div id="sy-result"></div>';
    app.innerHTML = shellHtml('sayi', sess, inner);
    if (s.finished) showSayiResult();
    var tl = document.getElementById('sy-tiles');
    if (tl && !s.finished) tl.addEventListener('click', function (e) {
      var b = e.target.closest('[data-tile]'); if (!b) return;
      onSayiTile(Number(b.getAttribute('data-tile')));
    });
    document.querySelectorAll('[data-op]').forEach(function (b) {
      b.addEventListener('click', function () { if (s.sel == null) return; s.op = b.getAttribute('data-op'); persist(); renderSayi(); });
    });
    var u = document.getElementById('sy-undo');
    if (u) u.addEventListener('click', function () {
      var h = s.history.pop(); if (!h) return;
      s.tiles = h.tiles; s.steps = h.steps; s.nextId = h.nextId; s.sel = null; s.op = null;
      persist(); renderSayi();
    });
    var r = document.getElementById('sy-reset');
    if (r) r.addEventListener('click', function () {
      var p = DATA.sayi[s.idx];
      s.tiles = p.numbers.map(function (n, i) { return { id: i, v: n, src: true }; });
      s.nextId = 6; s.steps = []; s.history = []; s.sel = null; s.op = null;
      persist(); renderSayi();
    });
    var f = document.getElementById('sy-finish');
    if (f) f.addEventListener('click', function () { s.finished = true; persist(); renderSayi(); });
    var g = document.getElementById('sy-giveup');
    if (g) g.addEventListener('click', function () { s.finished = true; s.gaveUp = true; persist(); renderSayi(); });
  }
  function hintText(s) {
    if (s.sel == null) return 'Bir sayı seç.';
    if (!s.op) return 'Bir işlem seç.';
    return 'İkinci sayıyı seç.';
  }
  function tileById(s, id) { return s.tiles.filter(function (t) { return t.id === id; })[0]; }
  function onSayiTile(id) {
    var s = session.state;
    if (s.sel == null) { s.sel = id; persist(); renderSayi(); return; }
    if (!s.op) { s.sel = s.sel === id ? null : id; persist(); renderSayi(); return; }
    if (s.sel === id) { s.op = null; persist(); renderSayi(); return; }
    var a = tileById(s, s.sel), b = tileById(s, id);
    var res, err = '';
    if (s.op === '+') res = a.v + b.v;
    else if (s.op === '−') { res = a.v - b.v; if (res <= 0) err = 'Sonuç pozitif olmalı.'; }
    else if (s.op === '×') res = a.v * b.v;
    else { if (b.v === 0 || a.v % b.v !== 0) err = 'Bölme sonucu tam sayı olmalı.'; else res = a.v / b.v; }
    if (err) {
      renderSayi();
      var m = document.getElementById('sy-msg'); if (m) { m.textContent = err; m.className = 'message warn'; }
      return;
    }
    s.history.push({ tiles: s.tiles.map(function (t) { return { id: t.id, v: t.v, src: t.src }; }), steps: s.steps.slice(), nextId: s.nextId });
    s.steps.push({ text: a.v + ' ' + s.op + ' ' + b.v + ' = ' + res });
    s.tiles = s.tiles.filter(function (t) { return t.id !== a.id && t.id !== b.id; });
    s.tiles.push({ id: s.nextId++, v: res, src: false });
    if (Math.abs(res - s.target) < Math.abs(s.best - s.target)) s.best = res;
    s.sel = null; s.op = null;
    if (res === s.target) { s.finished = true; }
    persist(); renderSayi();
  }
  function sayiRating(diff) {
    if (diff === 0) return { label: 'Tam İsabet', emoji: '🎯' };
    if (diff <= 5) return { label: 'Çok Yakın', emoji: '🟩' };
    if (diff <= 10) return { label: 'Yakın', emoji: '🟨' };
    return { label: 'Uzak', emoji: '⬛' };
  }
  function sayiShareText(sess) {
    var s = sess.state, d = Math.abs(s.best - s.target), r = sayiRating(d);
    return 'Sayı Avı ' + (sess.practice ? '(Serbest)' : '#' + puzzleNo(sess.date)) + '\nHedef: ' + s.target + ' · Sonuç: ' + s.best + '\n' + r.emoji + ' ' + r.label + (d ? ' (±' + d + ')' : '') + ' · ' + s.steps.length + ' işlem\n' + SITE;
  }
  function showSayiResult() {
    var sess = session, s = sess.state, p = DATA.sayi[s.idx];
    var d = Math.abs(s.best - s.target), r = sayiRating(d);
    var share = sayiShareText(sess);
    var h = '<div class="result"><h2>' + r.emoji + ' ' + r.label + '</h2>' +
      '<div class="big">' + s.best + '</div>' +
      '<p>Hedef <strong>' + s.target + '</strong>' + (d ? ' · Fark: <strong>' + d + '</strong>' : ' · Tebrikler!') + (s.gaveUp ? ' · Pes ettin' : '') + '</p>' +
      '<p><strong>Örnek çözüm:</strong> ' + esc(p.solution) + '</p>' +
      '<p>' + p.steps.map(esc).join(' · ') + '</p>' +
      '<div class="share-preview">' + esc(share) + '</div>' + resultActions(share, sess) + '</div>';
    document.getElementById('sy-result').innerHTML = h;
    bindResultExtras(); bindPracticeButtons();
  }

  /* ================= GÜNÜN 5'LİSİ ================= */
  function renderBesli() {
    var sess = session, s = sess.state;
    var set = DATA.besli[s.idx];
    var qi = Math.min(s.answers.length, 4);
    if (s.revealed && s.answers.length > 0) qi = s.answers.length - 1;
    if (s.finished && !s.revealed) qi = 4;
    var prog = '<div class="q-progress">' + [0, 1, 2, 3, 4].map(function (i) {
      var a = s.answers[i];
      var cls = a ? (a.correct ? 'ok' : 'bad') : (i === s.answers.length && !s.finished ? 'cur' : '');
      return '<span class="' + cls + '"></span>';
    }).join('') + '</div>';
    var inner;
    if (s.finished && !s.revealed) {
      inner = prog + '<div id="bs-result"></div>';
    } else {
      var q = set.questions[qi];
      var answered = !!s.answers[qi];
      var opts = '<div class="q-opts">' + q.options.map(function (o, i) {
        var cls = 'q-opt';
        if (answered) {
          if (i === q.answer) cls += ' correct';
          else if (i === s.answers[qi].choice) cls += ' wrong';
        }
        return '<button type="button" class="' + cls + '" data-opt="' + i + '"' + (answered ? ' disabled' : '') + '><span class="letter">' + 'ABCD'[i] + '</span><span>' + esc(o) + '</span></button>';
      }).join('') + '</div>';
      var note = answered ? '<div class="q-note"><strong>' + (s.answers[qi].correct ? 'Doğru! ' : 'Doğru cevap: ' + esc(q.options[q.answer]) + '. ') + '</strong>' + esc(q.note) + '</div>' +
        '<div class="btn-row" style="margin-top:14px"><button type="button" class="btn btn-primary" id="bs-next">' + (qi === 4 ? 'Sonucu Gör' : 'Sonraki Soru →') + '</button></div>' : '';
      inner = prog + '<div class="q-card"><div class="q-num">Soru ' + (qi + 1) + ' / 5</div><div class="q-text">' + esc(q.q) + '</div>' + opts + note + '</div><div id="bs-result"></div>';
    }
    app.innerHTML = shellHtml('besli', sess, inner);
    document.querySelectorAll('[data-opt]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (s.answers.length !== qi) return;
        var choice = Number(b.getAttribute('data-opt'));
        var correct = choice === set.questions[qi].answer;
        s.answers.push({ choice: choice, correct: correct });
        if (correct) s.score++;
        s.revealed = true;
        persist(); renderBesli();
      });
    });
    var nx = document.getElementById('bs-next');
    if (nx) nx.addEventListener('click', function () {
      s.revealed = false;
      if (s.answers.length >= 5) s.finished = true;
      persist(); renderBesli();
    });
    if (s.finished && !s.revealed) showBesliResult();
  }
  function besliShareText(sess) {
    var s = sess.state;
    return "Günün 5'lisi " + (sess.practice ? '(Serbest)' : '#' + puzzleNo(sess.date)) + '\n' + s.answers.map(function (a) { return a.correct ? '🟩' : '⬜'; }).join('') + ' ' + s.score + '/5\n' + SITE;
  }
  function showBesliResult() {
    var sess = session, s = sess.state;
    var share = besliShareText(sess);
    var titles = ['Yarın yeniden dene!', 'Fena değil!', 'İyi gidiyorsun!', 'Güzel sonuç!', 'Harika!', 'Mükemmel, 5/5! 🌟'];
    var h = '<div class="result"><h2>' + titles[s.score] + '</h2><div class="big">' + s.score + '/5</div>' +
      '<div class="share-preview">' + esc(share) + '</div>' + resultActions(share, sess) + '</div>';
    document.getElementById('bs-result').innerHTML = h;
    bindResultExtras(); bindPracticeButtons(); bindShareButtons();
  }

  /* ---------- Yönlendirme ---------- */
  function route() {
    today = istanbulDate();
    var rawH = location.hash.replace(/^#\/?/, '');
    var qIdx = rawH.indexOf('?');
    var h = qIdx >= 0 ? rawH.slice(0, qIdx) : rawH;
    var hashQuery = qIdx >= 0 ? rawH.slice(qIdx + 1) : '';
    if (h === 'kelime-avi') { history.replaceState(null, '', '#/alarm-karti'); h = 'alarm-karti'; }
    var g = GAMES.filter(function (x) { return x.route === h; })[0];
    document.querySelectorAll('[data-nav]').forEach(function (a) {
      a.classList.toggle('active', g ? a.getAttribute('data-nav') === g.id : a.getAttribute('data-nav') === 'home');
    });
    if (g && g.id === 'seker' && window.BBOV_SEKER) {
      session = { game: 'seker', practice: false, date: today, state: null };
      if (window.BBOV_ALARM) BBOV_ALARM.leave();
      BBOV_SEKER.enter();
    } else {
    if (window.BBOV_SEKER) BBOV_SEKER.leave();
    if (g && g.id === 'alarm' && window.BBOV_ALARM) {
      session = { game: 'alarm', practice: false, date: today, state: null };
      BBOV_ALARM.enter(hashQuery);
    } else {
    if (window.BBOV_ALARM) BBOV_ALARM.leave();
    if (g) {
      var p = practiceStore[g.id];
      if (session && session.game === g.id && session.practice && p) { renderGame(); }
      else startDaily(g.id);
    } else renderHome();
    }
    }
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);

  /* ---------- Sayaç ve gün değişimi ---------- */
  setInterval(function () {
    var d = istanbulDate();
    if (d !== today) { today = d; session = null; practiceStore = {}; route(); toast('Yeni günün bulmacaları hazır! 🎉'); return; }
    var txt = fmtCountdown();
    document.querySelectorAll('.countdown-val').forEach(function (el) { el.textContent = txt; });
  }, 1000);

  if (window.BBOV_ALARM) BBOV_ALARM.init({ today: function () { return today; }, puzzleNo: puzzleNo, turkishDate: turkishDate, countdown: fmtCountdown, help: showHelp, share: shareText });
  if (window.BBOV_SEKER) BBOV_SEKER.init({ today: function () { return today; }, puzzleNo: puzzleNo, turkishDate: turkishDate, countdown: fmtCountdown, help: showHelp, share: shareText });
  if (!DATA) { app.innerHTML = '<p>Oyun verileri yüklenemedi.</p>'; return; }
  route();

  // Testler için küçük bir arayüz
  
  function fmtNum(n) { try { return Number(n || 0).toLocaleString('tr-TR'); } catch (e) { return String(n); } }
  window.BBOV = { alarmSummary: alarmSummary, scoreGuess: scoreGuess, trUpper: trUpper, istanbulDate: istanbulDate, puzzleNo: puzzleNo, pickIndex: pickIndex };
})();
