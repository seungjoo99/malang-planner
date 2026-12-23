import { useEffect, useMemo, useState } from 'react';
import { CATEGORY_COLOR, REWARD } from '../data/catalog';
import { newId } from '../data/defaults';
import { useStore } from '../data/store';
import type { GEvent, Item, Habit, HabitType, WidgetCfg, WidgetType } from '../data/types';
import { daysBetween, ddayLabel } from '../logic/dates';
import { moodFor, reminderLines } from '../logic/reminders';
import { addDayHabit, levelOf, liveStreak, progress, removeDayHabit, setHabit, todayTasks } from '../logic/rewards';
import { needsTriage, openDeadlines } from '../logic/planner';
import { TriageSheet } from '../components/Triage';
import { SetBtn, WidgetSetCtx, BudgetEditor, SpendWidget, CaffeineWidget, CounterEditor, CounterWidget, FocusWidget, GOAL_WIDGETS, GoalEditor, MedsEditor, MedsWidget, MoodWidget, NoteWidget, PapersWidget, QuestionsWidget, RotationWidget, StreakWidget, WidgetLibrary } from './Widgets';
import { SleepWidget, WaterWidget } from './Health';
import { PixelShop } from '../scene/Pixel';
import { CoinIcon, Icon, Sheet, StarIcon, useFx, useLongPress, useWidth } from '../components/ui';
import { formatDay } from '../i18n';
import { calColor, eventsOn, gcalDdays } from '../logic/gcal';
import { GcalMark, GEventSheet } from '../components/GcalPanel';

export function StatusBar() {
  const { state, t, today } = useStore();
  const p = state.profile!;
  const lv = levelOf(p.stars);
  const streak = liveStreak(state, today);
  return (
    <div className="row" style={{ minHeight: 52 }}>
      <div title={`Lv ${lv.level}`} style={{ width: 48, height: 48, flex: 'none', background: '#e8604c', color: '#fff7ee', border: '3px solid var(--ink)', boxShadow: '2px 2px 0 var(--ink-d)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--title)', lineHeight: 1 }}>
        <span style={{ fontSize: 12 }}>{t('levelShort')}</span>
        <span style={{ fontSize: 20 }}>{lv.level}</span>
      </div>
      <div className="col" style={{ flex: 1, minWidth: 0, gap: 5 }}>
        <span className="title clamp2" style={{ fontSize: 16, lineHeight: 1.25 }}>
          {p.name} · {p.shopName}
        </span>
        <div className="bar" style={{ height: 10, background: '#EAD9C2' }} title={lv.toNext ? t('toNextLevel', { n: lv.toNext }) : t('maxLevel')}>
          <div style={{ width: `${Math.round(lv.frac * 100)}%`, background: 'var(--mint)' }} />
        </div>
        <span className="muted" style={{ fontSize: 13 }}>
          {lv.toNext ? t('toNextLevel', { n: lv.toNext }) : t('maxLevel')}
          {streak >= 2 ? ` · 🔥 ${t('settleDays', { n: streak })}` : ''}
        </span>
      </div>
      <div className="col" style={{ gap: 4, alignItems: 'flex-end' }}>
        <span className="pill hud" aria-label={`${t('coins')} ${p.coins}`}><CoinIcon size={22} /><span key={p.coins} className="bump">{p.coins.toLocaleString()}</span></span>
        <span className="pill hud" aria-label={`${t('stars')} ${p.stars}`}><StarIcon size={22} /><span key={p.stars} className="bump">{p.stars}</span></span>
      </div>
    </div>
  );
}

export function ShopStage({ compact = false }: { compact?: boolean }) {
  const { state, t, today, season } = useStore();
  const p = state.profile!;
  const [ref, w] = useWidth<HTMLDivElement>();
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  const lines = useMemo(() => reminderLines(state, today, now, t), [state, today, now, t]);
  const [idx, setIdx] = useState(0);
  const line = lines.length ? lines[idx % lines.length] : null;
  const pr = progress(state, today);
  const size = Math.min(w < 600 ? Math.round(w * 0.86) : w, compact ? 420 : 560);
  const [hop, setHop] = useState(false);

  return (
    <div ref={ref} style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      {line && (
        <button
          className="bubble bubble-in"
          key={idx + line.text}
          onClick={() => setIdx((i) => i + 1)}
          aria-label={line.text}
          style={{ alignSelf: 'stretch', minHeight: 44 }}
        >
          {renderLine(line.text, line.strong)}
          {lines.length > 1 && <span className="muted" style={{ float: 'right', fontSize: 13, marginLeft: 8 }}>{(idx % lines.length) + 1}/{lines.length}</span>}
        </button>
      )}
      {size > 0 && (
        <div
          onClick={() => { setHop(true); window.setTimeout(() => setHop(false), 450); setIdx((i) => i + 1); }}
          style={{ position: 'relative', transform: hop ? 'translateY(-6px)' : 'none', transition: 'transform .2s', cursor: 'pointer' }}
        >
          <div className="px-frame"><PixelShop species={p.species} outfit={p.outfit} mood={moodFor(state, today, now)} season={season} size={size} deco={p.deco} /></div>
        </div>
      )}
    </div>
  );
}

function renderLine(text: string, strong?: string) {
  if (!strong || !text.includes(strong)) return text;
  const [a, ...rest] = text.split(strong);
  return <>{a}<b style={{ whiteSpace: 'nowrap' }}>{strong}</b>{rest.join(strong)}</>;
}

export function DdayStrip() {
  const { state, t, today } = useStore();
  const list = upcomingDdays(state, today);
  if (!list.length) return null;
  return (
    <div className="hscroll" aria-label={t('ddays')}>
      {list.map(({ it, n, due }) => {
        const tone = n < 0 ? ['#EFE6F7', '#6B4A93'] : n <= 3 ? ['#FFE3DD', '#B23A26'] : n <= 14 ? ['#FDEFD0', '#8A5310'] : ['#E1F3EC', '#2E7D62'];
        return (
          <span key={it.id} className="chip" style={{ background: tone[0] }}>
            <b style={{ color: tone[1], whiteSpace: 'nowrap' }}>{ddayLabel(today, due)}</b>{it.title}
          </span>
        );
      })}
    </div>
  );
}

function upcomingDdays(s: ReturnType<typeof useStore>['state'], today: string) {
  return [...openDeadlines(s).map(({ it, due }) => ({ it: { id: it.id, title: it.title }, due })), ...gcalDdays(s).map((g) => ({ it: { id: g.id, title: g.title }, due: g.due }))]
    .map(({ it, due }) => ({ it, due, n: daysBetween(today, due) }))
    .filter((x) => x.n >= -7)
    .sort((a, b) => (a.n < 0 ? -1000 + a.n : a.n) - (b.n < 0 ? -1000 + b.n : b.n));
}

export function HomeScreen({ goTo, onSettings }: { onSettings: () => void; goTo: (id: 'today' | 'focus' | 'calendar') => void }) {
  const { state, update, t, today } = useStore();
  const [editing, setEditing] = useState(false);
  const [triage, setTriage] = useState(false);
  useEffect(() => {
    if (needsTriage(state, today)) setTriage(true);
    // only when the day changes or the app first opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, !!state.profile]);
  const [habitEdit, setHabitEdit] = useState<HabitType | null>(null);
  const widgets = state.widgets;
  const visible = widgets.filter((w) => w.visible);
  const [lib, setLib] = useState(false);
  const [goalEdit, setGoalEdit] = useState<WidgetType | null>(null);
  const [medsEdit, setMedsEdit] = useState(false);
  const [budgetEdit, setBudgetEdit] = useState(false);
  const openSettings = (k: string) => {
    if (k === 'exercise' || k === 'meal') setHabitEdit(k);
    else if (k === 'meds') setMedsEdit(true);
    else if (k === 'spend') setBudgetEdit(true);
    else if (k.startsWith('counter:')) setCounterEdit(k.slice(8));
    else setGoalEdit(k as WidgetType);
  };
  const [counterEdit, setCounterEdit] = useState<string | null>(null);
  const keyOf = (w: WidgetCfg) => w.id ?? w.type;

  const move = (key: string, dir: -1 | 1) =>
    update((s) => {
      const vis = s.widgets.filter((w) => w.visible);
      const i = vis.findIndex((w) => keyOf(w) === key);
      const j = i + dir;
      if (j < 0 || j >= vis.length) return s;
      [vis[i], vis[j]] = [vis[j], vis[i]];
      return { ...s, widgets: [...vis, ...s.widgets.filter((w) => !w.visible)] };
    });
  const setVisible = (cfg: WidgetCfg, v: boolean) =>
    update((s) => {
      const rest = s.widgets.filter((w) => keyOf(w) !== keyOf(cfg));
      const me: WidgetCfg = { ...cfg, visible: v };
      return { ...s, widgets: v ? [...rest.filter((w) => w.visible), me, ...rest.filter((w) => !w.visible)] : [...rest, me] };
    });

  return (
    <div className="page-inner">
      <div className="home-left">
      <StatusBar />
      <ShopStage />
      <DdayStrip />
      </div>
      <div className="home-right">
      <div className="between" style={{ minHeight: 24 }}>
        <span className="muted" style={{ fontSize: 13 }}>{editing ? t('editWidgets') : t('longPressHint')}</span>
        {editing ? <button className="btn btn-gold" style={{ height: 36, fontSize: 15 }} onClick={() => setEditing(false)}>{t('widgetsDone')}</button>
          : <div className="row" style={{ gap: 8 }}>
              <button className="btn btn-outline" style={{ height: 40, fontSize: 14 }} onClick={() => setEditing(true)}>{t('edit')}</button>
              <button className="btn btn-outline home-gear" style={{ width: 40, height: 40, padding: 0 }} aria-label={t('settings')} onClick={onSettings}><Icon name="gear" size={20} /></button>
            </div>}
      </div>
      <WidgetSetCtx.Provider value={openSettings}>
      <div className={`widgets${editing ? ' editing' : ''}`}>
        {visible.map((w, i) => (
          <WidgetShell key={keyOf(w)} type={w.type} editing={editing} onLong={() => setEditing(true)}
            onUp={i > 0 ? () => move(keyOf(w), -1) : undefined}
            onDown={i < visible.length - 1 ? () => move(keyOf(w), 1) : undefined}
            onHide={() => setVisible(w, false)}
            onEditHabits={w.type === 'exercise' || w.type === 'meal' ? () => setHabitEdit(w.type as HabitType)
              : GOAL_WIDGETS.includes(w.type) ? () => setGoalEdit(w.type)
              : w.type === 'meds' ? () => setMedsEdit(true)
              : w.type === 'spend' ? () => setBudgetEdit(true)
              : w.type === 'counter' && w.id ? () => setCounterEdit(w.id!) : undefined}
            editLabel={w.type === 'exercise' || w.type === 'meal' || w.type === 'meds' || w.type === 'counter' ? t('editHabits') : w.type === 'caffeine' ? t('limitTitle') : w.type === 'spend' ? t('budgetTitle') : t('goalTitle')}
          >
            {w.type === 'schedule' && <ScheduleWidget />}
            {w.type === 'dday' && <DdayWidget />}
            {w.type === 'summary' && <SummaryWidget onOpen={() => !editing && goTo('today')} />}
            {w.type === 'exercise' && <HabitWidget type="exercise" />}
            {w.type === 'meal' && <HabitWidget type="meal" />}
            {w.type === 'water' && <WaterWidget />}
            {w.type === 'sleep' && <SleepWidget />}
            {w.type === 'caffeine' && <CaffeineWidget />}
            {w.type === 'focus' && <FocusWidget onOpen={() => !editing && goTo('focus')} />}
            {w.type === 'mood' && <MoodWidget />}
            {w.type === 'meds' && <MedsWidget />}
            {w.type === 'questions' && <QuestionsWidget />}
            {w.type === 'papers' && <PapersWidget />}
            {w.type === 'rotation' && <RotationWidget onOpen={() => !editing && goTo('calendar')} />}
            {w.type === 'streak' && <StreakWidget />}
            {w.type === 'note' && <NoteWidget />}
            {w.type === 'counter' && w.id && <CounterWidget id={w.id} />}
            {w.type === 'spend' && <SpendWidget />}
          </WidgetShell>
        ))}
      </div>
      </WidgetSetCtx.Provider>
      {editing && (
        <button className="btn btn-gold" onClick={() => setLib(true)}><Icon name="plus" size={16} /> {t('libAdd')}</button>
      )}
      {lib && <WidgetLibrary onClose={() => setLib(false)} onAdd={(w) => { setVisible(w, true); setLib(false); }} />}
      {goalEdit && <GoalEditor type={goalEdit} onClose={() => setGoalEdit(null)} />}
      {medsEdit && <MedsEditor onClose={() => setMedsEdit(false)} />}
      {budgetEdit && <BudgetEditor onClose={() => setBudgetEdit(false)} />}
      {counterEdit && <CounterEditor initial={state.widgetSettings?.counters?.find((c) => c.id === counterEdit)} onClose={() => setCounterEdit(null)} />}
      </div>
      {triage && <TriageSheet onClose={() => setTriage(false)} />}
      {habitEdit && <HabitEditor type={habitEdit} onClose={() => setHabitEdit(null)} />}
      <span className="sr-only">{formatDay(state.settings.lang, today)}</span>
    </div>
  );
}

const WIDE: WidgetType[] = ['schedule', 'dday', 'summary', 'note', 'streak', 'papers', 'spend'];

function WidgetShell(p: {
  type: WidgetType; editing: boolean; onLong: () => void; children: React.ReactNode;
  onUp?: () => void; onDown?: () => void; onHide: () => void; onEditHabits?: () => void; editLabel?: string;
}) {
  const { t } = useStore();
  const lp = useLongPress(p.onLong);
  const { wasLong, ...handlers } = lp;
  return (
    <div
      className={`widget card w-${p.type}${WIDE.includes(p.type) ? ' wide' : ''}`}
      {...handlers}
      onClickCapture={(e) => { if (wasLong()) { e.stopPropagation(); e.preventDefault(); } }}
      style={{ padding: '12px 14px' }}
    >
      <div className="widget-body" style={{ pointerEvents: p.editing ? 'none' : undefined }}>{p.children}</div>
      {p.editing && (
        <div className="row" style={{ marginTop: 10, gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {p.onEditHabits && <button className="btn btn-gold" style={{ height: 30, fontSize: 13, padding: '0 10px', borderRadius: 10 }} onClick={p.onEditHabits}>{p.editLabel ?? t('editHabits')}</button>}
          {p.onUp && <MiniBtn label={t('moveUp')} icon="up" onClick={p.onUp} />}
          {p.onDown && <MiniBtn label={t('moveDown')} icon="down" onClick={p.onDown} />}
          <MiniBtn label={t('hide')} icon="close" onClick={p.onHide} danger />
        </div>
      )}
    </div>
  );
}

function MiniBtn({ label, icon, onClick, danger }: { label: string; icon: 'up' | 'down' | 'close'; onClick: () => void; danger?: boolean }) {
  return (
    <button aria-label={label} title={label} onClick={onClick}
      style={{ width: 40, height: 40, borderRadius: 12, border: 'none', background: danger ? '#C9442F' : '#fff', color: danger ? '#fff' : 'var(--choco)', boxShadow: '0 2px 0 rgba(75,52,38,.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={16} stroke={2.6} />
    </button>
  );
}

function ScheduleWidget() {
  const { state, t, today } = useStore();
  const [gev, setGev] = useState<GEvent | null>(null);
  const list = state.items
    .filter((it) => it.date === today && !it.repeat && !it.missed && (it.kind === 'event' || it.kind === 'task'))
    .sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'));
  const evs = eventsOn(state, today);
  const rows: { k: string; time: string; ev?: GEvent; it?: Item }[] = [
    ...evs.map((e) => ({ k: 'g' + e.id, time: e.allDay ? '' : e.time ?? '', ev: e })),
    ...list.map((it) => ({ k: it.id, time: it.time ?? '99', it })),
  ].sort((a, b) => a.time.localeCompare(b.time)).slice(0, 6);
  return (
    <div className="col">
      <div className="between"><h3>{t('todaySchedule')} · {formatDay(state.settings.lang, today)}</h3><span className="muted" style={{ fontSize: 13 }}>{list.length + evs.length}</span></div>
      {rows.length === 0 && <span className="muted" style={{ fontSize: 14 }}>{t('noSchedule')}</span>}
      {rows.map((r) => r.ev ? (
        <button key={r.k} className="row" onClick={() => setGev(r.ev!)} style={{ all: 'unset', display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <span className="title" style={{ fontSize: 14, padding: '3px 8px', borderRadius: 8, background: 'var(--line2)', minWidth: 54, textAlign: 'center', whiteSpace: 'nowrap' }}>{r.ev.allDay ? t('gcalAllDay') : r.ev.time}</span>
          <span style={{ flex: 1, fontSize: 15, minWidth: 0 }} className="clamp2">{r.ev.title}</span>
          <GcalMark color={calColor(state, r.ev.cal)} />
        </button>
      ) : r.it && (() => { const it = r.it; return (
        <div key={it.id} className="row" style={{ opacity: it.done ? 0.55 : 1 }}>
          <span className="title" style={{ fontSize: 14, padding: '3px 8px', borderRadius: 8, background: 'var(--line2)', minWidth: 54, textAlign: 'center' }}>{it.time ?? '—'}</span>
          <span style={{ flex: 1, fontSize: 15, textDecoration: it.done ? 'line-through' : 'none', minWidth: 0 }} className="clamp2">{it.title}</span>
          <span style={{ fontSize: 13, color: CATEGORY_COLOR[it.category].fg }}>{t(`cat_${it.category}` as never)}</span>
        </div>
      ); })())}
      {gev && <GEventSheet ev={gev} onClose={() => setGev(null)} />}
    </div>
  );
}

function DdayWidget() {
  const { state, t, today } = useStore();
  const list = upcomingDdays(state, today).slice(0, 3);
  return (
    <div className="col">
      <h3>{t('ddays')}</h3>
      {list.length === 0 && <span className="muted" style={{ fontSize: 14 }}>{t('noDday')}</span>}
      {list.map(({ it, n, due }) => (
        <div key={it.id} className="row">
          <span className="title" style={{ fontSize: 18, minWidth: 64, whiteSpace: 'nowrap', color: n < 0 ? '#6B4A93' : n <= 3 ? '#B23A26' : n <= 14 ? '#8A5310' : '#2E7D62' }}>{ddayLabel(today, due)}</span>
          <span style={{ flex: 1, fontSize: 15 }}>{it.title}</span>
          <span className="muted" style={{ fontSize: 13 }}>{formatDay(state.settings.lang, due)}</span>
        </div>
      ))}
    </div>
  );
}

function SummaryWidget({ onOpen }: { onOpen: () => void }) {
  const { state, t, today } = useStore();
  const pr = progress(state, today);
  const nextChest = REWARD.chests.find((c) => pr.pct < c.at);
  const need = nextChest && pr.total ? Math.max(1, Math.ceil((nextChest.at / 100) * pr.total) - pr.done) : 0;
  const cheer = pr.total === 0 ? t('cheerEmptyHome') : nextChest ? t('cheerLeft', { n: need }) : t('cheerAll');
  return (
    <button onClick={onOpen} style={{ all: 'unset', display: 'flex', flexDirection: 'column', gap: 8, width: '100%', cursor: 'pointer' }}>
      <div className="between"><h3>{t('summary')}</h3><span className="muted sum-side">{cheer}</span><span className="title" style={{ fontSize: 15 }}>{t('summaryLine', { done: pr.done, total: pr.total })}</span></div>
      <div className="bar" style={{ background: '#EAD9C2' }}><div style={{ width: `${pr.pct}%`, background: 'var(--gold)' }} /></div>
      <span className="muted sum-below">{cheer}</span>
      <span className="sr-only">{todayTasks(state, today).length}</span>
    </button>
  );
}

function Ring({ value, target, color }: { value: number; target: number; color: string }) {
  const c = 2 * Math.PI * 16;
  const f = Math.min(1, target ? value / target : 0);
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="16" fill="none" stroke="#F3E6D3" strokeWidth="6" />
      <circle cx="20" cy="20" r="16" fill="none" stroke={color} strokeWidth="6" strokeDasharray={`${c * f} ${c}`} strokeLinecap="round" transform="rotate(-90 20 20)" style={{ transition: 'stroke-dasharray .3s' }} />
    </svg>
  );
}

export function HabitWidget({ type }: { type: HabitType }) {
  const { state, update, t, today } = useStore();
  const fx = useFx();
  const [adding, setAdding] = useState(false);
  const habits = state.habits.filter((h) => h.type === type && (!h.day || h.day === today));
  const logs = state.habitLogs[today] ?? {};
  const reset = (h: Habit) => update((s) => setHabit(s, h.id, 0, today).state);
  const bump = (h: Habit, e: React.MouseEvent) => {
    const cur = logs[h.id] ?? 0;
    const step = h.target >= 10 ? Math.max(5, Math.round(h.target / 6 / 5) * 5) : 1;
    if (cur >= h.target) return;
    const nextV = Math.min(h.target, cur + step);
    const { coins } = setHabit(state, h.id, nextV, today);
    update((s) => setHabit(s, h.id, nextV, today).state);
    if (coins > 0) fx.coinPop(t('coinsPlus', { n: coins }), e.clientX, e.clientY - 10);
  };
  return (
    <div className="col" style={{ height: '100%' }}>
      {type !== 'routine' && <h3 style={{ display: 'flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}><span aria-hidden="true">{type === 'exercise' ? '💪' : '🍚'}</span>{t(type)}<SetBtn k={type} /></h3>}
      {type === 'meal' ? (
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(habits.length || 1, 3)}, minmax(0,1fr))`, gap: 6, flex: 1 }}>
          {habits.map((h) => {
            const on = (logs[h.id] ?? 0) >= h.target;
            return (
              <button key={h.id} onClick={(e) => (on ? reset(h) : bump(h, e))} aria-pressed={on}
                style={{ minHeight: 40, borderRadius: 10, border: 'none', fontSize: 13, background: on ? '#E1F3EC' : 'var(--line2)', color: on ? '#2E7D62' : 'var(--choco2)', fontFamily: 'var(--title)' }}>
                {on ? '✓ ' : ''}{h.name}
              </button>
            );
          })}
        </div>
      ) : (
        habits.map((h) => {
          const v = logs[h.id] ?? 0;
          return (
            <div key={h.id} className="row" style={{ gap: 4 }}>
              <button onClick={(e) => bump(h, e)} className="row" style={{ all: 'unset', flex: 1, display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', minHeight: 44 }}>
                <Ring value={v} target={h.target} color={v >= h.target ? '#5DBB9B' : '#E8604C'} />
                <span style={{ fontSize: 14, lineHeight: 1.25 }}>
                  {h.name}<br />
                  <b className="title" style={{ fontWeight: 400 }}>{v >= h.target ? '✓ ' : ''}{type === 'routine' && h.target === 1 && !h.unit ? (v >= 1 ? t('rtDone') : t('rtTodo')) : h.day ? v : `${v} / ${h.target}`}{h.unit ? ` ${h.unit}` : ''}</b>
                </span>
              </button>
              {h.day ? (
                <button aria-label={t('delete')} title={t('delete')} onClick={() => update((s) => removeDayHabit(s, h.id, today))} style={{ width: 32, height: 32, padding: 0, border: 'none', borderRadius: 10, background: 'var(--line2)', color: 'var(--choco2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={14} /></button>
              ) : v > 0 && <button aria-label={t('resetHabit')} title={t('resetHabit')} onClick={() => reset(h)} style={{ width: 32, height: 32, border: 'none', borderRadius: 10, background: 'var(--line2)', color: 'var(--choco2)', fontSize: 14 }}>↺</button>}
            </div>
          );
        })
      )}
      {habits.length === 0 && <span className="muted" style={{ fontSize: 13 }}>{t('habitsEmpty')}</span>}
      {type === 'exercise' && (
        <button className="btn btn-outline" style={{ height: 40, fontSize: 14, padding: '0 8px', marginTop: 'auto' }} onClick={() => setAdding(true)}><Icon name="plus" size={14} /> {t('exOther')}</button>
      )}
      {adding && <ExerciseSheet onClose={() => setAdding(false)} />}
    </div>
  );
}

/** Add any exercise: as something done today, or as a new daily goal. */
function ExerciseSheet({ onClose }: { onClose: () => void }) {
  const { state, update, t, today } = useStore();
  const fx = useFx();
  const ko = state.settings.lang === 'ko';
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('30');
  const [unit, setUnit] = useState(ko ? '분' : 'min');
  const [daily, setDaily] = useState(false);
  const [err, setErr] = useState(false);
  // what they added before comes first, then common ones
  const picks = [
    ...state.habits.filter((h) => h.type === 'exercise' && h.day).reverse().map((h) => ({ name: h.name, n: h.target, unit: h.unit })),
    ...EXERCISES.map((x) => (ko ? { name: x.ko, n: x.n, unit: x.reps ? '회' : '분' } : { name: x.en, n: x.n, unit: x.reps ? 'reps' : 'min' })),
  ].filter((x, i, l) => l.findIndex((y) => y.name === x.name) === i).slice(0, 8);
  const save = () => {
    if (!name.trim()) return setErr(true);
    const h: Habit = { id: newId(), type: 'exercise', name: name.trim(), target: Math.max(1, Math.round(Number(amount)) || 1), unit: unit.trim() };
    if (daily) update((s) => ({ ...s, habits: [...s.habits, h] }));
    else {
      const { coins } = addDayHabit(state, h, today);
      update((s) => addDayHabit(s, h, today).state);
      fx.toast(`${t('exSaved', { name: h.name })}${coins ? ` ${t('coinsPlus', { n: coins })}` : ''}`);
    }
    onClose();
  };
  return (
    <Sheet title={t('exOther')} onClose={onClose}>
      <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
        {picks.map((x) => (
          <button key={x.name} className="btn btn-outline" style={{ height: 40, fontSize: 14, padding: '0 12px' }} aria-pressed={name === x.name}
            onClick={() => { setName(x.name); setAmount(String(x.n)); setUnit(x.unit); setErr(false); }}>{x.name}</button>
        ))}
      </div>
      <label className="col" style={{ gap: 4 }}>
        <span className="label">{t('habitName')}</span>
        <input className="input" value={name} maxLength={20} placeholder={t('exNamePh')} onChange={(e) => { setName(e.target.value); setErr(false); }} />
        {err && <span style={{ color: '#B23A26', fontSize: 13 }}>{t('exNeedName')}</span>}
      </label>
      <div className="row">
        <label className="col" style={{ flex: 1, gap: 4, minWidth: 0 }}><span className="label">{t('exAmount')}</span><input className="input" type="number" min={1} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
        <label className="col" style={{ flex: 1, gap: 4, minWidth: 0 }}><span className="label">{t('habitUnit')}</span><input className="input" value={unit} maxLength={8} onChange={(e) => setUnit(e.target.value)} /></label>
      </div>
      <div className="seg">
        <button aria-pressed={!daily} onClick={() => setDaily(false)}>{t('exToday')}</button>
        <button aria-pressed={daily} onClick={() => setDaily(true)}>{t('exDaily')}</button>
      </div>
      <span className="muted" style={{ fontSize: 13 }}>{t(daily ? 'exDailyHint' : 'exTodayHint')}</span>
      <div className="row"><button className="btn btn-white" onClick={onClose}>{t('cancel')}</button><button className="btn btn-gold" style={{ flex: 1 }} onClick={save}>{t('save')}</button></div>
    </Sheet>
  );
}

const EXERCISES = [
  { ko: '달리기', en: 'Running', n: 30 },
  { ko: '자전거', en: 'Cycling', n: 30 },
  { ko: '수영', en: 'Swimming', n: 40 },
  { ko: '요가', en: 'Yoga', n: 30 },
  { ko: '필라테스', en: 'Pilates', n: 50 },
  { ko: '헬스', en: 'Gym', n: 60 },
  { ko: '스트레칭', en: 'Stretching', n: 10 },
  { ko: '팔굽혀펴기', en: 'Push-ups', n: 20, reps: true },
];

const ROUTINES = [
  { ko: '영양제', en: 'Vitamins' },
  { ko: '독서', en: 'Reading' },
  { ko: '영어 공부', en: 'Language study' },
  { ko: '일기', en: 'Journal' },
  { ko: '청소', en: 'Cleaning' },
  { ko: '스킨케어', en: 'Skincare' },
];

/** For 'routine' it also picks what the routine card shows; `onSwitch` goes on to another group's items. */
export function HabitEditor({ type, onClose, onSwitch }: { type: HabitType; onClose: () => void; onSwitch?: (type: HabitType) => void }) {
  const { state, update, t, today } = useStore();
  const ko = state.settings.lang === 'ko';
  const [hide, setHide] = useState<HabitType[]>(state.widgetSettings?.routineHide ?? []);
  const [list, setList] = useState<Habit[]>(state.habits.filter((h) => h.type === type && !h.day));
  const store = () => {
    const keep = new Set(list.map((h) => h.id));
    update((s0) => {
      let s1 = s0;
      for (const h of s0.habits.filter((x) => x.type === type && !x.day && !keep.has(x.id))) s1 = setHabit(s1, h.id, 0, today).state;
      return s1;
    });
    update((s) => ({ ...s, habits: [...s.habits.filter((h) => h.type !== type || h.day), ...list.filter((h) => h.name.trim()).map((h) => ({ ...h, target: Math.max(1, Number(h.target) || 1) }))], ...(type === 'routine' ? { widgetSettings: { ...s.widgetSettings, routineHide: hide } } : {}) }));
  };
  const save = () => { store(); onClose(); };
  const add = (name = '') => setList((l) => [...l, { id: newId(), type, name, target: 1, unit: type === 'exercise' ? (ko ? '회' : 'reps') : '' }]);
  const set = (i: number, patch: Partial<Habit>) => setList((l) => l.map((h, j) => (j === i ? { ...h, ...patch } : h)));
  return (
    <Sheet title={`${type === 'routine' ? t('routineTitle') : t(type)} · ${t('editHabits')}`} onClose={onClose}>
      {type === 'routine' && <>
        {(['exercise', 'meal'] as const).map((k) => (
          <div key={k} className="between" style={{ minHeight: 44 }}>
            <label className="row" style={{ flex: 1, minHeight: 44 }}>
              <input type="checkbox" checked={!hide.includes(k)} onChange={(e) => setHide((l) => (e.target.checked ? l.filter((x) => x !== k) : [...l, k]))} style={{ width: 22, height: 22, accentColor: '#5DBB9B' }} />
              <span>{t(k)}</span>
            </label>
            {onSwitch && <button className="btn btn-outline" style={{ height: 40, fontSize: 14 }} onClick={() => { store(); onSwitch(k); }}>{t('editHabits')}</button>}
          </div>
        ))}
        <span className="label">{t('rtMine')}</span>
        <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
          {ROUTINES.map((r) => (ko ? r.ko : r.en)).filter((n) => !list.some((h) => h.name === n)).map((n) => (
            <button key={n} className="btn btn-outline" style={{ height: 40, fontSize: 14, padding: '0 12px' }} onClick={() => add(n)}>+ {n}</button>
          ))}
        </div>
      </>}
      {list.map((h, i) => (
        <div key={h.id} className="row" style={{ alignItems: 'flex-end' }}>
          <label className="col" style={{ flex: 2, gap: 4 }}><span className="label">{t('habitName')}</span><input className="input" value={h.name} onChange={(e) => set(i, { name: e.target.value })} /></label>
          {type !== 'meal' && <>
            <label className="col" style={{ flex: 1, gap: 4 }}><span className="label">{t('habitTarget')}</span><input className="input" type="number" min={1} inputMode="numeric" value={h.target} onChange={(e) => set(i, { target: Number(e.target.value) })} /></label>
            <label className="col" style={{ flex: 1, gap: 4 }}><span className="label">{t('habitUnit')}</span><input className="input" value={h.unit} onChange={(e) => set(i, { unit: e.target.value })} /></label>
          </>}
          <button className="btn btn-white btn-icon" aria-label={t('delete')} onClick={() => setList((l) => l.filter((_, j) => j !== i))}><Icon name="trash" size={18} /></button>
        </div>
      ))}
      <button className="btn btn-outline" style={{ flex: 'none' }} onClick={() => add()}>
        <Icon name="plus" size={16} /> {t(type === 'routine' ? 'rtAdd' : 'addHabit')}
      </button>
      <div className="row"><button className="btn btn-white" onClick={onClose}>{t('cancel')}</button><button className="btn btn-gold" style={{ flex: 1 }} onClick={save}>{t('save')}</button></div>
    </Sheet>
  );
}
