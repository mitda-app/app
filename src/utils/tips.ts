import { useSyncExternalStore } from 'react';

import { deviceValue } from './device-value';
import { store } from './guest';

/**
 * Teach at the point of use (docs/design/COMPONENTS.md "Tips"). A tip shows until its thing is done once or it is
 * dismissed, then never again on this device. `seen(tip)` counts showings for the ones that go after a few.
 */
// `askHome`: Konto's "Wo ist Zuhause?" card, closed with its X. `ask`: the plan sheet's "what happens next" lines, until the first plan has gone out.
// `gather`: the + on Pläne, until an invitation was started. `gatherNext`: the invitation sheet's "what happens next" lines.
const TIPS = ['intro', 'vote', 'deal', 'swipe', 'doubleTap', 'peek', 'askHome', 'ask', 'gather', 'gatherNext'] as const;
export type Tip = (typeof TIPS)[number];

// Read once per tip, written through: every card asks on each render.
const values = new Map<Tip, string | null>();
const read = (tip: Tip) => {
  if (!values.has(tip)) values.set(tip, store.get(`mitda.tip.${tip}`));
  return values.get(tip);
};
const write = (tip: Tip, v: string) => {
  values.set(tip, v);
  store.set(`mitda.tip.${tip}`, v);
};
// Bumped when a tip is learned or reset; apart from the one on-screen slot, so claiming re-checks no useTip.
const version = deviceValue(0);

/** How often it was counted; `Infinity` once learned. */
export const count = (tip: Tip) => {
  const v = read(tip);
  return v === 'done' ? Infinity : Number(v) || 0;
};
const learned = (tip: Tip) => count(tip) === Infinity;

export function learn(tip: Tip) {
  release(tip);
  if (learned(tip)) return;
  write(tip, 'done');
  version.set(version.get() + 1);
}

/** Einstellungen → "Tipps wieder zeigen": every tip and the welcome card come back, as on a new phone. */
export function resetTips() {
  for (const tip of TIPS) write(tip, '0');
  active.set(null);
  version.set(version.get() + 1);
}

// One tip on screen at a time: the first that may show takes the slot until it is learned or unmounts.
const active = deviceValue<Tip | null>(null);
export function claim(tip: Tip) {
  if (!active.get()) active.set(tip);
}
export function release(tip: Tip) {
  if (active.get() === tip) active.set(null);
}
export const useActiveTip = () => useSyncExternalStore(active.subscribe, active.get, active.get);

/** Counts one more; returns the new count. A no-op (Infinity) once learned. */
export function bump(tip: Tip) {
  const n = count(tip) + 1;
  if (n !== Infinity) write(tip, String(n));
  return n;
}

/** Whether to show the tip: re-renders when it is learned anywhere in the app. */
export function useTip(tip: Tip) {
  const get = () => learned(tip);
  return !useSyncExternalStore(version.subscribe, get, get);
}
