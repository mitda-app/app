// The launch waitlist (docs/tech/SITE.md "Before launch"): one mail when the app is in the stores, nothing else.
import { HOUR } from './time.ts';

export const PENDING_TTL_MS = 48 * HOUR; // an unconfirmed address is gone after this

export { isEmail } from './loginCode.ts';
/** The link token for confirming and leaving: 128 random bits, URL-safe. */
export { newToken } from './token.ts';
