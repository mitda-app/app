import { ConvexError } from 'convex/values';

import { t } from '@/i18n';

// Our sender's refusals (convex/email.ts), by their code.
const OURS: Record<string, string> = { 'rate limited': 'errorTooMany', 'disposable email': 'errorDisposable', banned: 'errorBanned' };

/** The line for a failed `sendMagicLink` (its `userError`): our sender's refusals arrive as the cause of OTHER_ERROR. */
export function magicLinkError(r: { error: string; cause?: unknown }) {
  const ours = r.cause instanceof ConvexError ? r.cause.data : undefined;
  const key = OURS[ours as string] ?? (r.error === 'RATE_LIMITED' ? 'errorTooMany' : r.error === 'OTHER_ERROR' ? 'errorGeneric' : 'errorEmail');
  return t(`auth.${key}`);
}
