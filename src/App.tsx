import { useCallback, useEffect, useRef, useState } from 'react';
import { useStore } from './data/store';
import { ArtView } from './scene/Art';
import { usePhase } from './scene/Pixel';
import { Icon } from './components/ui';
import { TabBar, type TabId } from './components/TabBar';
import { Onboarding } from './screens/Onboarding';
import { HomeScreen } from './screens/Home';
import { TodayScreen } from './screens/Today';
import { CalendarScreen } from './screens/Calendar';
import { ClosetScreen } from './screens/Closet';
import { KitchenScreen } from './screens/Kitchen';
import { RecordsScreen } from './screens/Records';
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
 * Screens sit on a cross: Calendar, My Shop, Today's Orders and Records in a row, with the Kitchen
 * (focus timer, mini-game) below My Shop and Upstairs (shop, closet, collection) above it. One screen
 * fills the window at a time. The bottom tabs reach any of them; swipes, arrow keys and the wheel go to a neighbour.
 */
type Pos = { x: number; y: number };
const SCREENS: { id: TabId; pos: Pos; label: TKey; short: TKey }[] = [
  { id: 'calendar', pos: { x: -1, y: 0 }, label: 'tabCalendar', short: 'tabCalendar' },
  { id: 'home', pos: { x: 0, y: 0 }, label: 'tabHome', short: 'tsHome' },
  { id: 'today', pos: { x: 1, y: 0 }, label: 'tabToday', short: 'tsToday' },
  { id: 'log', pos: { x: 2, y: 0 }, label: 'logTitle', short: 'tsLog' },
  { id: 'kitchen', pos: { x: 0, y: 1 }, label: 'tabKitchen', short: 'tsKitchen' },
  { id: 'closet', pos: { x: 0, y: -1 }, label: 'tabUpstairs', short: 'tsCloset' },
];
const at = (p: Pos) => SCREENS.find((s) => s.pos.x === p.x && s.pos.y === p.y);

/** The screen next to this one in a direction, if there is one. */
function neighbour(cur: Pos, dx: number, dy: number): Pos | null {
  return at({ x: cur.x + dx, y: cur.y + dy })?.pos ?? null;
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

  /** Tapping the tab you are already on scrolls back to the top. */
  const onTab = (id: string) => {
    if (id === current.id) pageRefs.current[id]?.scrollTo({ top: 0, behavior: 'smooth' });
    else goById(id);
  };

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

  return (
    <div className="app" data-screen={current.id}>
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
                {s.id === 'log' && <RecordsScreen />}
                {s.id === 'calendar' && <CalendarScreen />}
                {s.id === 'closet' && <ClosetScreen />}
                {s.id === 'kitchen' && <KitchenScreen />}
              </section>
            );
          })}
        </div>
      </main>

      <TabBar tabs={SCREENS} current={current.id} onGo={onTab} />

      <button className="gear-fab" aria-label={t('settings')} title={t('settings')} onClick={() => setSettings(true)}><Icon name="gear" size={26} /></button>

      {settings && <SettingsSheet onClose={() => setSettings(false)} />}
    </div>
  );
}
