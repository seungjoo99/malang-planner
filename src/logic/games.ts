/** What the mini-games share: coins with one daily cap across all of them, and the best score of each. */
import { REWARD } from '../data/catalog';
import type { AppState, GameId } from '../data/types';
import { dayLog } from './rewards';

export const GAMES: GameId[] = ['fish', 'cake', 'pairs', 'pop'];

/** Coins a finished game is worth before the daily cap. A pairs score is a number of tries, so fewer is better. */
export function coinsFor(id: GameId, score: number): number {
  if (id === 'pairs') return score <= 12 ? 5 : score <= 16 ? 4 : score <= 20 ? 3 : 2;
  return Math.floor(score / REWARD.gamePointsPerCoin[id]);
}

export function gameCoinsLeft(s: AppState, day: string): number {
  return Math.max(0, REWARD.gameCoinsPerDay - (dayLog(s, day).gameCoins ?? 0));
}

export function isBest(s: AppState, id: GameId, score: number): boolean {
  const old = s.gameBest?.[id];
  if (id === 'pairs') return old === undefined || score < old;
  return score > (old ?? 0);
}

/** Pay for a finished game (up to the daily cap) and keep the best score. */
export function finishGame(s: AppState, day: string, id: GameId, score: number): { state: AppState; coins: number; best: boolean } {
  if (!s.profile) return { state: s, coins: 0, best: false };
  const best = isBest(s, id, score);
  const coins = Math.min(gameCoinsLeft(s, day), coinsFor(id, score));
  const log = dayLog(s, day);
  return {
    state: {
      ...s,
      gameBest: best ? { ...(s.gameBest ?? {}), [id]: score } : s.gameBest ?? {},
      profile: { ...s.profile, coins: s.profile.coins + coins },
      dayLogs: { ...s.dayLogs, [day]: { ...log, gameCoins: (log.gameCoins ?? 0) + coins, coinsEarned: log.coinsEarned + coins } },
    },
    coins, best,
  };
}
