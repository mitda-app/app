// Getting home in Überrasch mich (docs/tech/SURPRISE_ME.md item 5). Pure, tested in way-home.test.ts.
import type { Connection, HomeAnswer } from '@convex/lib/transit';
// Relative, with the extension, so the test runs under plain node.
import { MIN } from '../../../convex/lib/time.ts';

/** Paying, saying bye, finding the platform: the evening ends this long before the walk to the stop starts. */
export const LEAVE_BUFFER_MS = 10 * MIN;
/** A rebuild shorter than this is no evening (the engine wants an hour at a stop). */
const MIN_EVENING_MS = 60 * MIN;

export type HomeCheck =
  | { kind: 'fits'; last: Connection }
  /** `endBy`: rebuild the evening to end then; unset when that leaves too little evening. */
  | { kind: 'late'; last: Connection; endBy?: number }
  | { kind: 'gone'; first: Connection };

/** Does an evening ending at `end` still catch the last connection home? Walk, unknown and newer kinds: nothing to say. */
export function homeCheck(answer: HomeAnswer | undefined, end: number, now: number): HomeCheck | undefined {
  if (answer?.kind === 'gone') return { kind: 'gone', first: answer.first };
  if (answer?.kind !== 'last') return undefined;
  const leave = answer.last.departs - answer.last.walkMin * MIN - LEAVE_BUFFER_MS;
  if (leave >= end) return { kind: 'fits', last: answer.last };
  return { kind: 'late', last: answer.last, endBy: leave - now >= MIN_EVENING_MS ? leave : undefined };
}
