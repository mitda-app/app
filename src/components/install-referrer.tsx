import * as Application from 'expo-application';
import { useRouter, type Href } from 'expo-router';
import { useEffect } from 'react';

import { referrerPlan } from '@/utils/app-links';
import { rememberPlan, store } from '@/utils/guest';

const READ = 'mitda.referrer.read';

/**
 * Android, first launch: the plan somebody was voting on when they went to Play (`storeUrlFor` put it in the link's
 * `referrer`) opens right away and stays in the Pläne tab, without an account (docs/tech/CONVERSION.md). Renders nothing.
 * @use Mounted once in the root layout (`src/app/_layout.tsx`): on Android's first launch it opens the plan somebody was voting on before the install.
 * @not Anywhere but the root layout.
 * @limit Android only. Renders nothing and reads the referrer once per install.
 */
export function InstallReferrer() {
  const router = useRouter();
  useEffect(() => {
    if (process.env.EXPO_OS !== 'android' || store.get(READ)) return;
    Application.getInstallReferrerAsync()
      .then((referrer) => {
        store.set(READ, '1');
        const token = referrerPlan(referrer);
        if (!token) return;
        rememberPlan(token);
        router.push(`/v/${token}` as Href);
      })
      .catch(() => {}); // no Play services: asked again on the next launch
  }, [router]);
  return null;
}
