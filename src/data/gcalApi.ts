/** Google Calendar REST calls plus the short-lived access token (kept on this device only). */
import { useSyncExternalStore } from 'react';
import type { GCal } from './types';
import type { RawEvent } from '../logic/gcal';

const KEY = 'malang:gcalToken';
const API = 'https://www.googleapis.com/calendar/v3';

export type GcalStatus = 'off' | 'ready' | 'expired' | 'syncing' | 'error';
interface Conn { token: string | null; expiresAt: number; status: GcalStatus; error: string | null }

let conn: Conn = load();
const subs = new Set<() => void>();
function load(): Conn {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { token: string; expiresAt: number } | null;
    if (raw && raw.expiresAt > Date.now()) return { token: raw.token, expiresAt: raw.expiresAt, status: 'ready', error: null };
    if (raw) return { token: null, expiresAt: 0, status: 'expired', error: null };
  } catch { /* ignore */ }
  return { token: null, expiresAt: 0, status: 'off', error: null };
}
function set(p: Partial<Conn>) {
  conn = { ...conn, ...p };
  subs.forEach((f) => f());
}
export function setToken(token: string, expiresAt: number) {
  localStorage.setItem(KEY, JSON.stringify({ token, expiresAt }));
  set({ token, expiresAt, status: 'ready', error: null });
}
export function forgetToken() {
  localStorage.removeItem(KEY);
  set({ token: null, expiresAt: 0, status: 'off', error: null });
}
export function setGcalStatus(status: GcalStatus, error: string | null = null) { set({ status, error }); }
export function liveToken(): string | null {
  if (conn.token && conn.expiresAt > Date.now()) return conn.token;
  if (conn.token) set({ token: null, status: 'expired' });
  return null;
}
export function useGcalConn(): Conn {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => conn);
}

export class GcalError extends Error {
  constructor(public code: 'expired' | 'api-off' | 'denied' | 'other', msg: string) { super(msg); }
}

async function call<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(API + path, { ...init, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init?.headers ?? {}) } });
  if (r.status === 204 || r.status === 410) return undefined as T;
  if (r.ok) return (await r.json()) as T;
  let reason = '', message = '';
  try {
    const j = await r.json();
    reason = j?.error?.errors?.[0]?.reason ?? j?.error?.status ?? '';
    message = j?.error?.message ?? '';
  } catch { /* ignore */ }
  if (r.status === 401) throw new GcalError('expired', message);
  if (r.status === 403 && /accessNotConfigured|SERVICE_DISABLED|has not been used|disabled/i.test(reason + message)) throw new GcalError('api-off', message);
  if (r.status === 403 && /insufficient|PERMISSION/i.test(reason + message)) throw new GcalError('denied', message);
  if (r.status === 404) return undefined as T;
  throw new GcalError('other', `${r.status} ${message}`);
}

interface RawCal { id: string; summary?: string; summaryOverride?: string; backgroundColor?: string; accessRole?: string; primary?: boolean; hidden?: boolean }
export async function listCalendars(token: string): Promise<Omit<GCal, 'on'>[]> {
  const out: Omit<GCal, 'on'>[] = [];
  let pageToken = '';
  do {
    const r = await call<{ items?: RawCal[]; nextPageToken?: string }>(token, `/users/me/calendarList?maxResults=250${pageToken ? `&pageToken=${pageToken}` : ''}`);
    for (const c of r?.items ?? []) {
      out.push({ id: c.id, name: c.summaryOverride || c.summary || c.id, color: c.backgroundColor ?? '#4285F4', writable: c.accessRole === 'owner' || c.accessRole === 'writer', primary: !!c.primary });
    }
    pageToken = r?.nextPageToken ?? '';
  } while (pageToken);
  return out;
}

export async function listEvents(token: string, cal: string, timeMin: string, timeMax: string): Promise<RawEvent[]> {
  const out: RawEvent[] = [];
  let pageToken = '';
  let guard = 0;
  do {
    const q = new URLSearchParams({ timeMin, timeMax, singleEvents: 'true', orderBy: 'startTime', maxResults: '2500' });
    if (pageToken) q.set('pageToken', pageToken);
    const r = await call<{ items?: RawEvent[]; nextPageToken?: string }>(token, `/calendars/${encodeURIComponent(cal)}/events?${q}`);
    out.push(...(r?.items ?? []));
    pageToken = r?.nextPageToken ?? '';
  } while (pageToken && ++guard < 10);
  return out;
}

export const insertEvent = (token: string, cal: string, body: object) =>
  call<{ id: string }>(token, `/calendars/${encodeURIComponent(cal)}/events`, { method: 'POST', body: JSON.stringify(body) });
export const patchEvent = (token: string, cal: string, id: string, body: object) =>
  call<{ id: string } | undefined>(token, `/calendars/${encodeURIComponent(cal)}/events/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(body) });
export const deleteEvent = (token: string, cal: string, id: string) =>
  call<void>(token, `/calendars/${encodeURIComponent(cal)}/events/${encodeURIComponent(id)}`, { method: 'DELETE' });
