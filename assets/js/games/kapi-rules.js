// Dokuz Kapı: oyunun kuralları (ekrandan bağımsız). Tek oyunculu ekran ve oda sunucusu aynı kuralları kullanır.
export const SLOTS = 9;
export const DECK = 52;
export const rankOf = c => (c % 13) + 1;          // As = 1 … Papaz = 13
export const suitOf = c => Math.floor(c / 13);    // yalnızca görünüm için

export function shuffledDeck(random = Math.random) {
  const d = [...Array(DECK).keys()];
  for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}
// slots: her kapıdaki en üst kart ve açık/kapalı durumu; next: destede sıradaki kartın yeri
export function newTable(deck) {
  return { slots: deck.slice(0, SLOTS).map(c => ({ card: c, open: true, n: 1 })), next: SLOTS };
}
export const remaining = t => DECK - t.next;
export const openCount = t => t.slots.filter(s => s.open).length;
// Deste bittiyse kazanıldı; destede kart varken dokuz kapı da kapandıysa kaybedildi.
export const tableState = t => t.next >= DECK ? 'won' : openCount(t) === 0 ? 'lost' : 'play';

// dir: 'b' = Büyük, 'k' = Küçük. Eşit kart doğru sayılır. Masayı değiştirir, hamlenin özetini döndürür.
export function guess(table, deck, slot, dir) {
  const s = table.slots[slot];
  if (!s || !s.open || (dir !== 'b' && dir !== 'k') || tableState(table) !== 'play') return null;
  const prev = s.card, card = deck[table.next];
  const a = rankOf(prev), b = rankOf(card);
  const ok = a === b || (dir === 'b' ? b > a : b < a);
  table.next++; s.card = card; s.n++;
  if (!ok) s.open = false;
  return { slot, dir, prev, card, ok, tie: a === b };
}
