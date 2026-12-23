/**
 * Reward engine. Every coin and star change goes through here, never through screen code.
 * All functions are pure: they take a state and return a new one.
 */
import { DEX_STARS, LEVEL_STARS, MAX_LEVEL, REWARD } from '../data/catalog';
import type { AppState, DayLog, Habit, Item } from '../data/types';
import { addDays } from './dates';
import { isLight, isOff } from './planner';

export function emptyDayLog(): DayLog {
  return { coinsByTask: {}, paidCount: 0, chests: [], coinsEarned: 0, starsEarned: 0, closed: false };
}

export function dayLog(s: AppState, day: string): DayLog {
  return s.dayLogs[day] ?? emptyDayLog();
}

/** Tasks that line up at the shop today: planned for today, done today, or left over from earlier days. */
export function todayTasks(s: AppState, day: string): Item[] {
  return s.items
    .filter((it) => it.kind === 'task' && !it.repeat && !it.missed)
    .filter((it) => (it.done ? it.doneDate === day : it.seriesId ? it.date === day : it.date <= day))
    .sort((a, b) => Number(a.done) - Number(b.done) || (a.time ?? '99').localeCompare(b.time ?? '99') || a.createdAt - b.createdAt);
}

export function isCarriedOver(it: Item, day: string): boolean {
  return !it.done && it.date < day;
}

/** Today's rate counts today's orders and anything finished today; left-over orders never drag it down. */
export function progress(s: AppState, day: string) {
  const list = todayTasks(s, day).filter((t) => t.done || t.date === day);
  // a to-do with a sub-list counts as its sub-items, not as one more order on top of them
  const units = (t: Item) => t.steps.length || 1;
  const doneUnits = (t: Item) => (t.done ? units(t) : t.steps.filter((x) => x.done).length);
  const done = list.reduce((a, t) => a + doneUnits(t), 0);
  const total = list.reduce((a, t) => a + units(t), 0);
  // on a light day (painted period) half the orders count as a full day
  const goal = isLight(s, day) ? Math.max(1, Math.ceil(total / 2)) : total;
  const pct = total === 0 ? 0 : Math.min(100, Math.round((done / goal) * 100));
  return { done, total, pct, goal };
}

export function levelOf(stars: number) {
  let level = 1;
  for (let l = 1; l <= MAX_LEVEL; l++) if (stars >= LEVEL_STARS[l]) level = l;
  const cur = LEVEL_STARS[level];
  const next = level < MAX_LEVEL ? LEVEL_STARS[level + 1] : cur;
  const frac = next === cur ? 1 : (stars - cur) / (next - cur);
  return { level, cur, next, frac, toNext: Math.max(0, next - stars) };
}

function withDay(s: AppState, day: string, f: (d: DayLog) => DayLog): AppState {
  return { ...s, dayLogs: { ...s.dayLogs, [day]: f(dayLog(s, day)) } };
}

function addWallet(s: AppState, coins: number, stars: number, day: string): AppState {
  if (!s.profile) return s;
  const profile = { ...s.profile, coins: Math.max(0, s.profile.coins + coins), stars: Math.max(0, s.profile.stars + stars) };
  let dex = s.dex;
  for (const n of DEX_STARS) {
    if (profile.stars >= n && !dex[String(n)]) dex = { ...dex, [String(n)]: day };
  }
  return { ...s, profile, dex };
}

export function taskCoins(it: Item): number {
  return REWARD.taskCoins + REWARD.stepCoins * it.steps.length;
}

export function completeTask(s: AppState, id: string, day: string): { state: AppState; coins: number; stars: number; first: boolean } {
  const it = s.items.find((x) => x.id === id);
  if (!it || it.done) return { state: s, coins: 0, stars: 0, first: false };
  const log = dayLog(s, day);
  const coins = log.paidCount < REWARD.maxPaidTasksPerDay ? taskCoins(it) : 0;
  const starsSoFar = Object.values(log.starsByTask ?? {}).reduce((a, b) => a + b, 0);
  const stars = starsSoFar < REWARD.maxTaskStarsPerDay ? REWARD.taskStars : 0;
  let next: AppState = {
    ...s,
    items: s.items.map((x) => (x.id === id ? { ...x, done: true, doneDate: day, steps: x.steps.map((st) => ({ ...st, done: true })) } : x)),
  };
  next = withDay(next, day, (d) => ({
    ...d,
    coinsByTask: { ...d.coinsByTask, [id]: coins },
    starsByTask: { ...(d.starsByTask ?? {}), [id]: stars },
    paidCount: d.paidCount + (coins > 0 ? 1 : 0),
    coinsEarned: d.coinsEarned + coins,
    starsEarned: d.starsEarned + stars,
    shows: (d.shows ?? 0) + 1,
  }));
  next = addWallet(next, coins, stars, day);
  return { state: next, coins, stars, first: (log.shows ?? 0) === 0 };
}

/** Undo a completion: coins paid for it today come back out; opened chests stay opened. */
export function undoTask(s: AppState, id: string, day: string): AppState {
  const it = s.items.find((x) => x.id === id);
  if (!it || !it.done) return s;
  const paidDay = it.doneDate ?? day;
  const log = dayLog(s, paidDay);
  const coins = log.coinsByTask[id] ?? 0;
  const stars = log.starsByTask?.[id] ?? 0;
  let next: AppState = {
    ...s,
    items: s.items.map((x) => (x.id === id ? { ...x, done: false, doneDate: undefined, steps: x.steps.map((st) => ({ ...st, done: false })) } : x)),
  };
  next = withDay(next, paidDay, (d) => {
    const { [id]: _drop, ...rest } = d.coinsByTask;
    const { [id]: _dropS, ...restS } = d.starsByTask ?? {};
    return { ...d, coinsByTask: rest, starsByTask: restS, paidCount: Math.max(0, d.paidCount - (coins > 0 ? 1 : 0)), coinsEarned: Math.max(0, d.coinsEarned - coins), starsEarned: Math.max(0, d.starsEarned - stars) };
  });
  return addWallet(next, -coins, -stars, day);
}

export function toggleStep(s: AppState, id: string, idx: number): AppState {
  return {
    ...s,
    items: s.items.map((x) => (x.id === id ? { ...x, steps: x.steps.map((st, i) => (i === idx ? { ...st, done: !st.done } : st)) } : x)),
  };
}

/** With only one or two orders, a single box at 100% keeps the reward from popping all at once. */
export function activeChests(total: number) {
  return total < 3 ? REWARD.chests.filter((c) => c.at === 100) : REWARD.chests;
}

export function readyChests(s: AppState, day: string): number[] {
  const { pct, total } = progress(s, day);
  if (total === 0) return [];
  const opened = dayLog(s, day).chests;
  return activeChests(total).filter((c) => pct >= c.at && !opened.includes(c.at)).map((c) => c.at);
}

export function openChest(s: AppState, day: string, at: number): { state: AppState; coins: number; stars: number } {
  const chest = REWARD.chests.find((c) => c.at === at);
  if (!chest || !readyChests(s, day).includes(at)) return { state: s, coins: 0, stars: 0 };
  let next = withDay(s, day, (d) => ({
    ...d,
    chests: [...d.chests, at],
    coinsEarned: d.coinsEarned + chest.coins,
    starsEarned: d.starsEarned + chest.stars,
  }));
  next = addWallet(next, chest.coins, chest.stars, day);
  return { state: next, coins: chest.coins, stars: chest.stars };
}

/** Set today's value for a habit. Reaching the target pays once; dropping below takes it back. */
export function setHabit(s: AppState, habitId: string, value: number, day: string): { state: AppState; coins: number } {
  const habit = s.habits.find((h) => h.id === habitId);
  if (!habit) return { state: s, coins: 0 };
  const key = `habit:${habitId}`;
  const v = Math.max(0, value);
  let next: AppState = { ...s, habitLogs: { ...s.habitLogs, [day]: { ...(s.habitLogs[day] ?? {}), [habitId]: v } } };
  const paid = dayLog(next, day).coinsByTask[key] ?? 0;
  const reached = v >= habit.target;
  let delta = 0;
  if (reached && !paid) delta = REWARD.habitCoins;
  if (!reached && paid) delta = -paid;
  if (delta !== 0) {
    next = withDay(next, day, (d) => {
      const map = { ...d.coinsByTask };
      if (delta > 0) map[key] = delta;
      else delete map[key];
      return { ...d, coinsByTask: map, coinsEarned: Math.max(0, d.coinsEarned + delta) };
    });
    next = addWallet(next, delta, 0, day);
  }
  return { state: next, coins: delta };
}

/** Record an exercise that isn't on the daily list: it shows on that day only, already done.
 *  Only the first one of a day gives coins, so adding more isn't a way to collect them. */
export function addDayHabit(s: AppState, habit: Habit, day: string): { state: AppState; coins: number } {
  const paid = dayLog(s, day).coinsByTask;
  const next: AppState = { ...s, habits: [...s.habits, { ...habit, day }] };
  if (s.habits.some((h) => h.day === day && paid[`habit:${h.id}`])) {
    return { state: { ...next, habitLogs: { ...s.habitLogs, [day]: { ...(s.habitLogs[day] ?? {}), [habit.id]: habit.target } } }, coins: 0 };
  }
  return setHabit(next, habit.id, habit.target, day);
}

/** Take a one-day record back, along with the coins it gave. */
export function removeDayHabit(s: AppState, habitId: string, day: string): AppState {
  const next = setHabit(s, habitId, 0, day).state;
  return { ...next, habits: next.habits.filter((h) => h.id !== habitId) };
}

/** Close the shop for the day: streak goes up if yesterday was also closed. */
export function closeDay(s: AppState, day: string): AppState {
  if (!s.profile) return s;
  const last = s.profile.lastClosedDate;
  let streak = s.profile.streak;
  if (last !== day) streak = last === prevWorkday(s, day) ? streak + 1 : 1;
  const next = withDay(s, day, (d) => ({ ...d, closed: true }));
  return { ...next, profile: { ...next.profile!, streak, lastClosedDate: day } };
}

/** Streak shown on screen: it is broken if neither today nor yesterday was closed. */
export function liveStreak(s: AppState, day: string): number {
  const p = s.profile;
  if (!p || !p.lastClosedDate) return 0;
  return p.lastClosedDate === day || p.lastClosedDate === prevWorkday(s, day) ? p.streak : 0;
}

/** The last day before this one that wasn't a day off (days off don't break a streak). */
export function prevWorkday(s: AppState, day: string): string {
  let d = addDays(day, -1);
  for (let i = 0; i < 60 && isOff(s, d); i++) d = addDays(d, -1);
  return d;
}

/** Turn today's day off on or off. */
export function setDayOff(s: AppState, day: string, off: boolean): AppState {
  return withDay(s, day, (d) => ({ ...d, off }));
}
