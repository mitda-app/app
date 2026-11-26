import { store } from '@/utils/guest';

// Plans this device has seen while they were still open. One that turns fixed is reported once and then forgotten,
// so "the vote result is in" (MOTION.md "Delight moments") never replays, and never plays for a plan first seen fixed.
const KEY = 'mitda.plansOpen';

function seenOpen(): string[] {
  try {
    return JSON.parse(store.get(KEY) ?? '[]');
  } catch {
    return [];
  }
}

/** Those of `fixed` that this device last saw open: their result has just landed. */
export const landedOf = (fixed: string[]) => {
  const seen = seenOpen();
  return fixed.filter((token) => seen.includes(token));
};

/** Remembers the plans that are open now. Whatever is fixed, over or gone drops out, so it lands only once. */
export function rememberOpen(open: string[]) {
  const next = open.slice(0, 40);
  if (next.join() !== seenOpen().join()) store.set(KEY, JSON.stringify(next));
}
