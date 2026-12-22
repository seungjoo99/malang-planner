/**
 * Water and sleep records. Water is cups per day; sleep is hours per day (the `sleep` metric)
 * plus the bed and wake times it came from. A night belongs to the day the person woke up.
 */
import type { AppState } from '../data/types';
import { metric, setMetric } from './metrics';

export const CUP_ML = 250;
export const BOTTLE_CUPS = 2;
const MAX_CUPS = 40;
const MAX_SLEEP_MIN = 16 * 60;
const DAY_MIN = 24 * 60;
export const DEFAULT_WAKE = '07:00';

export function waterOn(s: AppState, day: string): number {
  return s.water[day] ?? 0;
}

export function addWater(s: AppState, day: string, cups: number): AppState {
  return { ...s, water: { ...s.water, [day]: Math.max(0, Math.min(MAX_CUPS, waterOn(s, day) + cups)) } };
}

const toMin = (hm: string) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
const toHm = (min: number) => {
  const m = ((min % DAY_MIN) + DAY_MIN) % DAY_MIN;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

/** Minutes from going to bed to waking up, across midnight if needed. */
export function sleepMinutes(bed: string, wake: string): number {
  return (toMin(wake) - toMin(bed) + DAY_MIN) % DAY_MIN;
}

export function sleepMinOn(s: AppState, day: string): number {
  return Math.round(metric(s, day, 'sleep') * 60);
}

/** Bed and wake times to show: the recorded ones, or a guess that ends at the usual wake time. */
export function sleepTimes(s: AppState, day: string, goalHours: number): { bed: string; wake: string } {
  const at = s.sleepAt?.[day];
  if (at) return at;
  const min = sleepMinOn(s, day) || Math.round(goalHours * 60);
  return { bed: toHm(toMin(DEFAULT_WAKE) - min), wake: DEFAULT_WAKE };
}

type Paid = { state: AppState; coins: number };

export function setSleepTimes(s: AppState, day: string, bed: string, wake: string, goal: number): Paid {
  const r = setMetric(s, day, 'sleep', sleepMinutes(bed, wake) / 60, goal);
  return { ...r, state: { ...r.state, sleepAt: { ...(s.sleepAt ?? {}), [day]: { bed, wake } } } };
}

/** Set how long the person slept; the wake time stays and the bedtime moves. 0 clears the night. */
export function setSleepMinutes(s: AppState, day: string, min: number, goal: number): Paid {
  const m = Math.max(0, Math.min(MAX_SLEEP_MIN, Math.round(min)));
  if (!m) {
    const { [day]: _drop, ...rest } = s.sleepAt ?? {};
    const r = setMetric(s, day, 'sleep', 0, goal);
    return { ...r, state: { ...r.state, sleepAt: rest } };
  }
  const { wake } = sleepTimes(s, day, goal);
  return setSleepTimes(s, day, toHm(toMin(wake) - m), wake, goal);
}
