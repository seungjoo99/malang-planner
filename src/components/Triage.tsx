import { useState } from 'react';
import { useStore } from '../data/store';
import type { Item } from '../data/types';
import { formatDay } from '../i18n';
import { addDays, ddayLabel } from '../logic/dates';
import { carriedOver, deadlineOf, dropItem, markMissed, markTriaged, moveItem, overdue } from '../logic/planner';
import { completeTask } from '../logic/rewards';
import { Sheet, useFx } from './ui';

/**
 * Morning prep: the first time the app opens on a day, left-over orders get a decision each
 * (today, another day, or let go) and past deadlines get one question: finished or missed?
 */
export function TriageSheet({ onClose }: { onClose: () => void }) {
  const { state, update, t, today } = useStore();
  const fx = useFx();
  const lang = state.settings.lang;
  const left = carriedOver(state, today);
  const late = overdue(state, today);
  const [picking, setPicking] = useState<string | null>(null);

  const finish = () => {
    update((s) => markTriaged(s, today));
    onClose();
  };
  const done = (it: Item) => {
    const r = completeTask(state, it.id, today);
    update((s) => completeTask(s, it.id, today).state);
    if (r.coins) fx.toast(t('triageDoneToast', { coins: r.coins }));
  };

  if (left.length + late.length === 0) {
    return (
      <Sheet title={t('triageTitle')} onClose={finish}>
        <p style={{ margin: 0 }}>{t('triageAllSet')}</p>
        <button className="btn btn-gold" onClick={finish}>{t('triageOpen')}</button>
      </Sheet>
    );
  }

  return (
    <Sheet title={t('triageTitle')} onClose={finish}>
      {left.length > 0 && (
        <div className="col" style={{ gap: 8 }}>
          <span className="label">{t('triageLeft', { n: left.length })}</span>
          {left.map((it) => (
            <div key={it.id} className="card col" style={{ gap: 8, padding: 12, boxShadow: 'none', background: '#FFF7EA' }}>
              <div className="between" style={{ gap: 8 }}>
                <span style={{ fontSize: 15, overflowWrap: 'anywhere' }}>{it.title}</span>
                <span className="muted" style={{ fontSize: 13, whiteSpace: 'nowrap' }}>{formatDay(lang, it.date)}</span>
              </div>
              {picking === it.id ? (
                <div className="row" style={{ gap: 6 }}>
                  <input className="input" type="date" min={addDays(today, 1)} defaultValue={addDays(today, 1)} style={{ height: 40 }}
                    onChange={(e) => e.target.value && e.target.value > today && update((s) => moveItem(s, it.id, e.target.value))} />
                  <button className="btn btn-gold" style={{ height: 40 }} onClick={() => { update((s) => (s.items.find((x) => x.id === it.id)!.date <= today ? moveItem(s, it.id, addDays(today, 1)) : s)); setPicking(null); }}>{t('ok')}</button>
                </div>
              ) : (
                <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                  <button className="btn btn-gold" style={{ height: 40, fontSize: 15 }} onClick={() => update((s) => moveItem(s, it.id, today))}>{t('triageToday')}</button>
                  <button className="btn btn-outline" style={{ height: 40, fontSize: 15 }} onClick={() => setPicking(it.id)}>{t('triageLater')}</button>
                  <button className="btn btn-white" style={{ height: 40, fontSize: 15, color: '#B23A26' }} onClick={() => update((s) => dropItem(s, it.id))}>{t('triageDrop')}</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {late.length > 0 && (
        <div className="col" style={{ gap: 8 }}>
          <span className="label">{t('triageLate')}</span>
          {late.map((it) => (
            <div key={it.id} className="card col" style={{ gap: 8, padding: 12, boxShadow: 'none', background: '#EFE6F7' }}>
              <div className="between" style={{ gap: 8 }}>
                <span style={{ fontSize: 15, overflowWrap: 'anywhere' }}>{it.title}</span>
                <span className="title" style={{ fontSize: 14, color: '#6B4A93' }}>{ddayLabel(today, deadlineOf(it)!)}</span>
              </div>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                {it.kind === 'task'
                  ? <button className="btn btn-gold" style={{ height: 40, fontSize: 15 }} onClick={() => done(it)}>{t('triageFinished')}</button>
                  : <button className="btn btn-gold" style={{ height: 40, fontSize: 15 }} onClick={() => update((s) => ({ ...s, items: s.items.map((x) => (x.id === it.id ? { ...x, done: true, doneDate: today } : x)) }))}>{t('triageFinished')}</button>}
                <button className="btn btn-outline" style={{ height: 40, fontSize: 15 }} onClick={() => update((s) => markMissed(s, it.id))}>{t('triageMissed')}</button>
              </div>
            </div>
          ))}
          <span className="muted" style={{ fontSize: 13 }}>{t('triageMissedHint')}</span>
        </div>
      )}
      <button className="btn btn-white" onClick={finish}>{t('triageSkip')}</button>
    </Sheet>
  );
}
