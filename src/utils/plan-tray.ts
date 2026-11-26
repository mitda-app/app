import { useSyncExternalStore } from 'react';

/** Events picked for the next vote (PRODUCT §3 P2). App-wide, so the feed and event pages share one tray. */
export const PLAN_MIN = 2;
export const PLAN_MAX = 5;

/** Pure toggle: 'full' leaves the list as it is. */
export function toggle(list: readonly string[], id: string): { list: readonly string[]; result: 'added' | 'removed' | 'full' } {
  if (list.includes(id)) return { list: list.filter((x) => x !== id), result: 'removed' };
  if (list.length >= PLAN_MAX) return { list, result: 'full' };
  return { list: [...list, id], result: 'added' };
}

let tray: readonly string[] = [];
const listeners = new Set<() => void>();
const set = (next: readonly string[]) => {
  tray = next;
  listeners.forEach((l) => l());
};

export function togglePlan(id: string) {
  const next = toggle(tray, id);
  set(next.list);
  return next.result;
}
export const clearPlan = () => set([]);

export function usePlanTray() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => tray,
    () => tray,
  );
}
