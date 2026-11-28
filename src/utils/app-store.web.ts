// Web: localStorage (memory during server rendering). Same API as app-store.ts, without expo-sqlite's wasm.
const memory: Record<string, string> = {};
const hasLocalStorage = typeof localStorage !== 'undefined';
export const appStore = {
  get: (k: string) => (hasLocalStorage ? localStorage.getItem(k) : (memory[k] ?? null)),
  set: (k: string, v: string) => (hasLocalStorage ? localStorage.setItem(k, v) : (memory[k] = v)),
};
