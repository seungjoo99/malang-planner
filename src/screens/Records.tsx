import { useStore } from '../data/store';
import { addDays, parseYmd } from '../logic/dates';
import { dayLog, levelOf, liveStreak } from '../logic/rewards';
import { formatDay } from '../i18n';

/** This week's records, shown in the Kitchen under the timer. */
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
              <span className="muted" style={{ fontSize: 12, fontWeight: d === today ? 700 : 400 }}>{wd[parseYmd(d).getDay()]}</span>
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
      {sub && <span className="muted" style={{ fontSize: 12 }}>{sub}</span>}
    </div>
  );
}
