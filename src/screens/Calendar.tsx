import { useState } from 'react';
import { CATEGORY_COLOR } from '../data/catalog';
import { useStore } from '../data/store';
import type { Item } from '../data/types';
import { formatDay, monthName } from '../i18n';
import { addDays, daysBetween, ddayLabel, monthGrid, parseYmd } from '../logic/dates';
import { dayLog } from '../logic/rewards';
import { copyId, deadlineOf, openDeadlines, periodOn, repeatsOn, weekStart, weekStats } from '../logic/planner';
import { CATEGORIES, PERIOD_COLORS } from '../data/catalog';
import { newId } from '../data/defaults';
import type { Period } from '../data/types';
import { Icon, Sheet } from '../components/ui';
import { gcalUrl, ItemSheet } from '../components/ItemSheet';
import { GcalRefreshBar, GcalSettings, GEventRow, GEventSheet } from '../components/GcalPanel';
import { calColor, eventsOn } from '../logic/gcal';
import type { GEvent } from '../data/types';

export function CalendarScreen() {
  const { state, t, today } = useStore();
  const lang = state.settings.lang;
  const [cursor, setCursor] = useState(() => {
    const d = parseYmd(today);
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const [selected, setSelected] = useState(today);
  const [sheet, setSheet] = useState<{ item?: Item } | null>(null);
  const [week, setWeek] = useState(false);
  const [paint, setPaint] = useState<{ p?: Period } | null>(null);
  const [gev, setGev] = useState<GEvent | null>(null);
  const [link, setLink] = useState(false);
  const goDay = (d: string) => {
    const x = parseYmd(d);
    setCursor({ y: x.getFullYear(), m: x.getMonth() });
    setSelected(d);
  };
  const grid = monthGrid(cursor.y, cursor.m);
  const byDay = new Map<string, Item[]>();
  const put = (d: string, it: Item) => {
    const list = byDay.get(d) ?? [];
    if (!list.some((x) => x.id === it.id)) list.push(it);
    byDay.set(d, list);
  };
  for (const it of state.items) {
    if (it.repeat || (it.seriesId && it.missed)) continue;
    put(it.date, it);
    // a to-do with its own deadline also shows on the deadline day
    if (it.due && it.due !== it.date) put(it.due, it);
  }
  // repeats show ahead of time on the days they will come back (copies are made on the day)
  for (const d of grid) {
    if (d <= today) continue;
    for (const tpl of state.items) if (tpl.repeat && repeatsOn(tpl, d)) put(d, { ...tpl, id: copyId(tpl.id, d), date: d, seriesId: tpl.id, repeat: undefined });
  }
  const shift = (n: number) => setCursor(({ y, m }) => {
    const d = new Date(y, m + n, 1);
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const weekdays = t('weekdays').split('|');
  const evByDay = new Map(grid.map((d) => [d, eventsOn(state, d)]));
  const dayEvents = eventsOn(state, selected);
  const dayItems = (byDay.get(selected) ?? []).slice().sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'));

  return (
    <div className="page-inner">
      <div className="between" style={{ minHeight: 52 }}>
        <div className="row" style={{ gap: 2 }}>
          <button className="btn-icon" style={{ border: 'none', background: 'none', width: 40, height: 44 }} aria-label="prev" onClick={() => shift(-1)}><Icon name="left" /></button>
          <h1 className="title" style={{ margin: 0, fontSize: lang === 'ko' ? 23 : 17, whiteSpace: 'nowrap' }}>
            {lang === 'ko' ? t('monthTitle', { y: cursor.y, m: cursor.m + 1 }) : t('monthTitle', { y: cursor.y, mName: monthName(lang, cursor.m) })}
          </h1>
          <button className="btn-icon" style={{ border: 'none', background: 'none', width: 40, height: 44 }} aria-label="next" onClick={() => shift(1)}><Icon name="right" /></button>
        </div>
        <button className={`btn ${state.gcal ? 'btn-outline' : 'btn-gold'}`} onClick={() => setLink(true)} style={{ whiteSpace: 'nowrap', flex: 'none', paddingInline: 10 }}>
          <GcalIcon /> <span>{state.gcal ? 'Google' : t('gcalLink')}</span>
        </button>
      </div>

      <GcalRefreshBar />
      <div className="card" style={{ padding: '12px 8px 8px', borderRadius: 24 }}>
        <div className="cal-grid title" style={{ textAlign: 'center', fontSize: 13, paddingBottom: 6 }}>
          {weekdays.map((w, i) => <span key={w} style={{ color: i === 0 ? '#B23A26' : i === 6 ? '#3E4C7A' : undefined }}>{w}</span>)}
        </div>
        <div className="cal-grid">
          {grid.map((d, i) => {
            const inMonth = parseYmd(d).getMonth() === cursor.m;
            const items = byDay.get(d) ?? [];
            const evs = evByDay.get(d) ?? [];
            const dow = i % 7;
            const isToday = d === today;
            const isSel = d === selected;
            const hasDday = items.some((x) => deadlineOf(x) === d);
            const per = periodOn(state, d);
            return (
              <button key={d} className="cal-cell" onClick={() => setSelected(d)} onDoubleClick={() => { setSelected(d); setSheet({}); }} aria-label={formatDay(lang, d)} aria-pressed={isSel} title={per?.label} style={{ opacity: inMonth ? 1 : 0.35, background: per ? per.color : undefined, borderRadius: per ? 0 : undefined }}>
                <span className="cal-num" style={{ background: isToday ? 'var(--gold)' : 'transparent', borderColor: isSel ? 'var(--red)' : 'transparent', color: isToday ? 'var(--choco)' : dow === 0 ? '#B23A26' : dow === 6 ? '#3E4C7A' : 'var(--choco)' }}>
                  {parseYmd(d).getDate()}
                </span>
                <span className="cal-dots">
                  {hasDday && <span style={{ background: 'none', width: 'auto', height: 'auto', fontSize: 8, lineHeight: '6px' }}>🚩</span>}
                  {items.slice(0, 3).map((x) => <span key={x.id} style={{ background: CATEGORY_COLOR[x.category].dot, opacity: x.done ? 0.4 : 1 }} />)}
                  {evs.slice(0, Math.max(1, 3 - items.length)).map((e) => <span key={'g' + e.id} style={{ background: calColor(state, e.cal), borderRadius: 0 }} />)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="card col" style={{ gap: 10, borderRadius: 24 }}>
        <div className="between">
          <h3>{formatDay(lang, selected)}</h3>
          {selected !== today && <span className="title" style={{ fontSize: 15, color: '#B23A26' }}>{ddayLabel(today, selected)}</span>}
        </div>
        {dayItems.length === 0 && dayEvents.length === 0 && <span className="muted" style={{ fontSize: 14 }}>{t('nothingThisDay')}</span>}
        {dayEvents.map((e) => <GEventRow key={e.id} ev={e} onOpen={() => setGev(e)} />)}
        {dayItems.map((it) => (
          <div key={it.id} className="row">
            <span style={{ width: 10, height: 10, borderRadius: '50%', background: CATEGORY_COLOR[it.category].dot, flex: 'none' }} />
            <button onClick={() => setSheet({ item: it })} style={{ all: 'unset', flex: 1, cursor: 'pointer', fontSize: 15, minHeight: 36, display: 'flex', alignItems: 'center', gap: 6, textDecoration: it.done ? 'line-through' : 'none', minWidth: 0 }}>
              {deadlineOf(it) === selected && <span className="tag" style={{ background: '#FFE3DD', color: '#B23A26' }}>{t('dueTag')}</span>}
              {it.seriesId && <span className="tag" style={{ background: '#E1F3EC', color: '#2E7D62' }}>↻</span>}
              {it.kind === 'task' && <span className="tag" style={{ background: 'var(--line2)' }}>{t('kind_task')}</span>}
              <span className="clamp2" style={{ minWidth: 0 }}>{it.title}</span>
            </button>
            <span className="title muted" style={{ fontSize: 14 }}>{it.time ?? ''}</span>
            {!state.gcal?.pushTo && (
              <a href={gcalUrl(it)} target="_blank" rel="noreferrer" aria-label={t('gcalAdd')} title={t('gcalAdd')} style={{ color: '#3E4C7A', display: 'flex', width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}>
                <GcalIcon />
              </a>
            )}
          </div>
        ))}
      </div>

      <button className="btn btn-red" style={{ alignSelf: 'flex-end' }} onClick={() => setSheet({})}>
        <Icon name="plus" size={18} stroke={3} /> {t('addItem')}
      </button>

      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <button className="btn btn-outline" style={{ flex: 1, minWidth: 140 }} onClick={() => setWeek(true)}>📊 {t('weekSummary')}</button>
        <button className="btn btn-outline" style={{ flex: 1, minWidth: 140 }} onClick={() => setPaint({})}>🖍️ {t('paintPeriod')}</button>
      </div>
      {(state.periods ?? []).filter((p) => p.end >= today).length > 0 && (
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {(state.periods ?? []).filter((p) => p.end >= today).sort((a, b) => a.start.localeCompare(b.start)).map((p) => (
            <button key={p.id} className="tag" onClick={() => setPaint({ p })} style={{ background: p.color, color: 'var(--choco)', border: 'none', minHeight: 30, fontSize: 13, cursor: 'pointer' }}>
              {p.label} · {p.start.slice(5).replace('-', '/')}–{p.end.slice(5).replace('-', '/')}{p.mode !== 'normal' ? ` · ${t(`pm_${p.mode}` as never)}` : ''}
            </button>
          ))}
        </div>
      )}

      <WeekStamps />
      <UpcomingDdays onOpen={(it) => setSheet({ item: it })} />
      {sheet && <ItemSheet initial={sheet.item} date={selected} onClose={() => setSheet(null)} />}
      {week && <WeekSummary onClose={() => setWeek(false)} onNextWeek={(d) => { setWeek(false); goDay(d); }} />}
      {link && <Sheet title={t('gcalTitle')} onClose={() => setLink(false)}><GcalSettings bare /></Sheet>}
      {gev && <GEventSheet ev={gev} onClose={() => setGev(null)} />}
      {paint && <PeriodSheet initial={paint.p} onClose={() => setPaint(null)} />}
    </div>
  );
}

function GcalIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <rect x="1.5" y="2.5" width="15" height="14" rx="2.5" fill="#fff" stroke="#4285F4" strokeWidth="1.6" />
      <path d="M1.5 6.5 H16.5" stroke="#4285F4" strokeWidth="1.6" />
      <text x="9" y="14.3" textAnchor="middle" fontSize="7" fontFamily="Arial" fontWeight="700" fill="#4285F4">31</text>
    </svg>
  );
}

function WeekStamps() {
  const { state, t, today } = useStore();
  const d0 = parseYmd(today);
  const start = addDays(today, -d0.getDay());
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const wd = t('weekdays').split('|');
  return (
    <div className="card col" style={{ gap: 10, borderRadius: 24 }}>
      <h3>{t('weekStamps')}</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6 }}>
        {days.map((d, i) => {
          const log = dayLog(state, d);
          const served = state.items.filter((it) => it.done && it.doneDate === d).length;
          const stamped = log.closed || log.chests.includes(100);
          return (
            <div key={d} className="col" style={{ alignItems: 'center', gap: 4 }}>
              <span className="muted" style={{ fontSize: 13, fontWeight: d === today ? 700 : 400 }}>{wd[i]}</span>
              <span style={{ width: 38, height: 38, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--title)', fontSize: 14,
                border: `2.5px ${stamped ? 'solid' : 'dashed'} ${stamped ? '#C9442F' : d === today ? 'var(--gold)' : '#E6D6C0'}`, color: stamped ? '#C9442F' : 'var(--choco2)', transform: stamped ? 'rotate(-10deg)' : undefined, background: stamped ? '#FFF1EC' : 'transparent' }}>
                {served || ''}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function UpcomingDdays({ onOpen }: { onOpen: (it: Item) => void }) {
  const { state, t, today } = useStore();
  const list = openDeadlines(state)
    .filter((x) => daysBetween(today, x.due) >= 0)
    .slice(0, 5);
  if (!list.length) return null;
  return (
    <div className="card col" style={{ gap: 8, borderRadius: 24 }}>
      <h3>{t('upcomingDdays')}</h3>
      {list.map(({ it, due }) => {
        const n = daysBetween(today, due);
        return (
          <button key={it.id} onClick={() => onOpen(it)} className="row" style={{ all: 'unset', display: 'flex', alignItems: 'center', gap: 10, minHeight: 40, cursor: 'pointer' }}>
            <span className="title" style={{ fontSize: 18, minWidth: 64, color: n <= 3 ? '#B23A26' : n <= 14 ? '#8A5310' : '#2E7D62' }}>{ddayLabel(today, due)}</span>
            <span style={{ flex: 1, fontSize: 15 }}>{it.title}</span>
            <span className="muted" style={{ fontSize: 13 }}>{formatDay(state.settings.lang, due)}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Weekly summary: what sold, where the time went, what was missed, what's due next week. */
function WeekSummary({ onClose, onNextWeek }: { onClose: () => void; onNextWeek: (day: string) => void }) {
  const { state, t, today } = useStore();
  const lang = state.settings.lang;
  const start = weekStart(today);
  const w = weekStats(state, start);
  const catTotal = Math.max(1, Object.values(w.byCat).reduce((a, b) => a + (b ?? 0), 0));
  const focusTotal = Object.values(w.focus).reduce((a, b) => a + (b ?? 0), 0);
  return (
    <Sheet title={t('weekSummary')} onClose={onClose}>
      <span className="muted" style={{ fontSize: 14, marginTop: -8 }}>{formatDay(lang, w.days[0])} – {formatDay(lang, w.days[6])}</span>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
        <Mini label={t('wsServed')} value={String(w.total)} />
        <Mini label={t('wsFocus')} value={`${focusTotal}${t('minShort')}`} />
        <Mini label={t('wsCoins')} value={`+${w.coins}`} />
      </div>
      <div className="col" style={{ gap: 6 }}>
        <span className="label">{t('wsMix')}</span>
        {w.total === 0 && <span className="muted" style={{ fontSize: 14 }}>{t('wsNone')}</span>}
        {w.total > 0 && (
          <div style={{ display: 'flex', height: 18, borderRadius: 9, overflow: 'hidden' }}>
            {CATEGORIES.filter((c) => w.byCat[c]).map((c) => <div key={c} title={t(`cat_${c}` as never)} style={{ width: `${((w.byCat[c] ?? 0) / catTotal) * 100}%`, background: CATEGORY_COLOR[c].dot }} />)}
          </div>
        )}
        <div className="row" style={{ flexWrap: 'wrap', gap: 10, fontSize: 13 }}>
          {CATEGORIES.filter((c) => w.byCat[c] || w.focus[c]).map((c) => (
            <span key={c} className="row" style={{ gap: 4 }}>
              <span style={{ width: 10, height: 10, borderRadius: 5, background: CATEGORY_COLOR[c].dot }} />
              {t(`cat_${c}` as never)} {w.byCat[c] ?? 0}{w.focus[c] ? ` · ${w.focus[c]}${t('minShort')}` : ''}
            </span>
          ))}
        </div>
      </div>
      {w.missed.length > 0 && (
        <div className="col" style={{ gap: 4 }}>
          <span className="label">{t('wsMissed')}</span>
          {w.missed.map((it) => <span key={it.id} style={{ fontSize: 14 }}>· {it.title}</span>)}
        </div>
      )}
      <div className="col" style={{ gap: 4 }}>
        <span className="label">{t('wsNext')}</span>
        {w.next.length === 0 && <span className="muted" style={{ fontSize: 14 }}>{t('wsNoNext')}</span>}
        {w.next.map(({ it, due }) => <span key={it.id} style={{ fontSize: 14 }}><b className="title" style={{ fontWeight: 400, color: '#B23A26' }}>{ddayLabel(today, due)}</b> {it.title}</span>)}
      </div>
      <button className="btn btn-gold" onClick={() => onNextWeek(addDays(start, 7))}>{t('wsPrep')}</button>
    </Sheet>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="card col" style={{ gap: 2, alignItems: 'center', padding: 10, boxShadow: 'none', background: '#FFF7EA' }}>
      <span className="muted" style={{ fontSize: 13 }}>{label}</span>
      <span className="title" style={{ fontSize: 22 }}>{value}</span>
    </div>
  );
}

/** Paint a stretch of days: a rotation, an exam block. It can be a normal, light (50%) or off period. */
function PeriodSheet({ initial, onClose }: { initial?: Period; onClose: () => void }) {
  const { update, t, today } = useStore();
  const [label, setLabel] = useState(initial?.label ?? '');
  const [start, setStart] = useState(initial?.start ?? today);
  const [end, setEnd] = useState(initial?.end ?? addDays(today, 13));
  const [color, setColor] = useState(initial?.color ?? PERIOD_COLORS[0]);
  const [mode, setMode] = useState<Period['mode']>(initial?.mode ?? 'normal');
  const [err, setErr] = useState('');
  const save = () => {
    if (!label.trim()) return setErr(t('needTitle'));
    if (end < start) return setErr(t('periodOrder'));
    const p: Period = { id: initial?.id ?? newId(), label: label.trim(), start, end, color, mode };
    update((s) => ({ ...s, periods: [...(s.periods ?? []).filter((x) => x.id !== p.id), p] }));
    onClose();
  };
  const remove = () => {
    update((s) => ({ ...s, periods: (s.periods ?? []).filter((x) => x.id !== initial?.id) }));
    onClose();
  };
  return (
    <Sheet title={t('paintPeriod')} onClose={onClose}>
      <label className="col" style={{ gap: 6 }}>
        <span className="label">{t('periodName')}</span>
        <input className="input" value={label} maxLength={20} placeholder={t('periodPh')} onChange={(e) => { setLabel(e.target.value); setErr(''); }} />
        {err && <span style={{ color: '#B23A26', fontSize: 13 }}>{err}</span>}
      </label>
      <div className="row">
        <label className="col" style={{ gap: 6, flex: 1 }}><span className="label">{t('periodStart')}</span><input className="input" type="date" value={start} onChange={(e) => e.target.value && setStart(e.target.value)} /></label>
        <label className="col" style={{ gap: 6, flex: 1 }}><span className="label">{t('periodEnd')}</span><input className="input" type="date" value={end} min={start} onChange={(e) => e.target.value && setEnd(e.target.value)} /></label>
      </div>
      <div className="row" style={{ gap: 8 }}>
        {PERIOD_COLORS.map((c) => <button key={c} aria-label={c} aria-pressed={color === c} onClick={() => setColor(c)} style={{ width: 36, height: 36, borderRadius: 18, background: c, border: `3px solid ${color === c ? 'var(--choco)' : 'transparent'}` }} />)}
      </div>
      <div className="col" style={{ gap: 6 }}>
        <span className="label">{t('periodMode')}</span>
        <div className="seg">
          {(['normal', 'light', 'off'] as const).map((m) => <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)}>{t(`pm_${m}` as never)}</button>)}
        </div>
        <span className="muted" style={{ fontSize: 13 }}>{t(`pmHint_${mode}` as never)}</span>
      </div>
      <div className="row">
        {initial && <button className="btn btn-white" style={{ color: '#B23A26' }} onClick={remove}>{t('delete')}</button>}
        <button className="btn btn-gold" style={{ flex: 1 }} onClick={save}>{t('save')}</button>
      </div>
    </Sheet>
  );
}
