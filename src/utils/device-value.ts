/**
 * One app-wide value that components subscribe to with `useSyncExternalStore(v.subscribe, v.get, …)`. The device stores
 * aren't reactive, so the value lives here; `save` writes it through on every `set`.
 */
export function deviceValue<T>(initial: T, save?: (value: T) => void) {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set(next: T) {
      value = next;
      save?.(next);
      listeners.forEach((l) => l());
    },
    subscribe(l: () => void) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
  };
}
