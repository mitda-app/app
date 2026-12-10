// The start page's hero is a dialogue (src/screens/site/hero.tsx): a friend types a reason to stay home, mitda answers
// "Doch.". This is what is typed, in which order and at which pace. Free of React Native, so it is tested.

/** Who says which objection (`site.hero.names`, `site.hero.says`), in order. It ends where it began: on the first paint's. */
export const RUN = [['jonas', 'on'], ['anton', 'money'], ['lena', 'home'], ['jonas', 'on']] as const;
/** The most letters an objection may have: it stays on one line on a phone, so nothing under it moves while it is typed. */
export const MAX_LETTERS = 28;

/**
 * Where the dialogue is. `hold`: the objection stands and "Doch." with it. `out`: it leaves and "Doch." goes pale.
 * `type`: the next one is being written, `typed` letters so far.
 */
export type At = { run: number; typed: number; phase: 'hold' | 'out' | 'type' };
/** The first paint, and all of it on native and under Reduce Motion: the first objection, complete and answered. */
export const START: At = { run: 0, typed: Infinity, phase: 'hold' };

// ms: an answered objection stays, the old one leaves, a breath before the first letter, and one after the last.
const HOLD = 3300;
const LEAVE = 260;
const READY = 500;
const SETTLE = 380;
// A person's pace: letters at uneven speed, a beat longer after a word. `r`: 0 to 1.
const key = (letter: string, r: number) => (letter === ' ' ? 90 + r * 130 : 38 + r * 78);

/** What comes next and after how many ms; null when the run is over. `text`: the objection of `at.run`. `r`: 0 to 1, the unevenness. */
export function step(at: At, text: string, r: number): [ms: number, next: At] | null {
  if (at.phase === 'hold') return at.run < RUN.length - 1 ? [HOLD, { ...at, phase: 'out' }] : null;
  if (at.phase === 'out') return [LEAVE, { run: at.run + 1, typed: 0, phase: 'type' }];
  if (at.typed >= text.length) return [SETTLE, { ...at, phase: 'hold' }];
  return [at.typed ? key(text[at.typed - 1], r) : READY, { ...at, typed: at.typed + 1 }];
}
