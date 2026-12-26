/* Burada Bir Oyun Var — Puan, Google ile Giriş ve Maskeli Genel Sıralama
   Oyunların kendisi assets/app.js içindedir; bu dosya yalnızca puan/üyelik/sıralama katmanını ekler. */
(function () {
  'use strict';

  var GAMES = [
    { id: 'alarm', route: 'alarm-karti', name: 'Alarm Kartı' },
    { id: 'baglanti', route: 'baglanti-kur', name: 'Bağlantı Kur' },
    { id: 'sayi', route: 'sayi-avi', name: 'Sayı Avı' },
    { id: 'besli', route: 'gunun-beslisi', name: "Günün 5'lisi" },
    { id: 'seker', route: 'seker-patlat', name: 'Şeker Patlat' }
  ];
  var DAILY_TOTAL = GAMES.length;
  var BONUS = 50;
  var IS_FILE = location.protocol === 'file:';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function istanbulDate() {
    var d = new Date(Date.now() + 3 * 3600 * 1000);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }
  function lsGet(k, def) { try { var v = localStorage.getItem('bbov:' + k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } }
  function lsSet(k, v) { try { localStorage.setItem('bbov:' + k, JSON.stringify(v)); } catch (e) {} }
  function fmt(n) { try { return Number(n || 0).toLocaleString('tr-TR'); } catch (e) { return String(n || 0); } }

  var toastTimer;
  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }
  var modal = document.getElementById('modal');
  function openModal(title, html) {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = html;
    if (typeof modal.showModal === 'function') { if (!modal.open) modal.showModal(); } else modal.setAttribute('open', '');
  }

  /* ---------- Puanlama ---------- */
  function gamePoints(game, s) {
    if (!s || !s.finished) return null;
    if (game === 'alarm') return ({ 1: 120, 2: 75, 3: 45, 4: 20 })[s.place] || 20;
    if (game === 'kelime') {
      if (!s.won) return 10;
      return [120, 100, 85, 70, 55, 40][Math.max(0, Math.min(5, s.guesses.length - 1))];
    }
    if (game === 'baglanti') {
      var solvedByPlayer = (s.history || []).filter(function (h) { return !h.wrong && !h.revealed; }).length;
      if (s.mistakes >= 4) return 15 * Math.min(4, solvedByPlayer);
      return [100, 85, 70, 55][Math.max(0, Math.min(3, s.mistakes))];
    }
    if (game === 'sayi') {
      var d = Math.abs(s.best - s.target);
      if (d === 0) return 100;
      if (d <= 5) return 75;
      if (d <= 10) return 50;
      if (d <= 25) return 25;
      return 0;
    }
    if (game === 'besli') return 20 * Math.max(0, Math.min(5, s.score || 0));
    if (game === 'seker') {
      var sc = Number(s.score || 0);
      if (sc >= 3400) return 100;
      if (sc >= 2400) return 80;
      if (sc >= 1600) return 60;
      if (!(s.movesUsed > 0)) return 0;
      return Math.max(15, Math.min(45, Math.round(15 + 30 * Math.min(1, sc / 1600))));
    }
    return 0;
  }
  function gameWon(game, s) {
    if (!s || !s.finished) return false;
    if (game === 'alarm') return s.place === 1;
    if (game === 'kelime') return !!s.won;
    if (game === 'baglanti') return s.mistakes < 4;
    if (game === 'sayi') return Math.abs(s.best - s.target) === 0;
    if (game === 'besli') return s.score === 5;
    if (game === 'seker') return (s.score || 0) >= 2400;
    return false;
  }
  function gameMeta(game, s) {
    if (game === 'alarm') return { place: s.place || 4, players: s.players || 4 };
    if (game === 'kelime') return { tries: s.guesses.length, won: !!s.won };
    if (game === 'baglanti') return { mistakes: s.mistakes, solved: (s.history || []).filter(function (h) { return !h.wrong && !h.revealed; }).length };
    if (game === 'sayi') return { diff: Math.abs(s.best - s.target) };
    if (game === 'besli') return { correct: s.score || 0 };
    if (game === 'seker') { var s2 = Number(s.score || 0); return { score: s2, stars: s2 >= 3400 ? 3 : s2 >= 2400 ? 2 : s2 >= 1600 ? 1 : 0, moves: s.movesUsed || 0 }; }
    return {};
  }
  function dailyState(game, date) { return lsGet('d:' + game + ':' + date, null); }
  function dayPoints(date) {
    var sum = 0, done = 0, per = {};
    GAMES.forEach(function (g) {
      var p = gamePoints(g.id, dailyState(g.id, date));
      per[g.id] = p;
      if (p != null) { sum += p; done++; }
    });
    var bonus = done === DAILY_TOTAL ? BONUS : 0;
    return { sum: sum, done: done, bonus: bonus, total: sum + bonus, per: per };
  }
  function allDates() {
    var set = {};
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        var m = k && k.match(/^bbov:d:(alarm|baglanti|sayi|besli|seker):(\d{4}-\d{2}-\d{2})$/);
        if (m) set[m[2]] = true;
      }
    } catch (e) {}
    return Object.keys(set);
  }
  function localTotal() {
    return allDates().reduce(function (acc, d) { return acc + dayPoints(d).total; }, 0);
  }

  /* ---------- API ---------- */
  var api = { available: false, checked: false, config: { googleEnabled: false, googleClientId: '' } };
  var auth = { signedIn: false, user: null };

  function apiFetch(path, opts) {
    if (IS_FILE || typeof fetch !== 'function') return Promise.resolve(null);
    opts = opts || {};
    opts.credentials = 'same-origin';
    opts.cache = 'no-store';
    return fetch(path, opts).then(function (r) {
      var ct = r.headers.get('content-type') || '';
      if (ct.indexOf('application/json') < 0) return null;
      return r.json().then(function (j) { return { status: r.status, ok: r.ok, data: j }; }, function () { return null; });
    }).catch(function () { return null; });
  }
  function apiPost(path, body) {
    return apiFetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  }

  function initApi() {
    if (IS_FILE) { api.checked = true; return Promise.resolve(); }
    return Promise.all([apiFetch('/api/config'), apiFetch('/api/auth/me')]).then(function (res) {
      api.checked = true;
      if (res[0] && res[0].ok && res[0].data) { api.available = true; api.config = res[0].data; }
      if (res[1] && res[1].ok && res[1].data) { auth.signedIn = !!res[1].data.signedIn; auth.user = res[1].data.user || null; }
      renderAccount();
      if (auth.signedIn) syncScores(true);
      refreshVisible();
      if (!currentRoute() && document.getElementById('lb-mini')) loadMiniLeaderboard();
      if (api.config.googleEnabled && api.config.googleClientId) loadGis();
    });
  }
  function refreshMe() {
    return apiFetch('/api/auth/me').then(function (r) {
      if (r && r.ok && r.data) { auth.signedIn = !!r.data.signedIn; auth.user = r.data.user || null; renderAccount(); }
    });
  }

  /* ---------- Skor eşitleme ---------- */
  var syncing = false;
  function syncKey(date, game) { return date + ':' + game; }
  function syncScores(all) {
    if (!auth.signedIn || syncing) return Promise.resolve();
    var synced = lsGet('synced', {});
    var today = istanbulDate();
    var jobs = [];
    var dates = all ? allDates() : [today];
    dates.forEach(function (d) {
      GAMES.forEach(function (g) {
        var s = dailyState(g.id, d);
        var p = gamePoints(g.id, s);
        if (p == null) return;
        if (synced[syncKey(d, g.id)]) return;
        jobs.push({ date: d, game: g.id, points: p, won: gameWon(g.id, s), meta: gameMeta(g.id, s) });
      });
    });
    if (!jobs.length) return Promise.resolve();
    syncing = true;
    var bonusTotal = 0, savedAny = false;
    var chain = Promise.resolve();
    jobs.forEach(function (j) {
      chain = chain.then(function () {
        return apiPost('/api/score', { gameKey: j.game, puzzleDate: j.date, points: j.points, won: j.won, meta: j.meta }).then(function (r) {
          if (!r) return;
          if (r.status === 401) { auth.signedIn = false; auth.user = null; renderAccount(); return; }
          if (r.ok || r.status === 400) {
            // 400: tarih aralık dışı (ör. eski gün) — tekrar denenmez
            synced[syncKey(j.date, j.game)] = true;
          }
          if (r.ok && r.data) {
            if (r.data.saved) savedAny = true;
            bonusTotal += r.data.bonusAwarded || 0;
            if (auth.user) {
              auth.user.totalPoints = r.data.totalPoints;
              auth.user.gamesPlayed = r.data.gamesPlayed;
              auth.user.todayPoints = r.data.todayPoints;
              auth.user.rank = r.data.rank;
            }
          }
        });
      });
    });
    return chain.then(function () {
      lsSet('synced', synced);
      syncing = false;
      renderAccount();
      refreshVisible();
      if (bonusTotal) toast('🎉 ' + DAILY_TOTAL + '/' + DAILY_TOTAL + ' tamamlandı! +' + bonusTotal + ' bonus puan sıralamana eklendi.');
      else if (savedAny && all) toast('Puanların hesabına eşitlendi ✓');
    }, function () { syncing = false; });
  }

  /* ---------- Google Identity Services ---------- */
  var gisLoading = null;
  function loadGis() {
    if (gisLoading) return gisLoading;
    gisLoading = new Promise(function (resolve) {
      if (window.google && google.accounts && google.accounts.id) return resolve(true);
      var s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true; s.defer = true;
      s.onload = function () { resolve(true); };
      s.onerror = function () { resolve(false); };
      document.head.appendChild(s);
    });
    return gisLoading;
  }
  function onGoogleCredential(resp) {
    if (!resp || !resp.credential) return;
    apiPost('/api/auth/google', { credential: resp.credential }).then(function (r) {
      if (r && r.ok && r.data && r.data.user) {
        auth.signedIn = true; auth.user = r.data.user;
        try { if (modal.open) modal.close(); } catch (e) {}
        renderAccount();
        toast('Hoş geldin, ' + r.data.user.maskedName + '! 👋');
        syncScores(true).then(refreshMe).then(refreshVisible);
      } else {
        toast('Google ile giriş yapılamadı. Lütfen tekrar dene.');
      }
    });
  }
  function renderGoogleButton(container) {
    loadGis().then(function (ok) {
      if (!ok || !(window.google && google.accounts && google.accounts.id)) {
        container.innerHTML = '<p class="muted">Google giriş bileşeni yüklenemedi. Lütfen daha sonra tekrar dene.</p>';
        return;
      }
      google.accounts.id.initialize({ client_id: api.config.googleClientId, callback: onGoogleCredential, ux_mode: 'popup', auto_select: false });
      container.innerHTML = '';
      google.accounts.id.renderButton(container, { type: 'standard', theme: document.documentElement.getAttribute('data-theme') === 'dark' ? 'filled_black' : 'outline', size: 'large', text: 'signin_with', shape: 'pill', locale: 'tr', logo_alignment: 'left' });
    });
  }

  var GOOGLE_G = '<svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.4 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.2 5.5-4.7 7.2l7.6 5.9c4.4-4.1 6.9-10.1 6.9-17.6z"/><path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.7 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.3 0 11.7-2.1 15.6-5.7l-7.6-5.9c-2.1 1.4-4.8 2.3-8 2.3-6.3 0-11.6-3.9-13.5-9.4l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';

  function showLoginModal() {
    var enabled = api.available && api.config.googleEnabled && api.config.googleClientId;
    var h = '<div class="login-box">';
    if (enabled) {
      h += '<p>Google hesabınla giriş yap; puanların hesabına kaydedilsin ve <strong>maskeli genel sıralamada</strong> yerini al.</p>' +
        '<div id="gsi-btn" class="gsi-btn"><p class="muted">Google yükleniyor…</p></div>';
    } else if (!api.available && !IS_FILE && api.checked) {
      h += '<p>Giriş servisine şu an ulaşılamıyor. Puanların bu cihazda kaydedilmeye devam ediyor.</p>';
    } else if (IS_FILE) {
      h += '<p>Site dosyadan (çevrimdışı) açıldığı için giriş kullanılamıyor. Puanların bu cihazda kaydediliyor.</p>';
    } else {
      h += '<p><strong>Google ile giriş hazır</strong>, yalnızca etkinleştirilmeyi bekliyor. Bu sırada puanların bu cihazda otomatik olarak kaydediliyor.</p>' +
        '<p class="muted">Giriş açıldığında, bu cihazda tamamladığın günlük oyunların puanları hesabına otomatik aktarılacak.</p>';
    }
    h += '<div class="privacy-note">🔒 <strong>Gizlilik:</strong> Sıralamada kullanıcı adın her zaman maskeli gösterilir (ör. <em>Ö*** K***</em>). E-posta adresin ve kimlik bilgilerin saklanmaz ve paylaşılmaz.</div>' +
      '<div class="btn-row" style="margin-top:14px"><button type="button" class="btn btn-ghost" data-close-modal>Tamam</button></div></div>';
    openModal('Google ile Giriş', h);
    bindModalClose();
    if (enabled) renderGoogleButton(document.getElementById('gsi-btn'));
  }
  function bindModalClose() {
    document.querySelectorAll('[data-close-modal]').forEach(function (b) {
      b.addEventListener('click', function () { try { modal.close(); } catch (e) { modal.removeAttribute('open'); } });
    });
  }

  function showAccountModal() {
    var u = auth.user || {};
    var h = '<div class="acct-box">' +
      '<div class="acct-hero"><div class="acct-avatar">' + esc((u.maskedName || '?').charAt(0)) + '</div><div><div class="acct-name">' + esc(u.maskedName) + '</div><div class="muted">Sıralamada böyle görünürsün</div></div></div>' +
      '<div class="stat-grid"><div><div class="v">' + fmt(u.totalPoints) + '</div><div class="k">Toplam puan</div></div>' +
      '<div><div class="v">' + fmt(u.todayPoints) + '</div><div class="k">Bugün</div></div>' +
      '<div><div class="v">#' + fmt(u.rank) + '</div><div class="k">Sıralama</div></div>' +
      '<div><div class="v">' + fmt(u.gamesPlayed) + '</div><div class="k">Oyun</div></div></div>' +
      '<form id="nick-form" class="nick-form"><label for="nick-input"><strong>Takma ad</strong> <span class="muted">(isteğe bağlı)</span></label>' +
      '<div class="nick-row"><input id="nick-input" type="text" maxlength="30" placeholder="Örn. Bulmaca Ustası" autocomplete="off">' +
      '<button type="submit" class="btn btn-dark btn-sm">Kaydet</button></div>' +
      '<p class="muted small">Takma adın da sunucuda otomatik maskelenir (ör. <em>B*** U***</em>). Boş bırakıp kaydedersen Google adının maskeli hâline dönersin.</p></form>' +
      '<div class="privacy-note">🔒 E-posta adresin ve tam adın saklanmaz; sıralamada yalnızca maskeli adın görünür.</div>' +
      '<div class="btn-row" style="margin-top:14px"><a class="btn btn-primary" href="#/siralama" data-close-modal>🏆 Sıralamayı Gör</a><button type="button" class="btn btn-ghost" id="btn-logout">Çıkış Yap</button></div></div>';
    openModal('Hesabım', h);
    bindModalClose();
    document.getElementById('nick-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var v = document.getElementById('nick-input').value;
      apiPost('/api/auth/nickname', { nickname: v }).then(function (r) {
        if (r && r.ok && r.data && r.data.user) {
          auth.user = r.data.user; renderAccount();
          toast(v.trim() ? 'Takma adın maskeli olarak kaydedildi: ' + r.data.user.maskedName : 'Maskeli Google adına dönüldü.');
          showAccountModal();
          refreshVisible();
        } else toast('Takma ad kaydedilemedi.');
      });
    });
    document.getElementById('btn-logout').addEventListener('click', function () {
      apiPost('/api/auth/logout', {}).then(function () {
        auth.signedIn = false; auth.user = null;
        try { if (window.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect(); } catch (e) {}
        try { modal.close(); } catch (e) {}
        renderAccount(); refreshVisible();
        toast('Çıkış yapıldı.');
      });
    });
  }

  function renderAccount() {
    var box = document.getElementById('acct');
    if (!box) return;
    if (auth.signedIn && auth.user) {
      box.innerHTML = '<button type="button" class="acct-btn signed" id="acct-btn" aria-label="Hesabım: ' + esc(auth.user.maskedName) + '">' +
        '<span class="acct-badge">' + esc(auth.user.maskedName) + '</span><span class="acct-pts">⭐ ' + fmt(auth.user.totalPoints) + '</span></button>';
      document.getElementById('acct-btn').addEventListener('click', showAccountModal);
    } else {
      box.innerHTML = '<button type="button" class="acct-btn" id="acct-btn" aria-label="Google ile Giriş">' + GOOGLE_G + '<span class="acct-label">Google ile Giriş</span></button>';
      document.getElementById('acct-btn').addEventListener('click', showLoginModal);
    }
  }

  /* ---------- Oyun sonuç ekranına puan ---------- */
  function isPracticeView() {
    return !!document.querySelector('.mode-bar [data-mode="practice"].active');
  }
  function pointsBannerHtml(game) {
    if (isPracticeView()) {
      return '<div class="points-banner practice"><span class="pb-ico">🎲</span><div><strong>Serbest Oyna — alıştırma modu</strong><div class="pb-sub">Serbest turlar puan ve sıralamaya dahil edilmez. Puan için <em>Günün Bulmacası</em>nı (Alarm Kartı’nda <em>Günün Maçı</em>) oyna.</div></div></div>';
    }
    var today = istanbulDate();
    var s = dailyState(game, today);
    var p = gamePoints(game, s);
    if (p == null) return '';
    var dp = dayPoints(today);
    var h = '<div class="points-banner"><span class="pb-ico">⭐</span><div class="pb-main"><div class="pb-title">+' + p + ' puan</div>' +
      '<div class="pb-sub">Bugünkü puanın: <strong>' + fmt(dp.total) + '</strong> · ' + dp.done + '/' + DAILY_TOTAL + ' oyun tamamlandı</div>';
    if (dp.bonus) h += '<div class="pb-bonus">🎉 ' + DAILY_TOTAL + '/' + DAILY_TOTAL + ' Günün Tamamlayıcısı Bonusu: <strong>+' + BONUS + ' puan</strong></div>';
    else h += '<div class="pb-sub">' + DAILY_TOTAL + ' oyunu da bitir, <strong>+' + BONUS + ' bonus</strong> kazan!</div>';
    if (!auth.signedIn) h += '<div class="pb-sub">' + (api.available ? '<button type="button" class="link-btn" data-login>Google ile giriş yap</button>, puanların genel sıralamaya eklensin.' : 'Puanların bu cihazda saklanıyor.') + '</div>';
    h += '</div></div>';
    return h;
  }
  function decorateResults() {
    var gameEl = document.querySelector('.game[data-game]');
    if (!gameEl) return;
    var game = gameEl.getAttribute('data-game');
    gameEl.querySelectorAll('.result').forEach(function (res) {
      if (res.querySelector('.points-banner')) return;
      var html = pointsBannerHtml(game);
      if (!html) return;
      var sp = res.querySelector('.share-preview');
      var tmp = document.createElement('div');
      tmp.innerHTML = html;
      var banner = tmp.firstChild;
      if (sp) res.insertBefore(banner, sp); else res.appendChild(banner);
      var lb = banner.querySelector('[data-login]');
      if (lb) lb.addEventListener('click', showLoginModal);
      if (!isPracticeView()) decorateShare(res, game);
    });
  }
  function decorateShare(res, game) {
    var today = istanbulDate();
    var p = gamePoints(game, dailyState(game, today));
    if (p == null) return;
    var dp = dayPoints(today);
    res.querySelectorAll('[data-share]').forEach(function (b) {
      var t = b.getAttribute('data-share-text') || '';
      if (t.indexOf('⭐ Puan:') >= 0) return;
      var line = '⭐ Puan: +' + p + (dp.bonus ? ' · ' + DAILY_TOTAL + '/' + DAILY_TOTAL + ' Bonus: +' + dp.bonus : '') + ' · Bugün: ' + dp.total;
      var idx = t.lastIndexOf('\nhttp');
      t = idx >= 0 ? t.slice(0, idx) + '\n' + line + t.slice(idx) : t + '\n' + line;
      b.setAttribute('data-share-text', t);
      var sp = res.querySelector('.share-preview');
      if (sp) sp.textContent = t;
    });
  }

  /* ---------- Ana sayfa ekleri ---------- */
  function decorateHome() {
    var hero = document.querySelector('.hero-stats');
    if (!hero || document.getElementById('home-points')) return;
    var today = istanbulDate();
    var dp = dayPoints(today);
    var total = auth.signedIn && auth.user ? auth.user.totalPoints : localTotal();
    var todayPts = auth.signedIn && auth.user && auth.user.todayPoints > dp.total ? auth.user.todayPoints : dp.total;
    var a = document.createElement('div');
    a.className = 'stat-pill stat-points'; a.id = 'home-points';
    a.innerHTML = '<div class="k">Bugünkü Puan</div><div class="v">⭐ ' + fmt(todayPts) + '</div>' + (dp.bonus ? '<div class="pill-note">' + DAILY_TOTAL + '/' + DAILY_TOTAL + ' bonus +' + BONUS + ' dahil</div>' : '');
    var b = document.createElement('div');
    b.className = 'stat-pill stat-points';
    b.innerHTML = '<div class="k">Toplam Puan</div><div class="v">' + fmt(total) + '</div>' + (auth.signedIn && auth.user ? '<div class="pill-note">Sıralama: #' + fmt(auth.user.rank) + '</div>' : '<div class="pill-note">Bu cihazda</div>');
    hero.appendChild(a); hero.appendChild(b);
    hero.classList.add('hero-stats-5');

    // Günün özeti paylaşımına puan ekle
    var sb = document.getElementById('share-day');
    if (sb && !sb._ptsBound) {
      sb._ptsBound = true;
      sb.addEventListener('click', function () {
        setTimeout(function () {}, 0);
      }, true);
    }

    var cards = document.querySelector('.cards');
    if (cards && !document.getElementById('home-lb')) {
      var sec = document.createElement('section');
      sec.className = 'home-lb'; sec.id = 'home-lb';
      sec.innerHTML = '<div class="home-lb-head"><div><h2>🏆 Genel Sıralama</h2><p class="muted">Günün bulmacalarından puan topla, maskeli sıralamada yerini gör.</p></div>' +
        '<a class="btn btn-primary btn-sm" href="#/siralama">Sıralamayı Gör →</a></div>' +
        '<div class="lb-mini" id="lb-mini"><p class="muted">Sıralama yükleniyor…</p></div>' +
        (auth.signedIn ? '' : '<p class="lb-cta-note">' + (api.available ? '<button type="button" class="link-btn" data-login>Google ile giriş yap</button> ve puanlarınla sıralamaya katıl. ' : '') + 'Kullanıcı adları sıralamada her zaman maskeli gösterilir.</p>');
      cards.parentNode.insertBefore(sec, cards.nextSibling);
      var lg = sec.querySelector('[data-login]');
      if (lg) lg.addEventListener('click', showLoginModal);
      loadMiniLeaderboard();
    }
  }
  function loadMiniLeaderboard() {
    var el = document.getElementById('lb-mini');
    if (!el) return;
    if (IS_FILE || !api.available) {
      el.innerHTML = '<p class="muted">' + (IS_FILE ? 'Sıralama, site yayında açıldığında görünür. Puanların bu cihazda saklanıyor.' : 'Sıralamaya şu an ulaşılamıyor.') + '</p>';
      return;
    }
    apiFetch('/api/leaderboard?period=all').then(function (r) {
      el = document.getElementById('lb-mini');
      if (!el) return;
      if (!r || !r.ok || !r.data) { el.innerHTML = '<p class="muted">Sıralamaya şu an ulaşılamıyor.</p>'; return; }
      var list = (r.data.entries || []).slice(0, 3);
      if (!list.length) { el.innerHTML = '<p class="muted">Sıralama henüz boş — ilk sırayı sen al! 🥇</p>'; return; }
      el.innerHTML = list.map(function (e) { return lbRowHtml(e); }).join('');
    });
  }

  /* ---------- Sıralama sayfası ---------- */
  var lbPeriod = 'all';
  function lbRowHtml(e) {
    var medal = e.rank === 1 ? '🥇' : e.rank === 2 ? '🥈' : e.rank === 3 ? '🥉' : e.rank;
    return '<div class="lb-row' + (e.isMe ? ' me' : '') + '"><div class="lb-rank">' + medal + '</div>' +
      '<div class="lb-name">' + esc(e.maskedName) + (e.isMe ? ' <span class="lb-you">Sen</span>' : '') + '</div>' +
      '<div class="lb-games">' + fmt(e.gamesPlayed) + ' oyun</div>' +
      '<div class="lb-pts">' + fmt(e.points) + ' <small>puan</small></div></div>';
  }
  function scoringRulesHtml() {
    return '<details class="rules" open><summary>Puanlama Nasıl Hesaplanır?</summary>' +
      '<div class="rules-grid">' +
      '<div class="rule"><strong>🚨 Alarm Kartı</strong><ul><li>Günün Maçı: 3 bota karşı 4 kişilik maç</li><li>1. olup kazanan: 120</li><li>2. (finalde elenen): 75</li><li>3. elenen: 45</li><li>İlk elenen: 20 (katılım)</li></ul></div>' +
      '<div class="rule"><strong>🟨 Bağlantı Kur</strong><ul><li>0 hata: 100</li><li>1 hata: 85</li><li>2 hata: 70</li><li>3 hata: 55</li><li>Bitirememe: çözülen her grup için 15</li></ul></div>' +
      '<div class="rule"><strong>🎯 Sayı Avı</strong><ul><li>Tam isabet: 100</li><li>±1–5: 75</li><li>±6–10: 50</li><li>±11–25: 25</li><li>±25 üzeri: 0</li></ul></div>' +
      '<div class="rule"><strong>🟪 Günün 5\'lisi</strong><ul><li>Her doğru cevap: 20</li><li>En fazla: 100</li></ul></div>' +
      '<div class="rule"><strong>🍬 Şeker Patlat</strong><ul><li>Günün Bölümü: 25 hamle</li><li>3 yıldız (3.400+): 100</li><li>2 yıldız / hedef (2.400+): 80</li><li>1 yıldız (1.600+): 60</li><li>Hedef altı: puana orantılı 15–45</li></ul></div>' +
      '</div>' +
      '<p class="rule-bonus">🏅 <strong>' + DAILY_TOTAL + '/' + DAILY_TOTAL + ' Günün Tamamlayıcısı Bonusu:</strong> Aynı gün ' + DAILY_TOTAL + ' oyunun hepsini bitirirsen <strong>+50 puan</strong>!</p>' +
      '<p class="muted small">Yalnızca <strong>Günün Bulmacası</strong> (Alarm Kartı’nda <strong>Günün Maçı</strong>) puan kazandırır ve sıralamaya eklenir. <strong>Serbest Oyna</strong> alıştırma içindir. Her günlük bulmaca yalnızca bir kez sayılır. Günler Türkiye saatiyle (UTC+3) belirlenir; “Bu Hafta” pazartesi başlar.</p>' +
      '</details>';
  }
  function renderLeaderboard() {
    document.querySelectorAll('[data-nav]').forEach(function (a) { a.classList.toggle('active', a.getAttribute('data-nav') === 'siralama'); });
    var tabs = [['all', 'Tüm Zamanlar'], ['week', 'Bu Hafta'], ['today', 'Bugün']];
    var today = istanbulDate();
    var dp = dayPoints(today);
    var h = '<section class="lb-page"><div class="lb-title"><div class="eyebrow">🏆 Maskeli Genel Sıralama</div><h1>Genel Sıralama</h1>' +
      '<p class="lead muted">Günün bulmacalarını çöz, puan topla, zirveye oyna.</p></div>' +
      '<div class="lb-me">' +
      '<div class="stat-pill"><div class="k">Bugünkü Puan</div><div class="v">⭐ ' + fmt(auth.signedIn && auth.user ? Math.max(auth.user.todayPoints || 0, dp.total) : dp.total) + '</div></div>' +
      '<div class="stat-pill"><div class="k">Toplam Puan</div><div class="v">' + fmt(auth.signedIn && auth.user ? auth.user.totalPoints : localTotal()) + '</div></div>' +
      '<div class="stat-pill"><div class="k">' + (auth.signedIn ? 'Sıralaman' : 'Hesap') + '</div><div class="v">' + (auth.signedIn && auth.user ? '#' + fmt(auth.user.rank) : '<button type="button" class="btn btn-sm btn-dark" data-login>Google ile Giriş</button>') + '</div>' +
      (auth.signedIn && auth.user ? '<div class="pill-note">' + esc(auth.user.maskedName) + '</div>' : '<div class="pill-note">Sıralamaya katıl</div>') + '</div>' +
      '</div>' +
      '<div class="lb-tabs" role="tablist">' + tabs.map(function (t) { return '<button type="button" role="tab" data-period="' + t[0] + '" class="' + (t[0] === lbPeriod ? 'active' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>' +
      '<div class="lb-table" id="lb-table"><div class="lb-head"><div>#</div><div>Oyuncu</div><div>Çözülen</div><div>Puan</div></div><div id="lb-rows"><p class="muted lb-empty">Yükleniyor…</p></div></div>' +
      '<div id="lb-me-out"></div>' +
      '<p class="privacy-note">🔒 Kişisel verilerin korunması gereği sıralamada tüm kullanıcı adları maskeli gösterilir; e-posta ve kimlik bilgileri saklanmaz ve paylaşılmaz.</p>' +
      scoringRulesHtml() + '</section>';
    document.getElementById('app').innerHTML = h;
    document.querySelectorAll('[data-login]').forEach(function (b) { b.addEventListener('click', showLoginModal); });
    document.querySelectorAll('[data-period]').forEach(function (b) {
      b.addEventListener('click', function () {
        lbPeriod = b.getAttribute('data-period');
        document.querySelectorAll('[data-period]').forEach(function (x) { x.classList.toggle('active', x === b); });
        loadLeaderboard();
      });
    });
    loadLeaderboard();
  }
  function loadLeaderboard() {
    var rows = document.getElementById('lb-rows');
    if (!rows) return;
    if (IS_FILE || (api.checked && !api.available)) {
      rows.innerHTML = '<p class="muted lb-empty">' + (IS_FILE ? 'Sıralama, site yayında açıldığında burada görünür. Puanların bu cihazda saklanıyor.' : 'Sıralamaya şu an ulaşılamıyor. Lütfen daha sonra tekrar dene.') + '</p>';
      return;
    }
    var want = lbPeriod;
    apiFetch('/api/leaderboard?period=' + encodeURIComponent(want)).then(function (r) {
      rows = document.getElementById('lb-rows');
      if (!rows || want !== lbPeriod) return;
      if (!r || !r.ok || !r.data) { rows.innerHTML = '<p class="muted lb-empty">Sıralamaya şu an ulaşılamıyor. Lütfen daha sonra tekrar dene.</p>'; return; }
      var list = r.data.entries || [];
      rows.innerHTML = list.length ? list.map(lbRowHtml).join('') : '<p class="muted lb-empty">Bu dönemde henüz puan kazanan yok. İlk sırayı sen al! 🥇</p>';
      var out = document.getElementById('lb-me-out');
      if (out) {
        var me = r.data.me;
        out.innerHTML = me && !list.some(function (e) { return e.isMe; }) ? '<div class="lb-out-note">Senin sıran:</div>' + lbRowHtml(me) : '';
      }
    });
  }

  function currentRoute() { return location.hash.replace(/^#\/?/, ''); }
  function refreshVisible() {
    var r = currentRoute();
    if (r === 'siralama') renderLeaderboard();
    else if (!r) { decorateHome(); }
    else decorateResults();
  }

  /* ---------- Yönlendirme kancası ---------- */
  function onRoute() {
    if (currentRoute() === 'siralama') {
      renderLeaderboard();
      window.scrollTo(0, 0);
      // app.js sıralama rotasında ana sayfayı çizer; biz üstüne yazarız
      return;
    }
    scheduleDecorate();
  }
  var decoTimer = null;
  function scheduleDecorate() {
    clearTimeout(decoTimer);
    decoTimer = setTimeout(function () {
      decorateHome();
      decorateResults();
      if (auth.signedIn) syncScores(false);
    }, 0);
  }
  window.addEventListener('hashchange', onRoute);

  // Oyun bitişleri: sonuç ekranı DOM'a eklendiğinde puan bandını yerleştir
  var mo = new MutationObserver(function () {
    if (currentRoute() === 'siralama') {
      // app.js sayaç/gün değişiminde ana sayfayı yeniden çizebilir
      if (!document.querySelector('.lb-page')) renderLeaderboard();
      return;
    }
    decorateResults();
    if (!currentRoute() && !document.getElementById('home-points') && document.querySelector('.hero-stats')) decorateHome();
  });
  mo.observe(document.getElementById('app'), { childList: true, subtree: true });

  // Gün özeti paylaşımına puan satırı eklemek için paylaşım metnini yakalayamayız; bunun yerine
  // ana sayfadaki paylaşım düğmesine basıldığında metni kendimiz oluştururuz.
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#share-day');
    if (!b || b.disabled) return;
    e.preventDefault(); e.stopImmediatePropagation();
    shareDayWithPoints();
  }, true);

  function summaryFor(game, s) {
    if (!s || !s.finished) return s ? 'Devam ediyor' : 'Oynanmadı';
    if (game === 'alarm') { var apl = s.place || 4; return ({ 1: '🏆', 2: '🥈', 3: '🥉', 4: '🚨' })[apl] + ' ' + apl + '. sıra'; }
    if (game === 'kelime') return s.won ? s.guesses.length + '/6' : 'X/6';
    if (game === 'baglanti') return s.mistakes < 4 ? '4/4 grup · ' + s.mistakes + ' hata' : (s.history || []).filter(function (h) { return !h.wrong && !h.revealed; }).length + '/4 grup';
    if (game === 'sayi') { var d = Math.abs(s.best - s.target); return d === 0 ? '🎯 Tam İsabet' : '±' + d; }
    if (game === 'besli') return s.score + '/5';
    if (game === 'seker') { var ssc = s.score || 0; var sst = ssc >= 3400 ? 3 : ssc >= 2400 ? 2 : ssc >= 1600 ? 1 : 0; return ['☆☆☆', '⭐☆☆', '⭐⭐☆', '⭐⭐⭐'][sst] + ' ' + fmt(ssc); }
    return '';
  }
  function shareDayWithPoints() {
    var today = istanbulDate();
    var no = window.BBOV && BBOV.puzzleNo ? BBOV.puzzleNo(today) : '';
    var p = today.split('-');
    var lines = ['🎲 Burada Bir Oyun Var · #' + no, '📅 ' + p[2] + '.' + p[1] + '.' + p[0]];
    var done = 0;
    GAMES.forEach(function (g) {
      var s = dailyState(g.id, today);
      var pts = gamePoints(g.id, s);
      if (pts != null) done++;
      lines.push(g.name + ': ' + summaryFor(g.id, s) + (pts != null ? ' · +' + pts : ''));
    });
    var dp = dayPoints(today);
    lines.push('⭐ Bugünkü puan: ' + dp.total + (dp.bonus ? ' (' + DAILY_TOTAL + '/' + DAILY_TOTAL + ' bonus +' + dp.bonus + ' dahil)' : '') + ' · ' + done + '/' + DAILY_TOTAL);
    lines.push('https://www.buradabiroyunvar.com');
    var text = lines.join('\n');
    if (navigator.share) {
      navigator.share({ text: text }).then(function () {}, function (err) { if (!(err && err.name === 'AbortError')) copyText(text); });
    } else copyText(text);
  }
  function copyText(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) { toast('Sonuç panoya kopyalandı ✓'); return; }
    } catch (e) {}
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { toast('Sonuç panoya kopyalandı ✓'); }, function () { try { prompt('Kopyalamak için:', text); } catch (e) {} });
    else { try { prompt('Kopyalamak için:', text); } catch (e) {} }
  }

  renderAccount();
  onRoute();
  initApi().then(function () { onRoute(); });

  window.BBOV_POINTS = { gamePoints: gamePoints, dayPoints: dayPoints, localTotal: localTotal };
})();
