// Tarayıcıda saklama. Anahtarlar eski siteyle aynı (bbov:...), böylece oyuncuların ilerlemesi korunur.
const P = 'bbov:';
export function get(k, def = null) { try { const v = localStorage.getItem(P + k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } }
export function set(k, v) { try { localStorage.setItem(P + k, JSON.stringify(v)); } catch (e) {} }
export const daily = (game, date) => get('d:' + game + ':' + date);
export const saveDaily = (game, date, s) => set('d:' + game + ':' + date, s);
// Bir oyunun saklanan tüm günleri: [tarih, durum]
export function eachDaily(game) {
  const out = [];
  try {
    const pre = P + 'd:' + game + ':';
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(pre)) { const s = get(k.slice(P.length)); if (s) out.push([k.slice(pre.length), s]); }
    }
  } catch (e) {}
  return out;
}
