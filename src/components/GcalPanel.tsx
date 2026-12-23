/** Google Calendar pieces: the settings card, the "refresh" bar, event rows and the event sheet. */
import { useState } from 'react';
import { useStore } from '../data/store';
import type { GEvent } from '../data/types';
import { connectGcal, deleteGcalEvent, disconnectGcal, editGcalEvent, syncGcal } from '../data/GcalSync';
import { useGcalConn, GcalError } from '../data/gcalApi';
import { calColor, emptyGcal, toggleGcalDday } from '../logic/gcal';
import { formatDay } from '../i18n';
import { Sheet } from './ui';

export function GcalMark({ color }: { color: string }) {
  return <span aria-hidden="true" style={{ width: 10, height: 10, background: color, border: '2px solid var(--ink, #4a2f2a)', flex: 'none', display: 'inline-block' }} />;
}

function ago(t: (k: never, v?: Record<string, string | number>) => string, ts?: number) {
  if (!ts) return '';
  const m = Math.round((Date.now() - ts) / 60000);
  return m < 1 ? t('gcalJustNow' as never) : m < 60 ? t('gcalMinAgo' as never, { n: m }) : t('gcalHourAgo' as never, { n: Math.round(m / 60) });
}

function errText(t: ReturnType<typeof useStore>['t'], code: string | null) {
  if (!code) return '';
  if (code === 'api-off') return t('gcalErrApi');
  if (code === 'denied' || code === 'auth/user-mismatch') return code === 'denied' ? t('gcalErrDenied') : t('gcalErrMismatch');
  if (code === 'auth/popup-blocked') return t('gcalErrPopup');
  return t('gcalErrOther', { code });
}

export function GcalSettings({ bare }: { bare?: boolean }) {
  const { state, update, t, auth } = useStore();
  const conn = useGcalConn();
  const g = state.gcal;
  const [confirmOff, setConfirmOff] = useState(false);
  if (!auth.cloud) return null;
  const setG = (patch: Partial<NonNullable<typeof g>>) => update((s) => ({ ...s, gcal: { ...(s.gcal ?? emptyGcal()), ...patch } }));
  return (
    <div className="card col" style={{ gap: 10 }}>
      <div className="between" style={{ flexWrap: 'wrap', gap: 8 }}>
        {bare ? <span /> : <h3 style={{ margin: 0 }}>📅 {t('gcalTitle')}</h3>}
        {g && conn.status !== 'expired' && (
          <button className="btn btn-outline" style={{ height: 36 }} disabled={conn.status === 'syncing'} onClick={() => syncGcal()}>
            {conn.status === 'syncing' ? t('gcalSyncing') : t('gcalSyncNow')}
          </button>
        )}
      </div>
      {!g ? (
        <>
          <span className="muted" style={{ fontSize: 13 }}>{t('gcalIntro')}</span>
          <button className="btn btn-gold" onClick={() => connectGcal()}>{auth.user ? t('gcalConnect') : t('gcalConnectGuest')}</button>
        </>
      ) : (
        <>
          {conn.status === 'expired' || conn.status === 'off' ? (
            <button className="btn btn-gold" onClick={() => connectGcal()}>{t('gcalReconnect')}</button>
          ) : (
            <span className="muted" style={{ fontSize: 13 }}>{t('gcalSynced', { when: ago(t as never, g.syncedAt) })}</span>
          )}
          {g.calendars.length > 0 && (
            <div className="col" style={{ gap: 4 }}>
              <span className="label">{t('gcalPick')}</span>
              {g.calendars.map((c) => (
                <label key={c.id} className="row" style={{ gap: 10, minHeight: 36, cursor: 'pointer' }}>
                  <input type="checkbox" checked={c.on} onChange={() => setG({ calendars: g.calendars.map((x) => x.id === c.id ? { ...x, on: !x.on } : x) })} style={{ width: 20, height: 20, accentColor: c.color }} />
                  <GcalMark color={c.color} />
                  <span className="clamp2" style={{ flex: 1, fontSize: 15 }}>{c.name}</span>
                  {c.primary && <span className="tag">{t('gcalMine')}</span>}
                </label>
              ))}
            </div>
          )}
          {g.calendars.length > 0 && (
            <label className="col" style={{ gap: 6 }}>
              <span className="label">{t('gcalPushTo')}</span>
              <select className="input" value={g.pushTo ?? ''} onChange={(e) => setG({ pushTo: e.target.value || null })}>
                <option value="">{t('gcalPushNone')}</option>
                {g.calendars.filter((c) => c.writable).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <span className="muted" style={{ fontSize: 13 }}>{t('gcalPushHint')}</span>
            </label>
          )}
          <a className="btn-link" href="https://calendar.google.com/calendar/r" target="_blank" rel="noreferrer" style={{ alignSelf: 'flex-start' }}>{t('gcalOpen')}</a>
          {confirmOff ? (
            <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
              <span style={{ fontSize: 13, flex: '1 1 180px' }}>{t('gcalOffConfirm')}</span>
              <button className="btn btn-white" onClick={() => setConfirmOff(false)}>{t('cancel')}</button>
              <button className="btn btn-red" onClick={() => { disconnectGcal(); setConfirmOff(false); }}>{t('gcalOff')}</button>
            </div>
          ) : (
            <button className="btn-link" style={{ alignSelf: 'flex-start', color: '#B23A26' }} onClick={() => setConfirmOff(true)}>{t('gcalOff')}</button>
          )}
        </>
      )}
      {conn.status === 'error' && <span style={{ color: '#B23A26', fontSize: 13 }}>{errText(t, conn.error)}</span>}
    </div>
  );
}

/** Small bar on the calendar when the hourly Google token ran out: one tap brings events up to date. */
export function GcalRefreshBar() {
  const { state, t } = useStore();
  const conn = useGcalConn();
  if (!state.gcal) return null;
  if (conn.status === 'error') return <div className="card" style={{ padding: '8px 12px', fontSize: 13, color: '#B23A26' }}>{errText(t, conn.error)}</div>;
  if (conn.status !== 'expired' && conn.status !== 'off') return null;
  return (
    <button className="card row" onClick={() => connectGcal()} style={{ padding: '8px 12px', gap: 8, cursor: 'pointer', width: '100%', textAlign: 'left' }}>
      <span aria-hidden="true">🔄</span>
      <span style={{ flex: 1, fontSize: 13 }}>{t('gcalRefreshBar', { when: ago(t as never, state.gcal.syncedAt) })}</span>
    </button>
  );
}

export function GEventRow({ ev, onOpen, showDay }: { ev: GEvent; onOpen: () => void; showDay?: boolean }) {
  const { state, t } = useStore();
  const color = calColor(state, ev.cal);
  return (
    <button className="row" onClick={onOpen} style={{ all: 'unset', display: 'flex', alignItems: 'center', gap: 8, minHeight: 36, cursor: 'pointer', width: '100%' }}>
      <GcalMark color={color} />
      <span className="clamp2" style={{ flex: 1, fontSize: 15 }}>{ev.title}</span>
      <span className="title muted" style={{ fontSize: 13, whiteSpace: 'nowrap' }}>
        {showDay ? formatDay(state.settings.lang, ev.date) + ' ' : ''}{ev.allDay ? t('gcalAllDay') : ev.time}
      </span>
    </button>
  );
}

export function GEventSheet({ ev, onClose }: { ev: GEvent; onClose: () => void }) {
  const { state, update, t } = useStore();
  const cal = state.gcal?.calendars.find((c) => c.id === ev.cal);
  const writable = !!cal?.writable;
  const [title, setTitle] = useState(ev.title);
  const [day, setDay] = useState(ev.date);
  const [time, setTime] = useState(ev.time ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  const pinned = (state.gcal?.ddays ?? []).includes(ev.id);
  const run = async (f: () => Promise<void>) => {
    setBusy(true); setErr('');
    try { await f(); onClose(); } catch (e) { setErr(e instanceof GcalError && e.code === 'expired' ? t('gcalNeedRefresh') : errText(t, e instanceof GcalError ? e.code : String(e))); } finally { setBusy(false); }
  };
  const changed = title.trim() !== ev.title || day !== ev.date || (time || undefined) !== ev.time;
  return (
    <Sheet title={t('gcalEvent')} onClose={onClose}>
      <div className="row" style={{ gap: 8 }}>
        <GcalMark color={cal?.color ?? '#4285F4'} />
        <span className="muted" style={{ fontSize: 13 }}>{cal?.name ?? ''}{!writable ? ` · ${t('gcalReadOnly')}` : ''}</span>
      </div>
      <label className="col" style={{ gap: 6 }}>
        <span className="label">{t('title')}</span>
        <input className="input" value={title} disabled={!writable} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <div className="row" style={{ gap: 10 }}>
        <label className="col" style={{ gap: 6, flex: 1 }}>
          <span className="label">{t('date')}</span>
          <input className="input" type="date" value={day} disabled={!writable} onChange={(e) => e.target.value && setDay(e.target.value)} />
        </label>
        <label className="col" style={{ gap: 6, flex: 1 }}>
          <span className="label">{t('time')}</span>
          <input className="input" type="time" value={time} disabled={!writable} onChange={(e) => setTime(e.target.value)} />
        </label>
      </div>
      {ev.end !== ev.date && <span className="muted" style={{ fontSize: 13 }}>{t('gcalUntil', { day: formatDay(state.settings.lang, ev.end) })}</span>}
      <label className="row" style={{ gap: 10, cursor: 'pointer' }}>
        <input type="checkbox" checked={pinned} onChange={() => update((s) => toggleGcalDday(s, ev.id))} style={{ width: 20, height: 20 }} />
        <span>{t('gcalAsDday')}</span>
      </label>
      {err && <span style={{ color: '#B23A26', fontSize: 13 }}>{err}</span>}
      {writable && (
        <button className="btn btn-gold" disabled={busy || !changed || !title.trim()} onClick={() => run(() => editGcalEvent(ev, { title: title.trim(), date: day, time: time || undefined }))}>
          {t('gcalSaveToGoogle')}
        </button>
      )}
      <div className="between" style={{ flexWrap: 'wrap', gap: 8 }}>
        {ev.link ? <a className="btn-link" href={ev.link} target="_blank" rel="noreferrer">{t('gcalOpenInGoogle')}</a> : <span />}
        {writable && (confirmDel ? (
          <span className="row" style={{ gap: 6 }}>
            <button className="btn btn-white" onClick={() => setConfirmDel(false)}>{t('cancel')}</button>
            <button className="btn btn-red" disabled={busy} onClick={() => run(() => deleteGcalEvent(ev))}>{t('gcalDeleteYes')}</button>
          </span>
        ) : (
          <button className="btn-link" style={{ color: '#B23A26' }} onClick={() => setConfirmDel(true)}>{t('gcalDelete')}</button>
        ))}
      </div>
    </Sheet>
  );
}
