/** Pure helpers for Google Calendar sync: no network here, so they can be tested. */
import type { AppState, GcalState, GEvent, Item } from '../data/types';
import { addDays, ymd } from './dates';

export const GCAL_PAST_DAYS = 31;
export const GCAL_AHEAD_DAYS = 200;

export const emptyGcal = (): GcalState => ({ calendars: [], events: [], pushTo: undefined, pushed: {}, ddays: [] });

const hm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

type RawTime = { date?: string; dateTime?: string };
export interface RawEvent {
  id: string;
  status?: string;
  summary?: string;
  htmlLink?: string;
  start?: RawTime;
  end?: RawTime;
  extendedProperties?: { private?: Record<string, string> };
}

/** Google's event JSON -> what the planner keeps. Events the planner itself wrote are skipped (the item shows instead). */
export function parseEvent(e: RawEvent, cal: string, untitled: string): GEvent | null {
  if (e.status === 'cancelled' || !e.start) return null;
  if (e.extendedProperties?.private?.malangId) return null;
  const title = (e.summary ?? '').trim() || untitled;
  if (e.start.date) {
    const endEx = e.end?.date ?? addDays(e.start.date, 1);
    return { id: e.id, cal, title, date: e.start.date, end: addDays(endEx, -1) < e.start.date ? e.start.date : addDays(endEx, -1), allDay: true, link: e.htmlLink };
  }
  if (!e.start.dateTime) return null;
  const s = new Date(e.start.dateTime);
  const en = new Date(e.end?.dateTime ?? e.start.dateTime);
  const last = new Date(Math.max(s.getTime(), en.getTime() - 1));
  return { id: e.id, cal, title, date: ymd(s), end: ymd(last), allDay: false, time: hm(s), endTime: hm(en), link: e.htmlLink };
}

/** Events on a day from the calendars that are switched on: all-day first, then by time. */
export function eventsOn(s: AppState, day: string): GEvent[] {
  const g = s.gcal;
  if (!g) return [];
  const on = new Set(g.calendars.filter((c) => c.on).map((c) => c.id));
  return g.events
    .filter((e) => on.has(e.cal) && e.date <= day && day <= e.end)
    .sort((a, b) => (a.allDay === b.allDay ? (a.time ?? '').localeCompare(b.time ?? '') : a.allDay ? -1 : 1));
}

export function calColor(s: AppState, cal: string): string {
  return s.gcal?.calendars.find((c) => c.id === cal)?.color ?? '#4285F4';
}

/** Pinned Google events that count as D-days. */
export function gcalDdays(s: AppState): { id: string; title: string; due: string }[] {
  const g = s.gcal;
  if (!g?.ddays?.length) return [];
  const on = new Set(g.calendars.filter((c) => c.on).map((c) => c.id));
  return g.events.filter((e) => g.ddays!.includes(e.id) && on.has(e.cal)).map((e) => ({ id: `g:${e.id}`, title: e.title, due: e.date }));
}

export function toggleGcalDday(s: AppState, id: string): AppState {
  const g = s.gcal ?? emptyGcal();
  const list = g.ddays ?? [];
  return { ...s, gcal: { ...g, ddays: list.includes(id) ? list.filter((x) => x !== id) : [...list, id] } };
}

/** Planner items that get written to Google: dated one-off items, not repeats or back-planned steps. */
export function pushable(it: Item): boolean {
  return !it.repeat && !it.seriesId && !it.parentId && !it.missed && !!it.date;
}

export const sigOf = (it: Item) => [it.title, it.date, it.time ?? '', it.kind, it.done ? 1 : 0].join('|');

export function eventBody(it: Item, tz: string, note: string) {
  const summary = (it.done ? '✓ ' : '') + it.title;
  const base = { summary, description: note, extendedProperties: { private: { malangId: it.id } } };
  if (!it.time) return { ...base, start: { date: it.date }, end: { date: addDays(it.date, 1) } };
  const [h, m] = it.time.split(':').map(Number);
  const endH = Math.min(23, h + 1);
  const endM = h + 1 > 23 ? 59 : m;
  const pad = (n: number) => String(n).padStart(2, '0');
  return { ...base, start: { dateTime: `${it.date}T${pad(h)}:${pad(m)}:00`, timeZone: tz }, end: { dateTime: `${it.date}T${pad(endH)}:${pad(endM)}:00`, timeZone: tz } };
}

export type PushOp =
  | { op: 'insert'; item: Item; cal: string }
  | { op: 'patch'; item: Item; e: string; c: string }
  | { op: 'delete'; id: string; e: string; c: string };

/**
 * What has to change on Google so it matches the planner. Only events the planner made are ever changed or deleted.
 * New events are only made for items from a week ago on, so connecting doesn't flood the calendar with old history.
 */
export function planPush(s: AppState, today: string): PushOp[] {
  const g = s.gcal;
  if (!g?.pushTo) return [];
  const ops: PushOp[] = [];
  const live = new Map(s.items.filter(pushable).map((it) => [it.id, it]));
  for (const it of live.values()) {
    const p = g.pushed[it.id];
    if (!p) { if (it.date >= addDays(today, -7)) ops.push({ op: 'insert', item: it, cal: g.pushTo }); }
    else if (p.sig !== sigOf(it)) ops.push({ op: 'patch', item: it, e: p.e, c: p.c });
  }
  for (const [id, p] of Object.entries(g.pushed)) if (!live.has(id)) ops.push({ op: 'delete', id, e: p.e, c: p.c });
  return ops;
}
