/**
 * When the sign-in nudge may show (docs/tech/AUTH.md "Nudge"). Pure, so it's testable; storage lives in guest.ts.
 * At most once per app session; "Später" snoozes that trigger for 7 days; two dismissals in a row pause all for 30.
 */
import { ASK_TRIGGERS, type AskTrigger } from '../../convex/lib/pulse.ts';
import { DAY } from '../../convex/lib/time.ts';

// One list with the backend, which counts the sheet per trigger (convex/lib/pulse.ts `ASK_STEPS`).
export type NudgeTrigger = AskTrigger;
export const NUDGE_TRIGGERS: readonly NudgeTrigger[] = ASK_TRIGGERS;
export type NudgeState = { snooze?: Partial<Record<NudgeTrigger, number>>; streak?: number; pausedUntil?: number };

export const canNudge = (s: NudgeState, trigger: NudgeTrigger, now: number) =>
  (s.pausedUntil ?? 0) <= now && (s.snooze?.[trigger] ?? 0) <= now;

export function dismissed(s: NudgeState, trigger: NudgeTrigger, now: number): NudgeState {
  const streak = (s.streak ?? 0) + 1;
  return {
    snooze: { ...s.snooze, [trigger]: now + 7 * DAY },
    streak: streak >= 2 ? 0 : streak,
    pausedUntil: streak >= 2 ? now + 30 * DAY : s.pausedUntil,
  };
}
