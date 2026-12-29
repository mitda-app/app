import { useConvex, useMutation } from 'convex/react';
import { useEffect } from 'react';

import { api } from '@convex/_generated/api';
import { useCity } from '@/hooks/use-city';
import { useMe } from '@/hooks/use-me';
import { appLang } from '@/i18n';
import { accountLanguage } from '@/utils/account-language';
import { noteAdmin } from '@/utils/manage-error';
import { languagePicked, languageTold } from '@/utils/prefs';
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
  // An admin reads errors in full on this device, also while the server is away. No account to be seen may
  // be just that, so only a known one changes it; signing out clears it (`forgetIdentity`).
  const admin = me ? !!me.isAdmin : undefined;
  useEffect(() => {
    if (admin !== undefined) noteAdmin(admin);
  }, [admin]);
  const register = useMutation(api.devices.register);
  useEffect(() => {
    if (!userId) return;
    // best effort; again on the next start
    register({ deviceId: deviceId(), platform: process.env.EXPO_OS ?? 'unknown' })
      .then(() => attestDevice(convex, userId))
      .catch(() => {});
  }, [userId, register, convex]);
  // The account has one language, in which its pushes and mails are written (convex/users.ts): the one the person
  // last picked in Einstellungen, on any device (the pick restarts the app, and this start tells the account). A device
  // that merely shows another language never changes it; an account without one takes this device's at sign-in.
  // The region the app shows goes on the account too: the Wochenend-Drop's push is that region's.
  const update = useMutation(api.users.updateProfile);
  const { city } = useCity();
  const shown = appLang();
  const lang = me ? accountLanguage(me.lang, shown, languagePicked()) : undefined;
  const citySlug = me && city && me.cityId !== city._id ? city.slug : undefined;
  const same = me?.lang === shown;
  useEffect(() => {
    // The pick is on the account (written here, or it already was): this device has nothing left to tell.
    if (same) languageTold();
    // best effort; again on the next start
    if (lang || citySlug) update({ lang, citySlug }).catch(() => {});
  }, [same, lang, citySlug, update]);
  return null;
}
