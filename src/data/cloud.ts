/**
 * Firebase (Google sign-in + Firestore) behind a tiny interface.
 * The SDK is loaded only when a config is present, so the app runs fully on-device without it.
 *
 * Data lives at users/{uid} as { data: <JSON string of AppState>, updatedAt }.
 * Firestore rules must allow each user to read/write only their own document (see firestore.rules).
 */
import type { AppState } from './types';

import { firebaseConfig } from './firebaseConfig';

const env = import.meta.env;
const config = {
  apiKey: (env.VITE_FIREBASE_API_KEY as string | undefined) || firebaseConfig.apiKey,
  authDomain: (env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined) || firebaseConfig.authDomain,
  projectId: (env.VITE_FIREBASE_PROJECT_ID as string | undefined) || firebaseConfig.projectId,
  appId: (env.VITE_FIREBASE_APP_ID as string | undefined) || firebaseConfig.appId,
};

export const cloudEnabled = Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);

export interface CloudUser {
  uid: string;
  email: string | null;
  name: string | null;
}

type Fb = {
  auth: import('firebase/auth').Auth;
  db: import('firebase/firestore').Firestore;
  authMod: typeof import('firebase/auth');
  fsMod: typeof import('firebase/firestore');
};

let fbPromise: Promise<Fb> | null = null;

function fb(): Promise<Fb> {
  if (!cloudEnabled) return Promise.reject(new Error('cloud disabled'));
  if (!fbPromise) {
    fbPromise = (async () => {
      const [{ initializeApp }, authMod, fsMod] = await Promise.all([
        import('firebase/app'),
        import('firebase/auth'),
        import('firebase/firestore'),
      ]);
      const app = initializeApp(config as Required<typeof config>);
      const auth = authMod.getAuth(app);
      await authMod.setPersistence(auth, authMod.browserLocalPersistence);
      let db: import('firebase/firestore').Firestore;
      try {
        db = fsMod.initializeFirestore(app, {
          localCache: fsMod.persistentLocalCache({ tabManager: fsMod.persistentMultipleTabManager() }),
        });
      } catch {
        db = fsMod.getFirestore(app);
      }
      return { auth, db, authMod, fsMod };
    })();
  }
  return fbPromise;
}

export async function watchUser(cb: (u: CloudUser | null) => void): Promise<() => void> {
  const { auth, authMod } = await fb();
  try {
    await authMod.getRedirectResult(auth);
  } catch {
    /* ignore: no pending redirect */
  }
  return authMod.onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, email: u.email, name: u.displayName } : null));
}

export async function signInWithGoogle(): Promise<void> {
  const { auth, authMod } = await fb();
  const provider = new authMod.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    await authMod.signInWithPopup(auth, provider);
  } catch (e: unknown) {
    const code = (e as { code?: string }).code ?? '';
    // Popups are often blocked in installed web apps on phones; fall back to a full-page redirect.
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment' || code === 'auth/cancelled-popup-request') {
      await authMod.signInWithRedirect(auth, provider);
      return;
    }
    throw e;
  }
}

export async function signOutCloud(): Promise<void> {
  const { auth, authMod } = await fb();
  await authMod.signOut(auth);
}

export async function subscribeState(uid: string, cb: (s: unknown | null, exists: boolean) => void): Promise<() => void> {
  const { db, fsMod } = await fb();
  const ref = fsMod.doc(db, 'users', uid);
  return fsMod.onSnapshot(ref, (snap) => {
    if (!snap.exists()) return cb(null, false);
    const raw = snap.get('data');
    try {
      cb(typeof raw === 'string' ? JSON.parse(raw) : null, true);
    } catch {
      cb(null, true);
    }
  });
}

export async function saveState(uid: string, s: AppState): Promise<void> {
  const { db, fsMod } = await fb();
  await fsMod.setDoc(fsMod.doc(db, 'users', uid), { data: JSON.stringify(s), updatedAt: s.updatedAt });
}

/** Google Calendar access: read and write events, and see the list of calendars. */
export const CAL_SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
];

/**
 * Ask Google for a Calendar access token (needs a tap: it opens a popup).
 * Signed in: re-confirms the same account with the calendar scopes. Guest: signs in with Google at the same time.
 * Tokens from this flow last about an hour.
 */
export async function getCalendarToken(): Promise<{ token: string; expiresAt: number }> {
  const { auth, authMod } = await fb();
  const provider = new authMod.GoogleAuthProvider();
  for (const s of CAL_SCOPES) provider.addScope(s);
  const email = auth.currentUser?.email;
  if (email) provider.setCustomParameters({ login_hint: email });
  const res = auth.currentUser
    ? await authMod.reauthenticateWithPopup(auth.currentUser, provider)
    : await authMod.signInWithPopup(auth, provider);
  const cred = authMod.GoogleAuthProvider.credentialFromResult(res);
  if (!cred?.accessToken) throw new Error('no-calendar-token');
  return { token: cred.accessToken, expiresAt: Date.now() + 55 * 60 * 1000 };
}
