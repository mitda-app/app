// "Diese Mails abbestellen" (docs/tech/MAIL.md "Unsubscribing"): which mails can be switched off, and the link that does it
// without signing in. The link carries its own proof (a keyed hash), so nothing is stored per mail.
import type { NotifyKind } from './notify.ts';
import { saltedHash } from './rateLimit.ts';

/** `push`: the mails in place of a push. `notice`: what is new at one's Place. */
export const OFF_KINDS = ['push', 'notice'] as const;
export type OffKind = (typeof OFF_KINDS)[number];

// We refused, changed or hid something, or let someone in: they must hear of it (P2B regulation Art. 4, DSA Art. 17).
const MUST: readonly string[] = ['item.rejected', 'item.hidden', 'place.changeRejected', 'awareness.rejected', 'request.approved', 'request.rejected'] satisfies NotifyKind[];
export const canOff = (kind: string) => !MUST.includes(kind);

const proof = async (userId: string, kind: OffKind) => (await saltedHash(`mail-off:${userId}:${kind}`)).replace(/\+/g, '-').replace(/\//g, '_');
export const offToken = async (userId: string, kind: OffKind) => `${userId}.${kind}.${await proof(userId, kind)}`;

/** Whose mails of which kind a link switches; null for one we did not make. */
export async function readOff(token: string): Promise<{ userId: string; kind: OffKind } | null> {
  const [userId, kind, sig, ...rest] = token.slice(0, 200).split('.');
  const known = OFF_KINDS.find((k) => k === kind);
  return userId && known && !rest.length && sig === (await proof(userId, known)) ? { userId, kind: known } : null;
}
