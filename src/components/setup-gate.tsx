import { useAuthActions } from '@convex-dev/auth/react';
import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import { useFocusEffect, usePathname, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { BackHandler } from 'react-native';

import { api } from '@convex/_generated/api';
import { useMe } from '@/hooks/use-me';
import { deviceId } from '@/utils/device';

const SIGN_IN = ['/nudge', '/welcome'];

/**
 * The one place that moves on after sign-in (docs/tech/AUTH.md "Setup"): first time → setup, replacing the sign-in
 * screen if one is open; set up already → just close the sign-in screen. Bans ("Bans"): a full ban on this device or
 * account holds /blocked open until it is lifted; a banned account gets the /banned popup once per app start.
 * Renders nothing.
 * @use Mounted once in the root layout (`src/app/_layout.tsx`), inside the auth provider.
 * @not Anywhere else. A screen that routes to /setup, /blocked or /banned by itself after sign-in: this is the one place that does. Returning to an invite (`ResumeInvite`).
 * @limit The screens it holds open (/setup, /blocked) call `useHeldOpen`, as does /terms-due, which `TermsAsk` holds open.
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
  const forgetOrphan = useMutation(api.users.forgetOrphan);
  // A session whose user row is gone (data reset): unlink its identities so the next sign-in makes a new user, then sign
  // out, or every screen waits on `me` forever.
  const orphaned = isAuthenticated && me === null;
  useEffect(() => {
    if (orphaned) void forgetOrphan().catch(() => {}).finally(() => signOut());
  }, [orphaned, forgetOrphan, signOut]);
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

/**
 * For the screens the gate holds open (/setup, /blocked): Android back leaves the app like on a tab root, instead of
 * popping the screen for the gate to push it again. iOS has no back there (`gestureEnabled: false`).
 */
export function useHeldOpen() {
  useFocusEffect(
    useCallback(() => {
      if (process.env.EXPO_OS !== 'android') return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        BackHandler.exitApp();
        return true;
      });
      return () => sub.remove();
    }, []),
  );
}
