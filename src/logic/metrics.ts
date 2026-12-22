/**
 * Widget library numbers: sleep, caffeine, mood, supplements, questions, papers, custom counters.
 * Reaching a widget's goal pays like a habit (once a day, or once a week for papers) and taking
 * it back below the goal takes the coins back. Pure functions, like rewards.ts.
 */
import { REWARD } from '../data/catalog';
import type { AppState, CounterCfg, Spend, WidgetType } from '../data/types';
import { addDays } from './dates';
import { dayLog } from './rewards';
import { weekStart } from './planner';

export const DEFAULT_GOALS: Partial<Record<WidgetType, number>> = { sleep: 7, caffeine: 3, focus: 60, questions: 40, papers: 3, water: 8 };

export function goalOf(s: AppState, w: WidgetType): number {
  return s.widgetSettings?.goals?.[w] ?? DEFAULT_GOALS[w] ?? 1;
}

export function metric(s: AppState, day: string, key: string): number {
  return s.metrics?.[day]?.[key] ?? 0;
}

export function weekMetric(s: AppState, day: string, key: string): number {
  const start = weekStart(day);
  let n = 0;
  for (let i = 0; i < 7; i++) n += metric(s, addDays(start, i), key);
  return n;
}

function writeMetric(s: AppState, day: string, key: string, v: number): AppState {
  return { ...s, metrics: { ...(s.metrics ?? {}), [day]: { ...(s.metrics?.[day] ?? {}), [key]: Math.max(0, Math.round(v * 100) / 100) } } };
}

/** Pay or take back the goal reward stored on `payDay` under `payKey`. */
function settle(s: AppState, payDay: string, payKey: string, reached: boolean): { state: AppState; coins: number } {
  const key = `metric:${payKey}`;
  const paid = dayLog(s, payDay).coinsByTask[key] ?? 0;
  let delta = 0;
  if (reached && !paid) delta = REWARD.habitCoins;
  if (!reached && paid) delta = -paid;
  if (!delta || !s.profile) return { state: s, coins: 0 };
  const log = dayLog(s, payDay);
  const map = { ...log.coinsByTask };
  if (delta > 0) map[key] = delta; else delete map[key];
  return {
    state: {
      ...s,
      dayLogs: { ...s.dayLogs, [payDay]: { ...log, coinsByTask: map, coinsEarned: Math.max(0, log.coinsEarned + delta) } },
      profile: { ...s.profile, coins: Math.max(0, s.profile.coins + delta) },
    },
    coins: delta,
  };
}

/** Set a daily number and settle its goal (`goal` 0 means no reward, e.g. caffeine is a limit). */
export function setMetric(s: AppState, day: string, key: string, v: number, goal: number): { state: AppState; coins: number } {
  const next = writeMetric(s, day, key, v);
  if (!goal) return { state: next, coins: 0 };
  return settle(next, day, key, metric(next, day, key) >= goal);
}

/** Papers count toward a weekly goal; the reward sits on the day it was reached. */
export function setWeeklyMetric(s: AppState, day: string, key: string, v: number, goal: number): { state: AppState; coins: number } {
  const next = writeMetric(s, day, key, v);
  const wk = weekStart(day);
  const payKey = `${key}:${wk}`;
  const reached = weekMetric(next, day, key) >= goal;
  // find where it was paid this week, if anywhere
  for (let i = 0; i < 7; i++) {
    const d = addDays(wk, i);
    if (dayLog(next, d).coinsByTask[`metric:${payKey}`]) return reached ? { state: next, coins: 0 } : settle(next, d, payKey, false);
  }
  return settle(next, day, payKey, reached);
}

/** Mood check-in (1..5); checking in pays once a day. */
export function setMood(s: AppState, day: string, v: number) {
  return setMetric(s, day, 'mood', v, 1);
}

/** Tick a supplement or medicine; all ticked pays once a day. */
export function toggleMed(s: AppState, day: string, i: number): { state: AppState; coins: number } {
  const meds = s.widgetSettings?.meds ?? [];
  const next = writeMetric(s, day, `med:${i}`, metric(s, day, `med:${i}`) ? 0 : 1);
  const all = meds.length > 0 && meds.every((_, j) => metric(next, day, `med:${j}`) > 0);
  return settle(next, day, 'meds', all);
}

/** Tick a paper on the reading list: it counts toward this week's papers on the day it was ticked. */
export function togglePaper(s: AppState, id: string, day: string, goal: number): { state: AppState; coins: number } {
  const ws = s.widgetSettings ?? {};
  const p = (ws.readingList ?? []).find((x) => x.id === id);
  if (!p) return { state: s, coins: 0 };
  const onDay = p.doneDate ?? day;
  const list = (ws.readingList ?? []).map((x) => (x.id === id ? { ...x, doneDate: p.doneDate ? undefined : day } : x));
  const next: AppState = { ...s, widgetSettings: { ...ws, readingList: list } };
  return setWeeklyMetric(next, onDay, 'papers', metric(s, onDay, 'papers') + (p.doneDate ? -1 : 1), goal);
}

export function addPaper(s: AppState, id: string, title: string): AppState {
  const ws = s.widgetSettings ?? {};
  return { ...s, widgetSettings: { ...ws, readingList: [...(ws.readingList ?? []), { id, title: title.slice(0, 80) }] } };
}

export function removePaper(s: AppState, id: string): AppState {
  const ws = s.widgetSettings ?? {};
  return { ...s, widgetSettings: { ...ws, readingList: (ws.readingList ?? []).filter((x) => x.id !== id) } };
}

/* ---------- ledger (light spending widget) ---------- */

export const SPEND_CATS = ['food', 'cafe', 'transit', 'study', 'life', 'etc'] as const;
export const SPEND_ICON: Record<string, string> = { food: '🍚', cafe: '☕', transit: '🚌', study: '📚', life: '🧴', etc: '🛍️' };

export function budgetOf(s: AppState): number {
  return s.widgetSettings?.budget ?? (s.settings.lang === 'ko' ? 500000 : 1000);
}

export function spentOn(s: AppState, day: string): number {
  return (s.spending ?? []).filter((x) => x.day === day).reduce((a, x) => a + x.amount, 0);
}

export function spentInMonth(s: AppState, day: string): number {
  const m = day.slice(0, 7);
  return (s.spending ?? []).filter((x) => x.day.slice(0, 7) === m).reduce((a, x) => a + x.amount, 0);
}

/** Fair share for one day: what's left of the month's budget spread over the days left (today included). */
export function dailyAllowance(s: AppState, day: string): number {
  const [y, mo, d] = day.split('-').map(Number);
  const daysIn = new Date(y, mo, 0).getDate();
  const left = budgetOf(s) - (spentInMonth(s, day) - spentOn(s, day));
  return Math.max(0, Math.floor(left / (daysIn - d + 1)));
}

export function addSpend(s: AppState, x: Spend): AppState {
  return { ...s, spending: [...(s.spending ?? []), { ...x, amount: Math.max(0, Math.round(x.amount)) }] };
}

export function removeSpend(s: AppState, id: string): AppState {
  return { ...s, spending: (s.spending ?? []).filter((x) => x.id !== id) };
}

/** Within today's share? The reward can be taken once a day from the evening on. */
export function claimBudgetDay(s: AppState, day: string): { state: AppState; coins: number } {
  const ok = spentOn(s, day) <= dailyAllowance(s, day);
  return settle(s, day, 'budget', ok);
}

export function setBudget(s: AppState, n: number): AppState {
  const ws = s.widgetSettings ?? {};
  return { ...s, widgetSettings: { ...ws, budget: Math.max(0, Math.round(n)) } };
}

export function setNote(s: AppState, day: string, text: string): AppState {
  return { ...s, notes: { ...(s.notes ?? {}), [day]: text.slice(0, 80) } };
}

export function saveCounter(s: AppState, c: CounterCfg): AppState {
  const ws = s.widgetSettings ?? {};
  const list = (ws.counters ?? []).filter((x) => x.id !== c.id);
  const isNew = !(ws.counters ?? []).some((x) => x.id === c.id);
  return {
    ...s,
    widgetSettings: { ...ws, counters: [...list, c] },
    widgets: isNew ? [...s.widgets.filter((w) => w.visible), { type: 'counter', id: c.id, visible: true }, ...s.widgets.filter((w) => !w.visible)] : s.widgets,
  };
}

export function removeCounter(s: AppState, id: string): AppState {
  const ws = s.widgetSettings ?? {};
  return { ...s, widgetSettings: { ...ws, counters: (ws.counters ?? []).filter((x) => x.id !== id) }, widgets: s.widgets.filter((w) => w.id !== id) };
}

export function setGoal(s: AppState, w: WidgetType, goal: number): AppState {
  const ws = s.widgetSettings ?? {};
  return { ...s, widgetSettings: { ...ws, goals: { ...(ws.goals ?? {}), [w]: goal } } };
}

export function setMeds(s: AppState, meds: string[]): AppState {
  const ws = s.widgetSettings ?? {};
  return { ...s, widgetSettings: { ...ws, meds } };
}
