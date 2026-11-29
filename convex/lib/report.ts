// "Stimmt was nicht?" (docs/tech/LEGAL.md#reports): pure rules, shared by server and client.
import { ConvexError } from 'convex/values';

import { isEmail } from './loginCode.ts';

export type ReportKind = 'event' | 'place';

/** 'illegal' is the DSA Art. 16 notice: it needs a written reason and may carry an email for the confirmation. */
export const REASONS = ['cancelled', 'time', 'address', 'hours', 'price', 'awareness', 'illegal'] as const;
export type Reason = (typeof REASONS)[number] | 'noHours' | 'notHeld';
/** Not in the form: sent by itself when a guest looks up a place without hours in the maps app (src/components/hours.tsx). */
export const NO_HOURS = 'noHours';
/** Not in the form either: "Fand nicht statt" on the "Wie war's?" card, about last night's event or place (docs/tech/VISITS.md). */
export const NOT_HELD = 'notHeld';
const ONLY: Partial<Record<Reason, ReportKind>> = { cancelled: 'event', time: 'event', hours: 'place', noHours: 'place' };

/** "Melden" on a round, about one person in it (docs/tech/SOCIAL.md). Keys: t('report.round.<key>'). */
export const ROUND_REASONS = ['harass', 'fake', 'age', 'unsafe', 'other'] as const;
/** What builds from before round reports had reasons send (rounds.report without `reason`). */
export const ROUND_REASON_DEFAULT = 'other';

export const NOTE_MAX = 500;
export const EMAIL_MAX = 254;
export { isEmail };

export const reasonsFor = (kind: ReportKind) => REASONS.filter((r) => !ONLY[r] || ONLY[r] === kind);
/** Venues see reports about their own items, but never a DSA notice. */
export const venueSees = (reason: string) => reason !== 'illegal';

/** The cleaned note and email of a report; throws the form's error codes. The email is kept for DSA notices only. */
export function checkReport(input: { kind: ReportKind; reason: string; note?: string; email?: string }) {
  const auto = (input.reason === NO_HOURS && input.kind === 'place') || input.reason === NOT_HELD;
  if (!auto && !(reasonsFor(input.kind) as string[]).includes(input.reason)) throw new ConvexError('bad reason');
  const dsa = input.reason === 'illegal';
  const note = input.note?.trim() || undefined;
  if ((dsa && !note) || (note && note.length > NOTE_MAX)) throw new ConvexError('bad reason');
  const email = (dsa && input.email?.trim()) || undefined;
  if (email && !isEmail(email)) throw new ConvexError('bad email');
  return { note, email };
}
