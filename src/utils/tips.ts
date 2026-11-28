import { useSyncExternalStore } from 'react';

import { store } from './guest';

/**
 * Teach at the point of use (docs/design/COMPONENTS.md "Tips"). A tip shows until its thing is done once or it is
 * dismissed, then never again on this device. `seen(tip)` counts showings for the ones that go after a few.
 */
export const TIPS = ['intro', 'vote', 'deal', 'swipe', 'doubleTap', 'peek'] as const;
export type Tip = (typeof TIPS)[number];

const key = (tip: Tip) => `mitda.tip.${tip}`;
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** How often it was counted; `Infinity` once learned. */
export const count = (tip: Tip) => {
  const v = store.get(key(tip));
  return v === 'done' ? Infinity : Number(v) || 0;
};
export const learned = (tip: Tip) => count(tip) === Infinity;

const emit = () => listeners.forEach((l) => l());

export function learn(tip: Tip) {
  release(tip);
  if (learned(tip)) return;
  store.set(key(tip), 'done');
  emit();
}

/** Einstellungen → "Tipps wieder zeigen": every tip and the welcome card come back, as on a new phone. */
export function resetTips() {
  for (const tip of TIPS) store.set(key(tip), '0');
  active = null;
  emit();
}

// One tip on screen at a time: the first that may show takes the slot until it is learned or unmounts.
let active: Tip | null = null;
export function claim(tip: Tip) {
  if (active) return;
  active = tip;
  emit();
}
export function release(tip: Tip) {
  if (active !== tip) return;
  active = null;
  emit();
}
export const useActiveTip = () =>
  useSyncExternalStore(
    subscribe,
    () => active,
    () => active,
  );

/** Counts one more; returns the new count. A no-op (Infinity) once learned. */
export function bump(tip: Tip) {
  const n = count(tip) + 1;
  if (n !== Infinity) store.set(key(tip), String(n));
  return n;
}

/** Whether to show the tip: re-renders when it is learned anywhere in the app. */
export const useTip = (tip: Tip) =>
  !useSyncExternalStore(
    subscribe,
    () => learned(tip),
    () => learned(tip),
  );
