// Guest identity for voting without an account (docs/tech/SHARING.md#guest-voting).
// shortcut: native keeps it in memory only (no storage dependency yet); persist it once the app has a storage module.
const memory: Record<string, string> = {};
// Web server rendering has no localStorage: fall back to memory there too.
const web = typeof localStorage !== 'undefined';
const store = {
  get: (k: string) => (web ? localStorage.getItem(k) : (memory[k] ?? null)),
  set: (k: string, v: string) => (web ? localStorage.setItem(k, v) : (memory[k] = v)),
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
