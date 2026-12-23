/** Water and sleep cards: shown full size on the Records screen and compact as My Shop widgets. */
import { useStore } from '../data/store';
import { addWater, BOTTLE_CUPS, CUP_ML, setSleepMinutes, setSleepTimes, sleepMinOn, sleepTimes, waterOn } from '../logic/health';
import { goalOf } from '../logic/metrics';
import { SetBtn, useCoin } from './Widgets';
import type { AppState } from '../data/types';

const INK = '#4a2f2a';

/** An iced drink from our own counter: fills toward the goal, and gets a lemon slice when it is reached. */
function Glass({ frac, width }: { frac: number; width: number }) {
  const h = Math.round(Math.max(0, Math.min(1, frac)) * 18);
  const top = 21 - h;
  // the glass narrows toward the bottom
  const inset = (y: number) => (y > 14 ? 3 : y > 7 ? 2 : 1);
  return (
    <svg width={width} height={Math.round((width * 30) / 22)} viewBox="0 -7 22 30" shapeRendering="crispEdges" aria-hidden="true" style={{ flex: 'none' }}>
      {Array.from({ length: 22 }, (_, y) => {
        const i = inset(y);
        return (
          <g key={y}>
            <rect x={i} y={y} width={20 - i * 2} height="1" fill={INK} />
            {y < 21 && <rect x={i + 1} y={y} width={18 - i * 2} height="1" fill={y >= top ? (y === top ? '#c5e8fb' : '#6db9ec') : '#eef6fa'} />}
          </g>
        );
      })}
      {/* striped straw */}
      {Array.from({ length: 24 }, (_, k) => <rect key={k} x={12 + (k < 4 ? 1 : 0)} y={k - 6} width="2" height="1" fill={k % 4 < 2 ? '#e8604c' : '#ffc4b8'} opacity={k - 6 > top ? 0.55 : 1} />)}
      {h > 5 && <><rect x="5" y={top + 1} width="4" height="4" fill="#e6f6ff" /><rect x="6" y={top + 2} width="2" height="2" fill="#ffffff" /></>}
      {h > 11 && <rect x="8" y={top + 7} width="3" height="3" fill="#a9dbf7" />}
      {frac >= 1 && <><rect x="0" y="-3" width="7" height="7" fill={INK} /><rect x="1" y="-2" width="5" height="5" fill="#ffd24a" /><rect x="2" y="-1" width="3" height="3" fill="#fff3b8" /></>}
    </svg>
  );
}

export function WaterWidget({ day, big = false }: { day?: string; big?: boolean }) {
  const { state, update, t, today } = useStore();
  const d = day ?? today;
  const n = waterOn(state, d);
  const goal = Math.round(goalOf(state, 'water'));
  const add = (cups: number) => update((s) => addWater(s, d, cups));
  const liters = (cups: number) => ((cups * CUP_ML) / 1000).toLocaleString(undefined, { maximumFractionDigits: 2 });
  const btn = { height: big ? 44 : 36, padding: '0 6px', fontSize: big ? 16 : 14 };
  return (
    <div className="col" style={{ gap: 10 }}>
      <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span aria-hidden="true">💧</span>{t('w_water')}<SetBtn k="water" /></h3>
      <div className="row" style={{ gap: big ? 18 : 10 }}>
        <Glass frac={goal ? n / goal : 0} width={big ? 84 : 44} />
        <div className="col" style={{ gap: 4, flex: 1, minWidth: 0 }}>
          <span className="num" style={{ whiteSpace: 'nowrap' }}><span style={{ fontSize: big ? 38 : 24 }}>{n}</span><span style={{ fontSize: big ? 18 : 14 }}> / {goal}{big || state.settings.lang === 'ko' ? t('cupsUnitShort') : ''}</span></span>
          <span className="muted" style={{ fontSize: big ? 14 : 12 }}>{liters(n)} / {liters(goal)}L</span>
          {big && <div className="row" style={{ gap: 3 }} aria-hidden="true">{Array.from({ length: goal }, (_, i) => <span key={i} style={{ flex: 1, height: 10, border: '2px solid var(--ink)', background: i < n ? '#6db9ec' : 'var(--line2)' }} />)}</div>}
        </div>
      </div>
      <div className="row" style={{ gap: 6 }}>
        <button className="btn btn-white" style={{ ...btn, width: big ? 52 : 38, fontSize: 18 }} aria-label={t('waterMinus')} disabled={n === 0} onClick={() => add(-1)}>−</button>
        <button className="btn btn-gold" style={{ ...btn, flex: 1 }} onClick={() => add(1)}>{t('oneCup')}</button>
        {big && <button className="btn btn-outline" style={{ ...btn, flex: 1 }} onClick={() => add(BOTTLE_CUPS)}>{t('oneBottle')}</button>}
      </div>
    </div>
  );
}

/** Bread dough that rises while you sleep; at the goal it comes out as a golden loaf. */
function Dough({ frac, width }: { frac: number; width: number }) {
  const f = Math.max(0, Math.min(1, frac));
  const baked = f >= 1;
  const [main, shade, light] = baked ? ['#e9a54e', '#c97f2e', '#f8cf8a'] : ['#fbe6c4', '#ecca9a', '#fff6e4'];
  const rise = 3 + Math.round(f * 10);
  const base = 17;
  const rows = Array.from({ length: rise }, (_, k) => {
    // k counts up from the bowl's rim; the dome narrows toward the top
    const half = Math.max(3, Math.round(10 * Math.sqrt(1 - (k / rise) ** 2)));
    return { y: base - 1 - k, half };
  });
  const eye = base - 1 - Math.floor(rise * 0.4);
  return (
    <svg width={width} height={Math.round((width * 26) / 28)} viewBox="0 0 28 26" shapeRendering="crispEdges" aria-hidden="true" style={{ flex: 'none' }}>
      {rows.map((r) => <rect key={`o${r.y}`} x={13 - r.half} y={r.y - 1} width={r.half * 2 + 2} height="2" fill={INK} />)}
      {rows.map((r, k) => <rect key={r.y} x={14 - r.half} y={r.y} width={r.half * 2} height="1" fill={k < 2 ? shade : main} />)}
      {rise > 5 && <rect x="9" y={base - rise + 2} width="4" height="1" fill={light} />}
      {f > 0 && <><rect x="9" y={eye} width="3" height="1" fill={INK} /><rect x="16" y={eye} width="3" height="1" fill={INK} /><rect x="13" y={eye + 1} width="2" height="1" fill="#e8604c" /><rect x="7" y={eye + 1} width="2" height="1" fill="#ff9aa8" /><rect x="19" y={eye + 1} width="2" height="1" fill="#ff9aa8" /></>}
      {/* bowl */}
      <rect x="1" y={base} width="26" height="3" fill={INK} /><rect x="2" y={base + 1} width="24" height="1" fill="#d9ccf5" />
      <rect x="3" y={base + 3} width="22" height="3" fill={INK} /><rect x="4" y={base + 2} width="20" height="3" fill="#a994e6" />
      <rect x="6" y={base + 6} width="16" height="2" fill={INK} /><rect x="7" y={base + 5} width="14" height="2" fill="#8f78d6" />
      {f > 0 && !baked && <path d="M22 1h4v1h-1v1h-1v1h2v1h-4v-1h1v-1h1v-1h-2z" fill="#8f78d6" />}
      {baked && <path d="M9 0h1v2h-1zM14 0h1v1h-1zM18 0h1v2h-1z" fill="#c9b4a2" />}
    </svg>
  );
}

const hm = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;

export function SleepWidget({ day, big = false }: { day?: string; big?: boolean }) {
  const { state, update, t, today } = useStore();
  const coin = useCoin();
  const d = day ?? today;
  const goal = goalOf(state, 'sleep');
  const min = sleepMinOn(state, d);
  const { bed, wake } = sleepTimes(state, d, goal);
  const apply = (f: (s: AppState) => { state: AppState; coins: number }, e?: React.MouseEvent) => {
    const { coins } = f(state);
    update((s) => f(s).state);
    coin(coins, e);
  };
  const setMin = (m: number, e?: React.MouseEvent) => apply((s) => setSleepMinutes(s, d, m, goal), e);
  const h = big ? 44 : 36;
  const timeInput = (label: string, value: string, on: (v: string) => void) => (
    <label className="col" style={{ gap: 4, flex: 1, minWidth: 0 }}>
      <span className="label">{label}</span>
      <input className="input" type="time" value={value} onChange={(e) => e.target.value && on(e.target.value)} style={{ height: 46, padding: '0 8px', minWidth: 0, opacity: min ? 1 : 0.55 }} />
    </label>
  );
  return (
    <div className="col" style={{ gap: 10 }}>
      <div className="between">
        <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span aria-hidden="true">😴</span>{t('w_sleep')}<SetBtn k="sleep" /></h3>
        {big && min > 0 && <button className="btn-link" style={{ minHeight: 32, fontSize: 13 }} onClick={() => setMin(0)}>{t('sleepClear')}</button>}
      </div>
      <div className="row" style={{ gap: big ? 18 : 10 }}>
        <Dough frac={goal ? min / (goal * 60) : 0} width={big ? 104 : 52} />
        <div className="col" style={{ gap: 4, flex: 1, minWidth: 0 }}>
          <span className="num" style={{ whiteSpace: 'nowrap', fontSize: big ? 38 : 22 }}>{min ? hm(min) : '-:--'}</span>
          <span className="muted" style={{ fontSize: big ? 14 : 13 }}>
            {!min ? t(big ? 'sleepAsk' : 'sleepAskShort') : min >= goal * 60 ? t(big ? 'sleepEnough' : 'sleepEnoughShort') : t(big ? 'sleepRising' : 'sleepLeft', { n: hm(goal * 60 - min) })}
          </span>
        </div>
      </div>
      {min ? (
        <div className="row" style={{ gap: 6 }}>
          <button className="btn btn-white" style={{ height: h, flex: 1, padding: 0, fontSize: big ? 16 : 14 }} onClick={() => setMin(min - 30)}>−30{t('minShort')}</button>
          <button className="btn btn-gold" style={{ height: h, flex: 1, padding: 0, fontSize: big ? 16 : 14 }} onClick={(e) => setMin(min + 30, e)}>+30{t('minShort')}</button>
        </div>
      ) : (
        <div className="row" style={{ gap: 6 }}>
          {(big ? [5, 6, 7, 8, 9] : [6, 7, 8]).map((x) => (
            <button key={x} className="btn btn-outline" style={{ height: h, flex: 1, padding: 0, fontSize: big ? 16 : 14 }} aria-label={`${x}${t('hourShort')}`} onClick={(e) => setMin(x * 60, e)}>{x}{big ? t('hourShort') : ''}</button>
          ))}
        </div>
      )}
      {big && (
        <div className="row" style={{ gap: 10 }}>
          {timeInput(t('sleepBed'), bed, (v) => apply((s) => setSleepTimes(s, d, v, wake, goal)))}
          {timeInput(t('sleepWake'), wake, (v) => apply((s) => setSleepTimes(s, d, bed, v, goal)))}
        </div>
      )}
    </div>
  );
}
