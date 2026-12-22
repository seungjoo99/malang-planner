import { useCallback, useEffect, useRef, useState } from 'react';
import { useStore } from './data/store';
import { ArtView } from './scene/Art';
import { usePhase } from './scene/Pixel';
import { Icon } from './components/ui';
import { TabBar, type TabId } from './components/TabBar';
import { Onboarding } from './screens/Onboarding';
import { HomeScreen } from './screens/Home';
import { TodayScreen, type TodayView } from './screens/Today';
import { CalendarScreen } from './screens/Calendar';
import { ClosetScreen } from './screens/Closet';
import { GameScreen } from './screens/CakeGame';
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
 * One screen fills the window at a time. Only the bottom tabs (and links inside a screen) change it:
 * scrolling or dragging never does. Each tab's name is also the title at the top of its screen.
 */
const SCREENS: { id: TabId; label: TKey }[] = [
  { id: 'home', label: 'tabHome' },
  { id: 'today', label: 'tabToday' },
  { id: 'calendar', label: 'tabCalendar' },
  { id: 'log', label: 'tabLog' },
  { id: 'game', label: 'tabGame' },
  { id: 'closet', label: 'tabCloset' },
];

export function App() {
  const { state, t, auth } = useStore();
  const [current, setCurrent] = useState<TabId>('home');
  const [todayView, setTodayView] = useState<TodayView>('list');
  const [jump, setJump] = useState<{ day: string } | null>(null);
  const [settings, setSettings] = useState(false);
  const pageRefs = useRef<Record<string, HTMLElement | null>>({});

  /** Every screen opens at its top; tapping the tab you are already on scrolls back up. */
  const onTab = useCallback((id: TabId) => {
    pageRefs.current[id]?.scrollTo({ top: 0, behavior: id === current ? 'smooth' : 'auto' });
    setCurrent(id);
  }, [current]);
  const goTo = useCallback((id: 'today' | 'focus' | 'calendar') => {
    if (id !== 'calendar') setTodayView(id === 'focus' ? 'focus' : 'list');
    onTab(id === 'focus' ? 'today' : id);
  }, [onTab]);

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

  return (
    <div className="app" data-screen={current}>
      <Background />
      <main className="screens">
        {SCREENS.map((s) => {
          const here = s.id === current;
          return (
            <section key={s.id} ref={(el) => { pageRefs.current[s.id] = el; }} className={`page page-${s.id}`} aria-label={t(s.label)} aria-hidden={!here} inert={!here}>
              {s.id === 'home' && <HomeScreen goTo={goTo} onSettings={() => setSettings(true)} />}
              {s.id === 'today' && <TodayScreen view={todayView} setView={setTodayView} />}
              {s.id === 'calendar' && <CalendarScreen jump={jump} />}
              {s.id === 'log' && <RecordsScreen onNextWeek={(day) => { setJump({ day }); onTab('calendar'); }} />}
              {s.id === 'game' && <GameScreen />}
              {s.id === 'closet' && <ClosetScreen />}
            </section>
          );
        })}
      </main>

      <TabBar tabs={SCREENS} current={current} onGo={onTab} />

      <button className="gear-fab" aria-label={t('settings')} title={t('settings')} onClick={() => setSettings(true)}><Icon name="gear" size={26} /></button>

      {settings && <SettingsSheet onClose={() => setSettings(false)} />}
    </div>
  );
}
