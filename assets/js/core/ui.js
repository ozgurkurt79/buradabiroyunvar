// Ortak arayüz parçaları: kaçış, sayı biçimi, bildirim, pencere, paylaşım.
export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmt = n => { try { return Number(n || 0).toLocaleString('tr-TR'); } catch (e) { return String(n || 0); } };
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

let toastTimer;
export function toast(msg) {
  const t = $('#toast'); if (!t) return;
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

const modal = () => $('#modal');
export function openModal(title, html) {
  const m = modal();
  $('#modal-title').textContent = title;
  $('#modal-body').innerHTML = html;
  if (typeof m.showModal === 'function') { if (!m.open) m.showModal(); } else m.setAttribute('open', '');
  return $('#modal-body');
}
export function closeModal() { const m = modal(); try { m.close(); } catch (e) { m.removeAttribute('open'); } }
export function initModal() {
  const m = modal();
  $('#modal-close').addEventListener('click', closeModal);
  m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close-modal]')) closeModal(); });
}

function copyText(text) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove();
    if (ok) return Promise.resolve(true);
  } catch (e) {}
  if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(() => true, () => false);
  return Promise.resolve(false);
}
export function share(text) {
  const copy = () => copyText(text).then(ok => ok ? toast('Sonuç panoya kopyalandı ✓') :
    openModal('Sonucu kopyala', '<p>Metni seçip kopyalayabilirsin:</p><textarea class="copy-box" readonly rows="7">' + esc(text) + '</textarea>'));
  if (navigator.share) navigator.share({ text }).catch(err => { if (!(err && err.name === 'AbortError')) copy(); });
  else copy();
}
