import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { makeT, type T } from '../i18n';
import { logicalDay, seasonOf } from '../logic/dates';
import { cloudEnabled, saveState, signInWithGoogle, signOutCloud, subscribeState, watchUser, type CloudUser } from './cloud';
import { emptyState, normalize } from './defaults';
import { ensureDay } from '../logic/planner';
import type { AppState, Season } from './types';

const GUEST_KEY = 'malang:guest';
const MODE_KEY = 'malang:mode'; // 'guest' once the person chose to start without signing in
const userKey = (uid: string) => `malang:user:${uid}`;

type AuthStatus = 'loading' | 'signedOut' | 'guest' | 'user';

interface Store {
  state: AppState;
  update: (f: (s: AppState) => AppState) => void;
  replace: (s: AppState) => void;
  t: T;
  today: string;
  season: Season;
  auth: { status: AuthStatus; user: CloudUser | null; cloud: boolean; error: string | null };
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  startGuest: () => void;
  resetAll: () => void;
}

const Ctx = createContext<Store | null>(null);

function readLocal(key: string): AppState | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? normalize(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function writeLocal(key: string, s: AppState) {
  try {
    localStorage.setItem(key, JSON.stringify(s));
  } catch {
    /* storage full or blocked: keep going in memory */
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => readLocal(GUEST_KEY) ?? emptyState());
  const [status, setStatus] = useState<AuthStatus>(() => {
    if (!cloudEnabled) return localStorage.getItem(MODE_KEY) === 'guest' || readLocal(GUEST_KEY)?.profile ? 'guest' : 'signedOut';
    return 'loading';
  });
  const [user, setUser] = useState<CloudUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [today, setToday] = useState(logicalDay());

  const storageKey = user ? userKey(user.uid) : GUEST_KEY;
  const lastRemote = useRef<string>('');
  const saveTimer = useRef<number | undefined>(undefined);

  // keep "today" fresh (crosses 4 AM, or the tab is reopened the next day)
  useEffect(() => {
    const tick = () => setToday(logicalDay());
    const id = window.setInterval(tick, 60_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);

  // auth
  useEffect(() => {
    if (!cloudEnabled) return;
    let unsub: (() => void) | undefined;
    watchUser((u) => {
      setUser(u);
      if (u) {
        setStatus('user');
        const cached = readLocal(userKey(u.uid));
        if (cached) setState(cached);
      } else {
        setStatus(localStorage.getItem(MODE_KEY) === 'guest' ? 'guest' : 'signedOut');
        setState(readLocal(GUEST_KEY) ?? emptyState());
      }
    })
      .then((f) => (unsub = f))
      .catch(() => setStatus(localStorage.getItem(MODE_KEY) === 'guest' ? 'guest' : 'signedOut'));
    return () => unsub?.();
  }, []);

  // live sync with the signed-in account
  useEffect(() => {
    if (!user) return;
    let unsub: (() => void) | undefined;
    let first = true;
    subscribeState(user.uid, (remote, exists) => {
      if (!exists) {
        // First sign-in on this account: carry over whatever was set up on this device.
        if (first) {
          const guest = readLocal(GUEST_KEY);
          const seed = readLocal(userKey(user.uid)) ?? (guest?.profile ? guest : null);
          if (seed) {
            setState(seed);
            saveState(user.uid, seed).catch(() => undefined);
          }
        }
        first = false;
        return;
      }
      first = false;
      if (!remote) return;
      const s = normalize(remote);
      const json = JSON.stringify(s);
      lastRemote.current = json;
      setState((cur) => (s.updatedAt >= cur.updatedAt ? s : cur));
    })
      .then((f) => (unsub = f))
      .catch((e) => setError(String(e?.message ?? e)));
    return () => unsub?.();
  }, [user]);

  // persist
  useEffect(() => {
    if (status === 'loading') return;
    writeLocal(storageKey, state);
    if (!user) return;
    const json = JSON.stringify(state);
    if (json === lastRemote.current) return;
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      lastRemote.current = json;
      saveState(user.uid, state).catch((e) => setError(String(e?.message ?? e)));
    }, 600);
  }, [state, storageKey, user, status]);

  const update = useCallback((f: (s: AppState) => AppState) => {
    setState((s) => ({ ...f(s), updatedAt: Date.now() }));
  }, []);

  // today's copies of repeating to-dos (and again after a day off is switched back on)
  const offToday = !!state.dayLogs[today]?.off;
  const hasProfile = !!state.profile;
  const itemCount = state.items.length;
  useEffect(() => {
    if (!hasProfile) return;
    setState((s) => {
      const n = ensureDay(s, today);
      return n === s ? s : { ...n, updatedAt: Date.now() };
    });
  }, [today, offToday, hasProfile, itemCount]);

  const replace = useCallback((s: AppState) => setState({ ...normalize(s), updatedAt: Date.now() }), []);

  const signIn = useCallback(async () => {
    setError(null);
    try {
      await signInWithGoogle();
    } catch (e: unknown) {
      const code = (e as { code?: string }).code ?? String(e);
      if (code !== 'auth/popup-closed-by-user') setError(code);
    }
  }, []);

  const signOut = useCallback(async () => {
    await signOutCloud();
  }, []);

  const startGuest = useCallback(() => {
    localStorage.setItem(MODE_KEY, 'guest');
    setStatus('guest');
  }, []);

  const resetAll = useCallback(() => {
    const fresh = { ...emptyState(state.settings.lang), updatedAt: Date.now() };
    setState(fresh);
  }, [state.settings.lang]);

  const t = useMemo(() => makeT(state.settings.lang), [state.settings.lang]);
  const season: Season = state.settings.seasonAuto ? seasonOf() : state.settings.season;

  useEffect(() => {
    document.documentElement.lang = state.settings.lang;
    document.documentElement.dataset.lang = state.settings.lang;
    document.documentElement.dataset.motion = state.settings.motion ? 'on' : 'off';
  }, [state.settings.lang, state.settings.motion]);

  const value: Store = {
    state, update, replace, t, today, season,
    auth: { status, user, cloud: cloudEnabled, error },
    signIn, signOut, startGuest, resetAll,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider missing');
  return s;
}
