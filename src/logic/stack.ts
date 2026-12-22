/**
 * Cake tower, the break-time mini-game: a cake layer slides over the tower and a tap drops it.
 * Whatever hangs over the layer below is cut off; missing it completely ends the game.
 * Pure functions only; drawing lives in screens/CakeGame.tsx.
 */
import { REWARD } from '../data/catalog';
import type { AppState } from '../data/types';
import { dayLog } from './rewards';

export const BOARD_W = 96;
export const START_W = 44;
/** Off by this many pixels or fewer still counts as a perfect drop. */
const PERFECT = 2;
/** From this many perfect drops in a row, the layer grows back a little each time. */
const GROW_FROM = 3;
const GROW_BY = 4;
const MIN_W = 3;

export interface Layer { x: number; w: number }
export interface StackGame {
  layers: Layer[];
  cur: Layer & { dir: 1 | -1 };
  /** Layers stacked on the base. */
  score: number;
  /** Perfect drops in a row. */
  combo: number;
  over: boolean;
}

export function newGame(): StackGame {
  return {
    layers: [{ x: (BOARD_W - START_W) / 2, w: START_W }],
    cur: { x: 0, w: START_W, dir: 1 },
    score: 0, combo: 0, over: false,
  };
}

/** Pixels per second; a bit faster with every layer. */
export function speedOf(score: number): number {
  return Math.min(92, 34 + score * 1.8);
}

export function tick(g: StackGame, seconds: number): StackGame {
  if (g.over) return g;
  const max = BOARD_W - g.cur.w;
  let x = g.cur.x + g.cur.dir * speedOf(g.score) * seconds;
  let dir = g.cur.dir;
  if (x >= max) { x = max; dir = -1; } else if (x <= 0) { x = 0; dir = 1; }
  return { ...g, cur: { ...g.cur, x, dir } };
}

/** Drop the sliding layer. `cut` is the piece that falls off, if any. */
export function drop(g: StackGame): { game: StackGame; perfect: boolean; cut?: Layer } {
  if (g.over) return { game: g, perfect: false };
  const top = g.layers[g.layers.length - 1];
  const x = Math.round(g.cur.x);
  const w = g.cur.w;
  const left = Math.max(x, top.x);
  const right = Math.min(x + w, top.x + top.w);
  const off = x - top.x;
  const perfect = Math.abs(off) <= PERFECT;
  if (!perfect && right - left < MIN_W) return { game: { ...g, over: true }, perfect: false, cut: { x, w } };

  let placed: Layer = { x: left, w: right - left };
  let combo = 0;
  if (perfect) {
    combo = g.combo + 1;
    placed = { ...top };
    if (combo >= GROW_FROM) {
      const nw = Math.min(START_W, top.w + GROW_BY);
      placed = { x: Math.max(0, Math.min(BOARD_W - nw, top.x - Math.floor((nw - top.w) / 2))), w: nw };
    }
  }
  const score = g.score + 1;
  const fromLeft = score % 2 === 0;
  return {
    game: {
      layers: [...g.layers, placed],
      cur: { w: placed.w, x: fromLeft ? 0 : BOARD_W - placed.w, dir: fromLeft ? 1 : -1 },
      score, combo, over: false,
    },
    perfect,
    cut: perfect ? undefined : off < 0 ? { x, w: left - x } : { x: right, w: x + w - right },
  };
}

/** Coins still to be had from the game today. */
export function gameCoinsLeft(s: AppState, day: string): number {
  return Math.max(0, REWARD.gameCoinsPerDay - (dayLog(s, day).gameCoins ?? 0));
}

/** Pay for a finished game (up to the daily cap) and keep the best score. */
export function finishGame(s: AppState, day: string, score: number): { state: AppState; coins: number; best: boolean } {
  if (!s.profile) return { state: s, coins: 0, best: false };
  const best = score > (s.game?.best ?? 0);
  const coins = Math.min(gameCoinsLeft(s, day), Math.floor(score / REWARD.gameLayersPerCoin));
  const log = dayLog(s, day);
  return {
    state: {
      ...s,
      game: { best: Math.max(score, s.game?.best ?? 0) },
      profile: { ...s.profile, coins: s.profile.coins + coins },
      dayLogs: { ...s.dayLogs, [day]: { ...log, gameCoins: (log.gameCoins ?? 0) + coins, coinsEarned: log.coinsEarned + coins } },
    },
    coins, best,
  };
}
