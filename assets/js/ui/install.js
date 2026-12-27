// Telefona kurulum: hizmet çalışanını kaydeder ve tarayıcı izin verdiğinde "Telefona ekle" kutusunu gösterir.
import { LIVE } from '../core/config.js';
import { openModal, $ } from '../core/ui.js';

let deferred = null;
const standalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);

export function initInstall() {
  if (LIVE && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
  }
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; refreshInstallButton(); });
  window.addEventListener('appinstalled', () => { deferred = null; refreshInstallButton(); });
}

export const canOfferInstall = () => !standalone() && (!!deferred || isIOS());

export function refreshInstallButton() {
  const box = $('#install-box');
  if (box) box.hidden = !canOfferInstall();
}

export function installNow() {
  if (deferred) {
    deferred.prompt();
    deferred.userChoice.finally(() => { deferred = null; refreshInstallButton(); });
    return;
  }
  openModal('Telefona ekle', `<p>iPhone ya da iPad'de siteyi ana ekrana eklemek için:</p>
<ol><li>Safari'de <strong>Paylaş</strong> düğmesine dokun.</li><li><strong>Ana Ekrana Ekle</strong>'yi seç.</li><li><strong>Ekle</strong>'ye dokun.</li></ol>
<p class="muted">Sonra oyunlar ana ekrandaki simgeden açılır; internet yokken de oynanabilir (giriş ve sıralama için internet gerekir).</p>`);
}
