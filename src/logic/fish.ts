/**
 * Bungeoppang griddle: six moulds bake at their own pace. Pour, flip when golden, take out when golden.
 * Too early does nothing; too late burns. Pure functions only.
 */
export const FISH_SECONDS = 45;
export const MOULDS = 6;
const READY_AT = 2.4;
const BURNT_AT = 5;

export interface Mould { side: 0 | 1 | 2; heat: number; rate: number }
export interface FishGame { moulds: Mould[]; left: number; sold: number; burnt: number; combo: number; over: boolean }
export type Bake = 'empty' | 'raw' | 'ready' | 'burnt';
export type FishTap = 'pour' | 'early' | 'flip' | 'sold' | 'clear' | 'none';

const EMPTY: Mould = { side: 0, heat: 0, rate: 1 };

export function newFish(): FishGame {
  return { moulds: Array.from({ length: MOULDS }, () => EMPTY), left: FISH_SECONDS, sold: 0, burnt: 0, combo: 0, over: false };
}

export function bakeOf(m: Mould): Bake {
  if (!m.side) return 'empty';
  return m.heat >= BURNT_AT ? 'burnt' : m.heat >= READY_AT ? 'ready' : 'raw';
}

export function tickFish(g: FishGame, seconds: number): FishGame {
  if (g.over) return g;
  const left = Math.max(0, g.left - seconds);
  // the griddle gets a little hotter toward the end
  const hot = 1 + (1 - left / FISH_SECONDS) * 0.35;
  const moulds = g.moulds.map((m) => (m.side ? { ...m, heat: m.heat + seconds * m.rate * hot } : m));
  return { ...g, left, moulds, over: left === 0 };
}

export function tapFish(g: FishGame, i: number, rand: () => number = Math.random): { game: FishGame; did: FishTap } {
  const m = g.moulds[i];
  if (g.over || !m) return { game: g, did: 'none' };
  const put = (n: Mould, more: Partial<FishGame> = {}): FishGame => ({ ...g, ...more, moulds: g.moulds.map((x, j) => (j === i ? n : x)) });
  switch (bakeOf(m)) {
    case 'empty': return { game: put({ side: 1, heat: 0, rate: 0.85 + rand() * 0.4 }), did: 'pour' };
    case 'raw': return { game: g, did: 'early' };
    case 'burnt': return { game: put(EMPTY, { burnt: g.burnt + 1, combo: 0 }), did: 'clear' };
    default:
      if (m.side === 1) return { game: put({ ...m, side: 2, heat: 0 }), did: 'flip' };
      return { game: put(EMPTY, { sold: g.sold + 1, combo: g.combo + 1 }), did: 'sold' };
  }
}
