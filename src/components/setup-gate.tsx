import { usePathname, useRouter, type Href } from 'expo-router';
import { useEffect } from 'react';

import { useMe } from '@/hooks/use-me';

const SIGN_IN = ['/nudge', '/welcome'];

/**
 * The one place that moves on after sign-in (docs/tech/AUTH.md "Setup"): first time → setup, replacing the sign-in
 * screen if one is open; set up already → just close the sign-in screen. A banned account gets /banned instead, until
 * the ban is lifted or it signs out ("Bans"). Renders nothing.
 */
export function SetupGate() {
  const me = useMe();
  const router = useRouter();
  const path = usePathname();
  const banned = !!me?.bannedAt;
  const loaded = me !== undefined;
  const needsSetup = me && !banned ? !me.setupDoneAt : undefined;
  useEffect(() => {
    // /auth/app is the Android OAuth return on its way back (src/app/auth/app.tsx); act once it has stepped back.
    if (path === '/auth/app') return;
    // Re-opened when swiped or backed away; the server refuses a banned account's calls either way.
    if (banned) {
      if (path !== '/banned') router.push('/banned' as Href);
      return;
    }
    if (path === '/banned') {
      if (loaded) router.back(); // lifted or signed out
      return;
    }
    if (needsSetup === undefined) return;
    // A friend who signed in on the web vote page came for the result, not for interests and a push permission the
    // web can't ask for (docs/tech/CONVERSION.md): setup waits for the feed or the app.
    if (process.env.EXPO_OS === 'web' && (path.startsWith('/v/') || path === '/auth/link' || path === '/get')) return;
    const onSignIn = SIGN_IN.includes(path);
    if (needsSetup && path !== '/setup') {
      if (onSignIn) router.replace('/setup' as Href);
      else router.push('/setup' as Href);
    } else if (!needsSetup && onSignIn) router.back();
  }, [banned, loaded, needsSetup, path, router]);
  return null;
}
