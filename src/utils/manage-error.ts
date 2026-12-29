import { ConvexError } from 'convex/values';

import { t } from '@/i18n';

import { fullError, shortError } from './error-detail';
import { store } from './guest';

/** 'bad price level' → 'badPriceLevel': the backend's error codes as i18n keys. */
export const errorKey = (code: string) => code.replace(/ (\w)/g, (_, c: string) => c.toUpperCase());

/** The backend's error code ('too many', 'banned' …), or '' for anything else (network, bugs). */
export const errorCode = (e: unknown) => (e instanceof ConvexError && typeof e.data === 'string' ? e.data : '');

// Kept on the device, not asked of the server: the moment it matters is the one where the server does not answer.
const ADMIN = 'mitda.admin';
/** Set by `DeviceSync` once the account is known, cleared on sign-out (`forgetIdentity`). It only decides what is shown, never what is allowed. */
export const noteAdmin = (on: boolean) => store.set(ADMIN, on ? '1' : '');
/** An admin, and not looking at the app as a guest ("Als Gast ansehen", src/hooks/use-staff.ts). */
export const seesErrors = () => store.get(ADMIN) === '1' && store.get('mitda.guestView') !== 'on';
/** The error in full, for admins only: the `detail` of a `Message`. */
export const adminError = (e: unknown) => (seesErrors() ? fullError(e) : undefined);
/** A crash of the backend (not one of its answers) in one line, for admins only: a screen's own words would hide it. */
export const adminFault = (e: unknown) => (seesErrors() && !errorCode(e) && e instanceof Error && e.message.startsWith('[CONVEX') ? shortError(e) : undefined);

/**
 * User-facing text for anything a manage/admin call throws. Unknown codes and network errors get the generic line; an
 * admin reads the error itself there.
 * Codes of "Presse & Posts" ('bad link', 'duplicate', 'too many') have their copy in `links.edit.error`.
 */
export function errorText(e: unknown, generic = (seesErrors() ? shortError(e) : '') || t('manage.error.generic')): string {
  const code = errorCode(e);
  if (!code) return generic;
  return t(`manage.error.${errorKey(code)}`, { defaultValue: t(`links.edit.error.${code}`, { defaultValue: generic }) });
}

/** The account is banned (convex/lib/access.ts `requireUser`, users.createUser, email:send). */
export const isBanned = (e: unknown) => errorCode(e) === 'banned';
