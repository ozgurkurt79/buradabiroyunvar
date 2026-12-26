// Türkiye saati (UTC+3) ile gün hesapları.
const IST = 3 * 3600 * 1000, DAY = 86400000;
export const pad = n => (n < 10 ? '0' : '') + n;
export function istanbulDate(now = Date.now()) {
  const d = new Date(now + IST);
  return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
}
export function daySerial(s) { const [y, m, d] = s.split('-').map(Number); return Math.floor(Date.UTC(y, m - 1, d) / DAY); }
export function shiftDate(s, days) {
  const d = new Date((daySerial(s) + days) * DAY);
  return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
}
export function msToMidnight() { return DAY - ((Date.now() + IST) % DAY); }
export function countdown() {
  const s = Math.floor(msToMidnight() / 1000);
  return pad(Math.floor(s / 3600)) + ':' + pad(Math.floor((s % 3600) / 60)) + ':' + pad(s % 60);
}
export function turkishDate(s) {
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12));
  try {
    return new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(dt) + ' ' +
      new Intl.DateTimeFormat('tr-TR', { weekday: 'long', timeZone: 'UTC' }).format(dt);
  } catch (e) { return s; }
}
export function shortDate(s) { const p = s.split('-'); return p[2] + '.' + p[1] + '.' + p[0]; }
