// Dokuz Kapı: ekranlar. Tek oyunculu oyun tarayıcıda, odalar /api/kart sunucusunda oynanır.
// Günlük oyunlardan değildir: puan, seri ve sıralama hesabına girmez.
import { SITE, LIVE } from '../core/config.js';
import { get, set } from '../core/store.js';
import { href } from '../core/router.js';
import { esc, toast, share, $, $$ } from '../core/ui.js';
import { showHelp } from '../ui/help.js';
import { shuffledDeck, newTable, guess, tableState, remaining, openCount, rankOf, suitOf } from './kapi-rules.js';

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const RANK_NAMES = ['As', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Vale', 'Kız', 'Papaz'];
const SUITS = ['♠', '♥', '♣', '♦'];
const label = c => RANK_NAMES[rankOf(c) - 1];
const MODES = {
  team: ['🔁 Takım oyunu', 'Ortak masada sırayla oynanır. Yanlış bilen elenir; en son elenen kazanır.'],
  race: ['⏱️ Zamana karşı', 'Herkese aynı kartlar, ayrı masa. Desteyi en hızlı bitiren kazanır.']
};
const ERRORS = {
  room_not_found: 'Bu koda ait bir oda yok. Kodu kontrol et; eski odalar kapanır.',
  room_full: 'Oda dolu (en fazla 6 oyuncu).',
  already_started: 'Bu odada oyun çoktan başlamış.',
  not_in_room: 'Bu odadan çıkmışsın.',
  need_two: 'Başlamak için en az 2 oyuncu gerekiyor.',
  only_host: 'Bunu yalnızca oda kurucusu yapabilir.',
  not_your_turn: 'Sıra sende değil.',
  busy: 'Sunucu yoğun, bir daha dene.',
  offline: 'Çevrimiçi odalara şu an ulaşılamıyor. Biraz sonra tekrar dene; tek başına oyun her zaman açık.'
};

// ---------- Sunucu ----------
async function request(path, body) {
  const opts = { cache: 'no-store', credentials: 'omit' };
  if (body) Object.assign(opts, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const r = await fetch('/api/kart' + path, opts);
  if ((r.headers.get('content-type') || '').indexOf('application/json') < 0) throw new Error('offline');
  return r.json();
}
// Önizleme, sunucu yerine tarayıcı içinde çalışan bir deneme odası takar.
const transport = () => window.BBOV_KAPI_SERVER || (LIVE ? request : null);
async function call(path, body) {
  const t = transport();
  if (!t) return { error: 'offline' };
  try { return await t(path, body); } catch (e) { return { error: 'offline' }; }
}

// ---------- Durum ----------
let root = null, screen = 'menu', sel = null, busy = false, error = '', flash = null;
let solo = null;                    // { deck, table, last }
let session = null, room = null;    // session: { code, id, token }
let pollTimer = null, clockTimer = null, skew = 0, generation = 0;
const form = { name: get('kapi:name', ''), code: '', mode: 'team' };

const ss = {
  get() { try { return JSON.parse(sessionStorage.getItem('bbov:kapi:oda')); } catch (e) { return null; } },
  set(v) { try { v ? sessionStorage.setItem('bbov:kapi:oda', JSON.stringify(v)) : sessionStorage.removeItem('bbov:kapi:oda'); } catch (e) {} }
};

// ---------- Çizim parçaları ----------
function face(c, extra = '') {
  const red = suitOf(c) % 2 === 1;
  return `<span class="dk-card${red ? ' red' : ''}${extra}"><i>${RANKS[rankOf(c) - 1]}<small>${SUITS[suitOf(c)]}</small></i><b>${SUITS[suitOf(c)]}</b><i class="rev">${RANKS[rankOf(c) - 1]}<small>${SUITS[suitOf(c)]}</small></i></span>`;
}
function grid(table, canPlay) {
  return '<div class="dk-grid" role="group" aria-label="Dokuz kapı">' + table.slots.map((s, i) => {
    const hit = flash && flash.slot === i ? (flash.ok ? ' hit' : ' miss') : '';
    if (!s.open) return `<div class="dk-slot closed${hit}" role="img" aria-label="${i + 1}. kapı kapandı"><span class="dk-card back"><b>🔒</b></span><em title="Kapıdaki kart sayısı">${s.n}</em></div>`;
    return `<button type="button" class="dk-slot${sel === i ? ' sel' : ''}${hit}" data-slot="${i}"${canPlay ? '' : ' disabled'} aria-pressed="${sel === i}" aria-label="${i + 1}. kapı: ${label(s.card)}">${face(s.card)}<em title="Kapıdaki kart sayısı">${s.n}</em></button>`;
  }).join('') + '</div>';
}
function lastLine(last, who) {
  if (!last) return '';
  const what = last.dir === 'b' ? 'büyük' : 'küçük';
  const res = last.ok ? (last.tie ? 'Eşit geldi, doğru sayılır ✓' : 'Doğru ✓') : 'Yanlış, kapı kapandı ✗';
  return `${who ? esc(who) + ': ' : ''}<b>${label(last.prev)}</b> için “${what}” → <b>${label(last.card)}</b> çıktı. ${res}`;
}
function playArea(table, canPlay, message, tone) {
  const s = sel != null ? table.slots[sel] : null;
  const ready = canPlay && s && s.open && !busy;
  return `<div class="dk-status"><span class="dk-deck"><span class="dk-card back mini"></span> Destede <b>${remaining(table)}</b></span><span>Açık kapı <b>${openCount(table)}</b>/9</span></div>
    <p class="message dk-msg${tone ? ' ' + tone : ''}" aria-live="polite">${message}</p>
    ${grid(table, canPlay)}
    <div class="dk-actions">
      <button type="button" class="btn dk-low" data-dir="k"${ready ? '' : ' disabled'}>▼ Küçük</button>
      <button type="button" class="btn dk-high" data-dir="b"${ready ? '' : ' disabled'}>Büyük ▲</button>
    </div>`;
}
const head = sub => `<a class="back" href="${href('')}">← Tüm oyunlar</a>
  <div class="game-head"><div><h1>Dokuz Kapı</h1><p class="sub">${esc(sub)}</p></div><button type="button" class="btn btn-ghost btn-sm" data-help>Nasıl oynanır?</button></div>`;
// Oyun sırasında başlık tek satır: masanın tamamı telefona sığsın.
const bar = sub => `<div class="dk-bar"><a href="${href('')}" aria-label="Tüm oyunlar">←</a><div><h1>Dokuz Kapı</h1><p>${esc(sub)}</p></div><button type="button" class="btn btn-ghost btn-sm" data-help aria-label="Nasıl oynanır?">?</button></div>`;
const errorBox = () => error ? `<p class="note note-yellow" role="alert">${esc(error)}</p>` : '';
const clock = ms => { const t = Math.max(0, ms) / 1000, m = Math.floor(t / 60); return m + ':' + (t % 60 < 10 ? '0' : '') + (t % 60).toFixed(1).replace('.', ','); };

// ---------- Ekranlar ----------
function menuHtml() {
  const st = get('kapi:stats', { played: 0, won: 0 }), saved = get('kapi:solo', null);
  const going = saved && tableState(saved.table) === 'play' && saved.table.next > 9;
  return head('Büyük mü, küçük mü? Kapıları açık tut.') + errorBox() +
    `<div class="panel dk-panel"><h2>Tek başına</h2><p class="muted">43 kartlık desteyi, dokuz kapının hepsi kapanmadan bitir.</p>
      <div class="dk-row">${going ? '<button type="button" class="btn btn-primary" data-do="resume">Devam et</button><button type="button" class="btn btn-ghost" data-do="solo">Yeni oyun</button>' : '<button type="button" class="btn btn-primary" data-do="solo">Oyna</button>'}
      ${st.played ? `<span class="muted small">${st.played} oyun · ${st.won} galibiyet</span>` : ''}</div></div>
    <div class="panel dk-panel"><h2>Arkadaşlarınla</h2><p class="muted">2–6 kişi, oda koduyla.</p>
      <label class="dk-field"><span>Adın</span><input type="text" id="dk-name" maxlength="16" autocomplete="off" placeholder="Örn: Deniz" value="${esc(form.name)}"></label>
      <fieldset class="dk-modes"><legend>Yeni oda için mod</legend>${Object.entries(MODES).map(([id, [n, d]]) =>
        `<label class="${form.mode === id ? 'on' : ''}"><input type="radio" name="dk-mode" value="${id}"${form.mode === id ? ' checked' : ''}><span><b>${n}</b><small>${d}</small></span></label>`).join('')}</fieldset>
      <button type="button" class="btn btn-primary dk-wide" data-do="create"${busy ? ' disabled' : ''}>Oda kur</button>
      <div class="dk-or">ya da davet koduyla katıl</div>
      <div class="dk-join"><input type="text" id="dk-code" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="KOD" aria-label="Davet kodu" value="${esc(form.code)}"><button type="button" class="btn btn-dark" data-do="join"${busy ? ' disabled' : ''}>Katıl</button></div>
    </div>`;
}

function soloHtml() {
  const t = solo.table, st = tableState(t);
  let msg = solo.last ? lastLine(solo.last) : sel == null ? 'Bir kart seç, sonra tahmin et.' : 'Sıradaki kart daha mı büyük, daha mı küçük?';
  let h = bar('Tek başına');
  if (st !== 'play') h += `<div class="result"><h2>${st === 'won' ? '🎉 Kazandın!' : 'Kapılar kapandı'}</h2>
    <p>${st === 'won' ? `Desteyi bitirdin, <strong>${openCount(t)}</strong> kapı açık kaldı.` : `Destede <strong>${remaining(t)}</strong> kart kaldı.`}</p>
    <div class="btn-row"><button type="button" class="btn btn-primary" data-do="solo">Yeni oyun</button><button type="button" class="btn btn-ghost" data-do="share">📤 Paylaş</button></div></div>`;
  h += playArea(t, st === 'play', msg, solo.last ? (solo.last.ok ? 'good' : 'warn') : '');
  return h + '<p class="dk-leave"><button type="button" class="link-btn" data-do="menu">← Dokuz Kapı menüsü</button></p>';
}

function lobbyHtml() {
  const isHost = room.host === room.you;
  return head(MODES[room.mode][0] + ' · bekleme odası') + errorBox() +
    `<div class="panel dk-panel dk-center"><span class="muted small">Davet kodu</span><div class="dk-code">${esc(room.code)}</div>
      <div class="btn-row"><button type="button" class="btn btn-ghost btn-sm" data-do="invite">🔗 Davet bağlantısını paylaş</button></div>
      <p class="muted small">${MODES[room.mode][1]}</p></div>
    <div class="panel dk-panel"><h2>Oyuncular (${room.players.length}/6)</h2><ul class="dk-players">${room.players.map(p =>
      `<li><b>${esc(p.name)}</b>${p.id === room.you ? '<span class="you">Sen</span>' : ''}${p.id === room.host ? '<span class="chip">Kurucu</span>' : ''}</li>`).join('')}</ul>
      ${isHost ? `<button type="button" class="btn btn-primary dk-wide" data-do="start"${room.players.length < 2 || busy ? ' disabled' : ''}>${room.players.length < 2 ? 'En az 2 oyuncu gerekiyor' : 'Oyunu başlat'}</button>` : '<p class="muted">Kurucunun oyunu başlatması bekleniyor…</p>'}</div>
    <p class="dk-leave"><button type="button" class="link-btn" data-do="leave">Odadan ayrıl</button></p>`;
}

const nameOf = id => (room.players.find(p => p.id === id) || {}).name || 'Oyuncu';
function teamHtml() {
  const me = room.players.find(p => p.id === room.you);
  const mine = room.turn === room.you, over = room.status === 'over';
  const solo1 = room.players.filter(p => p.alive).length === 1;
  const turnText = over ? 'Oyun bitti' : mine ? 'Sıra sende' : 'Sıra: ' + nameOf(room.turn);
  const msg = room.last ? lastLine(room.last, room.last.by === room.you ? 'Sen' : nameOf(room.last.by)) : mine ? 'Bir kart seç, sonra tahmin et.' : '';
  return bar('Takım oyunu · oda ' + room.code) + errorBox() +
    `<div class="dk-turn${mine ? ' mine' : ''}" role="status">${esc(turnText)}${!over && me && !me.alive ? ' · elendin, izliyorsun' : ''}${!over && solo1 && me && me.alive ? ' · tek kaldın, sonuna kadar oyna' : ''}</div>` +
    (over ? rankingHtml() : '') +
    playArea(room.table, mine && !over, msg, room.last ? (room.last.ok ? 'good' : 'warn') : '') +
    `<ul class="dk-chips">${room.players.map(p => `<li class="${p.id === room.turn ? 'turn' : ''}${p.alive ? '' : ' out'}">${esc(p.name)}${p.alive ? '' : p.gone ? ' · ayrıldı' : ' · elendi'}</li>`).join('')}</ul>
    <p class="dk-leave"><button type="button" class="link-btn" data-do="leave">Odadan ayrıl</button></p>`;
}

function raceHtml() {
  const me = room.players.find(p => p.id === room.you), over = room.status === 'over';
  const wait = room.startAt - (Date.now() + skew);
  const done = me && me.done;
  let top = `<div class="dk-turn mine"><span class="dk-clock" id="dk-clock">${done ? clock(done.time) : wait > 0 ? 'Hazır ol: ' + Math.ceil(wait / 1000) : clock(-wait)}</span></div>`;
  let body = '';
  if (over) body = rankingHtml();
  else if (done) body = `<div class="result"><h2>${done.state === 'won' ? '🎉 Desteyi bitirdin!' : 'Kapılar kapandı'}</h2><p>${done.state === 'won' ? 'Süren: <strong>' + clock(done.time) + '</strong>' : 'Destende <strong>' + done.remaining + '</strong> kart kaldı'}. Diğerlerinin bitirmesi bekleniyor…</p></div>`;
  const msg = me && me.done ? (room.last ? lastLine(room.last) : '') : wait > 0 ? 'Herkese aynı kartlar dağıtıldı.' : room.last ? lastLine(room.last) : 'Bir kart seç, sonra tahmin et.';
  const state = p => p.done ? (p.done.state === 'won' ? '✓ ' + clock(p.done.time) : p.done.state === 'left' ? 'ayrıldı' : 'kapandı · ' + p.done.remaining + ' kart') : p.remaining + ' kart · ' + p.open + ' kapı';
  return bar('Zamana karşı · oda ' + room.code) + errorBox() + (over ? '' : top) + body +
    (room.table ? playArea(room.table, !over && !done && wait <= 0, msg, room.last ? (room.last.ok ? 'good' : 'warn') : '') : '') +
    (over ? '' : `<ul class="dk-players dk-live">${room.players.map(p => `<li><b>${esc(p.name)}</b><span>${state(p)}</span></li>`).join('')}</ul>`) +
    '<p class="dk-leave"><button type="button" class="link-btn" data-do="leave">Odadan ayrıl</button></p>';
}

function rankingHtml() {
  const rows = room.ranking.map(r => {
    const medal = r.rank === 1 ? '🥇' : r.rank === 2 ? '🥈' : r.rank === 3 ? '🥉' : r.rank + '.';
    const info = room.mode === 'team' ? (r.survived ? 'sona kaldı' : 'elendi') : r.state === 'won' ? clock(r.time) : r.state === 'left' ? 'ayrıldı' : r.remaining + ' kart kaldı';
    return `<li${r.id === room.you ? ' class="me"' : ''}><i>${medal}</i><b>${esc(r.name)}</b><span>${info}</span></li>`;
  }).join('');
  return `<div class="result"><h2>Sıralama</h2><ol class="dk-rank">${rows}</ol><div class="btn-row">${room.host === room.you
    ? '<button type="button" class="btn btn-primary" data-do="again">Tekrar oyna</button>'
    : '<span class="muted small">Kurucu “Tekrar oyna” derse yeni oyun burada açılır.</span>'}<button type="button" class="btn btn-ghost" data-do="share">📤 Paylaş</button></div></div>`;
}

// ---------- Çizim ve olaylar ----------
function render() {
  if (!root || !root.isConnected) return;
  const act = document.activeElement;
  let keep = '';
  if (act && root.contains(act)) keep = act.id ? '#' + act.id : act.dataset.slot != null ? '[data-slot="' + act.dataset.slot + '"]' : act.dataset.dir ? '[data-dir="' + act.dataset.dir + '"]' : '';
  const caret = keep && act.selectionStart;
  root.innerHTML = screen === 'solo' ? soloHtml() : screen === 'room' && room ? (room.status === 'lobby' ? lobbyHtml() : room.mode === 'team' ? teamHtml() : raceHtml()) : menuHtml();
  if (keep) {
    const el = root.querySelector(keep);
    if (el && !el.disabled) { el.focus({ preventScroll: true }); if (typeof caret === 'number') try { el.setSelectionRange(caret, caret); } catch (e) {} }
  }
}

function onClick(e) {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.help != null) return showHelp('dokuz');
  if (t.dataset.slot != null) { sel = +t.dataset.slot; return render(); }
  if (t.dataset.dir) return play(t.dataset.dir);
  const d = t.dataset.do;
  if (d === 'solo') startSolo();
  else if (d === 'resume') { solo = get('kapi:solo', null); screen = 'solo'; sel = null; flash = null; render(); }
  else if (d === 'menu') { screen = 'menu'; sel = null; flash = null; render(); }
  else if (d === 'create') enterRoom('/rooms', { mode: form.mode });
  else if (d === 'join') joinByCode();
  else if (d === 'leave') leaveRoom();
  else if (d === 'start' || d === 'again') sendAct({ type: d });
  else if (d === 'invite') invite();
  else if (d === 'share') shareResult();
}
function onInput(e) {
  if (e.target.id === 'dk-name') { form.name = e.target.value; set('kapi:name', form.name); }
  else if (e.target.id === 'dk-code') { form.code = e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  else if (e.target.name === 'dk-mode') { form.mode = e.target.value; $$('.dk-modes label', root).forEach(l => l.classList.toggle('on', l.contains(e.target))); }
}
function onKey(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) {
    if (e.key === 'Enter' && e.target.id === 'dk-code') joinByCode();
    return;
  }
  const k = e.key.toLocaleLowerCase('tr');
  if (k === 'b' || k === 'k') { const btn = root.querySelector('[data-dir="' + k + '"]'); if (btn && !btn.disabled) { e.preventDefault(); play(k); } }
}

function showFlash(last) {
  if (!last) return;
  flash = { slot: last.slot, ok: last.ok };
  const f = flash;
  setTimeout(() => { if (flash === f) { flash = null; if (root) $$('.dk-slot.hit, .dk-slot.miss', root).forEach(x => x.classList.remove('hit', 'miss')); } }, 700);
}

// ---------- Tek oyuncu ----------
function startSolo() {
  const deck = shuffledDeck();
  solo = { deck, table: newTable(deck), last: null };
  set('kapi:solo', solo);
  screen = 'solo'; sel = null; flash = null; error = ''; render();
}
function play(dir) {
  if (sel == null || busy) return;
  if (screen === 'solo') {
    const r = guess(solo.table, solo.deck, sel, dir);
    if (!r) return;
    solo.last = r; showFlash(r);
    if (!r.ok) sel = null;
    set('kapi:solo', solo);
    const st = tableState(solo.table);
    if (st !== 'play') { const s = get('kapi:stats', { played: 0, won: 0 }); s.played++; if (st === 'won') s.won++; set('kapi:stats', s); sel = null; render(); return window.scrollTo(0, 0); }
    return render();
  }
  sendAct({ type: 'guess', slot: sel, dir, next: room.table.next });
}

// ---------- Oda ----------
function apply(next) {
  if (!next) return;
  if (room && next.code === room.code && next.seq < room.seq) return;   // geç gelen eski cevap
  skew = next.now - Date.now();
  const changed = !room || next.seq !== room.seq || next.status !== room.status;
  if (room && next.game !== room.game) { sel = null; flash = null; }
  if (changed && next.last && room && next.table && room.table && next.table.next !== room.table.next) showFlash(next.last);
  const ended = room && room.status !== next.status && next.status !== 'lobby';   // oyun başladı ya da bitti: başa kaydır
  room = next;
  if (sel != null && room.table && !(room.table.slots[sel] && room.table.slots[sel].open)) sel = null;
  if (changed) render();
  if (ended) window.scrollTo(0, 0);
}
function fail(code) {
  if (code === 'room_not_found' || code === 'not_in_room') { forget(); screen = 'menu'; }
  else if (code === 'stale' || code === 'too_early') return;
  error = ERRORS[code] || 'Bir şeyler ters gitti, bir daha dene.';
  render();
}
async function enterRoom(path, extra) {
  if (busy) return;
  if (!form.name.trim()) { error = 'Önce adını yaz.'; render(); const i = $('#dk-name', root); if (i) i.focus(); return; }
  busy = true; error = ''; render();
  const gen = generation, r = await call(path, { name: form.name.trim(), ...extra });
  busy = false;
  if (gen !== generation) return;
  if (r.error) return fail(r.error);
  session = { code: r.room.code, id: r.id, token: r.token };
  ss.set(session);
  room = null; screen = 'room'; sel = null;
  apply(r.room); poll();
}
function joinByCode() {
  const code = form.code.trim().toUpperCase();
  if (code.length !== 5) { error = 'Davet kodu 5 karakterdir.'; return render(); }
  enterRoom('/rooms/' + code + '/join', {});
}
async function sendAct(body) {
  if (busy || !session) return;
  busy = true; error = ''; render();
  const gen = generation, r = await call('/rooms/' + session.code + '/act', { id: session.id, token: session.token, ...body });
  busy = false;
  if (gen !== generation) return;
  if (r.error) { fail(r.error); if (session) { render(); refresh(); } return; }
  apply(r.room); render();
}
async function refresh() {
  if (!session) return;
  const gen = generation, s = session;
  const r = await call('/rooms/' + s.code + '?id=' + encodeURIComponent(s.id) + '&token=' + encodeURIComponent(s.token));
  if (gen !== generation || s !== session) return;
  if (r.error === 'offline' || r.error === 'server' || r.error === 'busy') { if (error !== ERRORS.offline) { error = ERRORS.offline; render(); } return; }
  if (r.error) return fail(r.error);
  if (error === ERRORS.offline) { error = ''; render(); }
  apply(r.room);
}
function poll() {
  clearTimeout(pollTimer);
  const gen = generation;
  const delay = !room || document.hidden ? 4000 : room.status === 'play' ? (room.mode === 'team' ? 1200 : 1800) : 2000;
  pollTimer = setTimeout(async () => { await refresh(); if (gen === generation && session) poll(); }, delay);
}
function tick() {
  if (screen !== 'room' || !room || room.mode !== 'race' || room.status !== 'play') return;
  const me = room.players.find(p => p.id === room.you), el = $('#dk-clock', root);
  if (!el || !me || me.done) return;
  const wait = room.startAt - (Date.now() + skew);
  if (wait > 0) el.textContent = 'Hazır ol: ' + Math.ceil(wait / 1000);
  else { el.textContent = clock(-wait); if (root.querySelector('.dk-slot[data-slot]:disabled')) render(); }
}
function forget() { session = null; room = null; sel = null; ss.set(null); clearTimeout(pollTimer); }
function leaveRoom() {
  const s = session;
  if (s) call('/rooms/' + s.code + '/act', { id: s.id, token: s.token, type: 'leave' });
  forget(); screen = 'menu'; error = ''; render();
}
function invite() {
  const url = SITE + '/dokuz-kapi?oda=' + room.code;
  share('Dokuz Kapı oynayalım! Oda kodu: ' + room.code + '\n' + url);
}
function shareResult() {
  let text = '🚪 Dokuz Kapı · ';
  if (screen === 'solo') {
    const t = solo.table;
    text += tableState(t) === 'won' ? 'desteyi bitirdim, ' + openCount(t) + ' kapım açık kaldı! 🎉' : 'destede ' + remaining(t) + ' kart kala kapandım.';
  } else {
    const me = room.ranking.find(r => r.id === room.you);
    text += MODES[room.mode][0].slice(MODES[room.mode][0].indexOf(' ') + 1) + ': ' + room.players.length + ' kişide ' + me.rank + '. oldum.';
  }
  share(text + '\n' + SITE + '/dokuz-kapi');
}

// ---------- Giriş / çıkış ----------
export function renderKapi(app, query = '') {
  leaveKapi();
  app.innerHTML = '<div class="wrap game dk" data-game="kapi"></div>';
  root = app.firstChild;
  root.addEventListener('click', onClick);
  root.addEventListener('input', onInput);
  root.addEventListener('keydown', onKey);
  error = ''; busy = false; sel = null; flash = null; screen = 'menu';
  const code = (new URLSearchParams(query).get('oda') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  const saved = ss.get();
  if (saved && (!code || code === saved.code)) {
    session = saved; screen = 'room'; room = null;
    render(); refresh().then(() => { if (session) poll(); });
  } else {
    if (code) form.code = code;
    render();
    if (code && form.name) toast('Kod hazır: “Katıl”a dokun.');
    else if (code) toast('Adını yaz, sonra “Katıl”a dokun.');
  }
  clockTimer = setInterval(tick, 100);
}
export function leaveKapi() {
  generation++;
  clearTimeout(pollTimer); clearInterval(clockTimer);
  if (root) { root.removeEventListener('click', onClick); root.removeEventListener('input', onInput); root.removeEventListener('keydown', onKey); }
  root = null; session = null; room = null; busy = false;
}
