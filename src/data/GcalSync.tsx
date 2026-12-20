/**
 * Two-way Google Calendar sync.
 * Pull: events from the calendars the person switched on (about a month back to half a year ahead).
 * Push: planner items go to the one calendar they chose; only events the planner made are changed or deleted.
 * Google events can also be edited from the planner (title, day, time) or deleted, after a confirm.
 */
import { useEffect, useRef } from 'react';
import { useStore } from './store';
import type { AppState, GCal, GEvent } from './types';
import { getCalendarToken } from './cloud';
import { deleteEvent, forgetToken, GcalError, insertEvent, listCalendars, listEvents, liveToken, patchEvent, setGcalStatus, setToken, useGcalConn } from './gcalApi';
import { emptyGcal, eventBody, GCAL_AHEAD_DAYS, GCAL_PAST_DAYS, parseEvent, planPush, sigOf } from '../logic/gcal';
import { addDays } from '../logic/dates';

type Update = (f: (s: AppState) => AppState) => void;
const ref: { state: AppState | null; update: Update | null; untitled: string; note: string; today: string } = { state: null, update: null, untitled: '(no title)', note: '', today: '' };
const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Seoul';
/** All Google work runs one job at a time, so two syncs can never write the same item twice. */
let chain: Promise<void> = Promise.resolve();
let syncQueued = false;
function queue(job: () => Promise<void>): Promise<void> {
  chain = chain.then(job).catch(fail);
  return chain;
}
/** Item -> Google event links made by this device that React state may not show yet. */
const overlay: Record<string, { e: string; c: string; sig: string } | null> = {};
function withOverlay(s: AppState): AppState {
  if (!s.gcal) return s;
  const pushed = { ...s.gcal.pushed };
  for (const [k, v] of Object.entries(overlay)) { if (v) pushed[k] = v; else delete pushed[k]; }
  return { ...s, gcal: { ...s.gcal, pushed } };
}
let pendingPull: Partial<NonNullable<AppState['gcal']>> | null = null;

function fail(e: unknown) {
  if (e instanceof GcalError && e.code === 'expired') { liveToken(); setGcalStatus('expired'); return; }
  const code = e instanceof GcalError ? e.code : (e as { code?: string })?.code ?? String(e);
  setGcalStatus('error', code);
}

export async function connectGcal() {
  try {
    const { token, expiresAt } = await getCalendarToken();
    setToken(token, expiresAt);
    if (!ref.state?.gcal) ref.update?.((s) => ({ ...s, gcal: emptyGcal() }));
    await syncGcal();
  } catch (e) {
    const code = (e as { code?: string })?.code ?? '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
    fail(e);
  }
}

export function disconnectGcal() {
  forgetToken();
  for (const k of Object.keys(overlay)) delete overlay[k];
  ref.update?.((s) => ({ ...s, gcal: undefined }));
}

/** Pull then push. Calls while one is waiting are folded into it. */
export function syncGcal(): Promise<void> {
  if (syncQueued) return chain;
  syncQueued = true;
  return queue(async () => {
    syncQueued = false;
    const token = liveToken();
    if (!token || !ref.update || !ref.state) return;
    setGcalStatus('syncing');
    const cur = ref.state.gcal ?? emptyGcal();
    const raw = await listCalendars(token);
    const calendars: GCal[] = raw.map((c) => ({ ...c, on: cur.calendars.find((x) => x.id === c.id)?.on ?? !!c.primary }));
    const pushTo = cur.pushTo === undefined ? (calendars.find((c) => c.primary)?.id ?? null) : cur.pushTo;
    const now = Date.now();
    const timeMin = new Date(now - GCAL_PAST_DAYS * 864e5).toISOString();
    const timeMax = new Date(now + GCAL_AHEAD_DAYS * 864e5).toISOString();
    const events: GEvent[] = [];
    for (const c of calendars.filter((x) => x.on)) {
      for (const e of await listEvents(token, c.id, timeMin, timeMax)) {
        const ev = parseEvent(e, c.id, ref.untitled);
        if (ev) events.push(ev);
      }
    }
    pendingPull = { calendars, pushTo };
    ref.update((s) => ({ ...s, gcal: { ...(s.gcal ?? emptyGcal()), calendars, events, pushTo, syncedAt: Date.now() } }));
    await doPush(token);
    setGcalStatus('ready');
  });
}

/** Write planner changes to Google. */
export function pushGcal(): Promise<void> {
  return queue(async () => { const token = liveToken(); if (token) await doPush(token); });
}

async function doPush(token: string) {
  if (!ref.state || !ref.update) return;
  let s = withOverlay(ref.state);
  if (pendingPull && s.gcal) { s = { ...s, gcal: { ...s.gcal, ...pendingPull } }; pendingPull = null; }
  const ops = planPush(s, ref.today);
  if (!ops.length) return;
  const note = ref.note;
  try {
    for (const o of ops) {
      if (o.op === 'insert') {
        const r = await insertEvent(token, o.cal, eventBody(o.item, tz(), note));
        if (r?.id) overlay[o.item.id] = { e: r.id, c: o.cal, sig: sigOf(o.item) };
      } else if (o.op === 'patch') {
        const r = await patchEvent(token, o.c, o.e, eventBody(o.item, tz(), note));
        if (!r) { // gone on Google (deleted there): make it again
          const n = await insertEvent(token, o.c, eventBody(o.item, tz(), note));
          if (n?.id) overlay[o.item.id] = { e: n.id, c: o.c, sig: sigOf(o.item) };
        } else overlay[o.item.id] = { e: o.e, c: o.c, sig: sigOf(o.item) };
      } else {
        await deleteEvent(token, o.c, o.e);
        overlay[o.id] = null;
      }
    }
  } finally {
    ref.update((st) => withOverlay(st));
  }
}

/** Change a Google event from the planner. */
export async function editGcalEvent(ev: GEvent, patch: { title: string; date: string; time?: string }) {
  const token = liveToken();
  if (!token) throw new GcalError('expired', '');
  const body: Record<string, unknown> = { summary: patch.title };
  if (!patch.time) {
    const len = Math.max(0, Math.round((new Date(ev.end).getTime() - new Date(ev.date).getTime()) / 864e5));
    body.start = { date: patch.date }; body.end = { date: addDays(patch.date, len + 1) };
  } else {
    const [h, m] = patch.time.split(':').map(Number);
    const pad = (n: number) => String(n).padStart(2, '0');
    body.start = { dateTime: `${patch.date}T${pad(h)}:${pad(m)}:00`, timeZone: tz() };
    body.end = { dateTime: `${patch.date}T${pad(Math.min(23, h + 1))}:${pad(h + 1 > 23 ? 59 : m)}:00`, timeZone: tz() };
  }
  await patchEvent(token, ev.cal, ev.id, body);
  ref.update?.((s) => {
    const g = s.gcal ?? emptyGcal();
    return { ...s, gcal: { ...g, events: g.events.map((e) => e.id === ev.id ? { ...e, title: patch.title, date: patch.date, end: patch.time ? patch.date : addDays(patch.date, Math.max(0, Math.round((new Date(ev.end).getTime() - new Date(ev.date).getTime()) / 864e5))), allDay: !patch.time, time: patch.time, endTime: patch.time ? `${String(Math.min(23, +patch.time.slice(0, 2) + 1)).padStart(2, '0')}:${patch.time.slice(3)}` : undefined } : e) } };
  });
}

export async function deleteGcalEvent(ev: GEvent) {
  const token = liveToken();
  if (!token) throw new GcalError('expired', '');
  await deleteEvent(token, ev.cal, ev.id);
  ref.update?.((s) => {
    const g = s.gcal ?? emptyGcal();
    return { ...s, gcal: { ...g, events: g.events.filter((e) => e.id !== ev.id), ddays: (g.ddays ?? []).filter((x) => x !== ev.id) } };
  });
}

/** Mounted once: keeps refs fresh, syncs on open, every 10 minutes, and shortly after planner edits. */
export function GcalSync() {
  const { state, update, t, today } = useStore();
  ref.today = today; ref.state = state; ref.update = update; ref.untitled = t('gcalUntitled'); ref.note = t('gcalNote');
  const conn = useGcalConn();
  const connected = !!state.gcal;
  const onKey = (state.gcal?.calendars ?? []).filter((c) => c.on).map((c) => c.id).join(',');
  useEffect(() => {
    if (conn.status !== 'ready' || !connected) return;
    syncGcal();
    const iv = window.setInterval(syncGcal, 10 * 60 * 1000);
    const vis = () => { if (document.visibilityState === 'visible') syncGcal(); };
    document.addEventListener('visibilitychange', vis);
    return () => { window.clearInterval(iv); document.removeEventListener('visibilitychange', vis); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conn.token, connected, onKey]);
  const itemsKey = useRef('');
  const pushKey = state.items.map((i) => i.id + sigOf(i)).join('~') + '|' + (state.gcal?.pushTo ?? '');
  useEffect(() => {
    if (!connected || itemsKey.current === pushKey) return;
    itemsKey.current = pushKey;
    const h = window.setTimeout(pushGcal, 2500);
    return () => window.clearTimeout(h);
  }, [pushKey, connected]);
  return null;
}
