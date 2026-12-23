import { useState } from 'react';
import { DEX_STARS, OUTFITS, SEASONS, SHOP, type ShopItem } from '../data/catalog';
import { SPECIES } from '../data/catalog';
import { buy, canBuy, toggleDeco } from '../logic/planner';
import { useStore } from '../data/store';
import type { Outfit, Profile, Species } from '../data/types';
import { Character } from '../scene/Art';
import type { DecoId } from '../scene/decoArt';
import { PixelDeco } from '../scene/Pixel';
import { CoinIcon, StarIcon, useFx } from '../components/ui';

export function ClosetScreen() {
  const { state, update, t, season } = useStore();
  const fx = useFx();
  const p = state.profile!;
  const [tab, setTab] = useState<'shop' | 'closet' | 'dex'>('shop');
  const lang = state.settings.lang;
  const name = (x: ShopItem) => (lang === 'ko' ? x.ko : x.en);
  const shopCard = (x: ShopItem) => {
    const st = canBuy(state, x.id, season);
    const owned = st === 'owned';
    const on = p.deco?.includes(x.id);
    return (
      <div key={x.id} className="col" style={{ alignItems: 'center', gap: 4, padding: '10px 4px', borderRadius: 16, background: '#fff', boxShadow: `0 3px 0 ${on ? 'var(--gold-d)' : 'var(--line)'}`, border: `2.5px solid ${on ? 'var(--gold)' : 'transparent'}`, opacity: st === 'season' ? 0.55 : 1 }}>
        {x.kind === 'deco'
          ? <span style={{ height: 72, display: 'flex', alignItems: 'center' }}><PixelDeco id={x.id as DecoId} size={68} /></span>
          : <span style={{ fontSize: 34, lineHeight: '44px' }} aria-hidden="true">{x.icon}</span>}
        <span className="title" style={{ fontSize: 14, textAlign: 'center' }}>{name(x)}</span>
        {owned ? (
          x.kind === 'deco'
            ? <button className="btn btn-outline" style={{ height: 32, fontSize: 13, padding: '0 10px' }} aria-pressed={on} onClick={() => update((s) => toggleDeco(s, x.id))}>{on ? t('shopOnShow') : t('shopShow')}</button>
            : <span className="muted" style={{ fontSize: 13 }}>{t('shopOwned')}</span>
        ) : st === 'season' ? (
          <span className="muted" style={{ fontSize: 13, textAlign: 'center' }}>{t('shopSeasonOnly', { season: t(`season_${x.season!}` as never) })}</span>
        ) : (
          <button className="btn btn-gold" style={{ height: 32, fontSize: 14, padding: '0 10px', opacity: st === 'coins' ? 0.5 : 1 }}
            onClick={() => { if (st === 'coins') return fx.toast(t('shopNeedCoins', { n: x.price - p.coins })); update((s) => buy(s, x.id, season)); fx.toast(t('shopBought', { name: name(x) })); }}>
            <CoinIcon size={14} /> {x.price}
          </button>
        )}
      </div>
    );
  };
  const setProfile = (patch: Partial<Profile>) => update((s) => ({ ...s, profile: { ...s.profile!, ...patch } }));
  const pick = (on: boolean) => ({
    position: 'relative' as const, display: 'flex', flexDirection: 'column' as const, alignItems: 'center', gap: 2, padding: '6px 2px 8px', borderRadius: 16,
    background: '#fff', border: `2.5px solid ${on ? 'var(--gold)' : 'transparent'}`, boxShadow: `0 3px 0 ${on ? 'var(--gold-d)' : 'var(--line)'}`,
  });
  return (
    <div className="page-inner">
      <div className="between" style={{ minHeight: 52 }}>
        <h1 className="title" style={{ margin: 0, fontSize: 26 }}>{t('tabCloset')}</h1>
        <span className="pill hud"><CoinIcon size={18} /> {p.coins.toLocaleString()}</span>
      </div>
      <div className="seg">
        {(['shop', 'closet', 'dex'] as const).map((k) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>{t(`up_${k}` as never)}</button>)}
      </div>
      {tab === 'shop' && (
        <>
          <div className="card col" style={{ gap: 10 }}>
            <h3>{t('shopMenus')}</h3>
            <span className="muted" style={{ fontSize: 13, marginTop: -6 }}>{t('shopMenusHint')}</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
              {SEASONS.map((se) => SHOP.find((x) => x.kind === 'menu' && x.season === se)!).sort((a, b) => Number(b.season === season) - Number(a.season === season)).map(shopCard)}
            </div>
          </div>
          <div className="card col" style={{ gap: 10 }}>
            <h3>{t('shopDeco')}</h3>
            <span className="muted" style={{ fontSize: 13, marginTop: -6 }}>{t('shopDecoHint')}</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))', gap: 8 }}>
              {SHOP.filter((x) => x.kind === 'deco').map(shopCard)}
            </div>
          </div>
        </>
      )}
      {tab === 'closet' && <>
      <span className="muted" style={{ fontSize: 14 }}>{t('closetHint')}</span>
      <div className="card" style={{ display: 'flex', justifyContent: 'center', background: 'linear-gradient(180deg,#CFEBFB,#FFF4E6)', padding: '18px 0 8px' }}>
        <div className="ml-breath"><Character species={p.species} outfit={p.outfit} mood="happy" size={170} /></div>
      </div>
      <div className="card col" style={{ gap: 10 }}>
        <h3>{t('character')}</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
          {SPECIES.map((o) => (
            <button key={o.id} aria-pressed={p.species === o.id} onClick={() => setProfile({ species: o.id as Species })} style={pick(p.species === o.id)}>
              <Character species={o.id} outfit={p.outfit} size={52} />
              <span className="title" style={{ fontSize: 13 }}>{t(`sp_${o.id}` as never)}</span>
            </button>
          ))}
        </div>
        <h3>{t('outfit')}</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
          {OUTFITS.map((o) => (
            <button key={o.id} aria-pressed={p.outfit === o.id} onClick={() => setProfile({ outfit: o.id as Outfit })} style={pick(p.outfit === o.id)}>
              <Character species={p.species} outfit={o.id} size={52} />
              <span className="title" style={{ fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>{t(`of_${o.id}` as never)}</span>
            </button>
          ))}
        </div>
      </div>
      </>}
      {tab === 'dex' && <div className="card col" style={{ gap: 10 }}>
        <h3>{t('dex')}</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
          {DEX_STARS.map((n) => {
            const date = state.dex[String(n)];
            return (
              <div key={n} style={{ aspectRatio: '3 / 4', borderRadius: 14, background: date ? '#FDE7B8' : 'var(--line2)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, padding: 4, textAlign: 'center' }}>
                <span className="title" style={{ fontSize: 22, color: date ? '#8A5310' : '#B9A390' }}>{date ? <StarIcon size={22} /> : '???'}</span>
                <span style={{ fontSize: 12, color: 'var(--choco2)' }}>{date ? t('dexOpened', { date: date.slice(5).replace('-', '/') }) : t('dexLocked', { n })}</span>
              </div>
            );
          })}
        </div>
      </div>}
    </div>
  );
}
