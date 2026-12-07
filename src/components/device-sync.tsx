import { useConvex, useMutation } from 'convex/react';
import { useEffect } from 'react';

import { api } from '@convex/_generated/api';
import { useCity } from '@/hooks/use-city';
import { useMe } from '@/hooks/use-me';
import { i18n } from '@/i18n';
import { attestDevice } from '@/utils/attest';
import { deviceId } from '@/utils/device';

/**
 * On every sign-in and app start, tells the server which device this account is on (device bans), then proves the app
 * is genuine (App Attest / Play Integrity) when it hasn't lately. docs/tech/SECURITY.md. Also keeps the account's
 * language and region what the app shows (docs/design/SYSTEM_INTEGRATION.md "Push"). Renders nothing.
 * @use Mounted once in the root layout (`src/app/_layout.tsx`).
 * @not Anywhere but the root layout.
 */
export function DeviceSync() {
  const me = useMe();
  const userId = me?._id;
  const convex = useConvex();
  const register = useMutation(api.devices.register);
  useEffect(() => {
    if (!userId) return;
    // best effort; again on the next start
    register({ deviceId: deviceId(), platform: process.env.EXPO_OS ?? 'unknown' })
      .then(() => attestDevice(convex, userId))
      .catch(() => {});
  }, [userId, register, convex]);
  // What the app shows here goes on the account, at sign-in and whenever it changes (a new language restarts the app):
  // pushes and mails are written in that language, and the Wochenend-Drop's push is the region's (convex/users.ts).
  const update = useMutation(api.users.updateProfile);
  const { city } = useCity();
  const lang = i18n.locale === 'en' ? 'en' : 'de';
  const stale = !!me && (me.lang !== lang || (!!city && me.cityId !== city._id));
  useEffect(() => {
    if (stale) update({ lang, citySlug: city?.slug }).catch(() => {}); // best effort; again on the next start
  }, [stale, lang, city?.slug, update]);
  return null;
}
