import { useEffect, useRef, useState } from 'react';
import { CATEGORIES, CATEGORY_COLOR } from '../data/catalog';
import { useStore } from '../data/store';
import type { Category } from '../data/types';
import { burnFocus, cancelFocus, finishFocus, focusCoins, focusLeft, startFocus } from '../logic/planner';
import { todayTasks } from '../logic/rewards';
import { Dessert } from '../scene/Dessert';
import { Character } from '../scene/Art';
import { CoinIcon, useFx } from '../components/ui';
import { CakeGameCard } from './CakeGame';

const PRESETS = [25, 50];
/** Leaving the app for longer than this while baking gives a slightly burnt batch (half coins). */
const AWAY_MS = 60_000;

/** Kitchen, below My Shop: the focus baking timer, then the break-time mini-game. */
export function KitchenScreen() {
  const { t } = useStore();
  return (
    <div className="page-inner">
      <div className="col" style={{ gap: 2, minHeight: 52 }}>
        <h1 className="title" style={{ margin: 0, fontSize: 26 }}>{t('kitchenTitle')}</h1>
        <span className="muted" style={{ fontSize: 14 }}>{t('kitchenHint')}</span>
      </div>
      <FocusOven />
      <CakeGameCard />
    </div>
  );
}

function FocusOven() {
  const { state, update, t, today, season } = useStore();
  const fx = useFx();
  const f = state.focus;
  const [now, setNow] = useState(Date.now());
  const [mins, setMins] = useState(25);
  const [custom, setCustom] = useState('');
  const tasks = todayTasks(state, today).filter((x) => !x.done);
  const [itemId, setItemId] = useState<string>('');
  const [cat, setCat] = useState<Category>('study');
  const hiddenAt = useRef<number | null>(null);

  useEffect(() => {
    if (!f) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [f]);

  // leaving the app mid-bake: no penalty beyond a slightly burnt batch
  useEffect(() => {
    const on = () => {
      if (document.visibilityState === 'hidden') hiddenAt.current = Date.now();
      else if (hiddenAt.current) {
        const away = Date.now() - hiddenAt.current;
        const end = f ? f.startedAt + f.minutes * 60_000 : 0;
        if (f && away > AWAY_MS && hiddenAt.current < end) update((s) => burnFocus(s));
        hiddenAt.current = null;
        setNow(Date.now());
      }
    };
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, [f, update]);

  const left = focusLeft(state, now);
  const ready = !!f && left === 0;

  const start = () => {
    const m = custom ? Math.max(5, Math.min(180, Number(custom) || 25)) : mins;
    const it = tasks.find((x) => x.id === itemId);
    update((s) => startFocus(s, m, it?.category ?? cat, it?.id, Date.now()));
    setNow(Date.now());
  };
  const take = () => {
    const r = finishFocus(state, today);
    update((s) => finishFocus(s, today).state);
    navigator.vibrate?.([30, 50, 30]);
    fx.toast(r.burnt ? t('focusBurnt', { coins: r.coins }) : t('focusDone', { coins: r.coins, m: r.minutes }));
  };

  if (f) {
    const total = f.minutes * 60_000;
    const pct = Math.min(1, 1 - left / total);
    const mm = Math.floor(left / 60000), ss = Math.floor((left % 60000) / 1000);
    const it = state.items.find((x) => x.id === f.itemId);
    return (
      <div className="card col" style={{ gap: 14, alignItems: 'center', borderRadius: 24, background: 'linear-gradient(180deg,#FFF1DC,#FBE0BE)' }}>
        <div className="oven" aria-hidden="true">
          <div className="oven-window">
            <div className={`oven-dessert${ready ? ' oven-done' : ''}`} style={{ filter: f.burnt ? 'sepia(.8) brightness(.7)' : undefined, transform: `scale(${0.6 + pct * 0.4})` }}><Dessert season={season} size={72} /></div>
            <div className="oven-glow" style={{ opacity: ready ? 0 : 0.4 + 0.3 * Math.sin(now / 500) }} />
          </div>
        </div>
        <span className="title" style={{ fontSize: 44, fontVariantNumeric: 'tabular-nums' }} role="timer" aria-live="off">{ready ? t('focusReady') : `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`}</span>
        <div className="bar" style={{ width: '100%', height: 10 }}><div style={{ width: `${pct * 100}%`, background: 'var(--gold)' }} /></div>
        <span className="muted" style={{ fontSize: 14, textAlign: 'center' }}>
          {it ? it.title : t(`cat_${f.category}` as never)} · {f.minutes}{t('minShort')}
          {f.burnt && <> · <b style={{ color: '#8A5310' }}>{t('focusBurntTag')}</b></>}
        </span>
        {ready
          ? <button className="btn btn-gold" style={{ alignSelf: 'stretch' }} onClick={take}><CoinIcon size={16} /> {t('focusTake', { coins: focusCoins(f.minutes, !!f.burnt) })}</button>
          : <button className="btn btn-white" onClick={() => update((s) => cancelFocus(s))}>{t('focusStop')}</button>}
        {!ready && <span className="muted" style={{ fontSize: 13, textAlign: 'center' }}>{t('focusAwayHint')}</span>}
      </div>
    );
  }

  return (
    <div className="card col" style={{ gap: 12, borderRadius: 24 }}>
      <div className="row" style={{ gap: 12 }}>
        <Character species={state.profile!.species} outfit={state.profile!.outfit} mood="happy" size={64} />
        <div className="col" style={{ gap: 2, flex: 1 }}>
          <h3>{t('focusTitle')}</h3>
          <span className="muted" style={{ fontSize: 14 }}>{t('focusHint', { dessert: t(`short_${season}` as never) })}</span>
        </div>
      </div>
      <div className="seg">
        {PRESETS.map((m) => <button key={m} aria-pressed={!custom && mins === m} onClick={() => { setMins(m); setCustom(''); }}>{m}{t('minShort')}</button>)}
        <input className="input" inputMode="numeric" placeholder={t('focusCustom')} value={custom} onChange={(e) => setCustom(e.target.value.replace(/\D/g, '').slice(0, 3))} style={{ height: 40, minWidth: 0, flex: 1, textAlign: 'center' }} aria-label={t('focusCustom')} />
      </div>
      <label className="col" style={{ gap: 6 }}>
        <span className="label">{t('focusTask')}</span>
        <select className="input" value={itemId} onChange={(e) => setItemId(e.target.value)} style={{ height: 44 }}>
          <option value="">{t('focusNoTask')}</option>
          {tasks.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
        </select>
      </label>
      {!itemId && (
        <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
          {CATEGORIES.map((c) => (
            <button key={c} aria-pressed={cat === c} onClick={() => setCat(c)}
              style={{ minHeight: 34, padding: '0 12px', borderRadius: 999, border: `2px solid ${cat === c ? CATEGORY_COLOR[c].fg : 'transparent'}`, background: CATEGORY_COLOR[c].bg, color: CATEGORY_COLOR[c].fg, fontFamily: 'var(--title)', fontSize: 14 }}>
              {t(`cat_${c}` as never)}
            </button>
          ))}
        </div>
      )}
      <button className="btn btn-gold" onClick={start}>{t('focusStart', { coins: focusCoins(custom ? Math.max(5, Math.min(180, Number(custom) || 25)) : mins, false) })}</button>
    </div>
  );
}
