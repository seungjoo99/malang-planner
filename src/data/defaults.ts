import type { AppState, Habit, Lang, WidgetCfg } from './types';
import { seasonOf } from '../logic/dates';

export function newId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function defaultHabits(lang: Lang): Habit[] {
  return lang === 'ko'
    ? [
        { id: 'h-squat', type: 'exercise', name: '스쿼트', target: 3, unit: '세트' },
        { id: 'h-walk', type: 'exercise', name: '걷기', target: 30, unit: '분' },
        { id: 'h-b', type: 'meal', name: '아침', target: 1, unit: '' },
        { id: 'h-l', type: 'meal', name: '점심', target: 1, unit: '' },
        { id: 'h-d', type: 'meal', name: '저녁', target: 1, unit: '' },
      ]
    : [
        { id: 'h-squat', type: 'exercise', name: 'Squats', target: 3, unit: 'sets' },
        { id: 'h-walk', type: 'exercise', name: 'Walk', target: 30, unit: 'min' },
        { id: 'h-b', type: 'meal', name: 'Breakfast', target: 1, unit: '' },
        { id: 'h-l', type: 'meal', name: 'Lunch', target: 1, unit: '' },
        { id: 'h-d', type: 'meal', name: 'Dinner', target: 1, unit: '' },
      ];
}

export const DEFAULT_WIDGETS: WidgetCfg[] = [
  { type: 'schedule', visible: true },
  { type: 'dday', visible: false },
  { type: 'summary', visible: true },
  { type: 'exercise', visible: true },
  { type: 'meal', visible: true },
  { type: 'water', visible: false },
  { type: 'sleep', visible: false },
  { type: 'caffeine', visible: false },
  { type: 'focus', visible: false },
  { type: 'mood', visible: false },
  { type: 'meds', visible: false },
  { type: 'questions', visible: false },
  { type: 'papers', visible: false },
  { type: 'rotation', visible: false },
  { type: 'streak', visible: false },
  { type: 'note', visible: false },
  { type: 'spend', visible: false },
];

export function deviceLang(): Lang {
  return typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('ko') ? 'ko' : 'en';
}

export function emptyState(lang: Lang = deviceLang()): AppState {
  return {
    version: 1,
    profile: null,
    items: [],
    habits: defaultHabits(lang),
    habitLogs: {},
    water: {},
    dayLogs: {},
    widgets: DEFAULT_WIDGETS,
    dex: {},
    settings: { lang, seasonAuto: true, season: seasonOf(), motion: true },
    updatedAt: Date.now(),
  };
}

/** Fill in anything missing from older saves so the app never crashes on a partial document. */
export function normalize(raw: unknown): AppState {
  const base = emptyState();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<AppState>;
  const widgets = Array.isArray(r.widgets) ? r.widgets : base.widgets;
  for (const w of DEFAULT_WIDGETS) if (!widgets.some((x) => x.type === w.type)) widgets.push({ ...w, visible: false });
  return {
    ...base,
    ...r,
    version: 1,
    items: Array.isArray(r.items) ? r.items.map((it) => ({ ...it, steps: it.steps ?? [] })) : [],
    habits: Array.isArray(r.habits) ? r.habits : base.habits,
    habitLogs: r.habitLogs ?? {},
    water: r.water ?? {},
    dayLogs: r.dayLogs ?? {},
    widgets,
    dex: r.dex ?? {},
    settings: { ...base.settings, ...(r.settings ?? {}) },
  };
}
