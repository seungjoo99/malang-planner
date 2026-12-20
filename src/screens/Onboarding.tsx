import { useState } from 'react';
import { OUTFITS, SPECIES } from '../data/catalog';
import { useStore } from '../data/store';
import type { Outfit, Species } from '../data/types';
import { ArtView, Character } from '../scene/Art';
import { useWidth } from '../components/ui';
import { emptyState } from '../data/defaults';

export function Onboarding() {
  const { state, update, t, season, auth, signIn, startGuest } = useStore();
  const needLogin = auth.status === 'signedOut';
  const [step, setStep] = useState(needLogin ? 0 : 1);
  const [name, setName] = useState('');
  const [shopName, setShopName] = useState('');
  const [shopTouched, setShopTouched] = useState(false);
  const [tab, setTab] = useState<'species' | 'outfit'>('species');
  const [species, setSpecies] = useState<Species>('cat');
  const [outfit, setOutfit] = useState<Outfit>('apron');
  const [sceneRef, sceneW] = useWidth<HTMLDivElement>();
  const lang = state.settings.lang;

  const nick = name.trim() || (lang === 'ko' ? '나' : 'Me');
  const shop = shopTouched ? shopName : name.trim() ? t('obShopDefault', { name: name.trim() }) : '';
  const stepIdx = Math.max(0, step - 1);
  const stepCount = 2;
  const effectiveStep = !needLogin && step === 0 ? 1 : step;

  const finish = () => {
    update((s) => ({
      ...(s.profile ? s : { ...emptyState(s.settings.lang), settings: s.settings }),
      profile: {
        name: nick, shopName: shop.trim() || t('obShopDefault', { name: nick }), species, outfit,
        stars: 0, coins: 0, streak: 0, lastClosedDate: null, createdAt: Date.now(),
      },
    }));
  };

  const setLang = (l: 'ko' | 'en') => update((s) => ({ ...s, settings: { ...s.settings, lang: l } }));
  const sceneSize = Math.min(sceneW || 340, 420);


  return (
    <div className="page" style={{ width: '100%', position: 'absolute', inset: 0 }}>
      <div className="page-inner onboard" style={{ minHeight: '100%', paddingBottom: 'calc(24px + var(--safe-b))' }}>
        <div className="col" style={{ gap: 6 }}>
          <div className="between">
            <span className="title" style={{ fontSize: 14, color: 'var(--red)' }}>{t('obWelcome')}</span>
            <div className="row" style={{ gap: 8 }}>
              <div className="seg" style={{ padding: 3 }}>
                <button aria-pressed={lang === 'ko'} onClick={() => setLang('ko')} style={{ minHeight: 28, fontSize: 13 }}>한국어</button>
                <button aria-pressed={lang === 'en'} onClick={() => setLang('en')} style={{ minHeight: 28, fontSize: 13 }}>EN</button>
              </div>
              {effectiveStep > 0 && <span className="title muted" style={{ fontSize: 14 }}>{stepIdx + 1} / {stepCount}</span>}
            </div>
          </div>
          <div className="bar" style={{ height: 8 }}><div style={{ width: `${effectiveStep === 0 ? 8 : ((stepIdx + 1) * 100) / stepCount}%`, background: 'var(--gold)' }} /></div>
          <h1 className="title" style={{ margin: '4px 0 0', fontSize: 28 }}>
            {effectiveStep === 0 ? t('obTitleLogin') : effectiveStep === 1 ? t('obTitleName') : t('obTitleChar', { name: nick })}
          </h1>
        </div>

        <div ref={sceneRef} style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          {effectiveStep < 2 && (
            <div className="bubble bubble-in" key={effectiveStep} style={{ alignSelf: 'stretch' }}>
              {effectiveStep === 0 ? t('obLoginBubble') : t('obNameBubble')}
            </div>
          )}
          {sceneW > 0 && (
            <ArtView
              name="Shop"
              lang={lang}
              props={{ species, outfit, mood: 'happy', season, progress: effectiveStep === 0 ? 5 : effectiveStep === 1 ? 2 : 4, size: effectiveStep === 2 ? Math.round(sceneSize * 0.8) : sceneSize, shopName: effectiveStep === 0 ? t('appName') : shop || t('appName') }}
              override={{ sign: t(`short_${season}`), seasonName: t(`season_${season}`) }}
            />
          )}
        </div>

        {effectiveStep === 0 && (
          <div className="card col" style={{ gap: 12, marginTop: 'auto', background: 'rgba(255,247,234,.97)' }}>
            <button className="btn btn-white" style={{ height: 54, border: '2px solid #E6D6C0', boxShadow: 'none' }} onClick={signIn} disabled={!auth.cloud}>
              <GoogleG /> {t('obGoogle')}
            </button>
            {!auth.cloud && <p className="muted" style={{ margin: 0, fontSize: 13, textAlign: 'center' }}>{t('obGoogleSoon')}</p>}
            {auth.error && <p style={{ margin: 0, fontSize: 13, color: '#B23A26', textAlign: 'center' }}>{auth.error}</p>}
            <button className="btn btn-gold" style={{ height: 54 }} onClick={() => { startGuest(); setStep(1); }}>{t('obLocal')}</button>
            <p className="muted" style={{ margin: 0, fontSize: 13, textAlign: 'center' }}>{t('obLocalNote')}</p>
          </div>
        )}

        {effectiveStep === 1 && (
          <div className="card col" style={{ gap: 14, marginTop: 'auto', background: 'rgba(255,247,234,.97)' }}>
            <label className="col" style={{ gap: 6 }}>
              <span className="label">{t('obNickname')}</span>
              <input className="input" value={name} maxLength={10} placeholder={t('obNickPh')} onChange={(e) => setName(e.target.value)} autoFocus style={{ borderColor: 'var(--gold)', background: '#fff' }} />
              <span className="muted" style={{ fontSize: 13 }}>{t('obNickHint')}</span>
            </label>
            <label className="col" style={{ gap: 6 }}>
              <span className="label">{t('obShopName')}</span>
              <input className="input" value={shop} maxLength={16} placeholder={t('obShopDefault', { name: lang === 'ko' ? '○○' : 'Your' }).replace("Your's", 'Your')} onChange={(e) => { setShopTouched(true); setShopName(e.target.value); }} style={{ background: '#fff' }} />
            </label>
            <div className="row">
              {needLogin && <button className="btn btn-white" onClick={() => setStep(0)}>{t('back')}</button>}
              <button className="btn btn-gold" style={{ flex: 1, height: 56, fontSize: 21 }} disabled={!name.trim()} onClick={() => setStep(2)}>{t('next')}</button>
            </div>
          </div>
        )}

        {effectiveStep === 2 && (
          <div className="card col" style={{ gap: 12, background: 'rgba(255,247,234,.97)' }}>
            <div className="seg" role="tablist">
              <button role="tab" aria-pressed={tab === 'species'} aria-selected={tab === 'species'} onClick={() => setTab('species')}>{t('obTabChar')}</button>
              <button role="tab" aria-pressed={tab === 'outfit'} aria-selected={tab === 'outfit'} onClick={() => setTab('outfit')}>{t('obTabOutfit')}</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
              {(tab === 'species' ? SPECIES : OUTFITS).map((o) => {
                const on = tab === 'species' ? o.id === species : o.id === outfit;
                return (
                  <button
                    key={o.id}
                    aria-pressed={on}
                    onClick={() => (tab === 'species' ? setSpecies(o.id as Species) : setOutfit(o.id as Outfit))}
                    style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, padding: '6px 2px 8px', borderRadius: 16, background: '#fff', border: `2.5px solid ${on ? 'var(--gold)' : 'transparent'}`, boxShadow: `0 3px 0 ${on ? 'var(--gold-d)' : 'var(--line)'}` }}
                  >
                    <Character species={tab === 'species' ? (o.id as Species) : species} outfit={tab === 'outfit' ? (o.id as Outfit) : outfit} size={52} />
                    <span className="title" style={{ fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>
                      {t(tab === 'species' ? (`sp_${o.id}` as never) : (`of_${o.id}` as never))}
                    </span>
                    {o.rec && <span style={{ position: 'absolute', top: 3, right: 3, fontSize: 10, padding: '1px 5px', borderRadius: 999, background: '#FDE7B8', color: '#7A4A12' }}>{t('rec')}</span>}
                  </button>
                );
              })}
            </div>
            <span className="muted" style={{ fontSize: 12 }}>{t('obRecNote')}</span>
            <div className="row" style={{ marginTop: 6 }}>
              <button className="btn btn-white" onClick={() => setStep(1)}>{t('back')}</button>
              <button className="btn btn-gold" style={{ flex: 1, height: 56, fontSize: 20 }} onClick={finish}>{t('obOpen', { name: nick })}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function GoogleG() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.7 17.8 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.2z" />
      <path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.2 0-11.5-4.2-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
    </svg>
  );
}
