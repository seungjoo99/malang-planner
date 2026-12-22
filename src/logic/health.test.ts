import { describe, expect, it } from 'vitest';
import { emptyState } from '../data/defaults';
import type { AppState } from '../data/types';
import { addWater, setSleepMinutes, setSleepTimes, sleepMinOn, sleepMinutes, sleepTimes, waterOn } from './health';
import { setMetric } from './metrics';
import { BOARD_W, drop, finishGame, newGame, START_W, tick } from './stack';

const D = '2026-12-16';
function base(): AppState {
  return { ...emptyState('ko'), profile: { name: 'a', shopName: 'b', species: 'cat', outfit: 'apron', stars: 0, coins: 0, streak: 0, lastClosedDate: null, createdAt: 0 } };
}

describe('water', () => {
  it('adds and takes back cups, never below zero', () => {
    let s = addWater(base(), D, 2);
    s = addWater(s, D, 1);
    expect(waterOn(s, D)).toBe(3);
    expect(waterOn(addWater(s, D, -9), D)).toBe(0);
  });
});

describe('sleep', () => {
  it('counts across midnight and within a day', () => {
    expect(sleepMinutes('22:45', '07:00')).toBe(495);
    expect(sleepMinutes('01:30', '07:00')).toBe(330);
  });
  it('keeps minutes exact and pays only at the goal', () => {
    const short = setSleepTimes(base(), D, '00:02', '07:00', 7);
    expect(sleepMinOn(short.state, D)).toBe(418);
    expect(short.coins).toBe(0);
    expect(setSleepTimes(short.state, D, '00:00', '07:00', 7).coins).toBe(5);
  });
  it('moves the bedtime when the length changes, and clears at zero', () => {
    let s = setSleepTimes(base(), D, '23:00', '06:30', 7).state;
    s = setSleepMinutes(s, D, 480, 7).state;
    expect(sleepTimes(s, D, 7)).toEqual({ bed: '22:30', wake: '06:30' });
    const r = setSleepMinutes(s, D, 0, 7);
    expect(r.coins).toBe(-5);
    expect(r.state.sleepAt).toEqual({});
  });
  it('reads nights saved before bed and wake times existed', () => {
    const s = setMetric(base(), D, 'sleep', 6.5, 7).state;
    expect(sleepMinOn(s, D)).toBe(390);
    expect(sleepTimes(s, D, 7)).toEqual({ bed: '00:30', wake: '07:00' });
  });
});

describe('cake tower', () => {
  const at = (x: number) => { const g = newGame(); return { ...g, cur: { ...g.cur, x } }; };
  const baseX = (BOARD_W - START_W) / 2;
  it('snaps a near-perfect drop and cuts an overhang', () => {
    const p = drop(at(baseX + 2));
    expect(p.perfect).toBe(true);
    expect(p.game.layers[1]).toEqual({ x: baseX, w: START_W });
    const c = drop(at(baseX + 10));
    expect(c.game.layers[1]).toEqual({ x: baseX + 10, w: START_W - 10 });
    expect(c.cut).toEqual({ x: baseX + START_W, w: 10 });
    expect(drop(at(baseX - 10)).cut).toEqual({ x: baseX - 10, w: 10 });
  });
  it('ends on a miss and stays inside the board while sliding', () => {
    const g = { ...newGame(), layers: [{ x: 70, w: 10 }], cur: { x: 5, w: 10, dir: 1 as const } };
    expect(drop(g).game.over).toBe(true);
    let m = newGame();
    for (let i = 0; i < 500; i++) { m = tick(m, 0.05); expect(m.cur.x >= 0 && m.cur.x + m.cur.w <= BOARD_W).toBe(true); }
  });
  it('grows back after three perfect drops in a row', () => {
    let g = { ...newGame(), layers: [{ x: 30, w: 20 }], cur: { x: 30, w: 20, dir: 1 as 1 | -1 } };
    for (let i = 0; i < 3; i++) g = drop({ ...g, cur: { ...g.cur, x: 30 } }).game as typeof g;
    expect(g.layers[3].w).toBe(24);
  });
  it('pays up to the daily cap and keeps the best score', () => {
    let r = finishGame(base(), D, 13);
    expect(r).toMatchObject({ coins: 6, best: true });
    r = finishGame(r.state, D, 11);
    expect(r).toMatchObject({ coins: 4, best: false });
    r = finishGame(r.state, D, 30);
    expect(r.coins).toBe(0);
    expect(r.state.profile!.coins).toBe(10);
    expect(r.state.game!.best).toBe(30);
  });
});
