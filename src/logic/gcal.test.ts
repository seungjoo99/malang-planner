import { describe, expect, it } from 'vitest';
import { emptyState } from '../data/defaults';
import type { AppState, Item } from '../data/types';
import { eventBody, eventsOn, gcalDdays, parseEvent, planPush, sigOf, toggleGcalDday } from './gcal';

const item = (id: string, extra: Partial<Item> = {}): Item => ({ id, title: id, kind: 'task', category: 'study', date: '2026-12-20', steps: [], done: false, showDday: false, createdAt: 0, ...extra });

describe('google calendar', () => {
  it('parses all-day, multi-day and timed events, and skips planner-made ones', () => {
    expect(parseEvent({ id: 'a', summary: '가족 여행', start: { date: '2026-12-24' }, end: { date: '2026-12-27' } }, 'fam', '-')).toMatchObject({ date: '2026-12-24', end: '2026-12-26', allDay: true });
    const t = parseEvent({ id: 'b', summary: '', start: { dateTime: '2026-12-20T09:30:00+09:00' }, end: { dateTime: '2026-12-20T10:30:00+09:00' } }, 'me', '(제목 없음)')!;
    expect(t.title).toBe('(제목 없음)');
    expect(t.allDay).toBe(false);
    expect(parseEvent({ id: 'c', start: { date: '2026-12-20' }, extendedProperties: { private: { malangId: 'x' } } }, 'me', '-')).toBeNull();
    expect(parseEvent({ id: 'd', status: 'cancelled', start: { date: '2026-12-20' } }, 'me', '-')).toBeNull();
  });

  it('shows events only from calendars that are on', () => {
    const s: AppState = { ...emptyState('ko'), gcal: { calendars: [{ id: 'me', name: '나', color: '#f00', on: true, writable: true }, { id: 'fam', name: '가족', color: '#0f0', on: false, writable: false }], events: [
      { id: '1', cal: 'me', title: 'A', date: '2026-12-19', end: '2026-12-21', allDay: true },
      { id: '2', cal: 'fam', title: 'B', date: '2026-12-20', end: '2026-12-20', allDay: true },
      { id: '3', cal: 'me', title: 'C', date: '2026-12-20', end: '2026-12-20', allDay: false, time: '08:00' },
    ], pushed: {} } };
    expect(eventsOn(s, '2026-12-20').map((e) => e.id)).toEqual(['1', '3']);
    expect(gcalDdays(toggleGcalDday(s, '1'))).toEqual([{ id: 'g:1', title: 'A', due: '2026-12-19' }]);
  });

  it('plans inserts, patches and deletes only for planner items', () => {
    const a = item('a'), b = item('b', { title: 'old' }), old = item('old', { date: '2026-11-01' }), rep = item('r', { repeat: { kind: 'daily' } });
    const s: AppState = { ...emptyState('ko'), items: [a, { ...b, title: 'new' }, old, rep], gcal: { calendars: [], events: [], pushTo: 'me', pushed: { b: { e: 'eb', c: 'me', sig: sigOf(b) }, gone: { e: 'eg', c: 'me', sig: '' } } } };
    const ops = planPush(s, '2026-12-20');
    expect(ops.map((o) => o.op + ':' + ('item' in o ? o.item.id : o.id))).toEqual(['insert:a', 'patch:b', 'delete:gone']);
    expect(planPush({ ...s, gcal: { ...s.gcal!, pushTo: null } }, '2026-12-20')).toEqual([]);
  });

  it('writes timed and all-day bodies', () => {
    expect(eventBody(item('x'), 'Asia/Seoul', '').end).toEqual({ date: '2026-12-21' });
    expect(eventBody(item('y', { time: '23:30' }), 'Asia/Seoul', '').end).toEqual({ dateTime: '2026-12-20T23:59:00', timeZone: 'Asia/Seoul' });
  });
});
