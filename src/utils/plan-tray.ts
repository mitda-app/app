import { useSyncExternalStore } from 'react';

import type { Crop } from '@/utils/photo-fit';

/**
 * Events and places picked for the next question to the group (PRODUCT §3 P2). App-wide, so the feed and the detail
 * pages share one tray. One thing is enough: the group says yes or no to it; two and more are a vote.
 */
export const PLAN_MIN = 1;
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

/** What a pick looks like, from the card it was picked on: the tray shows it at once, before any query answers. */
export type PlanFace = { title: string; image: string | null; /** The feed item's deal as it came, for the plan sheet's goal line (`teaserFor`). */ deal?: unknown; categories: readonly string[]; crop?: Crop | null; startsAt?: number; placeName?: string | null };
// Beside the list like `places`, and for the same reason; a face may outlive its id in the tray.
const faces = new Map<string, PlanFace>();
export const planFace = (id: string) => faces.get(id);

/**
 * Where on the screen the last pick was tapped (window coordinates): its picture flies from there into the tray
 * (MOTION.md "Delight moments", Collect). Read once by the slot that mounts for it; a pick with no tap (a swipe, a
 * menu) has none and simply appears.
 */
let flight: { id: string; x: number; y: number; at: number } | null = null;
export function takeFlight(id: string) {
  // Not cleared on reading: a state initializer reads it, and React may run that twice.
  // A slot that mounts long after the tap (the tray was off screen) must not fly in from nowhere.
  return flight && flight.id === id && Date.now() - flight.at < 600 ? flight : null;
}

export function togglePlan(id: string, kind: 'event' | 'place' = 'event', face?: PlanFace, from?: { x: number; y: number }) {
  const next = toggle(tray, id);
  if (kind === 'place') places.add(id);
  if (face) faces.set(id, face);
  flight = next.result === 'added' && from ? { id, ...from, at: Date.now() } : null;
  set(next.list);
  return next.result;
}
export const clearPlan = () => {
  places.clear();
  set([]);
};
/** Puts a cleared tray back (the undo of "Plan leeren"). */
export const restorePlan = (list: readonly string[], placeIds: readonly string[]) => {
  placeIds.forEach((id) => places.add(id));
  set(list);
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
