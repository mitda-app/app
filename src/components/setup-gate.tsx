import { useAuthActions } from '@convex-dev/auth/react';
import { useConvexAuth, useQuery } from 'convex/react';
import { usePathname, useRouter, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';

import { api } from '@convex/_generated/api';
import { useMe } from '@/hooks/use-me';
import { deviceId } from '@/utils/device';

const SIGN_IN = ['/nudge', '/welcome'];

/**
 * The one place that moves on after sign-in (docs/tech/AUTH.md "Setup"): first time → setup, replacing the sign-in
 * screen if one is open; set up already → just close the sign-in screen. Bans ("Bans"): a full ban on this device or
 * account holds /blocked open until it is lifted; a banned account gets the /banned popup once per app start.
 * Renders nothing.
 */
export function SetupGate() {
  const me = useMe();
  const deviceBlocked = useQuery(api.devices.blocked, { deviceId: deviceId() });
  const router = useRouter();
  const path = usePathname();
  const blocked = !!me?.banFull || !!deviceBlocked;
  const banned = !!me?.bannedAt;
  const loaded = me !== undefined && deviceBlocked !== undefined;
  const needsSetup = me && !banned ? !me.setupDoneAt : undefined;
  const bannedShown = useRef(false);
  const { isAuthenticated } = useConvexAuth();
  const { signOut } = useAuthActions();
  // A session whose user row is gone (account deleted elsewhere, data reset): sign out, or every screen waits on `me` forever.
  const orphaned = isAuthenticated && me === null;
  useEffect(() => {
    if (orphaned) void signOut();
  }, [orphaned, signOut]);
  useEffect(() => {
    // /auth/app is the Android OAuth return on its way back (src/app/auth/app.tsx); act once it has stepped back.
    if (path === '/auth/app') return;
    // Re-opened when backed away; the server refuses a banned account's calls either way.
    if (blocked) {
      if (path !== '/blocked') router.push('/blocked' as Href);
      return;
    }
    if (path === '/blocked') {
      if (loaded) router.back(); // lifted
      return;
    }
    if (banned) {
      if (!bannedShown.current && path !== '/banned') router.push('/banned' as Href);
      bannedShown.current = true;
      return;
    }
    bannedShown.current = false;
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
  }, [blocked, banned, loaded, needsSetup, path, router]);
  return null;
}
