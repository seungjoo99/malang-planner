import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CATEGORY_COLOR, REWARD } from '../data/catalog';
import { useStore } from '../data/store';
import type { HabitType, Item } from '../data/types';
import { formatDay } from '../i18n';
import { activeChests, closeDay, completeTask, dayLog, isCarriedOver, liveStreak, openChest, progress, readyChests, setDayOff, taskCoins, todayTasks, toggleStep, undoTask } from '../logic/rewards';
import { deadlineOf, isLight, isOff, periodOn, repeatLabel, sideMenus } from '../logic/planner';
import { ddayLabel } from '../logic/dates';
import { HabitEditor, HabitWidget } from './Home';
import { FocusOven } from './Focus';
import { moodFor } from '../logic/reminders';
import { Character } from '../scene/Art';
import { MAKE_SECONDS, PixelMake } from '../scene/Pixel';
import { Dessert } from '../scene/Dessert';
import type { Season, Species } from '../data/types';
import { ItemSheet } from '../components/ItemSheet';
import { Icon, Sheet, useFx, useLongPress } from '../components/ui';

const CHEST_ICON: Record<number, string> = {
  50: 'M8 1 A7 7 0 1 0 8 15 A7 7 0 1 0 8 1 Z',
  80: 'M2 6 H14 V14 H2 Z M1 4 H15 V7 H1 Z',
  100: 'M1 5 L4.5 8 L8 2 L11.5 8 L15 5 L13.5 14 H2.5 Z',
};

export type TodayView = 'list' | 'focus';

export function TodayScreen({ view, setView }: { view: TodayView; setView: (v: TodayView) => void }) {
  const { state, update, t, today, season } = useStore();
  const fx = useFx();
  const p = state.profile!;
  const tasks = todayTasks(state, today);
  const pr = progress(state, today);
  const ready = readyChests(state, today);
  const log = dayLog(state, today);
  const [sheet, setSheet] = useState<{ item?: Item; step?: number } | null>(null);
  const [habitEdit, setHabitEdit] = useState<HabitType | null>(null);
  const [making, setMaking] = useState<{ coins: number; key: number } | null>(null);
  const [quick, setQuick] = useState<{ coins: number; stars: number; key: number; v: number } | null>(null);
  const hidden = state.widgetSettings?.routineHide ?? [];
  const routines = (['routine', 'exercise', 'meal'] as HabitType[]).filter((k) => (k === 'routine' ? state.habits.some((h) => h.type === k) : !hidden.includes(k)));
  const off = isOff(state, today);
  const light = isLight(state, today);
  const period = periodOn(state, today);
  const [open, setOpen] = useState<string | null>(null);
  const [settle, setSettle] = useState(false);

  const complete = (it: Item) => {
    const { coins, stars, first } = completeTask(state, it.id, today);
    update((s) => completeTask(s, it.id, today).state);
    navigator.vibrate?.([20, 40, 30]);
    // the day's first order gets the full baking show; later ones a short one, three kinds in turn
    if (first) setMaking({ coins, key: Date.now() });
    else setQuick({ coins, stars, key: Date.now(), v: (dayLog(state, today).shows ?? 1) % 3 });
  };

  const chest = (at: number, e: React.MouseEvent) => {
    const r = openChest(state, today, at);
    update((s) => openChest(s, today, at).state);
    const label = t(`chest${at}` as never);
    fx.toast(t('chestGot', { label, coins: r.coins, stars: r.stars ? t('chestStars', { n: r.stars }) : '' }));
    fx.coinPop(`+${r.coins}`, e.clientX, e.clientY - 20);
  };

  const firstTodo = tasks.find((x) => !x.done)?.id;
  const chests = activeChests(pr.total);
  const nextChest = chests.find((c) => pr.pct < c.at);
  const need = nextChest && pr.total ? Math.max(1, Math.ceil((nextChest.at / 100) * pr.total) - pr.done) : 0;
  const cheer = pr.total === 0 ? t('cheerEmpty') : pr.done === pr.total ? t('cheerAll') : t('cheerLeft', { n: need });

  return (
    <div className="page-inner">
      <div className="between" style={{ minHeight: 52 }}>
        <div className="col" style={{ gap: 2 }}>
          <h1 className="title" style={{ margin: 0, fontSize: 26 }}>{t('tabToday')}</h1>
          <span className="muted" style={{ fontSize: 14 }}>{formatDay(state.settings.lang, today)}</span>
        </div>
        <div className="row" style={{ gap: 6 }}>
          <button className="btn btn-outline" style={{ height: 40, fontSize: 14, padding: '0 12px' }} aria-pressed={off} onClick={() => update((s) => setDayOff(s, today, !dayLog(s, today).off))}>{off ? t('dayOffEnd') : t('dayOff')}</button>
          <button className="btn btn-red btn-icon" aria-label={t('add')} onClick={() => setSheet({})}><Icon name="plus" stroke={3} /></button>
        </div>
      </div>

      <div className="seg">
        <button aria-pressed={view === 'list'} onClick={() => setView('list')}>{t('viewList')}</button>
        <button aria-pressed={view === 'focus'} onClick={() => setView('focus')}>{t('viewFocus')}{state.focus ? ' ⏱️' : ''}</button>
      </div>

      {view === 'focus' && <FocusOven />}
      {view === 'list' && <>
      {(off || period) && (
        <div className="card row" style={{ gap: 10, borderRadius: 20, background: off ? '#EFE6F7' : period!.color, boxShadow: 'none' }}>
          <span style={{ fontSize: 22 }} aria-hidden="true">{off ? '🌙' : light ? '🍃' : '📌'}</span>
          <span style={{ fontSize: 14, lineHeight: 1.4 }}>
            {period && <b className="title" style={{ fontWeight: 400 }}>{period.label} · </b>}
            {off ? t('dayOffNote') : light ? t('lightNote', { n: pr.goal }) : t('periodNote')}
          </span>
        </div>
      )}

      <div className="card col" style={{ gap: 12, borderRadius: 24 }}>
        <div className="row" style={{ gap: 12 }}>
          <Character species={p.species} outfit={p.outfit} mood={moodFor(state, today, new Date())} size={64} />
          <div className="col" style={{ flex: 1, gap: 4 }}>
            <span className="title" style={{ fontSize: 21 }}>{t('doneOf', { total: pr.total, done: pr.done })}</span>
            <span className="muted" style={{ fontSize: 14 }}>{cheer}</span>
          </div>
        </div>
        <div style={{ position: 'relative', height: 56, margin: '0 6px' }}>
          <div className="bar" style={{ position: 'absolute', left: 0, right: 0, top: 9, height: 14 }}>
            <div style={{ width: `${pr.pct}%`, background: 'var(--gold)' }} />
          </div>
          {chests.map((c) => {
            const got = log.chests.includes(c.at);
            const can = ready.includes(c.at);
            const label = t(`chest${c.at}` as never);
            return (
              <button key={c.at} disabled={!can} onClick={(e) => chest(c.at, e)} aria-label={can ? `${label} ${t('openChest')}` : label}
                style={{ position: 'absolute', top: 0, left: `${c.at}%`, transform: `translateX(${c.at === 100 ? '-100%' : '-50%'})`, display: 'flex', flexDirection: 'column', alignItems: c.at === 100 ? 'flex-end' : 'center', gap: 2, background: 'none', border: 'none', padding: 0, cursor: can ? 'pointer' : 'default' }}>
                <span style={{ width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: got ? '#F2C14E' : can ? '#FFE08A' : '#fff', border: `2px solid ${got || can ? '#C9822A' : '#E6D6C0'}`, animation: can ? 'wiggle .25s ease-in-out infinite alternate' : undefined }}>
                  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d={CHEST_ICON[c.at]} fill={got || can ? '#4B3426' : '#B9A390'} /></svg>
                </span>
                <span style={{ fontSize: 13, whiteSpace: 'nowrap', color: can ? '#8A5310' : 'var(--choco2)', fontFamily: can ? 'var(--title)' : undefined }}>{can ? t('openChest') : `${c.at}%`}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="col" style={{ gap: 10 }}>
        {tasks.length === 0 && (
          <button className="card" onClick={() => setSheet({})} style={{ border: '2px dashed #E6D6C0', boxShadow: 'none', minHeight: 70, fontSize: 15 }}>
            {t('noTasks')} · <span className="title">{t('add')} +</span>
          </button>
        )}
        {tasks.map((it, i) => {
          const cat = CATEGORY_COLOR[it.category];
          const carried = isCarriedOver(it, today);
          const expanded = open === it.id;
          return (
            <div key={it.id} className="col" style={{ gap: 0 }}>
              <div className="order">
                <PressButton onTap={() => (it.steps.length ? setOpen(expanded ? null : it.id) : setSheet({ item: it }))} onLong={() => setSheet({ item: it })}>
                  <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                    <span className="title muted" style={{ fontSize: 13 }}>{t('orderNo', { n: i + 1 })}</span>
                    <span className="tag" style={{ background: cat.bg, color: cat.fg }}>{t(`cat_${it.category}` as never)}</span>
                    {carried && <span className="tag" style={{ background: '#FDEFD0', color: '#8A5310' }}>{t('regular')}</span>}
                    {it.time && <span className="title muted" style={{ fontSize: 13 }}>{it.time}</span>}
                    {it.seriesId && <span className="tag" style={{ background: '#E1F3EC', color: '#2E7D62' }}>↻ {(() => { const tpl = state.items.find((x) => x.id === it.seriesId); return tpl?.repeat ? repeatLabel(tpl.repeat, state.settings.lang) : ''; })()}</span>}
                    {deadlineOf(it) && !it.done && <span className="tag" style={{ background: '#FFE3DD', color: '#B23A26' }}>{t('dueTag')} {ddayLabel(today, deadlineOf(it)!)}</span>}
                    {!it.done && <span className="title" style={{ fontSize: 13, color: '#8A5310' }}>{t('coinsPlus', { n: taskCoins(it) })}</span>}
                  </div>
                  <span style={{ fontSize: 16, lineHeight: 1.3, color: it.done ? 'var(--choco2)' : 'var(--choco)', textDecoration: it.done ? 'line-through' : 'none', overflowWrap: 'anywhere' }}>{it.title}</span>
                  {it.steps.length > 0 && (
                    <div className="row" style={{ gap: 4 }}>
                      {it.steps.map((s, j) => <span key={j} style={{ width: 18, height: 6, borderRadius: 3, background: s.done ? 'var(--mint)' : 'var(--line2)' }} />)}
                      <span className="muted" style={{ fontSize: 13 }}>{it.steps.filter((s) => s.done).length}/{it.steps.length}</span>
                    </div>
                  )}
                </PressButton>
                {it.done ? (
                  <button className="stamp" onClick={() => update((s) => undoTask(s, it.id, today))} aria-label={t('undo')} title={t('undo')}>{t('doneStamp')}</button>
                ) : (
                  <button className={`btn btn-gold${it.id === firstTodo ? ' hint-pulse' : ''}`} style={{ height: 44, fontSize: 16, padding: '0 14px', flex: 'none' }} onClick={() => complete(it)}>{t('doIt')}</button>
                )}
              </div>
              {expanded && (
                <StepsPanel onLong={(step) => setSheet({ item: it, step })}>
                  {it.steps.map((s, j) => (
                    <label key={j} data-step={j} className="row" style={{ minHeight: 40 }}>
                      <input type="checkbox" checked={s.done} disabled={it.done} onChange={() => (!s.done && it.steps.every((x, k) => k === j || x.done) ? complete(it) : update((st) => toggleStep(st, it.id, j)))} style={{ width: 22, height: 22, accentColor: '#5DBB9B' }} />
                      <span style={{ textDecoration: s.done ? 'line-through' : 'none' }}>{s.title}</span>
                    </label>
                  ))}
                  <button className="btn-link" style={{ alignSelf: 'flex-end' }} onClick={() => setSheet({ item: it })}>{t('edit')}</button>
                </StepsPanel>
              )}
            </div>
          );
        })}
      </div>

      <div className="card col" style={{ gap: 12, borderRadius: 24 }}>
        <div className="between">
          <h3>{t('routineTitle')}</h3>
          <button className="btn btn-outline" style={{ height: 40, fontSize: 14 }} onClick={() => setHabitEdit('routine')}>{t('edit')}</button>
        </div>
        <span className="muted" style={{ fontSize: 13, marginTop: -6 }}>{t('routineHint')}</span>
        <PressArea className="col" style={{ gap: 12 }} onLong={() => setHabitEdit('routine')}>
          {routines.map((k) => <HabitWidget key={k} type={k} />)}
          {routines.length === 0 && <span className="muted" style={{ fontSize: 14 }}>{t('rtEmpty')}</span>}
        </PressArea>
      </div>

      <Showcase done={pr.done} waiting={pr.total - pr.done} />

      {tasks.length > 0 && (
        <button className="btn btn-white" style={{ alignSelf: 'center', marginTop: 4 }} onClick={() => setSettle(true)}>
          {log.closed ? t('closedToday') : t('closeShop')}
        </button>
      )}

      </>}

      {sheet && <ItemSheet initial={sheet.item} step={sheet.step} date={today} onClose={() => setSheet(null)} />}
      {habitEdit && <HabitEditor key={habitEdit} type={habitEdit} onSwitch={setHabitEdit} onClose={() => setHabitEdit(null)} />}
      {quick && <QuickShow key={quick.key} coins={quick.coins} stars={quick.stars} v={quick.v} onDone={() => setQuick(null)} />}
      {making && <MakeOverlay key={making.key} coins={making.coins} season={season} onDone={() => setMaking(null)} />}
      {settle && (
        <Sheet title={t('settleTitle')} onClose={() => setSettle(false)}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
            <Stat label={t('settleServed')} value={`${pr.done} / ${pr.total}`} />
            <Stat label={t('settleCoins')} value={String(log.coinsEarned)} />
            <Stat label={t('settleStars')} value={String(log.starsEarned)} />
            <Stat label={t('settleStreak')} value={t('settleDays', { n: log.closed ? liveStreak(state, today) : liveStreakAfterClose(state, today) })} />
          </div>
          {pr.total - pr.done > 0 && <p className="muted" style={{ margin: 0, fontSize: 14 }}>{t('settleLeft', { n: pr.total - pr.done })}</p>}
          <button className="btn btn-gold" onClick={() => { update((s) => closeDay(s, today)); setSettle(false); }}>{log.closed ? t('close') : t('closeShop')}</button>
        </Sheet>
      )}
    </div>
  );
}

function liveStreakAfterClose(s: ReturnType<typeof useStore>['state'], today: string) {
  return closeDay(s, today).profile?.streak ?? 1;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card col" style={{ gap: 2, alignItems: 'center', padding: 12 }}>
      <span className="muted" style={{ fontSize: 13 }}>{label}</span>
      <span className="title" style={{ fontSize: 26 }}>{value}</span>
    </div>
  );
}

function MakeOverlay({ coins, season, onDone }: { coins: number; season: Season; onDone: () => void }) {
  const { state, t } = useStore();
  const motion = state.settings.motion && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reveal = season === 'winter' && motion ? MAKE_SECONDS - 1.6 : 0.6;
  useEffect(() => {
    const id = window.setTimeout(onDone, motion ? (reveal + 2) * 1000 : 1600);
    return () => window.clearTimeout(id);
  }, [onDone, motion, reveal]);
  const dessert = t(`short_${season}` as never);
  return createPortal(
    <div className="overlay make-overlay" onClick={onDone} role="dialog" aria-label={t('made', { dessert })}>
      <div className="make-stage">
        <div className="px-frame">
          <PixelMake species={state.profile!.species} outfit={state.profile!.outfit} season={season} motion={motion} deco={state.profile!.deco} />
        </div>
        <div className="make-caption" style={{ animationDelay: `${reveal}s` }}>
          <span className="title">{t('made', { dessert })}</span>
          {coins > 0 && <span className="title make-coins">+{coins} 🪙</span>}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** The short show for every order after the first: one second, three kinds in turn. */
function QuickShow({ coins, stars, v, onDone }: { coins: number; stars: number; v: number; onDone: () => void }) {
  const { season, state, t } = useStore();
  useEffect(() => {
    const id = window.setTimeout(onDone, 1100);
    return () => window.clearTimeout(id);
  }, [onDone]);
  const extra = sideMenus(state, season);
  return (
    <div className={`quick-show quick-${v}`} role="status" aria-label={t('made', { dessert: t(`short_${season}` as never) })}>
      <span className="quick-dessert">{extra.length && v === 2 ? <span style={{ fontSize: 44 }}>{extra[0].icon}</span> : <Dessert season={season} size={56} />}</span>
      <span className="title quick-text">+{coins}🪙{stars ? ` +${stars}⭐` : ''}</span>
    </div>
  );
}

const CUSTOMERS: Species[] = ['rabbit', 'dog', 'hamster', 'bear', 'penguin', 'cat', 'female', 'male'];

function Showcase({ done, waiting }: { done: number; waiting: number }) {
  const { t, season, state } = useStore();
  const mine = state.profile!.species;
  const guests = CUSTOMERS.filter((c) => c !== mine);
  const extras = sideMenus(state, season);
  return (
    <div className="card col" style={{ gap: 10, borderRadius: 24 }}>
      <div className="between">
        <h3>{t('showcase')}</h3>
        <span className="title" style={{ fontSize: 15, color: '#8A5310' }}>× {done}</span>
      </div>
      <div style={{ minHeight: 64, borderRadius: 16, background: 'linear-gradient(180deg,#FFF7EA,#F6E3C8)', boxShadow: 'inset 0 -6px 0 #E9D3B6', padding: '8px 10px 14px', display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'flex-end' }}>
        {done === 0 && <span className="muted" style={{ fontSize: 13, alignSelf: 'center' }}>{t('showcaseEmpty', { dessert: t(`short_${season}` as never) })}</span>}
        {Array.from({ length: Math.min(done, 24) }, (_, i) => {
          const side = extras.length && i % 3 === 2 ? extras[(i / 3 | 0) % extras.length] : null;
          return <span key={i} className="pop-in" style={{ animationDelay: `${i * 0.04}s` }}>{side ? <span style={{ fontSize: 32, lineHeight: '40px' }}>{side.icon}</span> : <Dessert season={season} size={40} />}</span>;
        })}
      </div>
      {waiting > 0 && (
        <>
          <span className="muted" style={{ fontSize: 13 }}>{t('waiting', { n: waiting })}</span>
          <div className="row" style={{ gap: 0, alignItems: 'flex-end', overflow: 'hidden' }}>
            {Array.from({ length: Math.min(waiting, 6) }, (_, i) => (
              <div key={i} className="ml-breath" style={{ marginRight: -6, animationDelay: `${-i * 0.4}s` }}>
                <Character species={guests[i % guests.length]} outfit={(['casual', 'school', 'sport', 'pajama'] as const)[i % 4]} size={52} />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** The order's text area: tap opens it, a long press (or right-click on PC) goes straight to editing. */
function PressButton({ onTap, onLong, children }: { onTap: () => void; onLong: () => void; children: React.ReactNode }) {
  const lp = useLongPress(onLong);
  return (
    <button {...lp} onClick={() => { if (!lp.wasLong()) onTap(); }} style={{ all: 'unset', flex: 1, display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0, cursor: 'pointer', WebkitTouchCallout: 'none', userSelect: 'none' }}>
      {children}
    </button>
  );
}

/** A block with its own buttons inside: a long press anywhere on it edits, and the click that follows is dropped. */
function PressArea({ onLong, className, style, onPointerDownCapture, children }: {
  onLong: () => void; className?: string; style?: React.CSSProperties; onPointerDownCapture?: (e: React.PointerEvent) => void; children: React.ReactNode;
}) {
  const { wasLong, ...handlers } = useLongPress(onLong);
  return (
    <div {...handlers} className={className} onPointerDownCapture={onPointerDownCapture}
      onClickCapture={(e) => { if (wasLong()) { e.stopPropagation(); e.preventDefault(); } }}
      style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none', ...style }}>
      {children}
    </div>
  );
}

/** The sub-items under an opened order. A long press edits the order, with the pressed sub-item in view. */
function StepsPanel({ onLong, children }: { onLong: (step?: number) => void; children: React.ReactNode }) {
  const at = useRef<number | undefined>(undefined);
  return (
    <PressArea className="card col" style={{ margin: '-6px 10px 0', borderRadius: '0 0 16px 16px', padding: '14px 14px 10px', gap: 4 }}
      onPointerDownCapture={(e) => {
        const row = (e.target as Element).closest<HTMLElement>('[data-step]');
        at.current = row ? Number(row.dataset.step) : undefined;
      }}
      onLong={() => onLong(at.current)}>
      {children}
    </PressArea>
  );
}
