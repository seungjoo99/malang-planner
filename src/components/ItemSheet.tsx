import { useEffect, useRef, useState } from 'react';
import { CATEGORIES, CATEGORY_COLOR, TEMPLATES, type TemplateId } from '../data/catalog';
import { newId } from '../data/defaults';
import { useStore } from '../data/store';
import type { Category, Item, ItemKind, Repeat, Step } from '../data/types';
import { addPlan, endSeries, planSteps, repeatLabel, type PlanStep } from '../logic/planner';
import { formatDay } from '../i18n';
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

type RepeatMode = 'none' | 'daily' | 'weekly' | 'every';
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0];

/** `step`: open with this sub-item in view, when it was the one pressed. */
export function ItemSheet({ initial, date, step, onClose }: { initial?: Item; date: string; step?: number; onClose: () => void }) {
  const { state, update, t, today } = useStore();
  const lang = state.settings.lang;
  // editing a day's copy of a repeating to-do also edits the series
  const series = initial?.seriesId ? state.items.find((x) => x.id === initial.seriesId) : undefined;
  const rep0: Repeat | undefined = series?.repeat ?? initial?.repeat;
  const [repMode, setRepMode] = useState<RepeatMode>(rep0?.kind ?? 'none');
  const [repDays, setRepDays] = useState<number[]>(rep0?.kind === 'weekly' ? rep0.days : [1, 2, 3, 4, 5]);
  const [repN, setRepN] = useState<number>(rep0?.kind === 'every' ? rep0.n : 2);
  const [due, setDue] = useState(initial?.due ?? '');
  const [plan, setPlan] = useState<{ tpl: TemplateId; steps: PlanStep[] } | null>(null);
  const kids = initial ? state.items.filter((x) => x.parentId === initial.id) : [];
  const [title, setTitle] = useState(initial?.title ?? '');
  const [kind, setKind] = useState<ItemKind>(initial?.kind ?? 'task');
  const [day, setDay] = useState(initial?.date ?? date);
  const [time, setTime] = useState(initial?.time ?? '');
  const [category, setCategory] = useState<Category>(initial?.category ?? 'study');
  const [steps, setSteps] = useState<Step[]>(initial?.steps ?? []);
  const stepRef = useRef<HTMLDivElement>(null);
  useEffect(() => { stepRef.current?.scrollIntoView({ block: 'center' }); }, []);
  const [showDday, setShowDday] = useState(initial?.showDday ?? false);
  const [err, setErr] = useState('');

  const repeat: Repeat | undefined = kind !== 'task' || repMode === 'none' ? undefined
    : repMode === 'daily' ? { kind: 'daily' } : repMode === 'weekly' ? { kind: 'weekly', days: repDays.length ? repDays : [1] } : { kind: 'every', n: Math.max(2, Math.min(30, repN)) };

  const save = () => {
    if (!title.trim()) return setErr(t('needTitle'));
    if (due && due < day && kind !== 'dday') return setErr(t('dueBeforeDay'));
    const base: Item = initial ?? { id: newId(), title: '', kind, category, date: day, steps: [], done: false, showDday: false, createdAt: Date.now() };
    const item: Item = {
      ...base,
      title: title.trim(),
      kind,
      category,
      date: day,
      time: time || undefined,
      steps: steps.filter((s) => s.title.trim()).map((s) => ({ ...s, title: s.title.trim() })),
      showDday: kind === 'dday' ? true : showDday,
      due: kind === 'dday' ? undefined : due || undefined,
    };
    const newRepeat = !initial && repeat;
    if (newRepeat) item.repeat = repeat;
    update((s) => {
      // a day's copy: push title, steps, time and repeat back to the series for the days to come
      if (series) {
        s = { ...s, items: s.items.map((x) => (x.id === series.id ? { ...x, title: item.title, category, time: item.time, steps: item.steps.map((st) => ({ ...st, done: false })), repeat: repeat ?? x.repeat, until: repeat ? undefined : today } : x)) };
        if (!repeat) s = endSeries(s, series.id, addDays(today, 1));
      } else if (initial && !initial.seriesId && repeat && !initial.repeat) {
        // a one-off that becomes a repeat: it turns into the series, starting on its day
        item.repeat = repeat;
      }
      if (plan) s = addPlan(s, item, plan.steps, newId);
      let s2 = s;
      // a finished to-do that stops being a to-do gives its coins back first
      if (initial?.done && initial.kind === 'task' && kind !== 'task') {
        s2 = undoTask(s2, initial.id, today);
        item.done = false;
        item.doneDate = undefined;
      }
      return { ...s2, items: initial && s2.items.some((x) => x.id === item.id) ? s2.items.map((x) => (x.id === item.id ? item : x)) : [...s2.items, item] };
    });
    onClose();
  };

  const stopSeries = () => {
    if (!series) return;
    update((s) => endSeries(s, series.id, initial!.done ? addDays(today, 1) : today));
    onClose();
  };

  const remove = () => {
    if (!initial) return;
    update((s) => {
      const s2 = initial.done ? undoTask(s, initial.id, today) : s;
      // a repeat's copy is only skipped (marked), so it isn't made again for the same day
      if (initial.seriesId) return { ...s2, items: s2.items.some((x) => x.id === initial.id) ? s2.items.map((x) => (x.id === initial.id ? { ...x, missed: true } : x)) : [...s2.items, { ...initial, missed: true }] };
      // deleting a big deadline takes its unfinished steps with it
      return { ...s2, items: s2.items.filter((x) => x.id !== initial.id && !(x.parentId === initial.id && !x.done)) };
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
      {kind !== 'dday' && (
        <label className="col" style={{ gap: 6 }}>
          <span className="label">{t('dueDate')} <span className="muted" style={{ fontSize: 13 }}>· {t('dueHint')}</span></span>
          <div className="row">
            <input className="input" type="date" value={due} min={day} onChange={(e) => { setDue(e.target.value); setErr(''); setPlan(null); }} />
            {due && <button className="btn btn-white btn-icon" aria-label={t('delete')} onClick={() => { setDue(''); setPlan(null); }}><Icon name="close" size={18} /></button>}
          </div>
        </label>
      )}
      {kind === 'task' && !initial?.seriesId && due && kids.length === 0 && (
        <div className="col" style={{ gap: 6 }}>
          <span className="label">{t('backPlan')}</span>
          <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
            {(Object.keys(TEMPLATES) as TemplateId[]).map((k) => (
              <button key={k} className="btn btn-outline" style={{ height: 38, fontSize: 14 }} aria-pressed={plan?.tpl === k}
                onClick={() => setPlan(plan?.tpl === k ? null : { tpl: k, steps: planSteps(k, due, today, lang) })}>
                {lang === 'ko' ? TEMPLATES[k].ko : TEMPLATES[k].en}
              </button>
            ))}
          </div>
          {plan && (
            <div className="card col" style={{ gap: 6, padding: 12, boxShadow: 'none', background: '#FFF7EA' }}>
              <span className="muted" style={{ fontSize: 13 }}>{t('backPlanHint')}</span>
              {plan.steps.map((st, i) => (
                <div key={i} className="row" style={{ gap: 6 }}>
                  <input className="input" style={{ height: 40, flex: 1.4 }} value={st.title} maxLength={40} onChange={(e) => setPlan({ ...plan, steps: plan.steps.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })} />
                  <input className="input" style={{ height: 40, flex: 1 }} type="date" value={st.date} min={today} max={due} onChange={(e) => e.target.value && setPlan({ ...plan, steps: plan.steps.map((x, j) => (j === i ? { ...x, date: e.target.value } : x)) })} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {kids.length > 0 && (
        <div className="col" style={{ gap: 4 }}>
          <span className="label">{t('backPlan')}</span>
          {kids.sort((a, b) => a.date.localeCompare(b.date)).map((k) => (
            <span key={k.id} className="row" style={{ fontSize: 14, gap: 6 }}>
              <span style={{ color: k.done ? 'var(--mint)' : 'var(--choco2)' }}>{k.done ? '✓' : '○'}</span>
              <span className="muted" style={{ minWidth: 70 }}>{formatDay(lang, k.date)}</span>
              <span style={{ textDecoration: k.done ? 'line-through' : 'none' }}>{k.title.replace(`${initial!.title} · `, '')}</span>
            </span>
          ))}
        </div>
      )}
      {kind === 'task' && !initial?.parentId && (
        <div className="col" style={{ gap: 6 }}>
          <span className="label">{t('repeat')}</span>
          <div className="seg">
            {(['none', 'daily', 'weekly', 'every'] as RepeatMode[]).map((m) => (
              <button key={m} aria-pressed={repMode === m} onClick={() => setRepMode(m)}>{t(`rep_${m}` as never)}</button>
            ))}
          </div>
          {repMode === 'weekly' && (
            <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
              {WEEKDAYS.map((d) => (
                <button key={d} aria-pressed={repDays.includes(d)} onClick={() => setRepDays((l) => (l.includes(d) ? l.filter((x) => x !== d) : [...l, d]))}
                  style={{ width: 40, height: 40, borderRadius: 12, border: '2px solid var(--line2)', background: repDays.includes(d) ? 'var(--gold)' : '#fff', fontFamily: 'var(--title)', fontSize: 15, color: 'var(--choco)' }}>
                  {(lang === 'ko' ? ['일', '월', '화', '수', '목', '금', '토'] : ['S', 'M', 'T', 'W', 'T', 'F', 'S'])[d]}
                </button>
              ))}
            </div>
          )}
          {repMode === 'every' && (
            <label className="row" style={{ gap: 8 }}>
              <input className="input" type="number" min={2} max={30} value={repN} onChange={(e) => setRepN(Number(e.target.value) || 2)} style={{ width: 90, height: 40 }} />
              <span>{t('repEveryUnit')}</span>
            </label>
          )}
          {repeat && <span className="muted" style={{ fontSize: 13 }}>{repeatLabel(repeat, lang)} · {t('repHint')}</span>}
        </div>
      )}
      {kind === 'task' && (
        <div className="col" style={{ gap: 6 }}>
          <span className="label">{t('steps')}</span>
          {steps.map((s, i) => (
            <div key={i} ref={i === step ? stepRef : undefined} className="row">
              <input className="input" value={s.title} placeholder={t('stepPh')} style={i === step ? { borderColor: 'var(--gold)' } : undefined} onChange={(e) => setSteps((l) => l.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
              <button className="btn btn-white btn-icon" aria-label={t('delete')} onClick={() => setSteps((l) => l.filter((_, j) => j !== i))}><Icon name="close" size={18} /></button>
            </div>
          ))}
          {steps.length < 6 && <button className="btn btn-outline" onClick={() => setSteps((l) => [...l, { title: '', done: false }])}><Icon name="plus" size={16} /> {t('addStep')}</button>}
        </div>
      )}
      {kind !== 'dday' && !due && (
        <label className="row" style={{ minHeight: 44 }}>
          <input type="checkbox" checked={showDday} onChange={(e) => setShowDday(e.target.checked)} style={{ width: 22, height: 22, accentColor: '#F2A93B' }} />
          <span>{t('showDday')}</span>
        </label>
      )}
      <div className="row" style={{ flexWrap: 'wrap' }}>
        {initial && <button className="btn btn-white" onClick={remove} style={{ color: '#B23A26' }}><Icon name="trash" size={18} />{series ? t('deleteOnce') : t('delete')}</button>}
        {series && <button className="btn btn-white" onClick={stopSeries} style={{ color: '#B23A26' }}>{t('stopRepeat')}</button>}
        {initial && <a className="btn btn-outline" href={gcalUrl(initial)} target="_blank" rel="noreferrer" style={{ textDecoration: 'none', height: 48 }}><Icon name="ext" size={16} />{t('gcalAdd')}</a>}
        <button className="btn btn-gold" style={{ flex: 1, minWidth: 140 }} onClick={save}>{t('save')}</button>
      </div>
    </Sheet>
  );
}
