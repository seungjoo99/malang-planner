import { useRef, useState } from 'react';
import { DEX_STARS, OUTFITS, SEASONS, SPECIES } from '../data/catalog';
import { useStore } from '../data/store';
import type { Lang, Profile } from '../data/types';
import { normalize } from '../data/defaults';
import { Character } from '../scene/Art';
import { levelOf } from '../logic/rewards';
import { Sheet, StarIcon, useFx } from '../components/ui';

export function SettingsSheet({ onClose }: { onClose: () => void }) {
  const { state, update, replace, t, season, auth, signIn, signOut, resetAll } = useStore();
  const fx = useFx();
  const p = state.profile!;
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const setProfile = (patch: Partial<Profile>) => update((s) => ({ ...s, profile: { ...s.profile!, ...patch } }));
  const setSettings = (patch: Partial<typeof state.settings>) => update((s) => ({ ...s, settings: { ...s.settings, ...patch } }));

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `malang-planner-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const importJson = async (f: File) => {
    try {
      const data = normalize(JSON.parse(await f.text()));
      if (!data.profile) throw new Error('no profile');
      replace(data);
      fx.toast(t('importDone'));
    } catch {
      fx.toast(t('importFail'));
    }
  };

  const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <div className="between" style={{ minHeight: 54, borderBottom: '1.5px solid var(--line2)', flexWrap: 'wrap', padding: '6px 0' }}>
      <span style={{ fontSize: 16 }}>{label}</span>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>{children}</div>
    </div>
  );

  return (
    <Sheet title={t('settings')} onClose={onClose}>
      <div className="card row" style={{ gap: 14, alignItems: 'flex-start' }}>
        <div style={{ width: 92, height: 100, borderRadius: 22, background: '#CFEBFB', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', overflow: 'hidden', flex: 'none' }}>
          <Character species={p.species} outfit={p.outfit} mood="happy" size={82} />
        </div>
        <div className="col" style={{ flex: 1, minWidth: 0 }}>
          <label className="col" style={{ gap: 4 }}>
            <span className="label">{t('obNickname')}</span>
            <input className="input" style={{ height: 44 }} value={p.name} maxLength={10} onChange={(e) => setProfile({ name: e.target.value })} onBlur={(e) => !e.target.value.trim() && setProfile({ name: state.settings.lang === 'ko' ? '나' : 'Me' })} />
          </label>
          <label className="col" style={{ gap: 4 }}>
            <span className="label">{t('obShopName')}</span>
            <input className="input" style={{ height: 44 }} value={p.shopName} maxLength={16} onChange={(e) => setProfile({ shopName: e.target.value })} />
          </label>
          <span className="muted" style={{ fontSize: 13 }}>Lv.{levelOf(p.stars).level} · {auth.user ? t('signedInAs', { email: auth.user.email ?? '' }) : t('localOnly')}</span>
        </div>
      </div>

      <div className="card col" style={{ gap: 10 }}>
        <h3>{t('character')}</h3>
        <div className="hscroll">
          {SPECIES.map((s) => (
            <button key={s.id} aria-label={t(`sp_${s.id}` as never)} aria-pressed={p.species === s.id} onClick={() => setProfile({ species: s.id })}
              style={{ flex: 'none', width: 56, height: 62, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 14, background: 'var(--cream)', border: `2.5px solid ${p.species === s.id ? 'var(--gold)' : 'transparent'}` }}>
              <Character species={s.id} outfit={p.outfit} size={44} />
            </button>
          ))}
        </div>
        <h3>{t('outfit')}</h3>
        <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
          {OUTFITS.map((o) => (
            <button key={o.id} aria-pressed={p.outfit === o.id} onClick={() => setProfile({ outfit: o.id })}
              style={{ minHeight: 38, padding: '0 12px', borderRadius: 999, fontFamily: 'var(--title)', fontSize: 14, background: p.outfit === o.id ? '#FDE7B8' : 'var(--cream)', border: `2px solid ${p.outfit === o.id ? 'var(--gold)' : 'var(--line2)'}` }}>
              {t(`of_${o.id}` as never)}
            </button>
          ))}
        </div>
      </div>

      <div className="card col" style={{ gap: 0, padding: '4px 16px' }}>
        <Row label={t('language')}>
          <div className="seg">
            {(['ko', 'en'] as Lang[]).map((l) => (
              <button key={l} aria-pressed={state.settings.lang === l} onClick={() => setSettings({ lang: l })}>{l === 'ko' ? '한국어' : 'English'}</button>
            ))}
          </div>
        </Row>
        <Row label={t('seasonAuto')}>
          <div className="seg">
            <button aria-pressed={state.settings.seasonAuto} onClick={() => setSettings({ seasonAuto: true })}>{t('on')}</button>
            <button aria-pressed={!state.settings.seasonAuto} onClick={() => setSettings({ seasonAuto: false, season })}>{t('off')}</button>
          </div>
        </Row>
        {!state.settings.seasonAuto ? (
          <Row label={t('seasonPick')}>
            <div className="seg">
              {SEASONS.map((s) => (
                <button key={s} aria-pressed={state.settings.season === s} onClick={() => setSettings({ season: s })}>{t(`season_${s}` as never)}</button>
              ))}
            </div>
          </Row>
        ) : (
          <div className="muted" style={{ fontSize: 13, padding: '6px 0 8px', borderBottom: '1.5px solid var(--line2)' }}>{t('seasonNow', { season: t(`season_${season}` as never), dessert: t(`dessert_${season}` as never) })}</div>
        )}
        <Row label={t('motion')}>
          <div className="seg">
            <button aria-pressed={state.settings.motion} onClick={() => setSettings({ motion: true })}>{t('on')}</button>
            <button aria-pressed={!state.settings.motion} onClick={() => setSettings({ motion: false })}>{t('off')}</button>
          </div>
        </Row>
        <Row label={t('account')}>
          {auth.user ? (
            <button className="btn btn-outline" onClick={signOut}>{t('signOut')}</button>
          ) : auth.cloud ? (
            <button className="btn btn-outline" onClick={signIn}>{t('signIn')}</button>
          ) : (
            <span className="muted" style={{ fontSize: 13, maxWidth: 220, textAlign: 'right' }}>{t('syncNotReady')}</span>
          )}
        </Row>
        {auth.error && <span style={{ color: '#B23A26', fontSize: 13, padding: '6px 0' }}>{auth.error}</span>}
        <Row label={t('backup')}>
          <button className="btn btn-outline" onClick={exportJson}>{t('exportJson')}</button>
          <button className="btn btn-outline" onClick={() => fileRef.current?.click()}>{t('importJson')}</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) importJson(f); e.target.value = ''; }} />
        </Row>
      </div>

      <div className="card col" style={{ gap: 10 }}>
        <h3>{t('dex')}</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
          {DEX_STARS.map((n) => {
            const date = state.dex[String(n)];
            return (
              <div key={n} style={{ aspectRatio: '3 / 4', borderRadius: 14, background: date ? '#FDE7B8' : 'var(--line2)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, padding: 4, textAlign: 'center' }}>
                <span className="title" style={{ fontSize: date ? 20 : 22, color: date ? '#8A5310' : '#B9A390' }}>{date ? <StarIcon size={22} /> : '???'}</span>
                <span style={{ fontSize: 11, color: 'var(--choco2)' }}>{date ? t('dexOpened', { date: date.slice(5).replace('-', '/') }) : t('dexLocked', { n })}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="col" style={{ alignItems: 'center' }}>
        {confirmReset ? (
          <div className="card col" style={{ alignItems: 'center', textAlign: 'center' }}>
            <span>{t('resetConfirm')}</span>
            <div className="row">
              <button className="btn btn-white" onClick={() => setConfirmReset(false)}>{t('cancel')}</button>
              <button className="btn btn-red" onClick={() => { resetAll(); onClose(); }}>{t('reset')}</button>
            </div>
          </div>
        ) : (
          <button className="btn-link" style={{ color: '#B23A26' }} onClick={() => setConfirmReset(true)}>{t('reset')}</button>
        )}
        <span className="muted" style={{ fontSize: 12 }}>{t('version')} {__APP_VERSION__}</span>
      </div>
    </Sheet>
  );
}
