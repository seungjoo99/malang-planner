/** Bottom tabs: one tap to any screen. Icons are small pixel drawings, one character per pixel. */
import { useStore } from '../data/store';
import type { TKey } from '../i18n';

const COL: Record<string, string> = { k: '#4a2f2a', r: '#e8604c', w: '#fffdf8', y: '#ffd24a', b: '#6db9ec', c: '#e9cdb9', g: '#5dbb9b', p: '#8f78d6', s: '#9faeb8' };
const ART = {
  calendar: ['..k......k..', '.kkkkkkkkkk.', 'krrrrrrrrrrk', 'krrrrrrrrrrk', 'kkkkkkkkkkkk', 'kwwwwwwwwwwk', 'kwcwcwcwcwwk', 'kwwwwwwwwwwk', 'kwcwcwrwcwwk', 'kwwwwwwwwwwk', 'kkkkkkkkkkkk'],
  home: ['.kkkkkkkkkk.', 'krrwwrrwwrrk', 'krrwwrrwwrrk', 'krrwwrrwwrrk', 'kkkkkkkkkkkk', '.kyyyyyyyyk.', '.kybbykkkyk.', '.kybbykrkyk.', '.kyyyykrkyk.', '.kyyyykrkyk.', '.kkkkkkkkkk.'],
  today: ['.kkkkkkkkkk.', '.kwwwwwwwwk.', '.kwrrrrrwwk.', '.kwwwwwwwwk.', '.kwccccwgwk.', '.kwwwwwwwwk.', '.kwccccwgwk.', '.kwwwwwwwwk.', '.kwccccwcwk.', '.kwwwwwwwwk.', '.kwkkwwkkwk.', '.kk..kk..kk.'],
  log: ['.....kk.....', '....kbbk....', '....kbbk....', '...kbbbbk...', '..kbbbbbbk..', '..kbwbbbbk..', '.kbwbbbbbbk.', '.kbwbbbbbbk.', '.kbbbbbbbbk.', '..kbbbbbbk..', '...kkkkkk...'],
  kitchen: ['...kkkkkk...', '.kkwwwwwwkk.', 'kwwwwwwwwwwk', 'kwwwwwwwwwwk', 'kwwwwwwwwwwk', '.kwwcwwcwwk.', '..kwcwwcwk..', '..kwcwwcwk..', '..kkkkkkkk..', '..krrrrrrk..', '..kkkkkkkk..'],
  closet: ['....kkkk....', '...k....k...', '...k....k...', '.kkkkkkkkkk.', '.kppppppppk.', '.kppppppppk.', '.kppyppyppk.', '.kpppyypppk.', '.kppppppppk.', '.kppppppppk.', '.kkkkkkkkkk.'],
};
export type TabId = keyof typeof ART;

function TabIcon({ id }: { id: TabId }) {
  return (
    <svg width="26" height="26" viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true">
      {ART[id].flatMap((row, y) => [...row].map((ch, x) => (ch === '.' ? null : <rect key={`${x},${y}`} x={x} y={y} width="1" height="1" fill={COL[ch]} />)))}
    </svg>
  );
}

export function TabBar({ tabs, current, onGo }: { tabs: { id: TabId; short: TKey; label: TKey }[]; current: string; onGo: (id: string) => void }) {
  const { t } = useStore();
  return (
    <nav className="tabbar" aria-label={t('tabsLabel')}>
      {tabs.map((x) => (
        <button key={x.id} className={x.id === current ? 'on' : ''} aria-current={x.id === current ? 'page' : undefined} aria-label={t(x.label)} onClick={() => onGo(x.id)}>
          <TabIcon id={x.id} />
          <span>{t(x.short)}</span>
        </button>
      ))}
    </nav>
  );
}
