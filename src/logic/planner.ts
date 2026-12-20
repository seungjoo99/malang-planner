/**
 * Planning rules on top of the reward engine: repeating to-dos, deadlines apart from do-dates,
 * the morning triage, days off and painted periods, back-planning, the shop and focus baking.
 * Pure functions only, like rewards.ts.
 */
import { REWARD, SHOP, TEMPLATES, type TemplateId } from '../data/catalog';
import type { AppState, Category, Item, Lang, Period, Repeat, Season } from '../data/types';
import { addDays, daysBetween, parseYmd } from './dates';
import { dayLog } from './rewards';

/* ---------- deadlines ---------- */

/** The day an item is due, if it has one. D-days and the D-day strip count to this only. */
export function deadlineOf(it: Item): string | undefined {
  if (it.repeat) return undefined;
  if (it.due) return it.due;
  if (it.kind === 'dday' || it.showDday) return it.date;
  return undefined;
}

/** Items with a deadline that are still open, soonest first (overdue ones first). */
export function openDeadlines(s: AppState): { it: Item; due: string }[] {
  return s.items
    .filter((it) => !it.done && !it.missed && !it.parentId)
    .map((it) => ({ it, due: deadlineOf(it) }))
    .filter((x): x is { it: Item; due: string } => !!x.due)
    .sort((a, b) => a.due.localeCompare(b.due));
}

/* ---------- repeating to-dos ---------- */

export function repeatsOn(tpl: Item, day: string): boolean {
  const r = tpl.repeat;
  if (!r || day < tpl.date || (tpl.until && day > tpl.until)) return false;
  if (r.kind === 'daily') return true;
  if (r.kind === 'weekly') return r.days.includes(parseYmd(day).getDay());
  return daysBetween(tpl.date, day) % Math.max(1, r.n) === 0;
}

export function repeatLabel(r: Repeat, lang: Lang): string {
  const ko = lang === 'ko';
  if (r.kind === 'daily') return ko ? '매일' : 'Every day';
  if (r.kind === 'every') return ko ? `${r.n}일마다` : `Every ${r.n} days`;
  const names = ko ? ['일', '월', '화', '수', '목', '금', '토'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const days = [...r.days].sort();
  if (days.join() === '1,2,3,4,5') return ko ? '평일' : 'Weekdays';
  return (ko ? '매주 ' : 'Every ') + days.map((d) => names[d]).join(ko ? '·' : ', ');
}

/** The copy id is fixed per template and day, so two devices never make two copies. */
export const copyId = (tplId: string, day: string) => `${tplId}@${day}`;

/** Make today's copies of repeating to-dos. Returns the same object when nothing changes. */
export function ensureDay(s: AppState, day: string): AppState {
  if (!s.profile || isOff(s, day)) return s;
  const have = new Set(s.items.map((x) => x.id));
  const add: Item[] = [];
  for (const tpl of s.items) {
    if (!tpl.repeat || !repeatsOn(tpl, day) || have.has(copyId(tpl.id, day))) continue;
    const { repeat: _r, until: _u, ...rest } = tpl;
    add.push({ ...rest, id: copyId(tpl.id, day), seriesId: tpl.id, date: day, done: false, doneDate: undefined, steps: tpl.steps.map((st) => ({ ...st, done: false })), createdAt: tpl.createdAt });
  }
  return add.length ? { ...s, items: [...s.items, ...add] } : s;
}

/** Stop a series from a day on: the template ends the day before, and later unfinished copies go. */
export function endSeries(s: AppState, tplId: string, fromDay: string): AppState {
  return {
    ...s,
    items: s.items
      .filter((x) => !(x.seriesId === tplId && !x.done && x.date >= fromDay))
      .map((x) => (x.id === tplId ? { ...x, until: addDays(fromDay, -1) } : x)),
  };
}

/* ---------- days off and painted periods ---------- */

export function periodOn(s: AppState, day: string): Period | undefined {
  return (s.periods ?? []).find((p) => p.start <= day && day <= p.end);
}

export function isOff(s: AppState, day: string): boolean {
  return !!dayLog(s, day).off || periodOn(s, day)?.mode === 'off';
}

export function isLight(s: AppState, day: string): boolean {
  return periodOn(s, day)?.mode === 'light';
}

/* ---------- morning triage ---------- */

/** One-off to-dos left from earlier days (repeat copies just lapse; they come back on their own). */
export function carriedOver(s: AppState, day: string): Item[] {
  return s.items.filter((it) => it.kind === 'task' && !it.repeat && !it.seriesId && !it.done && !it.missed && it.date < day && !pastDue(it, day));
}

function pastDue(it: Item, day: string): boolean {
  const d = deadlineOf(it);
  return !!d && d < day && !it.done && !it.missed;
}

/** Deadlines that went by without being ticked: ask once, "finished or missed?". */
export function overdue(s: AppState, day: string): Item[] {
  return s.items.filter((it) => !it.repeat && !it.parentId && pastDue(it, day));
}

export function needsTriage(s: AppState, day: string): boolean {
  if (!s.profile || dayLog(s, day).triaged) return false;
  return carriedOver(s, day).length + overdue(s, day).length > 0;
}

export function markTriaged(s: AppState, day: string): AppState {
  return { ...s, dayLogs: { ...s.dayLogs, [day]: { ...dayLog(s, day), triaged: true } } };
}

export function moveItem(s: AppState, id: string, day: string): AppState {
  return { ...s, items: s.items.map((x) => (x.id === id ? { ...x, date: day } : x)) };
}

export function dropItem(s: AppState, id: string): AppState {
  return { ...s, items: s.items.filter((x) => x.id !== id) };
}

export function markMissed(s: AppState, id: string): AppState {
  return { ...s, items: s.items.map((x) => (x.id === id ? { ...x, missed: true } : x)) };
}

/** Average finished to-dos per working day over the last week (days with at least one). */
export function usualLoad(s: AppState, day: string): number {
  const counts: Record<string, number> = {};
  for (const it of s.items) if (it.kind === 'task' && it.done && it.doneDate && it.doneDate < day && daysBetween(it.doneDate, day) <= 7) counts[it.doneDate] = (counts[it.doneDate] ?? 0) + 1;
  const v = Object.values(counts);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
}

/* ---------- back-planning from a deadline ---------- */

export interface PlanStep { title: string; date: string }

/** Steps for a template, each placed a set number of days before the deadline (never before today). */
export function planSteps(template: TemplateId, due: string, today: string, lang: Lang): PlanStep[] {
  const span = Math.max(0, daysBetween(today, due));
  const tpl = TEMPLATES[template];
  const longest = Math.max(...tpl.steps.map((x) => x.before));
  return tpl.steps.map((st) => {
    // squeeze the plan into the time left when the deadline is close
    const before = span >= longest ? st.before : Math.round((st.before / longest) * Math.max(0, span - 1)) + (span > 0 ? 1 : 0);
    const date = addDays(due, -Math.min(before, span));
    return { title: lang === 'ko' ? st.ko : st.en, date: date < today ? today : date };
  });
}

export function addPlan(s: AppState, parent: Item, steps: PlanStep[], mkId: () => string): AppState {
  const kids: Item[] = steps.map((st, i) => ({
    id: mkId(),
    title: `${parent.title} · ${st.title}`,
    kind: 'task',
    category: parent.category,
    date: st.date,
    steps: [],
    done: false,
    showDday: false,
    createdAt: Date.now() + i,
    due: parent.due ?? deadlineOf(parent),
    parentId: parent.id,
  }));
  return { ...s, items: [...s.items, ...kids] };
}

/* ---------- coin shop ---------- */

export function canBuy(s: AppState, id: string, season: Season): 'ok' | 'owned' | 'coins' | 'season' {
  const item = SHOP.find((x) => x.id === id);
  const p = s.profile;
  if (!item || !p) return 'coins';
  if (p.owned?.includes(id)) return 'owned';
  if (item.season && item.season !== season) return 'season';
  if (p.coins < item.price) return 'coins';
  return 'ok';
}

export function buy(s: AppState, id: string, season: Season): AppState {
  if (canBuy(s, id, season) !== 'ok') return s;
  const item = SHOP.find((x) => x.id === id)!;
  const p = s.profile!;
  const deco = item.kind === 'deco' ? [...(p.deco ?? []), id] : p.deco;
  return { ...s, profile: { ...p, coins: p.coins - item.price, owned: [...(p.owned ?? []), id], deco } };
}

export function toggleDeco(s: AppState, id: string): AppState {
  const p = s.profile;
  if (!p?.owned?.includes(id)) return s;
  const on = p.deco?.includes(id);
  return { ...s, profile: { ...p, deco: on ? (p.deco ?? []).filter((x) => x !== id) : [...(p.deco ?? []), id] } };
}

/** Side menus bought for the current season, shown next to the main dessert. */
export function sideMenus(s: AppState, season: Season) {
  return SHOP.filter((x) => x.kind === 'menu' && x.season === season && s.profile?.owned?.includes(x.id));
}

/* ---------- focus baking ---------- */

export function startFocus(s: AppState, minutes: number, category: Category, itemId: string | undefined, now: number): AppState {
  return { ...s, focus: { startedAt: now, minutes, category, itemId } };
}

export function focusLeft(s: AppState, now: number): number {
  const f = s.focus;
  if (!f) return 0;
  return Math.max(0, f.startedAt + f.minutes * 60_000 - now);
}

export function burnFocus(s: AppState): AppState {
  return s.focus && !s.focus.burnt ? { ...s, focus: { ...s.focus, burnt: true } } : s;
}

export function focusCoins(minutes: number, burnt: boolean): number {
  const full = Math.floor(minutes / 5) * REWARD.focusCoinsPer5;
  return burnt ? Math.floor(full / 2) : full;
}

/** Take the batch out of the oven: coins in, minutes logged under the category. */
export function finishFocus(s: AppState, day: string): { state: AppState; coins: number; minutes: number; burnt: boolean } {
  const f = s.focus;
  if (!f || !s.profile) return { state: s, coins: 0, minutes: 0, burnt: false };
  const coins = focusCoins(f.minutes, !!f.burnt);
  const log = dayLog(s, day);
  const focus = { ...(log.focus ?? {}), [f.category]: (log.focus?.[f.category] ?? 0) + f.minutes };
  const next: AppState = {
    ...s,
    focus: null,
    profile: { ...s.profile, coins: s.profile.coins + coins },
    dayLogs: { ...s.dayLogs, [day]: { ...log, focus, coinsEarned: log.coinsEarned + coins } },
  };
  return { state: next, coins, minutes: f.minutes, burnt: !!f.burnt };
}

export function cancelFocus(s: AppState): AppState {
  return { ...s, focus: null };
}

/* ---------- weekly summary ---------- */

/** Monday of the week the day falls in. */
export function weekStart(day: string): string {
  const wd = parseYmd(day).getDay();
  return addDays(day, -((wd + 6) % 7));
}

export function weekStats(s: AppState, start: string) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const end = days[6];
  const served = days.map((d) => s.items.filter((it) => it.kind === 'task' && it.done && it.doneDate === d).length);
  const byCat: Partial<Record<Category, number>> = {};
  const focus: Partial<Record<Category, number>> = {};
  for (const it of s.items) if (it.kind === 'task' && it.done && it.doneDate && it.doneDate >= start && it.doneDate <= end) byCat[it.category] = (byCat[it.category] ?? 0) + 1;
  for (const d of days) for (const [c, m] of Object.entries(dayLog(s, d).focus ?? {})) focus[c as Category] = (focus[c as Category] ?? 0) + (m ?? 0);
  const missed = s.items.filter((it) => it.missed && (deadlineOf(it) ?? '') >= start && (deadlineOf(it) ?? '') <= end);
  const next = openDeadlines(s).filter((x) => x.due > end && x.due <= addDays(end, 7));
  const coins = days.reduce((a, d) => a + dayLog(s, d).coinsEarned, 0);
  return { days, served, total: served.reduce((a, b) => a + b, 0), byCat, focus, missed, next, coins };
}
