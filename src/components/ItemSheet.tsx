import { useState } from 'react';
import { CATEGORIES, CATEGORY_COLOR } from '../data/catalog';
import { newId } from '../data/defaults';
import { useStore } from '../data/store';
import type { Category, Item, ItemKind } from '../data/types';
import { addDays } from '../logic/dates';
import { undoTask } from '../logic/rewards';
import { Icon, Sheet } from './ui';

/** Link that opens Google Calendar's "new event" page with the fields filled in. */
export function gcalUrl(it: Item): string {
  const d = it.date.replace(/-/g, '');
  let dates: string;
  if (it.time) {
    const [y, mo, da] = it.date.split('-').map(Number);
    const [h, m] = it.time.split(':').map(Number);
    const start = new Date(y, mo - 1, da, h, m);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    const f = (x: Date) => `${x.getFullYear()}${String(x.getMonth() + 1).padStart(2, '0')}${String(x.getDate()).padStart(2, '0')}T${String(x.getHours()).padStart(2, '0')}${String(x.getMinutes()).padStart(2, '0')}00`;
    dates = `${f(start)}/${f(end)}`;
  } else {
    dates = `${d}/${addDays(it.date, 1).replace(/-/g, '')}`;
  }
  const q = new URLSearchParams({ action: 'TEMPLATE', text: it.title, dates, details: it.steps.map((s) => `• ${s.title}`).join('\n') });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

export function ItemSheet({ initial, date, onClose }: { initial?: Item; date: string; onClose: () => void }) {
  const { update, t, today } = useStore();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [kind, setKind] = useState<ItemKind>(initial?.kind ?? 'task');
  const [day, setDay] = useState(initial?.date ?? date);
  const [time, setTime] = useState(initial?.time ?? '');
  const [category, setCategory] = useState<Category>(initial?.category ?? 'study');
  const [steps, setSteps] = useState<string[]>(initial?.steps.map((s) => s.title) ?? []);
  const [showDday, setShowDday] = useState(initial?.showDday ?? false);
  const [err, setErr] = useState('');

  const save = () => {
    if (!title.trim()) return setErr(t('needTitle'));
    const base: Item = initial ?? { id: newId(), title: '', kind, category, date: day, steps: [], done: false, showDday: false, createdAt: Date.now() };
    const oldSteps = initial?.steps ?? [];
    const item: Item = {
      ...base,
      title: title.trim(),
      kind,
      category,
      date: day,
      time: time || undefined,
      steps: steps.filter((s) => s.trim()).map((s, i) => ({ title: s.trim(), done: oldSteps[i]?.title === s.trim() ? oldSteps[i].done : false })),
      showDday: kind === 'dday' ? true : showDday,
    };
    update((s) => {
      let s2 = s;
      // a finished to-do that stops being a to-do gives its coins back first
      if (initial?.done && initial.kind === 'task' && kind !== 'task') {
        s2 = undoTask(s2, initial.id, today);
        item.done = false;
        item.doneDate = undefined;
      }
      return { ...s2, items: initial ? s2.items.map((x) => (x.id === item.id ? item : x)) : [...s2.items, item] };
    });
    onClose();
  };

  const remove = () => {
    if (!initial) return;
    update((s) => {
      const s2 = initial.done ? undoTask(s, initial.id, today) : s;
      return { ...s2, items: s2.items.filter((x) => x.id !== initial.id) };
    });
    onClose();
  };

  return (
    <Sheet title={initial ? t('editItem') : t('newItem')} onClose={onClose}>
      <label className="col" style={{ gap: 6 }}>
        <span className="label">{t('title')}</span>
        <input className="input" value={title} maxLength={60} placeholder={t('titlePh')} onChange={(e) => { setTitle(e.target.value); setErr(''); }} autoFocus={!initial} onKeyDown={(e) => e.key === 'Enter' && save()} />
        {err && <span style={{ color: '#B23A26', fontSize: 13 }}>{err}</span>}
      </label>
      <div className="col" style={{ gap: 6 }}>
        <span className="label">{t('kind')}</span>
        <div className="seg">
          {(['task', 'event', 'dday'] as ItemKind[]).map((k) => (
            <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{t(`kind_${k}` as never)}</button>
          ))}
        </div>
      </div>
      <div className="row">
        <label className="col" style={{ gap: 6, flex: 1 }}>
          <span className="label">{t('date')}</span>
          <input className="input" type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} />
        </label>
        {kind !== 'dday' && (
          <label className="col" style={{ gap: 6, flex: 1 }}>
            <span className="label">{t('time')}</span>
            <input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </label>
        )}
      </div>
      <div className="col" style={{ gap: 6 }}>
        <span className="label">{t('category')}</span>
        <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
          {CATEGORIES.map((c) => (
            <button key={c} aria-pressed={category === c} onClick={() => setCategory(c)}
              style={{ minHeight: 36, padding: '0 12px', borderRadius: 999, border: `2px solid ${category === c ? CATEGORY_COLOR[c].fg : 'transparent'}`, background: CATEGORY_COLOR[c].bg, color: CATEGORY_COLOR[c].fg, fontFamily: 'var(--title)', fontSize: 14 }}>
              {t(`cat_${c}` as never)}
            </button>
          ))}
        </div>
      </div>
      {kind === 'task' && (
        <div className="col" style={{ gap: 6 }}>
          <span className="label">{t('steps')}</span>
          {steps.map((s, i) => (
            <div key={i} className="row">
              <input className="input" value={s} placeholder={t('stepPh')} onChange={(e) => setSteps((l) => l.map((x, j) => (j === i ? e.target.value : x)))} />
              <button className="btn btn-white btn-icon" aria-label={t('delete')} onClick={() => setSteps((l) => l.filter((_, j) => j !== i))}><Icon name="close" size={18} /></button>
            </div>
          ))}
          {steps.length < 6 && <button className="btn btn-outline" onClick={() => setSteps((l) => [...l, ''])}><Icon name="plus" size={16} /> {t('addStep')}</button>}
        </div>
      )}
      {kind !== 'dday' && (
        <label className="row" style={{ minHeight: 44 }}>
          <input type="checkbox" checked={showDday} onChange={(e) => setShowDday(e.target.checked)} style={{ width: 22, height: 22, accentColor: '#F2A93B' }} />
          <span>{t('showDday')}</span>
        </label>
      )}
      <div className="row" style={{ flexWrap: 'wrap' }}>
        {initial && <button className="btn btn-white" onClick={remove} style={{ color: '#B23A26' }}><Icon name="trash" size={18} />{t('delete')}</button>}
        {initial && <a className="btn btn-outline" href={gcalUrl(initial)} target="_blank" rel="noreferrer" style={{ textDecoration: 'none', height: 48 }}><Icon name="ext" size={16} />{t('gcalAdd')}</a>}
        <button className="btn btn-gold" style={{ flex: 1, minWidth: 140 }} onClick={save}>{t('save')}</button>
      </div>
    </Sheet>
  );
}
