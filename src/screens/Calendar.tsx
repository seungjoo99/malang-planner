import { useState } from 'react';
import { CATEGORY_COLOR } from '../data/catalog';
import { useStore } from '../data/store';
import type { Item } from '../data/types';
import { formatDay, monthName } from '../i18n';
import { ddayLabel, monthGrid, parseYmd } from '../logic/dates';
import { gcalUrl, ItemSheet } from '../components/ItemSheet';
import { Icon } from '../components/ui';

export function CalendarScreen() {
  const { state, t, today } = useStore();
  const lang = state.settings.lang;
  const [cursor, setCursor] = useState(() => {
    const d = parseYmd(today);
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const [selected, setSelected] = useState(today);
  const [sheet, setSheet] = useState<{ item?: Item } | null>(null);
  const grid = monthGrid(cursor.y, cursor.m);
  const byDay = new Map<string, Item[]>();
  for (const it of state.items) {
    const list = byDay.get(it.date) ?? [];
    list.push(it);
    byDay.set(it.date, list);
  }
  const shift = (n: number) => setCursor(({ y, m }) => {
    const d = new Date(y, m + n, 1);
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const weekdays = t('weekdays').split('|');
  const dayItems = (byDay.get(selected) ?? []).slice().sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'));

  return (
    <div className="page-inner">
      <div className="between" style={{ minHeight: 52 }}>
        <div className="row" style={{ gap: 2 }}>
          <button className="btn-icon" style={{ border: 'none', background: 'none', width: 40, height: 44 }} aria-label="prev" onClick={() => shift(-1)}><Icon name="left" /></button>
          <h1 className="title" style={{ margin: 0, fontSize: 23, whiteSpace: 'nowrap' }}>
            {lang === 'ko' ? t('monthTitle', { y: cursor.y, m: cursor.m + 1 }) : t('monthTitle', { y: cursor.y, mName: monthName(lang, cursor.m) })}
          </h1>
          <button className="btn-icon" style={{ border: 'none', background: 'none', width: 40, height: 44 }} aria-label="next" onClick={() => shift(1)}><Icon name="right" /></button>
        </div>
        <a className="btn btn-outline" href="https://calendar.google.com/calendar/r" target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
          <GcalIcon /> {t('gcalOpen')}
        </a>
      </div>

      <div className="card" style={{ padding: '12px 8px 8px', borderRadius: 24 }}>
        <div className="cal-grid title" style={{ textAlign: 'center', fontSize: 13, paddingBottom: 6 }}>
          {weekdays.map((w, i) => <span key={w} style={{ color: i === 0 ? '#B23A26' : i === 6 ? '#3E4C7A' : undefined }}>{w}</span>)}
        </div>
        <div className="cal-grid">
          {grid.map((d, i) => {
            const inMonth = parseYmd(d).getMonth() === cursor.m;
            const items = byDay.get(d) ?? [];
            const dow = i % 7;
            const isToday = d === today;
            const isSel = d === selected;
            const hasDday = items.some((x) => x.kind === 'dday' || x.showDday);
            return (
              <button key={d} className="cal-cell" onClick={() => setSelected(d)} onDoubleClick={() => { setSelected(d); setSheet({}); }} aria-label={formatDay(lang, d)} aria-pressed={isSel} style={{ opacity: inMonth ? 1 : 0.35 }}>
                <span className="cal-num" style={{ background: isToday ? 'var(--gold)' : 'transparent', borderColor: isSel ? 'var(--red)' : 'transparent', color: isToday ? 'var(--choco)' : dow === 0 ? '#B23A26' : dow === 6 ? '#3E4C7A' : 'var(--choco)' }}>
                  {parseYmd(d).getDate()}
                </span>
                <span className="cal-dots">
                  {hasDday && <span style={{ background: 'none', width: 'auto', height: 'auto', fontSize: 8, lineHeight: '6px' }}>🚩</span>}
                  {items.slice(0, 3).map((x) => <span key={x.id} style={{ background: CATEGORY_COLOR[x.category].dot, opacity: x.done ? 0.4 : 1 }} />)}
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
        {dayItems.length === 0 && <span className="muted" style={{ fontSize: 14 }}>{t('nothingThisDay')}</span>}
        {dayItems.map((it) => (
          <div key={it.id} className="row">
            <span style={{ width: 10, height: 10, borderRadius: '50%', background: CATEGORY_COLOR[it.category].dot, flex: 'none' }} />
            <button onClick={() => setSheet({ item: it })} style={{ all: 'unset', flex: 1, cursor: 'pointer', fontSize: 15, minHeight: 36, display: 'flex', alignItems: 'center', gap: 6, textDecoration: it.done ? 'line-through' : 'none', minWidth: 0 }}>
              {(it.kind === 'dday' || it.showDday) && <span className="tag" style={{ background: '#FFE3DD', color: '#B23A26' }}>D-day</span>}
              {it.kind === 'task' && <span className="tag" style={{ background: 'var(--line2)' }}>{t('kind_task')}</span>}
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.title}</span>
            </button>
            <span className="title muted" style={{ fontSize: 14 }}>{it.time ?? ''}</span>
            <a href={gcalUrl(it)} target="_blank" rel="noreferrer" aria-label={t('gcalAdd')} title={t('gcalAdd')} style={{ color: '#3E4C7A', display: 'flex', width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}>
              <GcalIcon />
            </a>
          </div>
        ))}
      </div>

      <button className="btn btn-red" style={{ position: 'sticky', bottom: 12, alignSelf: 'flex-end', zIndex: 2 }} onClick={() => setSheet({})}>
        <Icon name="plus" size={18} stroke={3} /> {t('addItem')}
      </button>
      {sheet && <ItemSheet initial={sheet.item} date={selected} onClose={() => setSheet(null)} />}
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
