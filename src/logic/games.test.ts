import { describe, expect, it } from 'vitest';
import { emptyState } from '../data/defaults';
import type { AppState } from '../data/types';
import { bakeOf, newFish, tapFish, tickFish } from './fish';
import { finishGame, gameCoinsLeft } from './games';
import { flip, hide, newPairs } from './pairs';
import { BOXES, COLS, groupAt, newPop, pop, ROWS, type Macaron } from './pop';

const D = '2026-12-16';
function base(): AppState {
  return { ...emptyState('ko'), profile: { name: 'a', shopName: 'b', species: 'cat', outfit: 'apron', stars: 0, coins: 0, streak: 0, lastClosedDate: null, createdAt: 0 } };
}
/** Small seeded generator, so a failing board can be made again. */
const seeded = (a: number) => () => { a = (a * 1664525 + 1013904223) % 4294967296; return a / 4294967296; };

describe('coins and best scores', () => {
  it('shares one daily cap across the games', () => {
    let r = finishGame(base(), D, 'cake', 13);
    expect(r).toMatchObject({ coins: 6, best: true });
    r = finishGame(r.state, D, 'pairs', 11);
    expect(r.coins).toBe(4);
    expect(gameCoinsLeft(r.state, D)).toBe(0);
    r = finishGame(r.state, D, 'fish', 30);
    expect(r).toMatchObject({ coins: 0, best: true });
    expect(r.state.profile!.coins).toBe(10);
    expect(r.state.dayLogs[D].coinsEarned).toBe(10);
  });
  it('keeps the fewest tries for pairs and the most points elsewhere', () => {
    let s = finishGame(base(), D, 'pairs', 15).state;
    expect(finishGame(s, D, 'pairs', 18).best).toBe(false);
    s = finishGame(s, D, 'pairs', 12).state;
    s = finishGame(s, D, 'cake', 9).state;
    s = finishGame(s, D, 'cake', 5).state;
    expect(s.gameBest).toEqual({ pairs: 12, cake: 9 });
  });
});

describe('bungeoppang', () => {
  const mid = () => 0.375; // rate 1
  it('goes pour, flip, sold, and ignores a tap that is too early', () => {
    let g = tapFish(newFish(), 0, mid).game;
    expect(tapFish(g, 0).did).toBe('early');
    g = tickFish(g, 3);
    expect(bakeOf(g.moulds[0])).toBe('ready');
    let r = tapFish(g, 0); expect(r.did).toBe('flip');
    r = tapFish(tickFish(r.game, 3), 0);
    expect(r.did).toBe('sold');
    expect(r.game).toMatchObject({ sold: 1, combo: 1 });
    expect(bakeOf(r.game.moulds[0])).toBe('empty');
  });
  it('burns when left too long, and ends when the time is up', () => {
    const g = tickFish(tapFish(newFish(), 2, mid).game, 6);
    expect(bakeOf(g.moulds[2])).toBe('burnt');
    expect(tapFish(g, 2).game).toMatchObject({ sold: 0, burnt: 1 });
    const end = tickFish(g, 60);
    expect(end.over).toBe(true);
    expect(tapFish(end, 0).did).toBe('none');
  });
});

describe('pairs', () => {
  it('deals two of each and finishes when all are found', () => {
    let g = newPairs(8, seeded(3));
    expect([...g.cards].sort((a, b) => a - b)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7]);
    for (let k = 0; k < 8; k++) for (const i of g.cards.flatMap((c, j) => (c === k ? [j] : []))) g = flip(g, i).game;
    expect(g).toMatchObject({ tries: 8, over: true });
  });
  it('turns a wrong pair back, and the same card twice is not a try', () => {
    let g = { ...newPairs(2), cards: [0, 1, 0, 1] };
    g = flip(g, 0).game;
    expect(flip(g, 0).game.tries).toBe(0);
    const r = flip(g, 1);
    expect(r.hit).toBe(false);
    expect(hide(r.game).open).toEqual([]);
    expect(flip(r.game, 2).game.open).toEqual([2]);
  });
});

describe('macaron pop', () => {
  it('does not join groups across the side edges', () => {
    const cells: Macaron[] = Array.from({ length: COLS * ROWS }, (_, id) => ({ id, f: (id % COLS + Math.floor(id / COLS)) % 2 }));
    cells[COLS - 1] = { id: 900, f: 3 }; cells[COLS] = { id: 901, f: 3 };
    expect(groupAt(cells, COLS - 1)).toEqual([COLS - 1]);
  });
  it('keeps the board full with unique ids and always playable, for exactly the boxes given', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const rand = seeded(seed);
      let g = newPop(rand), taps = 0;
      while (!g.over) {
        const i = g.cells.findIndex((_, k) => groupAt(g.cells, k).length > 1);
        expect(i).toBeGreaterThanOrEqual(0);
        const n = groupAt(g.cells, i).length;
        const r = pop(g, i, rand);
        expect(r.game.score - g.score).toBe(n * (n - 1));
        g = r.game; taps++;
        expect(new Set(g.cells.map((c) => c.id)).size).toBe(COLS * ROWS);
      }
      expect(taps).toBe(BOXES);
    }
  });
  it('makes the ones above fall', () => {
    const cells: Macaron[] = Array.from({ length: COLS * ROWS }, (_, id) => ({ id, f: (id % COLS + Math.floor(id / COLS)) % 2 }));
    const bottom = (ROWS - 1) * COLS;
    cells[bottom].f = 2; cells[bottom + 1].f = 2;
    const above = cells[bottom - COLS].id;
    const r = pop({ cells, nextId: 1000, score: 0, boxes: 3, over: false }, bottom, () => 0);
    expect(r.n).toBe(2);
    expect(r.game.cells[bottom].id).toBe(above);
  });
});
