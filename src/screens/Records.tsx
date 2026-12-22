import { useState } from 'react';
import { useStore } from '../data/store';
import { addDays, parseYmd } from '../logic/dates';
import { dayLog, levelOf, liveStreak } from '../logic/rewards';
import { formatDay } from '../i18n';
import { sleepMinOn, waterOn } from '../logic/health';
import { goalOf } from '../logic/metrics';
import type { WidgetType } from '../data/types';
import { WeekStamps, WeekSummary } from './Calendar';
import { SleepWidget, WaterWidget } from './Health';
import { GoalEditor, MoodWidget, WidgetSetCtx } from './Widgets';

/** Records: sleep, water and mood for a day of the last week, then the shop's own numbers. */
export function RecordsScreen({ onNextWeek }: { onNextWeek: (day: string) => void }) {
  const [week, setWeek] = useState(false);
  const { state, t, today } = useStore();
  // null follows today, so the screen moves on by itself when the day changes
  const [picked, setPicked] = useState<string | null>(null);
  const [goalEdit, setGoalEdit] = useState<WidgetType | null>(null);
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const day = picked && days.includes(picked) ? picked : today;
  const wd = t('weekdays').split('|');
  const sleepGoal = goalOf(state, 'sleep') * 60;
  const waterGoal = goalOf(state, 'water');
  return (
    <div className="page-inner">
      <div className="col" style={{ gap: 2, minHeight: 52 }}>
        <h1 className="title" style={{ margin: 0, fontSize: 26 }}>{t('tabLog')}</h1>
        <span className="muted" style={{ fontSize: 14 }}>{t('logHint')}</span>
      </div>
      <div className="card col" style={{ gap: 8, padding: 10 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4 }}>
          {days.map((d) => (
            <button key={d} className="day-cell" aria-pressed={d === day} aria-label={formatDay(state.settings.lang, d)} onClick={() => setPicked(d === today ? null : d)}>
              <span className="muted" style={{ fontSize: 13 }}>{wd[parseYmd(d).getDay()]}</span>
              <span className="title" style={{ fontSize: 17 }}>{parseYmd(d).getDate()}</span>
              <MiniBar v={sleepMinOn(state, d)} goal={sleepGoal} color="#8f78d6" />
              <MiniBar v={waterOn(state, d)} goal={waterGoal} color="#6db9ec" />
            </button>
          ))}
        </div>
        <div className="between" style={{ fontSize: 13 }}>
          <span className="muted"><i className="dot" style={{ background: '#8f78d6' }} /> {t('w_sleep')} <i className="dot" style={{ background: '#6db9ec', marginLeft: 6 }} /> {t('w_water')}</span>
          <span className="muted">{day === today ? t('logToday') : t('logPast', { day: formatDay(state.settings.lang, day) })}</span>
        </div>
      </div>
      <WidgetSetCtx.Provider value={(k) => setGoalEdit(k as WidgetType)}>
        <div className="log-grid">
          <div className="card awn" style={aw('#a994e6')}><SleepWidget key={day} day={day} big /></div>
          <div className="col" style={{ gap: 12 }}>
            <div className="card awn" style={aw('#6db9ec')}><WaterWidget day={day} big /></div>
            <div className="card awn" style={aw('#f59ca6')}><MoodWidget day={day} /></div>
          </div>
        </div>
      </WidgetSetCtx.Provider>
      <RecordsBody />
      <WeekStamps />
      <button className="btn btn-outline" onClick={() => setWeek(true)}>📊 {t('weekSummary')}</button>
      {week && <WeekSummary onClose={() => setWeek(false)} onNextWeek={(d) => { setWeek(false); onNextWeek(d); }} />}
      {goalEdit && <GoalEditor type={goalEdit} onClose={() => setGoalEdit(null)} />}
    </div>
  );
}

const aw = (color: string) => ({ '--aw': color }) as React.CSSProperties;

function MiniBar({ v, goal, color }: { v: number; goal: number; color: string }) {
  return <span aria-hidden="true" style={{ width: '80%', height: 5, background: '#ecd9c6', display: 'block' }}><span style={{ display: 'block', height: '100%', width: `${goal ? Math.min(100, (v / goal) * 100) : 0}%`, background: color }} /></span>;
}

/** The shop's week: orders served, coins, level, streak. */
export function RecordsBody() {
  const { state, t, today } = useStore();
  const lang = state.settings.lang;
  const p = state.profile!;
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const served = (d: string) => state.items.filter((it) => it.done && it.doneDate === d).length;
  const counts = days.map(served);
  const max = Math.max(1, ...counts);
  const totalServed = state.items.filter((it) => it.done).length;
  const totalCoins = Object.values(state.dayLogs).reduce((a, d) => a + d.coinsEarned, 0);
  const weekCoins = days.reduce((a, d) => a + dayLog(state, d).coinsEarned, 0);
  const lv = levelOf(p.stars);
  const focusWeek = days.reduce((a, d) => a + Object.values(dayLog(state, d).focus ?? {}).reduce((x, y) => x + (y ?? 0), 0), 0);
  const wd = t('weekdays').split('|');
  return (
    <>
      <div className="col" style={{ gap: 2, marginTop: 6 }}>
        <h2 className="title" style={{ margin: 0, fontSize: 22 }}>{t('recordsTitle')}</h2>
        <span className="muted" style={{ fontSize: 14 }}>{formatDay(lang, days[0])} – {formatDay(lang, today)}</span>
      </div>
      <div className="card col" style={{ gap: 12 }}>
        <div className="between"><h3>{t('servedPerDay')}</h3><span className="title" style={{ fontSize: 15, color: '#8A5310' }}>{t('thisWeek')} {counts.reduce((a, b) => a + b, 0)} · +{weekCoins}</span></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 8, alignItems: 'end', height: 150 }}>
          {days.map((d, i) => (
            <div key={d} className="col" style={{ alignItems: 'center', gap: 4, height: '100%', justifyContent: 'flex-end' }}>
              <span className="title" style={{ fontSize: 13 }}>{counts[i] || ''}</span>
              <div style={{ width: '70%', height: `${(counts[i] / max) * 100}px`, minHeight: 4, borderRadius: 8, background: d === today ? 'var(--gold)' : dayLog(state, d).closed ? 'var(--mint)' : '#E6D6C0', transition: 'height .4s' }} />
              <span className="muted" style={{ fontSize: 13, fontWeight: d === today ? 700 : 400 }}>{wd[parseYmd(d).getDay()]}</span>
            </div>
          ))}
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
        <Stat label={t('levelNow')} value={`Lv.${lv.level}`} sub={lv.toNext ? t('toNextLevel', { n: lv.toNext }) : t('maxLevel')} />
        <Stat label={t('bestStreak')} value={t('settleDays', { n: liveStreak(state, today) })} />
        <Stat label={t('totalServed')} value={String(totalServed)} />
        <Stat label={t('totalCoins')} value={totalCoins.toLocaleString()} />
        <Stat label={t('focusWeek')} value={`${focusWeek}${t('minShort')}`} />
      </div>
    </>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card col" style={{ gap: 2, alignItems: 'center', padding: 14, textAlign: 'center' }}>
      <span className="muted" style={{ fontSize: 13 }}>{label}</span>
      <span className="title" style={{ fontSize: 26 }}>{value}</span>
      {sub && <span className="muted" style={{ fontSize: 13 }}>{sub}</span>}
    </div>
  );
}
