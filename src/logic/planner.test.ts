import { describe, expect, it } from 'vitest';
import { emptyState } from '../data/defaults';
import type { AppState, Item } from '../data/types';
import { addDays } from './dates';
import { buy, carriedOver, copyId, ensureDay, finishFocus, focusCoins, needsTriage, openDeadlines, overdue, planSteps, repeatsOn, startFocus, burnFocus, weekStart } from './planner';
import { closeDay, completeTask, liveStreak, progress, setDayOff, todayTasks } from './rewards';

const D = '2026-12-20'; // a Sunday
function item(id: string, extra: Partial<Item> = {}): Item {
  return { id, title: id, kind: 'task', category: 'study', date: D, steps: [], done: false, showDday: false, createdAt: 1, ...extra };
}
function base(items: Item[], coins = 0): AppState {
  const s = emptyState('ko');
  return { ...s, items, profile: { name: 'a', shopName: 'b', species: 'cat', outfit: 'apron', stars: 0, coins, streak: 0, lastClosedDate: null, createdAt: 0 } };
}

describe('repeats', () => {
  it('knows which days a series comes back', () => {
    expect(repeatsOn(item('t', { repeat: { kind: 'daily' } }), addDays(D, 3))).toBe(true);
    expect(repeatsOn(item('t', { repeat: { kind: 'daily' } }), addDays(D, -1))).toBe(false);
    const wk = item('t', { repeat: { kind: 'weekly', days: [1, 3] } });
    expect(repeatsOn(wk, addDays(D, 1))).toBe(true); // Monday
    expect(repeatsOn(wk, addDays(D, 2))).toBe(false);
    const ev = item('t', { repeat: { kind: 'every', n: 3 } });
    expect([0, 1, 2, 3, 6].map((n) => repeatsOn(ev, addDays(D, n)))).toEqual([true, false, false, true, true]);
  });

  it('makes one copy a day, never twice, and only it shows as an order', () => {
    let s = base([item('t', { repeat: { kind: 'daily' } })]);
    s = ensureDay(s, D);
    expect(ensureDay(s, D)).toBe(s);
    expect(todayTasks(s, D).map((x) => x.id)).toEqual([copyId('t', D)]);
    // yesterday's unfinished copy lapses instead of piling up
    const next = ensureDay(s, addDays(D, 1));
    expect(todayTasks(next, addDays(D, 1)).map((x) => x.id)).toEqual([copyId('t', addDays(D, 1))]);
    expect(carriedOver(next, addDays(D, 1))).toEqual([]);
  });

  it('rests on a day off and keeps the streak across it', () => {
    let s = base([item('t', { repeat: { kind: 'daily' } })]);
    s = setDayOff(s, D, true);
    expect(ensureDay(s, D)).toBe(s);
    s = closeDay(s, addDays(D, -1));
    expect(liveStreak(s, addDays(D, 1))).toBe(1);
    s = closeDay(s, addDays(D, 1));
    expect(s.profile!.streak).toBe(2);
  });
});

describe('deadlines and triage', () => {
  it('counts D-days to the due date, not the do date', () => {
    const s = base([item('a', { date: D, due: addDays(D, 5) }), item('b', { kind: 'dday', date: addDays(D, 2) }), item('c')]);
    expect(openDeadlines(s).map((x) => [x.it.id, x.due])).toEqual([['b', addDays(D, 2)], ['a', addDays(D, 5)]]);
  });

  it('asks about left-overs and passed deadlines once a day', () => {
    const s = base([item('old', { date: addDays(D, -1) }), item('late', { date: addDays(D, -3), due: addDays(D, -1) }), item('new')]);
    expect(carriedOver(s, D).map((x) => x.id)).toEqual(['old']);
    expect(overdue(s, D).map((x) => x.id)).toEqual(['late']);
    expect(needsTriage(s, D)).toBe(true);
    expect(needsTriage({ ...s, dayLogs: { [D]: { ...s.dayLogs[D], coinsByTask: {}, paidCount: 0, chests: [], coinsEarned: 0, starsEarned: 0, closed: false, triaged: true } } }, D)).toBe(false);
  });

  it('places back-planned steps before the deadline and never in the past', () => {
    const far = planSteps('paper', addDays(D, 30), D, 'ko');
    expect(far.map((x) => x.date)).toEqual([addDays(D, 16), addDays(D, 20), addDays(D, 24), addDays(D, 28)]);
    const near = planSteps('paper', addDays(D, 3), D, 'ko');
    expect(near.every((x) => x.date >= D && x.date <= addDays(D, 3))).toBe(true);
  });
});

describe('rewards v2', () => {
  it('gives one star per order up to ten a day', () => {
    let s = base(Array.from({ length: 12 }, (_, i) => item(`t${i}`)));
    for (let i = 0; i < 12; i++) s = completeTask(s, `t${i}`, D).state;
    expect(s.profile!.stars).toBe(10);
  });

  it('flags only the first completion of the day for the long show', () => {
    let s = base([item('a'), item('b')]);
    const r1 = completeTask(s, 'a', D);
    s = r1.state;
    expect(r1.first).toBe(true);
    expect(completeTask(s, 'b', D).first).toBe(false);
  });

  it('buys from the shop only with enough coins and in season', () => {
    const s = base([], 200);
    expect(buy(s, 'm-hotteok', 'winter').profile!.coins).toBe(50);
    expect(buy(s, 'm-bingsu', 'winter')).toBe(s);
    expect(buy(base([], 10), 'd-plant', 'winter').profile!.owned ?? []).toEqual([]);
  });

  it('pays focus baking, half when burnt, and logs the minutes', () => {
    expect(focusCoins(25, false)).toBe(10);
    expect(focusCoins(25, true)).toBe(5);
    let s = startFocus(base([]), 50, 'research', undefined, 0);
    s = burnFocus(s);
    const r = finishFocus(s, D);
    expect(r.coins).toBe(10);
    expect(r.state.dayLogs[D].focus?.research).toBe(50);
    expect(r.state.focus).toBeNull();
  });

  it('a light period halves the goal', () => {
    let s = base([item('a'), item('b'), item('c'), item('d')]);
    s = { ...s, periods: [{ id: 'p', label: 'x', start: D, end: D, color: '#fff', mode: 'light' }] };
    s = completeTask(s, 'a', D).state;
    s = completeTask(s, 'b', D).state;
    expect(progress(s, D).pct).toBe(100);
  });

  it('weeks start on Monday', () => {
    expect(weekStart(D)).toBe(addDays(D, -6));
  });
});
