import { describe, expect, it } from 'vitest';
import { emptyState } from '../data/defaults';
import type { AppState } from '../data/types';
import { addDays } from './dates';
import { metric, removeCounter, saveCounter, setMeds, setMetric, setMood, setWeeklyMetric, toggleMed, weekMetric } from './metrics';

const D = '2026-12-16'; // Wednesday
function base(): AppState {
  const s = emptyState('ko');
  return { ...s, profile: { name: 'a', shopName: 'b', species: 'cat', outfit: 'apron', stars: 0, coins: 0, streak: 0, lastClosedDate: null, createdAt: 0 } };
}

describe('widget metrics', () => {
  it('pays once when a daily goal is reached and takes it back below', () => {
    let s = base();
    let r = setMetric(s, D, 'sleep', 6.5, 7); s = r.state; expect(r.coins).toBe(0);
    r = setMetric(s, D, 'sleep', 7, 7); s = r.state; expect(r.coins).toBe(5);
    r = setMetric(s, D, 'sleep', 7.5, 7); s = r.state; expect(r.coins).toBe(0);
    r = setMetric(s, D, 'sleep', 6, 7); s = r.state; expect(r.coins).toBe(-5);
    expect(s.profile!.coins).toBe(0);
  });

  it('never pays for a limit (goal 0)', () => {
    expect(setMetric(base(), D, 'caffeine', 5, 0).coins).toBe(0);
  });

  it('pays papers once a week', () => {
    let s = base();
    s = setWeeklyMetric(s, D, 'papers', 2, 3).state;
    const r = setWeeklyMetric(s, addDays(D, 1), 'papers', 1, 3);
    expect(r.coins).toBe(5);
    s = r.state;
    expect(weekMetric(s, addDays(D, 2), 'papers')).toBe(3);
    expect(setWeeklyMetric(s, addDays(D, 2), 'papers', 1, 3).coins).toBe(0);
    // dropping back below on another day takes it back from the day it was paid
    const back = setWeeklyMetric(s, D, 'papers', 1, 3);
    expect(back.coins).toBe(-5);
  });

  it('mood check-in and meds pay once', () => {
    let s = base();
    expect(setMood(s, D, 4).coins).toBe(5);
    s = setMeds(s, ['A', 'B']);
    let r = toggleMed(s, D, 0); s = r.state; expect(r.coins).toBe(0);
    r = toggleMed(s, D, 1); s = r.state; expect(r.coins).toBe(5);
    r = toggleMed(s, D, 1); expect(r.coins).toBe(-5);
  });

  it('adds and removes custom counters with their card', () => {
    let s = saveCounter(base(), { id: 'c1', name: 'Read', icon: '📖', unit: 'p', goal: 20, step: 5 });
    expect(s.widgets.some((w) => w.id === 'c1' && w.visible)).toBe(true);
    s = setMetric(s, D, 'c:c1', 20, 20).state;
    expect(metric(s, D, 'c:c1')).toBe(20);
    s = removeCounter(s, 'c1');
    expect(s.widgets.some((w) => w.id === 'c1')).toBe(false);
  });
});

import { addPaper, togglePaper } from './metrics';
describe('reading list', () => {
  it('ticking papers counts toward the weekly goal', () => {
    let s = addPaper(addPaper(addPaper(base(), 'p1', 'A'), 'p2', 'B'), 'p3', 'C');
    s = togglePaper(s, 'p1', D, 3).state;
    s = togglePaper(s, 'p2', D, 3).state;
    const r = togglePaper(s, 'p3', addDays(D, 1), 3);
    expect(r.coins).toBe(5);
    expect(weekMetric(r.state, D, 'papers')).toBe(3);
    const u = togglePaper(r.state, 'p1', addDays(D, 2), 3);
    expect(u.coins).toBe(-5);
    expect(metric(u.state, D, 'papers')).toBe(1);
  });
});

import { addSpend, claimBudgetDay, dailyAllowance, setBudget, spentInMonth } from './metrics';
describe('ledger', () => {
  it('spreads what is left of the budget over the days left and pays a day within it', () => {
    let s = setBudget(base(), 310000); // December: 31 days
    expect(dailyAllowance(s, '2026-12-01')).toBe(10000);
    s = addSpend(s, { id: 'a', day: '2026-12-01', amount: 40000, cat: 'food', createdAt: 1 });
    expect(spentInMonth(s, '2026-12-15')).toBe(40000);
    expect(dailyAllowance(s, '2026-12-02')).toBe(9000);
    expect(claimBudgetDay(s, '2026-12-01').coins).toBe(0);
    s = addSpend(s, { id: 'b', day: '2026-12-02', amount: 5000, cat: 'cafe', createdAt: 2 });
    const r = claimBudgetDay(s, '2026-12-02');
    expect(r.coins).toBe(5);
    expect(claimBudgetDay(r.state, '2026-12-02').coins).toBe(0);
  });
});
