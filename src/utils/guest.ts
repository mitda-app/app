import * as SecureStore from 'expo-secure-store';

// Guest identity for voting without an account (docs/tech/SHARING.md#guest-voting).
// Web: localStorage (memory during server rendering). Native: the keychain / keystore via expo-secure-store.
const memory: Record<string, string> = {};
const web = process.env.EXPO_OS === 'web';
const hasLocalStorage = typeof localStorage !== 'undefined';
const store = {
  get: (k: string) => (web ? (hasLocalStorage ? localStorage.getItem(k) : (memory[k] ?? null)) : SecureStore.getItem(k)),
  set: (k: string, v: string) => (web ? (hasLocalStorage ? localStorage.setItem(k, v) : (memory[k] = v)) : SecureStore.setItem(k, v)),
};

export function guestToken() {
  let token = store.get('mitda.guest');
  if (!token) {
    // randomUUID needs a secure context on web (not plain http on a LAN IP), so fall back for dev.
    token = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
    store.set('mitda.guest', token);
  }
  return token;
}

export const savedName = () => store.get('mitda.name') ?? '';
export const saveName = (name: string) => store.set('mitda.name', name);

// Invite page a signed-out visitor was on, kept for an hour so sign-in can lead back to it (src/screens/invite).
export const savePendingInvite = (path: string) => store.set('mitda.invite', `${Date.now() + 3600_000} ${path}`);
export function takePendingInvite() {
  const [until, path] = (store.get('mitda.invite') ?? '').split(' ');
  if (path) store.set('mitda.invite', '');
  return Number(until) > Date.now() ? path : undefined;
}
