/** Find the regulars: sixteen cards, eight customers, two of each. Pure functions only. */
export interface PairsGame { cards: number[]; open: number[]; found: number[]; tries: number; over: boolean }

export function newPairs(kinds = 8, rand: () => number = Math.random): PairsGame {
  const cards = Array.from({ length: kinds * 2 }, (_, i) => i >> 1);
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return { cards, open: [], found: [], tries: 0, over: false };
}

/** Turn a card over. A wrong pair stays open until `hide`, or until the next card is turned. */
export function flip(g: PairsGame, i: number): { game: PairsGame; hit: boolean | null } {
  if (g.over || i < 0 || i >= g.cards.length || g.found.includes(g.cards[i])) return { game: g, hit: null };
  if (g.open.length === 2) return { game: { ...g, open: [i] }, hit: null };
  if (g.open.includes(i)) return { game: g, hit: null };
  if (!g.open.length) return { game: { ...g, open: [i] }, hit: null };
  const hit = g.cards[g.open[0]] === g.cards[i];
  const found = hit ? [...g.found, g.cards[i]] : g.found;
  return { game: { ...g, open: hit ? [] : [g.open[0], i], found, tries: g.tries + 1, over: found.length * 2 === g.cards.length }, hit };
}

export function hide(g: PairsGame): PairsGame {
  return g.open.length === 2 ? { ...g, open: [] } : g;
}
