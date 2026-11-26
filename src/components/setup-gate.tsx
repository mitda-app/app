import { usePathname, useRouter, type Href } from 'expo-router';
import { useEffect } from 'react';

import { useMe } from '@/hooks/use-me';

const SIGN_IN = ['/nudge', '/welcome'];

/**
 * The one place that moves on after sign-in (docs/tech/AUTH.md "Setup"): first time → setup, replacing the sign-in
 * screen if one is open; set up already → just close the sign-in screen. Renders nothing.
 */
export function SetupGate() {
  const me = useMe();
  const router = useRouter();
  const path = usePathname();
  const needsSetup = me ? !me.setupDoneAt : undefined;
  useEffect(() => {
    // /auth/app is the Android OAuth return on its way back (src/app/auth/app.tsx); act once it has stepped back.
    if (needsSetup === undefined || path === '/auth/app') return;
    const onSignIn = SIGN_IN.includes(path);
    if (needsSetup && path !== '/setup') {
      if (onSignIn) router.replace('/setup' as Href);
      else router.push('/setup' as Href);
    } else if (!needsSetup && onSignIn) router.back();
  }, [needsSetup, path, router]);
  return null;
}
