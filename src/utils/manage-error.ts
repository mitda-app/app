import { ConvexError } from 'convex/values';

import { t } from '@/i18n';

/** 'bad price level' → 'badPriceLevel': the backend's error codes as i18n keys. */
const key = (code: string) => code.replace(/ (\w)/g, (_, c: string) => c.toUpperCase());

/**
 * User-facing text for anything a manage/admin call throws. Unknown codes and network errors get the generic line.
 * Codes of "Presse & Posts" ('bad link', 'duplicate', 'too many') have their copy in `links.edit.error`.
 */
export function errorText(e: unknown): string {
  const generic = t('manage.error.generic');
  if (!(e instanceof ConvexError) || typeof e.data !== 'string') return generic;
  return t(`manage.error.${key(e.data)}`, { defaultValue: t(`links.edit.error.${e.data}`, { defaultValue: generic }) });
}

/** The account is banned (convex/lib/access.ts `requireUser`, users.createUser, email:send). */
export const isBanned = (e: unknown) => e instanceof ConvexError && e.data === 'banned';
