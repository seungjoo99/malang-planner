import { DEX_STARS, OUTFITS, SPECIES } from '../data/catalog';
import { useStore } from '../data/store';
import type { Outfit, Profile, Species } from '../data/types';
import { Character } from '../scene/Art';
import { StarIcon } from '../components/ui';

export function ClosetScreen() {
  const { state, update, t } = useStore();
  const p = state.profile!;
  const setProfile = (patch: Partial<Profile>) => update((s) => ({ ...s, profile: { ...s.profile!, ...patch } }));
  const pick = (on: boolean) => ({
    position: 'relative' as const, display: 'flex', flexDirection: 'column' as const, alignItems: 'center', gap: 2, padding: '6px 2px 8px', borderRadius: 16,
    background: '#fff', border: `2.5px solid ${on ? 'var(--gold)' : 'transparent'}`, boxShadow: `0 3px 0 ${on ? 'var(--gold-d)' : 'var(--line)'}`,
  });
  return (
    <div className="page-inner">
      <div className="col" style={{ gap: 2, minHeight: 52 }}>
        <h1 className="title" style={{ margin: 0, fontSize: 26 }}>{t('closetTitle')}</h1>
        <span className="muted" style={{ fontSize: 14 }}>{t('closetHint')}</span>
      </div>
      <div className="card" style={{ display: 'flex', justifyContent: 'center', background: 'linear-gradient(180deg,#CFEBFB,#FFF4E6)', padding: '18px 0 8px' }}>
        <div className="ml-breath"><Character species={p.species} outfit={p.outfit} mood="happy" size={170} /></div>
      </div>
      <div className="card col" style={{ gap: 10 }}>
        <h3>{t('character')}</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
          {SPECIES.map((o) => (
            <button key={o.id} aria-pressed={p.species === o.id} onClick={() => setProfile({ species: o.id as Species })} style={pick(p.species === o.id)}>
              <Character species={o.id} outfit={p.outfit} size={52} />
              <span className="title" style={{ fontSize: 12 }}>{t(`sp_${o.id}` as never)}</span>
            </button>
          ))}
        </div>
        <h3>{t('outfit')}</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
          {OUTFITS.map((o) => (
            <button key={o.id} aria-pressed={p.outfit === o.id} onClick={() => setProfile({ outfit: o.id as Outfit })} style={pick(p.outfit === o.id)}>
              <Character species={p.species} outfit={o.id} size={52} />
              <span className="title" style={{ fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>{t(`of_${o.id}` as never)}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="card col" style={{ gap: 10 }}>
        <h3>{t('dex')}</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
          {DEX_STARS.map((n) => {
            const date = state.dex[String(n)];
            return (
              <div key={n} style={{ aspectRatio: '3 / 4', borderRadius: 14, background: date ? '#FDE7B8' : 'var(--line2)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, padding: 4, textAlign: 'center' }}>
                <span className="title" style={{ fontSize: 22, color: date ? '#8A5310' : '#B9A390' }}>{date ? <StarIcon size={22} /> : '???'}</span>
                <span style={{ fontSize: 11, color: 'var(--choco2)' }}>{date ? t('dexOpened', { date: date.slice(5).replace('-', '/') }) : t('dexLocked', { n })}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
