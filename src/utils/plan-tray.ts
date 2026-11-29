import { useSyncExternalStore } from 'react';

/** Events and places picked for the next vote (PRODUCT §3 P2). App-wide, so the feed and the detail pages share one tray. */
export const PLAN_MIN = 2;
export const PLAN_MAX = 5;

/** Pure toggle: 'full' leaves the list as it is. */
export function toggle(list: readonly string[], id: string): { list: readonly string[]; result: 'added' | 'removed' | 'full' } {
  if (list.includes(id)) return { list: list.filter((x) => x !== id), result: 'removed' };
  if (list.length >= PLAN_MAX) return { list, result: 'full' };
  return { list: [...list, id], result: 'added' };
}

/** The tray by kind, as `plans.create` takes it. */
export function byKind(list: readonly string[], places: ReadonlySet<string>) {
  return { eventIds: list.filter((id) => !places.has(id)), placeIds: list.filter((id) => places.has(id)) };
}

let tray: readonly string[] = [];
// Which of the tray's ids are places. Beside the list, not in it: everything that only asks "is this in the plan?"
// reads one list of ids. An id taken out again may stay here: ids are unique across events and places.
const places = new Set<string>();
const listeners = new Set<() => void>();
const set = (next: readonly string[]) => {
  tray = next;
  listeners.forEach((l) => l());
};

export function togglePlan(id: string, kind: 'event' | 'place' = 'event') {
  const next = toggle(tray, id);
  if (kind === 'place') places.add(id);
  set(next.list);
  return next.result;
}
export const clearPlan = () => {
  places.clear();
  set([]);
};
/** How many are in the tray, outside React (a toast after a change). */
export const planSize = () => tray.length;
/** The tray's events and its places. A plan with a place needs a time ("Wann?", docs/tech/SHARING.md "Places in a plan"). */
export const planKinds = () => byKind(tray, places);

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The whole tray. Re-renders on every change: a card that only asks about itself takes `useInPlan`. */
export function usePlanTray() {
  return useSyncExternalStore(subscribe, () => tray, () => tray);
}

/** Is `id` in the tray? Re-renders only when that answer flips, so one tap re-renders one card, not the whole feed. */
export function useInPlan(id: string) {
  const get = () => tray.includes(id);
  return useSyncExternalStore(subscribe, get, get);
}

/** How many are in the tray: for the bar that opens it. */
export function usePlanCount() {
  const get = () => tray.length;
  return useSyncExternalStore(subscribe, get, get);
}
