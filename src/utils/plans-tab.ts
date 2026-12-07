// What the "Pläne" tab decides without the screen (docs/tech/SHARING.md "Braucht dich"). Runs under node:test.

/** Owner decision (2026-12-07): a vote is ready to fix once its earliest option is this close. */
export const READY_MS = 48 * 3600_000;

/** What an open vote asks of me: fix it (mine, ready), answer it, or nothing. */
export type Need = 'fix' | 'answer' | 'none';

type OpenPlan = { mine: boolean; voters: number; myVotes: readonly string[]; myOut: boolean; options: readonly { startsAt: number; cancelled?: boolean }[] };

/**
 * Ready to fix: my own vote, somebody said yes, and the earliest option that is still on starts within 48 hours (the
 * day itself and an evening already running included). Otherwise it waits for my answer while I gave none
 * ("Ich kann diesmal nicht" is one).
 */
export function needOf(plan: OpenPlan, now: number): Need {
  const starts = plan.options.filter((o) => !o.cancelled).map((o) => o.startsAt);
  if (plan.mine && plan.voters > 0 && starts.length > 0 && Math.min(...starts) - now <= READY_MS) return 'fix';
  return plan.myVotes.length === 0 && !plan.myOut ? 'answer' : 'none';
}

/**
 * Nothing moves under the thumb: while the tab is on screen (`keep`) a vote stays in the group it was first seen in,
 * whatever it asks by now; away from the tab every vote goes where it belongs, so the tab is sorted on return.
 */
export const holdNeeds = (held: Readonly<Record<string, Need>>, now: Readonly<Record<string, Need>>, keep: boolean): Record<string, Need> =>
  keep ? Object.fromEntries(Object.entries(now).map(([token, need]) => [token, held[token] ?? need])) : { ...now };

const TOKEN = '[\\w-]{16,64}';
/**
 * The share token in what somebody pasted: a vote link (with the chat message around it, or the planner's own link
 * with its key behind the `#`), the app link `/get?t=…`, or the bare token. Undefined: not a vote link.
 */
export function linkToken(pasted: string) {
  const text = pasted.trim();
  const found = new RegExp(`/v/(${TOKEN})(?![\\w-])`).exec(text) ?? new RegExp(`[?&]t=(${TOKEN})(?![\\w-])`).exec(text) ?? new RegExp(`^(${TOKEN})$`).exec(text);
  return found?.[1];
}
