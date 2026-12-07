import { useConvexAuth } from 'convex/react';
import { usePathname, useRouter, type Href } from 'expo-router';

import { nudgeState, savePendingInvite } from '@/utils/guest';
import { canNudge, type NudgeTrigger } from '@/utils/nudge';

let shownThisSession = false;

/**
 * For an action that needs an account (join a round, save, follow; docs/tech/SOCIAL.md). Returns `gate(trigger)`:
 * true when signed in; otherwise it opens the sign-in sheet with that action's copy and returns false.
 * Unlike the passive nudge it is never snoozed: the person asked for something. Web has no sheets: the welcome page,
 * which names the action and `name` (what was tapped: the place followed, the event saved) in its reason line. The web
 * also keeps the page that asked: a provider or an emailed link comes back on a fresh page, and `ResumeInvite` leads
 * back to it.
 */
export function useGate() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const router = useRouter();
  const pathname = usePathname();
  return (trigger: NudgeTrigger, name?: string) => {
    if (isAuthenticated) return true;
    if (isLoading) return false;
    if (process.env.EXPO_OS !== 'web') router.push(`/nudge?from=${trigger}` as Href);
    else {
      savePendingInvite(pathname);
      router.push({ pathname: '/welcome', params: { from: trigger, ...(name && { name }) } });
    }
    return false;
  };
}

/**
 * Returns `nudge(trigger)`: opens the sign-in sheet after a vote, a deal or a saved plan, if signed out and allowed
 * (src/utils/nudge.ts). shortcut: native only; the web vote page keeps its inline prompt, add web once sheets work there.
 */
export function useNudge() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const router = useRouter();
  return (trigger: NudgeTrigger) => {
    if (process.env.EXPO_OS === 'web' || isLoading || isAuthenticated || shownThisSession) return;
    if (!canNudge(nudgeState(), trigger, Date.now())) return;
    shownThisSession = true;
    router.push(`/nudge?from=${trigger}` as Href);
  };
}
