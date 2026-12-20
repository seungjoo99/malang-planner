import { useCallback, useEffect, useRef, useState } from 'react';
import { useStore } from './data/store';
import { ArtView } from './scene/Art';
import { usePhase } from './scene/Pixel';
import { Icon } from './components/ui';
import { Onboarding } from './screens/Onboarding';
import { HomeScreen } from './screens/Home';
import { TodayScreen } from './screens/Today';
import { CalendarScreen } from './screens/Calendar';
import { ClosetScreen } from './screens/Closet';
import { KitchenScreen } from './screens/Kitchen';
import { SettingsSheet } from './screens/Settings';
import type { TKey } from './i18n';

function useViewport() {
  const [vp, setVp] = useState({ w: window.innerWidth, h: window.innerHeight });
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return vp;
}

function Background() {
  const { w, h } = useViewport();
  const phase = usePhase();
  useEffect(() => { document.documentElement.dataset.phase = phase; }, [phase]);
  return (
    <div className="bg" aria-hidden="true">
      <ArtView name="Sky" props={{ w, h }} />
    </div>
  );
}

/**
 * Screens sit on a cross: My Shop in the middle, Today's Orders to the right, Calendar to the left,
 * the Kitchen (focus timer, weekly records) below and Upstairs (shop, closet, collection) above. One screen fills the window at a time on every device.
 */
type Pos = { x: -1 | 0 | 1; y: -1 | 0 | 1 };
const SCREENS: { id: string; pos: Pos; label: TKey; icon: 'home' | 'orders' | 'calendar' | 'closet' | 'records' }[] = [
  { id: 'home', pos: { x: 0, y: 0 }, label: 'tabHome', icon: 'home' },
  { id: 'today', pos: { x: 1, y: 0 }, label: 'tabToday', icon: 'orders' },
  { id: 'calendar', pos: { x: -1, y: 0 }, label: 'tabCalendar', icon: 'calendar' },
  { id: 'closet', pos: { x: 0, y: -1 }, label: 'tabUpstairs', icon: 'closet' },
  { id: 'kitchen', pos: { x: 0, y: 1 }, label: 'tabKitchen', icon: 'records' },
];
const at = (p: Pos) => SCREENS.find((s) => s.pos.x === p.x && s.pos.y === p.y);

/** From the middle you can go any way; from an arm you can only come back to the middle. */
function neighbour(cur: Pos, dx: number, dy: number): Pos | null {
  const next = { x: cur.x + dx, y: cur.y + dy } as Pos;
  if (Math.abs(next.x) > 1 || Math.abs(next.y) > 1) return null;
  if (next.x !== 0 && next.y !== 0) return null;
  return at(next) ? next : null;
}

const NO_SWIPE = 'input, textarea, select, .hscroll, .no-swipe, [role="slider"], .overlay';
/** A sheet or the baking show is open: screens stay put. */
const overlayOpen = () => !!document.querySelector('.overlay');

export function App() {
  const { state, t, auth } = useStore();
  const [pos, setPos] = useState<Pos>({ x: 0, y: 0 });
  const [drag, setDrag] = useState<{ dx: number; dy: number } | null>(null);
  const [settings, setSettings] = useState(false);
  const pageRefs = useRef<Record<string, HTMLElement | null>>({});
  const gesture = useRef<{ x: number; y: number; id: number; axis: 'x' | 'y' | null; skip: boolean; mouse: boolean } | null>(null);
  const suppressClick = useRef(false);
  const wheelAcc = useRef({ x: 0, y: 0, lock: 0 });

  const current = at(pos)!;

  const go = useCallback((p: Pos) => {
    setPos(p);
    setDrag(null);
  }, []);
  const goById = useCallback((id: string) => {
    const s = SCREENS.find((x) => x.id === id);
    if (s) go(s.pos);
  }, [go]);

  const pageAtEdge = (dir: 'top' | 'bottom') => {
    const el = pageRefs.current[current.id];
    if (!el) return true;
    if (dir === 'top') return el.scrollTop <= 2;
    return el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
  };

  // keyboard arrows on PC
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (settings || overlayOpen() || (e.target as HTMLElement)?.closest?.('input, textarea, select, [role="dialog"]')) return;
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!d) return;
      if (d[1] !== 0 && !pageAtEdge(d[1] < 0 ? 'top' : 'bottom')) return;
      const n = neighbour(pos, d[0], d[1]);
      if (n) {
        e.preventDefault();
        go(n);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // trackpad two-finger swipes and mouse wheel at the page edge
  const onWheel = (e: React.WheelEvent) => {
    if (settings || overlayOpen()) return;
    const now = Date.now();
    const w = wheelAcc.current;
    if (now < w.lock) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      if ((e.target as HTMLElement).closest('.hscroll')) return;
      w.x += e.deltaX;
      w.y = 0;
      if (Math.abs(w.x) > 90) {
        const n = neighbour(pos, Math.sign(w.x), 0);
        w.x = 0;
        if (n) { go(n); w.lock = now + 700; }
      }
    } else {
      const dir = Math.sign(e.deltaY);
      if (!pageAtEdge(dir < 0 ? 'top' : 'bottom')) { w.y = 0; return; }
      w.y += e.deltaY;
      w.x = 0;
      if (Math.abs(w.y) > 260) {
        const n = neighbour(pos, 0, dir);
        w.y = 0;
        if (n) { go(n); w.lock = now + 900; }
      }
    }
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const skip = !!(e.target as HTMLElement).closest(NO_SWIPE);
    gesture.current = { x: e.clientX, y: e.clientY, id: e.pointerId, axis: null, skip, mouse: e.pointerType === 'mouse' };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const g = gesture.current;
    if (!g || g.skip || g.id !== e.pointerId) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (!g.axis) {
      if (Math.hypot(dx, dy) < 12) return;
      g.axis = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y';
      if (g.axis === 'y') {
        // vertical moves only when the page is already scrolled to that edge
        const toward = dy > 0 ? 'top' : 'bottom';
        if (!pageAtEdge(toward) || !neighbour(pos, 0, dy > 0 ? -1 : 1)) { g.skip = true; return; }
      }
      if (g.mouse && g.axis === 'x' && !neighbour(pos, dx > 0 ? -1 : 1, 0)) { g.skip = true; return; }
    }
    if (g.axis === 'x') {
      const can = neighbour(pos, dx > 0 ? -1 : 1, 0);
      setDrag({ dx: can ? dx : dx / 4, dy: 0 });
    } else {
      const can = neighbour(pos, 0, dy > 0 ? -1 : 1);
      setDrag({ dx: 0, dy: can ? dy : dy / 4 });
    }
  };
  const endGesture = (e: React.PointerEvent) => {
    const g = gesture.current;
    gesture.current = null;
    if (!g || g.skip || !g.axis || g.id !== e.pointerId) { setDrag(null); return; }
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    const W = window.innerWidth;
    const H = window.innerHeight;
    let n: Pos | null = null;
    if (g.axis === 'x' && Math.abs(dx) > Math.min(80, W * 0.18)) n = neighbour(pos, dx > 0 ? -1 : 1, 0);
    if (g.axis === 'y' && Math.abs(dy) > Math.min(110, H * 0.16)) n = neighbour(pos, 0, dy > 0 ? -1 : 1);
    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) suppressClick.current = true;
    if (n) go(n);
    else setDrag(null);
  };

  if (auth.status === 'loading') {
    return (
      <div className="app" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Background />
        <span className="title" style={{ fontSize: 20 }}>{t('loading')}</span>
      </div>
    );
  }

  if (!state.profile || auth.status === 'signedOut') {
    return (
      <div className="app">
        <Background />
        <Onboarding />
      </div>
    );
  }

  const tx = `calc(${-pos.x * 100}vw + ${drag?.dx ?? 0}px)`;
  const ty = `calc(${-pos.y * 100}% + ${drag?.dy ?? 0}px)`;

  const arms: { dir: 'left' | 'right' | 'up' | 'down'; d: [number, number] }[] = [
    { dir: 'left', d: [-1, 0] }, { dir: 'right', d: [1, 0] }, { dir: 'up', d: [0, -1] }, { dir: 'down', d: [0, 1] },
  ];

  return (
    <div className="app">
      <Background />
      <main
        className="cross"
        onWheel={onWheel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endGesture}
        onPointerCancel={endGesture}
        onClickCapture={(e) => { if (suppressClick.current) { suppressClick.current = false; e.stopPropagation(); e.preventDefault(); } }}
      >
        <div className={`cross-track${drag ? ' dragging' : ''}`} style={{ transform: `translate(${tx}, ${ty})` }}>
          {SCREENS.map((s) => {
            const here = s.id === current.id;
            return (
              <section
                key={s.id}
                ref={(el) => { pageRefs.current[s.id] = el; }}
                className={`page page-${s.id}`}
                aria-label={t(s.label)}
                aria-hidden={!here}
                inert={!here}
                style={{ transform: `translate(${s.pos.x * 100}vw, ${s.pos.y * 100}%)` }}
              >
                {s.id === 'home' && <HomeScreen goTo={goById} />}
                {s.id === 'today' && <TodayScreen />}
                {s.id === 'calendar' && <CalendarScreen />}
                {s.id === 'closet' && <ClosetScreen />}
                {s.id === 'kitchen' && <KitchenScreen />}
              </section>
            );
          })}
        </div>
      </main>

      {/* edge hints: where each neighbouring screen is */}
      {arms.map(({ dir, d }) => {
        const n = neighbour(pos, d[0], d[1]);
        if (!n) return null;
        const s = at(n)!;
        return (
          <button key={dir} className={`edge edge-${dir}`} onClick={() => go(n)} aria-label={t('goto', { name: t(s.label) })}>
            <Icon name={dir === 'left' ? 'left' : dir === 'right' ? 'right' : dir === 'up' ? 'up' : 'down'} size={18} stroke={2.6} />
            <span>{t(s.label)}</span>
          </button>
        );
      })}

      {/* mini map */}
      <nav className="minimap" aria-label={t('swipeHint')}>
        {SCREENS.map((s) => (
          <button
            key={s.id}
            className={s.id === current.id ? 'on' : ''}
            style={{ gridColumn: s.pos.x + 2, gridRow: s.pos.y + 2 }}
            aria-label={t(s.label)}
            aria-current={s.id === current.id ? 'page' : undefined}
            title={t(s.label)}
            onClick={() => go(s.pos)}
          />
        ))}
      </nav>

      <button className="gear-fab" aria-label={t('settings')} title={t('settings')} onClick={() => setSettings(true)}><Icon name="gear" size={26} /></button>

      {settings && <SettingsSheet onClose={() => setSettings(false)} />}
    </div>
  );
}
