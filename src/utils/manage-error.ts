import { ConvexError } from 'convex/values';

import { t } from '@/i18n';

/** 'bad price level' → 'badPriceLevel': the backend's error codes as i18n keys. */
const key = (code: string) => code.replace(/ (\w)/g, (_, c: string) => c.toUpperCase());

/** User-facing text for anything a manage/admin call throws. Unknown codes and network errors get the generic line. */
export function errorText(e: unknown): string {
  const generic = t('manage.error.generic');
  return e instanceof ConvexError && typeof e.data === 'string' ? t(`manage.error.${key(e.data)}`, { defaultValue: generic }) : generic;
}
