// Web: localStorage (memory during server rendering). Same API as app-store.ts, without expo-sqlite's wasm.
// Storage can be blocked (Safari private mode, cookies off): then reading `localStorage` throws, and so can setItem
// (quota). This file loads with the app, so nothing here may throw: memory stands in.
const memory: Record<string, string> = {};
const local = (() => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
})();
export const appStore = {
  get: (k: string) => {
    if (k in memory) return memory[k];
    try {
      return local?.getItem(k) ?? null;
    } catch {
      return null;
    }
  },
  set: (k: string, v: string) => {
    memory[k] = v;
    try {
      local?.setItem(k, v);
    } catch {}
  },
};
