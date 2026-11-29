import { ConvexError } from 'convex/values';

import { t } from '@/i18n';

/** 'bad price level' → 'badPriceLevel': the backend's error codes as i18n keys. */
export const errorKey = (code: string) => code.replace(/ (\w)/g, (_, c: string) => c.toUpperCase());

/** The backend's error code ('too many', 'banned' …), or '' for anything else (network, bugs). */
export const errorCode = (e: unknown) => (e instanceof ConvexError && typeof e.data === 'string' ? e.data : '');

/**
 * User-facing text for anything a manage/admin call throws. Unknown codes and network errors get the generic line.
 * Codes of "Presse & Posts" ('bad link', 'duplicate', 'too many') have their copy in `links.edit.error`.
 */
export function errorText(e: unknown): string {
  const generic = t('manage.error.generic');
  const code = errorCode(e);
  if (!code) return generic;
  return t(`manage.error.${errorKey(code)}`, { defaultValue: t(`links.edit.error.${code}`, { defaultValue: generic }) });
}

/** The account is banned (convex/lib/access.ts `requireUser`, users.createUser, email:send). */
export const isBanned = (e: unknown) => errorCode(e) === 'banned';
