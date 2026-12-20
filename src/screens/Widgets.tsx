/**
 * The widget library on My Shop: sleep, caffeine, focus time, mood, supplements, questions,
 * papers this week, rotation, streak, a one-line note and custom counters.
 */
import { createContext, useContext, useState } from 'react';
import { useStore } from '../data/store';
import type { CounterCfg, WidgetCfg, WidgetType } from '../data/types';
import { newId } from '../data/defaults';
import { addPaper, addSpend, budgetOf, claimBudgetDay, dailyAllowance, removePaper, removeSpend, setBudget, SPEND_CATS, SPEND_ICON, spentInMonth, spentOn, togglePaper, DEFAULT_GOALS, goalOf, metric, removeCounter, saveCounter, setGoal, setMeds, setMetric, setMood, setNote, setWeeklyMetric, toggleMed, weekMetric } from '../logic/metrics';
import { periodOn } from '../logic/planner';
import { dayLog, liveStreak } from '../logic/rewards';
import { addDays, daysBetween, parseYmd } from '../logic/dates';
import { Icon, Sheet, useFx } from '../components/ui';

export const LIB_ICON: Partial<Record<WidgetType, string>> = {
  schedule: '🗓️', dday: '🚩', summary: '🧾', exercise: '💪', meal: '🍚', water: '💧',
  sleep: '😴', caffeine: '☕', focus: '⏱️', mood: '🙂', meds: '💊', questions: '📝', papers: '📄', rotation: '🏥', streak: '🔥', note: '✏️', counter: '🔢', spend: '📒',
};
/** Widgets whose goal can be changed in edit mode. */
export const GOAL_WIDGETS: WidgetType[] = ['sleep', 'caffeine', 'focus', 'questions', 'papers', 'water'];

function useCoin() {
  const fx = useFx();
  const { t } = useStore();
  return (coins: number, e?: React.MouseEvent) => {
    if (coins > 0) fx.coinPop(t('coinsPlus', { n: coins }), e?.clientX ?? window.innerWidth / 2, (e?.clientY ?? window.innerHeight / 2) - 10);
  };
}

/** Opens a widget's own settings (goal, budget, list...). Given only on My Shop, so the routine copy elsewhere has no gear. */
export const WidgetSetCtx = createContext<((key: string) => void) | null>(null);

/** Small gear next to a widget's title: its settings are one tap away, no edit mode needed. */
export function SetBtn({ k }: { k: string }) {
  const open = useContext(WidgetSetCtx);
  const { t } = useStore();
  if (!open) return null;
  return (
    <button aria-label={t('widgetSettings')} title={t('widgetSettings')} onClick={(e) => { e.stopPropagation(); open(k); }}
      style={{ width: 28, height: 28, padding: 0, border: 'none', background: 'none', color: 'var(--choco2)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none', cursor: 'pointer', opacity: 0.75 }}>
      <Icon name="gear" size={16} stroke={2.4} />
    </button>
  );
}

function Head({ icon, title, right, set }: { icon: string; title: string; right?: React.ReactNode; set?: string }) {
  return (
    <div className="between" style={{ gap: '2px 6px', flexWrap: 'wrap' }}>
      <h3 style={{ display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}><span aria-hidden="true">{icon}</span>{title}{set && <SetBtn k={set} />}</h3>
      {right && <span style={{ whiteSpace: 'nowrap', marginLeft: 'auto' }}>{right}</span>}
    </div>
  );
}

function Meter({ v, goal, color = 'var(--gold)', over }: { v: number; goal: number; color?: string; over?: boolean }) {
  return <div className="bar" style={{ height: 12 }}><div style={{ width: `${Math.min(100, goal ? (v / goal) * 100 : 0)}%`, background: over ? '#e8604c' : v >= goal ? 'var(--mint)' : color }} /></div>;
}

function Stepper({ onMinus, onPlus, plusLabel = '+' }: { onMinus: () => void; onPlus: (e: React.MouseEvent) => void; plusLabel?: string }) {
  const { t } = useStore();
  return (
    <div className="row" style={{ gap: 6 }}>
      <button className="btn btn-white" style={{ height: 36, width: 40, padding: 0, fontSize: 18 }} aria-label={t('minus')} onClick={onMinus}>−</button>
      <button className="btn btn-gold" style={{ height: 36, flex: 1, padding: '0 8px', fontSize: 16 }} onClick={onPlus}>{plusLabel}</button>
    </div>
  );
}

export function SleepWidget() {
  const { state, update, t, today } = useStore();
  const coin = useCoin();
  const goal = goalOf(state, 'sleep');
  const v = metric(state, today, 'sleep');
  const set = (n: number, e?: React.MouseEvent) => {
    const r = setMetric(state, today, 'sleep', Math.min(14, n), goal);
    update((s) => setMetric(s, today, 'sleep', Math.min(14, n), goal).state);
    coin(r.coins, e);
  };
  return (
    <div className="col" style={{ gap: 8 }}>
      <Head set="sleep" icon="😴" title={t('w_sleep')} right={<span className="title" style={{ fontSize: 15 }}>{v}{t('hourShort')}</span>} />
      <Meter v={v} goal={goal} color="#8f78d6" />
      <Stepper onMinus={() => set(v - 0.5)} onPlus={(e) => set(v + 0.5, e)} plusLabel={`+30${t('minShort')}`} />
      <span className="muted" style={{ fontSize: 12 }}>{t('goalLabel', { n: `${goal}${t('hourShort')}` })}</span>
    </div>
  );
}

export function CaffeineWidget() {
  const { state, update, t, today } = useStore();
  const limit = goalOf(state, 'caffeine');
  const v = metric(state, today, 'caffeine');
  const set = (n: number) => update((s) => setMetric(s, today, 'caffeine', n, 0).state);
  return (
    <div className="col" style={{ gap: 8 }}>
      <Head set="caffeine" icon="☕" title={t('w_caffeine')} right={<span className="title" style={{ fontSize: 15, color: v > limit ? '#c9442f' : undefined }}>{v} / {limit}</span>} />
      <div className="row" style={{ gap: 3, flexWrap: 'wrap' }}>
        {Array.from({ length: Math.max(limit, v) }, (_, i) => <span key={i} style={{ fontSize: 20, opacity: i < v ? 1 : 0.25, filter: i >= limit ? 'hue-rotate(-30deg)' : undefined }} aria-hidden="true">☕</span>)}
      </div>
      <Stepper onMinus={() => set(v - 1)} onPlus={() => set(v + 1)} plusLabel={t('oneCup')} />
      {v > limit && <span style={{ fontSize: 12, color: '#c9442f' }}>{t('caffeineOver')}</span>}
    </div>
  );
}

export function FocusWidget({ onOpen }: { onOpen: () => void }) {
  const { state, t, today } = useStore();
  const goal = goalOf(state, 'focus');
  const v = Object.values(dayLog(state, today).focus ?? {}).reduce((a, b) => a + (b ?? 0), 0);
  return (
    <button onClick={onOpen} className="col" style={{ all: 'unset', display: 'flex', flexDirection: 'column', gap: 8, cursor: 'pointer', width: '100%' }}>
      <Head set="focus" icon="⏱️" title={t('w_focus')} right={<span className="title" style={{ fontSize: 15 }}>{v}{t('minShort')}</span>} />
      <Meter v={v} goal={goal} color="#5fb2e6" />
      <span className="muted" style={{ fontSize: 12 }}>{state.focus ? t('focusRunning') : t('focusGoKitchen', { n: goal })}</span>
    </button>
  );
}

const MOODS = ['😫', '😕', '🙂', '😊', '🤩'];
export function MoodWidget() {
  const { state, update, t, today } = useStore();
  const coin = useCoin();
  const v = metric(state, today, 'mood');
  return (
    <div className="col" style={{ gap: 8 }}>
      <Head icon="🙂" title={t('w_mood')} />
      <div className="row" style={{ gap: 2, justifyContent: 'space-between' }}>
        {MOODS.map((m, i) => (
          <button key={i} aria-label={t(`mood${i + 1}` as never)} aria-pressed={v === i + 1}
            onClick={(e) => { const r = setMood(state, today, v === i + 1 ? 0 : i + 1); update((s) => setMood(s, today, v === i + 1 ? 0 : i + 1).state); coin(r.coins, e); }}
            style={{ fontSize: 20, flex: '1 1 0', minWidth: 0, maxWidth: 40, height: 38, border: v === i + 1 ? '3px solid var(--ink)' : '3px solid transparent', background: v === i + 1 ? '#ffe8a0' : 'transparent', borderRadius: 0, padding: 0 }}>{m}</button>
        ))}
      </div>
      <span className="muted" style={{ fontSize: 12 }}>{v ? t(`mood${v}` as never) : t('moodAsk')}</span>
    </div>
  );
}

export function MedsWidget() {
  const { state, update, t, today } = useStore();
  const coin = useCoin();
  const meds = state.widgetSettings?.meds ?? [t('medDefault')];
  if (!state.widgetSettings?.meds) {
    // first use: store the default list so ticks line up with names
    queueMicrotask(() => update((s) => (s.widgetSettings?.meds ? s : setMeds(s, meds))));
  }
  return (
    <div className="col" style={{ gap: 6 }}>
      <Head set="meds" icon="💊" title={t('w_meds')} />
      <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
        {meds.map((m, i) => {
          const on = metric(state, today, `med:${i}`) > 0;
          return (
            <button key={i} aria-pressed={on} onClick={(e) => { const r = toggleMed(state, today, i); update((s) => toggleMed(s, today, i).state); coin(r.coins, e); }}
              style={{ minHeight: 34, padding: '0 8px', border: '2px solid var(--ink)', borderRadius: 0, background: on ? '#e1f3ec' : '#fff', color: on ? '#2e7d62' : 'var(--choco)', fontSize: 13, fontWeight: 700 }}>
              {on ? '✓ ' : ''}{m}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function QuestionsWidget() {
  const { state, update, t, today } = useStore();
  const coin = useCoin();
  const goal = goalOf(state, 'questions');
  const v = metric(state, today, 'questions');
  const set = (n: number, e?: React.MouseEvent) => { const r = setMetric(state, today, 'questions', n, goal); update((s) => setMetric(s, today, 'questions', n, goal).state); coin(r.coins, e); };
  return (
    <div className="col" style={{ gap: 8 }}>
      <Head set="questions" icon="📝" title={t('w_questions')} right={<span className="title" style={{ fontSize: 15 }}>{v} / {goal}</span>} />
      <Meter v={v} goal={goal} />
      <div className="row" style={{ gap: 6 }}>
        <button className="btn btn-white" style={{ height: 36, width: 40, padding: 0, fontSize: 18 }} aria-label={t('minus')} onClick={() => set(v - 1)}>−</button>
        <button className="btn btn-outline" style={{ height: 36, flex: 1, padding: 0 }} onClick={(e) => set(v + 1, e)}>+1</button>
        <button className="btn btn-gold" style={{ height: 36, flex: 1, padding: 0, fontSize: 16 }} onClick={(e) => set(v + 10, e)}>+10</button>
      </div>
    </div>
  );
}

export function PapersWidget() {
  const { state, update, t, today } = useStore();
  const coin = useCoin();
  const goal = goalOf(state, 'papers');
  const day = metric(state, today, 'papers');
  const wk = weekMetric(state, today, 'papers');
  const set = (n: number, e?: React.MouseEvent) => { const r = setWeeklyMetric(state, today, 'papers', n, goal); update((s) => setWeeklyMetric(s, today, 'papers', n, goal).state); coin(r.coins, e); };
  const list = state.widgetSettings?.readingList ?? [];
  // unread first, then what was read in the last week
  const shownList = list.filter((p) => !p.doneDate || daysBetween(p.doneDate, today) < 7).sort((a, b) => Number(!!a.doneDate) - Number(!!b.doneDate));
  const [title, setTitle] = useState('');
  const add = () => { if (title.trim()) { update((s) => addPaper(s, newId(), title.trim())); setTitle(''); } };
  const tick = (id: string, e: React.MouseEvent) => { const r = togglePaper(state, id, today, goal); update((s) => togglePaper(s, id, today, goal).state); coin(r.coins, e); };
  return (
    <div className="col" style={{ gap: 8 }}>
      <Head set="papers" icon="📄" title={t('w_papers')} right={<span className="title" style={{ fontSize: 15 }}>{wk} / {goal}</span>} />
      <div className="row" style={{ gap: 3 }}>
        {Array.from({ length: Math.max(goal, wk) }, (_, i) => <span key={i} style={{ flex: 1, height: 14, border: '2px solid var(--ink)', background: i < wk ? '#8cc8f0' : '#f3e2d2' }} />)}
      </div>
      {shownList.slice(0, 5).map((p) => (
        <div key={p.id} className="row" style={{ gap: 6, minHeight: 32 }}>
          <button aria-pressed={!!p.doneDate} aria-label={p.title} onClick={(e) => tick(p.id, e)}
            style={{ width: 24, height: 24, flex: 'none', border: '2px solid var(--ink)', borderRadius: 0, background: p.doneDate ? '#5dbb9b' : '#fff', color: '#fff', fontSize: 14, padding: 0 }}>{p.doneDate ? '✓' : ''}</button>
          <span style={{ flex: 1, fontSize: 13, lineHeight: 1.3, textDecoration: p.doneDate ? 'line-through' : 'none', color: p.doneDate ? 'var(--choco2)' : undefined, overflowWrap: 'anywhere' }}>{p.title}</span>
          {!p.doneDate && <button aria-label={t('delete')} onClick={() => update((s) => removePaper(s, p.id))} style={{ border: 'none', background: 'none', color: 'var(--choco2)', fontSize: 14, padding: 2 }}>✕</button>}
        </div>
      ))}
      <div className="row no-swipe" style={{ gap: 4 }}>
        <input className="input" style={{ height: 36, fontSize: 13, padding: '0 8px' }} value={title} maxLength={80} placeholder={t('paperPh')} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <button className="btn btn-gold" style={{ height: 36, padding: '0 10px', fontSize: 14 }} onClick={add} aria-label={t('add')}>+</button>
      </div>
      <div className="between">
        <span className="muted" style={{ fontSize: 12 }}>{t('papersWeekHint')}</span>
        <button className="btn-link" style={{ minHeight: 28, fontSize: 12 }} onClick={(e) => set(day + 1, e)}>{t('onePaperOff')}</button>
      </div>
    </div>
  );
}

export function RotationWidget({ onOpen }: { onOpen: () => void }) {
  const { state, t, today } = useStore();
  const p = periodOn(state, today);
  const next = !p ? (state.periods ?? []).filter((x) => x.start > today).sort((a, b) => a.start.localeCompare(b.start))[0] : undefined;
  return (
    <button onClick={onOpen} style={{ all: 'unset', display: 'flex', flexDirection: 'column', gap: 6, cursor: 'pointer', width: '100%' }}>
      <Head icon="🏥" title={t('w_rotation')} />
      {p ? (
        <>
          <span className="title" style={{ fontSize: 17, background: p.color, padding: '2px 6px', alignSelf: 'flex-start', border: '2px solid var(--ink)' }}>{p.label}</span>
          <Meter v={daysBetween(p.start, today) + 1} goal={daysBetween(p.start, p.end) + 1} color="#5fb2e6" />
          <span className="muted" style={{ fontSize: 12, display: 'flex', flexWrap: 'wrap', gap: '0 6px' }}><span style={{ whiteSpace: 'nowrap' }}>{t('rotationLeft', { n: daysBetween(today, p.end) })}</span>{p.mode !== 'normal' && <span style={{ whiteSpace: 'nowrap' }}>· {t(`pm_${p.mode}` as never)}</span>}</span>
        </>
      ) : next ? (
        <span style={{ fontSize: 13 }}>{t('rotationNext', { label: next.label, n: daysBetween(today, next.start) })}</span>
      ) : (
        <span className="muted" style={{ fontSize: 13 }}>{t('rotationNone')}</span>
      )}
    </button>
  );
}

export function StreakWidget() {
  const { state, t, today } = useStore();
  const n = liveStreak(state, today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const wd = t('weekdays').split('|');
  return (
    <div className="col" style={{ gap: 8 }}>
      <Head icon="🔥" title={t('w_streak')} right={<span className="title" style={{ fontSize: 17, color: '#c9442f' }}>{t('settleDays', { n })}</span>} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 3 }}>
        {days.map((d) => {
          const log = dayLog(state, d);
          return (
            <div key={d} className="col" style={{ alignItems: 'center', gap: 2 }}>
              <span style={{ width: '100%', height: 16, border: '2px solid var(--ink)', background: log.closed ? '#e8604c' : log.off ? '#c9b8f0' : d === today ? '#ffe8a0' : '#f3e2d2' }} />
              <span className="muted" style={{ fontSize: 11 }}>{wd[parseYmd(d).getDay()]}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function NoteWidget() {
  const { state, update, t, today } = useStore();
  const v = state.notes?.[today] ?? '';
  const [text, setText] = useState(v);
  const prev = state.notes?.[addDays(today, -1)];
  return (
    <div className="col" style={{ gap: 6 }}>
      <Head icon="✏️" title={t('w_note')} />
      <input className="input" style={{ height: 42, fontSize: 15 }} value={text} maxLength={80} placeholder={t('notePh')}
        onChange={(e) => setText(e.target.value)} onBlur={() => text !== v && update((s) => setNote(s, today, text.trim()))}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
      {prev && <span className="muted" style={{ fontSize: 12 }}>{t('noteYesterday')} {prev}</span>}
    </div>
  );
}

export function CounterWidget({ id }: { id: string }) {
  const { state, update, t, today } = useStore();
  const coin = useCoin();
  const c = state.widgetSettings?.counters?.find((x) => x.id === id);
  if (!c) return null;
  const key = `c:${id}`;
  const v = metric(state, today, key);
  const set = (n: number, e?: React.MouseEvent) => { const r = setMetric(state, today, key, n, c.goal); update((s) => setMetric(s, today, key, n, c.goal).state); coin(r.coins, e); };
  return (
    <div className="col" style={{ gap: 8 }}>
      <Head set={`counter:${c.id}`} icon={c.icon || '🔢'} title={c.name} right={<span className="title" style={{ fontSize: 15 }}>{v} / {c.goal}{c.unit ? ` ${c.unit}` : ''}</span>} />
      <Meter v={v} goal={c.goal} color="#f59ca6" />
      <Stepper onMinus={() => set(v - c.step)} onPlus={(e) => set(v + c.step, e)} plusLabel={`+${c.step}${c.unit ? ` ${c.unit}` : ''}`} />
    </div>
  );
}

/* ---------- library and editors ---------- */

const LIB_ORDER: WidgetType[] = ['spend', 'schedule', 'summary', 'dday', 'exercise', 'meal', 'water', 'focus', 'sleep', 'caffeine', 'mood', 'meds', 'questions', 'papers', 'rotation', 'streak', 'note'];

export function WidgetLibrary({ onAdd, onClose }: { onAdd: (w: WidgetCfg) => void; onClose: () => void }) {
  const { state, t } = useStore();
  const [making, setMaking] = useState(false);
  const shown = new Set(state.widgets.filter((w) => w.visible && w.type !== 'counter').map((w) => w.type));
  const hiddenCounters = (state.widgetSettings?.counters ?? []).filter((c) => !state.widgets.some((w) => w.id === c.id && w.visible));
  if (making) return <CounterEditor onClose={() => { setMaking(false); onClose(); }} />;
  return (
    <Sheet title={t('libTitle')} onClose={onClose}>
      <span className="muted" style={{ fontSize: 14, marginTop: -8 }}>{t('libHint')}</span>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8 }}>
        {LIB_ORDER.filter((w) => !shown.has(w)).map((w) => (
          <button key={w} className="card col" onClick={() => onAdd({ type: w, visible: true })} style={{ textAlign: 'left', gap: 4, padding: 10, cursor: 'pointer' }}>
            <span className="title" style={{ fontSize: 15 }}><span aria-hidden="true">{LIB_ICON[w]} </span>{t(`w_${w}` as never)}</span>
            <span className="muted" style={{ fontSize: 12, lineHeight: 1.35 }}>{t(`wd_${w}` as never)}</span>
          </button>
        ))}
        {hiddenCounters.map((c) => (
          <button key={c.id} className="card col" onClick={() => onAdd({ type: 'counter', id: c.id, visible: true })} style={{ textAlign: 'left', gap: 4, padding: 10, cursor: 'pointer' }}>
            <span className="title" style={{ fontSize: 15 }}>{c.icon} {c.name}</span>
            <span className="muted" style={{ fontSize: 12 }}>{t('goalLabel', { n: `${c.goal}${c.unit ? ` ${c.unit}` : ''}` })}</span>
          </button>
        ))}
      </div>
      <button className="btn btn-gold" onClick={() => setMaking(true)}><Icon name="plus" size={16} /> {t('counterNew')}</button>
    </Sheet>
  );
}

const ICONS = ['🔢', '📖', '🧘', '🏃', '🎧', '🧴', '🦷', '🪥', '🐶', '🌱', '🎹', '🍎', '🚭', '🧠'];

export function CounterEditor({ initial, onClose }: { initial?: CounterCfg; onClose: () => void }) {
  const { update, t } = useStore();
  const [name, setName] = useState(initial?.name ?? '');
  const [icon, setIcon] = useState(initial?.icon ?? '🔢');
  const [unit, setUnit] = useState(initial?.unit ?? '');
  const [goal, setGoalV] = useState(String(initial?.goal ?? 10));
  const [step, setStep] = useState(String(initial?.step ?? 1));
  const [err, setErr] = useState('');
  const save = () => {
    if (!name.trim()) return setErr(t('needTitle'));
    const c: CounterCfg = { id: initial?.id ?? newId(), name: name.trim(), icon, unit: unit.trim(), goal: Math.max(1, Number(goal) || 1), step: Math.max(0.5, Number(step) || 1) };
    update((s) => saveCounter(s, c));
    onClose();
  };
  return (
    <Sheet title={initial ? t('counterEdit') : t('counterNew')} onClose={onClose}>
      <label className="col" style={{ gap: 6 }}>
        <span className="label">{t('habitName')}</span>
        <input className="input" value={name} maxLength={16} placeholder={t('counterPh')} onChange={(e) => { setName(e.target.value); setErr(''); }} autoFocus={!initial} />
        {err && <span style={{ color: '#B23A26', fontSize: 13 }}>{err}</span>}
      </label>
      <div className="col" style={{ gap: 6 }}>
        <span className="label">{t('counterIcon')}</span>
        <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
          {ICONS.map((i) => <button key={i} aria-pressed={icon === i} onClick={() => setIcon(i)} style={{ width: 40, height: 40, fontSize: 20, border: icon === i ? '3px solid var(--ink)' : '3px solid transparent', background: icon === i ? '#ffe8a0' : '#fff', borderRadius: 0 }}>{i}</button>)}
        </div>
      </div>
      <div className="row">
        <label className="col" style={{ gap: 6, flex: 1 }}><span className="label">{t('habitUnit')}</span><input className="input" value={unit} maxLength={6} placeholder={t('counterUnitPh')} onChange={(e) => setUnit(e.target.value)} /></label>
        <label className="col" style={{ gap: 6, flex: 1 }}><span className="label">{t('counterGoal')}</span><input className="input" inputMode="decimal" value={goal} onChange={(e) => setGoalV(e.target.value.replace(/[^\d.]/g, ''))} /></label>
        <label className="col" style={{ gap: 6, flex: 1 }}><span className="label">{t('counterStep')}</span><input className="input" inputMode="decimal" value={step} onChange={(e) => setStep(e.target.value.replace(/[^\d.]/g, ''))} /></label>
      </div>
      <div className="row">
        {initial && <button className="btn btn-white" style={{ color: '#B23A26' }} onClick={() => { update((s) => removeCounter(s, initial.id)); onClose(); }}>{t('delete')}</button>}
        <button className="btn btn-gold" style={{ flex: 1 }} onClick={save}>{t('save')}</button>
      </div>
    </Sheet>
  );
}

export function GoalEditor({ type, onClose }: { type: WidgetType; onClose: () => void }) {
  const { state, update, t } = useStore();
  const [v, setV] = useState(String(goalOf(state, type)));
  const unit = type === 'sleep' ? t('hourShort') : type === 'focus' ? t('minShort') : type === 'papers' ? t('perWeek') : type === 'caffeine' || type === 'water' ? t('cupsUnit') : t('qUnit');
  return (
    <Sheet title={`${LIB_ICON[type]} ${t(`w_${type}` as never)} · ${type === 'caffeine' ? t('limitTitle') : t('goalTitle')}`} onClose={onClose}>
      <label className="row" style={{ gap: 8 }}>
        <input className="input" inputMode="decimal" value={v} onChange={(e) => setV(e.target.value.replace(/[^\d.]/g, ''))} style={{ width: 120 }} />
        <span>{unit}</span>
      </label>
      <span className="muted" style={{ fontSize: 13 }}>{type === 'caffeine' ? t('limitHint') : type === 'water' ? t('waterGoalHint') : t('goalHint')} · {t('defaultIs', { n: DEFAULT_GOALS[type] ?? 1 })}</span>
      <button className="btn btn-gold" onClick={() => { update((s) => setGoal(s, type, Math.min(type === 'water' ? 16 : 1e6, Math.max(type === 'sleep' ? 0.5 : 1, Number(v) || 1)))); onClose(); }}>{t('save')}</button>
    </Sheet>
  );
}

export function MedsEditor({ onClose }: { onClose: () => void }) {
  const { state, update, t } = useStore();
  const [list, setList] = useState<string[]>(state.widgetSettings?.meds ?? [t('medDefault')]);
  return (
    <Sheet title={`💊 ${t('w_meds')}`} onClose={onClose}>
      {list.map((m, i) => (
        <div key={i} className="row">
          <input className="input" value={m} maxLength={14} onChange={(e) => setList((l) => l.map((x, j) => (j === i ? e.target.value : x)))} />
          <button className="btn btn-white btn-icon" aria-label={t('delete')} onClick={() => setList((l) => l.filter((_, j) => j !== i))}><Icon name="trash" size={18} /></button>
        </div>
      ))}
      {list.length < 8 && <button className="btn btn-outline" onClick={() => setList((l) => [...l, ''])}><Icon name="plus" size={16} /> {t('medAdd')}</button>}
      <button className="btn btn-gold" onClick={() => { update((s) => setMeds(s, list.map((x) => x.trim()).filter(Boolean))); onClose(); }}>{t('save')}</button>
    </Sheet>
  );
}

/* ---------- the shop ledger: a light spending widget ---------- */

export function money(n: number, lang: string): string {
  return lang === 'ko' ? `${n.toLocaleString('ko-KR')}원` : n.toLocaleString('en-US');
}

export function SpendWidget() {
  const { state, update, t, today } = useStore();
  const coin = useCoin();
  const lang = state.settings.lang;
  const [amt, setAmt] = useState('');
  const [cat, setCat] = useState<string>('food');
  const budget = budgetOf(state);
  const todaySpent = spentOn(state, today);
  const monthLeft = budget - spentInMonth(state, today);
  const share = dailyAllowance(state, today);
  const paid = !!dayLog(state, today).coinsByTask['metric:budget'];
  const evening = new Date().getHours() >= 18;
  const list = (state.spending ?? []).filter((x) => x.day === today).sort((a, b) => b.createdAt - a.createdAt);
  const add = () => {
    const n = Number(amt.replace(/[^\d]/g, ''));
    if (!n) return;
    update((s) => {
      const s2 = addSpend(s, { id: newId(), day: today, amount: n, cat, createdAt: Date.now() });
      // a reward already taken comes back out if today goes over its share
      return dayLog(s2, today).coinsByTask['metric:budget'] ? claimBudgetDay(s2, today).state : s2;
    });
    setAmt('');
  };
  return (
    <div className="col" style={{ gap: 8 }}>
      <Head set="spend" icon="📒" title={t('w_spend')} right={<span className="title" style={{ fontSize: 15, color: todaySpent > share ? '#c9442f' : undefined }}>{t('spendToday')} {money(todaySpent, lang)}</span>} />
      <Meter v={Math.max(0, budget - monthLeft)} goal={budget} color="#f2a93b" over={monthLeft < 0} />
      <div className="between" style={{ fontSize: 12 }}>
        <span className="muted">{monthLeft >= 0 ? t('spendLeft', { n: money(monthLeft, lang) }) : t('spendOver', { n: money(-monthLeft, lang) })}</span>
        <span className="muted">{t('spendShare', { n: money(share, lang) })}</span>
      </div>
      <div className="row" style={{ gap: 3, flexWrap: 'wrap' }}>
        {SPEND_CATS.map((c) => (
          <button key={c} aria-pressed={cat === c} aria-label={t(`sc_${c}` as never)} title={t(`sc_${c}` as never)} onClick={() => setCat(c)}
            style={{ minHeight: 32, padding: '0 6px', border: cat === c ? '2px solid var(--ink)' : '2px solid transparent', background: cat === c ? '#ffe8a0' : 'transparent', borderRadius: 0, fontSize: 13, fontWeight: 700 }}>
            {SPEND_ICON[c]} {t(`sc_${c}` as never)}
          </button>
        ))}
      </div>
      <div className="row no-swipe" style={{ gap: 4 }}>
        <input className="input" inputMode="numeric" style={{ height: 38, fontSize: 15, padding: '0 8px' }} placeholder={t('spendPh')} value={amt}
          onChange={(e) => setAmt(e.target.value.replace(/[^\d]/g, '').slice(0, 9))} onKeyDown={(e) => e.key === 'Enter' && add()} aria-label={t('spendPh')} />
        <button className="btn btn-gold" style={{ height: 38, padding: '0 12px', fontSize: 15 }} onClick={add}>{t('spendAdd')}</button>
      </div>
      {list.slice(0, 3).map((x) => (
        <div key={x.id} className="row" style={{ gap: 6, fontSize: 13 }}>
          <span aria-hidden="true">{SPEND_ICON[x.cat] ?? '🛍️'}</span>
          <span style={{ flex: 1 }}>{t(`sc_${x.cat}` as never)}</span>
          <b className="title" style={{ fontSize: 14 }}>{money(x.amount, lang)}</b>
          <button aria-label={t('delete')} onClick={() => update((s) => { const s2 = removeSpend(s, x.id); return s2; })} style={{ border: 'none', background: 'none', color: 'var(--choco2)', padding: 2 }}>✕</button>
        </div>
      ))}
      {list.length > 3 && <span className="muted" style={{ fontSize: 12 }}>{t('spendMore', { n: list.length - 3 })}</span>}
      {evening && !paid && todaySpent <= share && (
        <button className="btn btn-outline" style={{ height: 36, fontSize: 14 }} onClick={(e) => { const r = claimBudgetDay(state, today); update((s) => claimBudgetDay(s, today).state); coin(r.coins, e); }}>{t('spendClaim')}</button>
      )}
      {paid && <span style={{ fontSize: 12, color: '#2e7d62' }}>{t('spendKept')}</span>}
    </div>
  );
}

export function BudgetEditor({ onClose }: { onClose: () => void }) {
  const { state, update, t } = useStore();
  const [v, setV] = useState(String(budgetOf(state)));
  return (
    <Sheet title={`📒 ${t('w_spend')} · ${t('budgetTitle')}`} onClose={onClose}>
      <label className="row" style={{ gap: 8 }}>
        <input className="input" inputMode="numeric" value={v} onChange={(e) => setV(e.target.value.replace(/[^\d]/g, '').slice(0, 10))} style={{ width: 180 }} />
        <span>{state.settings.lang === 'ko' ? '원 / 월' : 'per month'}</span>
      </label>
      <span className="muted" style={{ fontSize: 13 }}>{t('budgetHint')}</span>
      <button className="btn btn-gold" onClick={() => { update((s) => setBudget(s, Number(v) || 0)); onClose(); }}>{t('save')}</button>
    </Sheet>
  );
}
