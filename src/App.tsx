import { useCallback, useEffect, useRef, useState } from 'react';
import { useStore } from './data/store';
import { ArtView } from './scene/Art';
import { Icon } from './components/ui';
import { Onboarding } from './screens/Onboarding';
import { HomeScreen } from './screens/Home';
import { TodayScreen } from './screens/Today';
import { CalendarScreen } from './screens/Calendar';
import { SettingsSheet } from './screens/Settings';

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
  return (
    <div className="bg" aria-hidden="true">
      <ArtView name="Sky" props={{ w, h }} />
    </div>
  );
}

const TABS = ['home', 'orders', 'calendar'] as const;

export function App() {
  const { state, t, auth } = useStore();
  const pager = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const [settings, setSettings] = useState(false);
  const { w } = useViewport();
  const wide = w >= 1024;

  const goTo = useCallback((i: number) => {
    const el = pager.current;
    if (!el) return;
    if (wide) {
      (el.children[i] as HTMLElement | undefined)?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
      return;
    }
    el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
  }, [wide]);

  const onScroll = () => {
    const el = pager.current;
    if (!el || wide) return;
    const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
    if (i !== page) setPage(i);
  };

  // keep the current page in place when the window resizes or rotates
  useEffect(() => {
    const el = pager.current;
    if (el && !wide) el.scrollLeft = page * el.clientWidth;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w, wide]);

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

  const labels = [t('tabHome'), t('tabToday'), t('tabCalendar')];

  return (
    <div className="app">
      <Background />
      <main className="pager" ref={pager} onScroll={onScroll}>
        <section className="page" aria-label={labels[0]}><HomeScreen goTo={goTo} /></section>
        <section className="page" aria-label={labels[1]}><TodayScreen /></section>
        <section className="page" aria-label={labels[2]}><CalendarScreen /></section>
      </main>

      <nav className="nav" aria-label="screens">
        <div className="dots" aria-hidden="true">{TABS.map((_, i) => <span key={i} className={i === page ? 'on' : ''} />)}</div>
        {TABS.map((tab, i) => (
          <button key={tab} aria-current={i === page ? 'page' : undefined} onClick={() => goTo(i)}>
            <Icon name={tab} />{labels[i]}
          </button>
        ))}
        <button aria-label={t('settings')} onClick={() => setSettings(true)}><Icon name="gear" />{t('settings')}</button>
      </nav>
      <button className="gear-fab" aria-label={t('settings')} title={t('settings')} onClick={() => setSettings(true)}><Icon name="gear" size={28} /></button>

      {settings && <SettingsSheet onClose={() => setSettings(false)} />}
    </div>
  );
}
