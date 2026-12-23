import { describe, expect, it } from 'vitest';
import { emptyState } from '../data/defaults';
import type { AppState, Item } from '../data/types';
import { logicalDay, addDays, ddayLabel } from './dates';
import { addDayHabit, closeDay, completeTask, levelOf, openChest, progress, readyChests, removeDayHabit, setHabit, todayTasks, undoTask } from './rewards';

const D = '2026-12-20';
function item(id: string, extra: Partial<Item> = {}): Item {
  return { id, title: id, kind: 'task', category: 'study', date: D, steps: [], done: false, showDday: false, createdAt: 1, ...extra };
}
function base(items: Item[]): AppState {
  const s = emptyState('ko');
  return { ...s, items, profile: { name: 'a', shopName: 'b', species: 'cat', outfit: 'apron', stars: 0, coins: 0, streak: 0, lastClosedDate: null, createdAt: 0 } };
}

describe('dates', () => {
  it('counts before 4 AM as the previous day', () => {
    expect(logicalDay(new Date(2026, 11, 21, 3, 59))).toBe('2026-12-20');
    expect(logicalDay(new Date(2026, 11, 21, 4, 0))).toBe('2026-12-21');
  });
  it('labels D-days', () => {
    expect(ddayLabel(D, addDays(D, 3))).toBe('D-3');
    expect(ddayLabel(D, D)).toBe('D-DAY');
  });
});

describe('rewards', () => {
  it('pays coins for a task and takes them back on undo', () => {
    let s = base([item('a', { steps: [{ title: 'x', done: false }, { title: 'y', done: false }] })]);
    const r = completeTask(s, 'a', D);
    expect(r.coins).toBe(16);
    s = r.state;
    expect(s.profile!.coins).toBe(16);
    s = undoTask(s, 'a', D);
    expect(s.profile!.coins).toBe(0);
    expect(s.dayLogs[D].paidCount).toBe(0);
  });

  it('opens each chest once and keeps it after undo', () => {
    let s = base([item('a'), item('b'), item('c'), item('d')]);
    s = completeTask(s, 'a', D).state;
    expect(readyChests(s, D)).toEqual([]);
    s = completeTask(s, 'b', D).state;
    expect(readyChests(s, D)).toEqual([50]);
    s = openChest(s, D, 50).state;
    expect(s.profile!.coins).toBe(40);
    expect(openChest(s, D, 50).coins).toBe(0);
    s = completeTask(s, 'c', D).state;
    s = completeTask(s, 'd', D).state;
    expect(readyChests(s, D)).toEqual([80, 100]);
    s = openChest(s, D, 80).state;
    s = openChest(s, D, 100).state;
    // 4 orders x 1 star + chests 1 + 2
    expect(s.profile!.stars).toBe(7);
    s = undoTask(s, 'd', D);
    expect(s.dayLogs[D].chests).toEqual([50, 80, 100]);
    expect(s.profile!.stars).toBe(6);
  });

  it('uses a single 100% box when there are fewer than three orders', () => {
    let s = base([item('a'), item('b')]);
    s = completeTask(s, 'a', D).state;
    expect(readyChests(s, D)).toEqual([]);
    s = completeTask(s, 'b', D).state;
    expect(readyChests(s, D)).toEqual([100]);
  });

  it('caps paid tasks per day', () => {
    const items = Array.from({ length: 22 }, (_, i) => item('t' + i));
    let s = base(items);
    for (const it of items) s = completeTask(s, it.id, D).state;
    expect(s.dayLogs[D].paidCount).toBe(20);
    expect(s.profile!.coins).toBe(200);
  });

  it('carries unfinished tasks to the next day', () => {
    const s = base([item('old', { date: addDays(D, -2) }), item('future', { date: addDays(D, 1) })]);
    expect(todayTasks(s, D).map((x) => x.id)).toEqual(['old']);
    expect(progress(s, D)).toMatchObject({ done: 0, total: 0, pct: 0 });
  });

  it('pays a habit once when the goal is reached', () => {
    let s = base([]);
    s = setHabit(s, 'h-squat', 3, D).state;
    s = setHabit(s, 'h-squat', 3, D).state;
    expect(s.profile!.coins).toBe(5);
    s = setHabit(s, 'h-squat', 0, D).state;
    expect(s.profile!.coins).toBe(0);
  });

  it('builds a streak from consecutive closed days', () => {
    let s = base([]);
    s = closeDay(s, addDays(D, -1));
    s = closeDay(s, D);
    s = closeDay(s, D);
    expect(s.profile!.streak).toBe(2);
    s = closeDay(s, addDays(D, 2));
    expect(s.profile!.streak).toBe(1);
  });

  it('computes levels from stars', () => {
    expect(levelOf(0).level).toBe(1);
    expect(levelOf(15).level).toBe(3);
    expect(levelOf(50).level).toBe(5);
    expect(levelOf(200).level).toBe(10);
    expect(levelOf(500).level).toBe(15);
    expect(levelOf(1000).level).toBe(20);
  });
});

describe('sub-lists', () => {
  it('counts a to-do with a sub-list as its sub-items, not one more', async () => {
    const { emptyState } = await import('../data/defaults');
    const day = '2026-12-20';
    const mk = (id: string, steps: { title: string; done: boolean }[]) => ({ id, title: id, kind: 'task' as const, category: 'study' as const, date: day, steps, done: false, showDday: false, createdAt: 0 });
    const s = { ...emptyState('ko'), items: [mk('a', [{ title: '1', done: true }, { title: '2', done: false }, { title: '3', done: false }]), mk('b', [])] };
    expect(progress(s, day)).toMatchObject({ done: 1, total: 4 });
  });
});

describe('one-day exercises', () => {
  const day = '2026-12-20';
  const mk = (id: string) => ({ id, type: 'exercise' as const, name: id, target: 40, unit: '분' });
  const base = (): AppState => ({ ...emptyState('ko'), profile: { name: 'a', shopName: 'b', species: 'cat', outfit: 'apron', stars: 0, coins: 10, streak: 0, lastClosedDate: null, createdAt: 0 } });

  it('are recorded as done on their day, with coins for the first one only', () => {
    const a = addDayHabit(base(), mk('swim'), day);
    expect(a.coins).toBe(5);
    expect(a.state.habits.at(-1)).toMatchObject({ id: 'swim', day });
    expect(a.state.habitLogs[day].swim).toBe(40);
    const b = addDayHabit(a.state, mk('yoga'), day);
    expect(b.coins).toBe(0);
    expect(b.state.habitLogs[day]).toEqual({ swim: 40, yoga: 40 });
    expect(b.state.profile!.coins).toBe(15);
  });

  it('take their coins back when removed', () => {
    const s = removeDayHabit(addDayHabit(base(), mk('swim'), day).state, 'swim', day);
    expect(s.habits.some((h) => h.id === 'swim')).toBe(false);
    expect(s.profile!.coins).toBe(10);
  });
});
