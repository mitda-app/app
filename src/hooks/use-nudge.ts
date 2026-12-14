import { useConvexAuth } from 'convex/react';
import { usePathname, useRouter, type Href } from 'expo-router';
import { useEffect } from 'react';

import { MIN } from '@convex/lib/time';
import { track } from '@/utils/funnel';
import { nudgeState, savePendingInvite } from '@/utils/guest';
import { canNudge, type NudgeTrigger } from '@/utils/nudge';

let shownThisSession = false;

/** What was tapped, shown in the sign-in sheet in place of the hand: its name and one line about it. */
export type AskThing = { title: string; sub?: string };
type Ask = { trigger: NudgeTrigger; thing?: AskThing; then?: () => void; at: number };

// The ask that is open (docs/tech/AUTH.md "Nudge"): the sheet reads what to show, and `ResumeAsk` finishes it after
// sign-in. Memory only: a reload (the web's way through a provider) drops it, and `ResumeInvite` leads back instead.
let pending: Ask | undefined;
/** Sign-in by mail takes a while (the inbox); after that the person has moved on and nothing runs behind their back. */
const KEPT = 10 * MIN;
export const pendingAsk = () => (pending && Date.now() - pending.at < KEPT ? pending : undefined);
export const clearAsk = () => {
  pending = undefined;
};

function open(ask: Omit<Ask, 'at'>, router: ReturnType<typeof useRouter>) {
  pending = { ...ask, at: Date.now() };
  track(`ask_${ask.trigger}`);
  router.push(`/nudge?from=${ask.trigger}` as Href);
}

/**
 * For an action that needs an account (join a round, save, follow; docs/tech/SOCIAL.md). Returns
 * `gate(trigger, thing, then)`: true when signed in; otherwise it opens the sign-in sheet with that action's copy and
 * returns false. `thing` (or just its name) is what was tapped: the sheet shows it. `then` is the action itself: it
 * runs once the person is signed in and back on the page, so the tap is not lost (call it yourself when `gate` is true).
 * Unlike the passive nudge it is never snoozed: the person asked for something. Web has no sheets: the welcome page,
 * which names the action and the thing in its reason line. The web also keeps the page that asked: a provider or an
 * emailed link comes back on a fresh page, and `ResumeInvite` leads back to it (`then` is lost there).
 */
export function useGate() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const router = useRouter();
  const pathname = usePathname();
  return (trigger: NudgeTrigger, thing?: string | AskThing, then?: () => void) => {
    if (isAuthenticated) return true;
    if (isLoading) return false;
    const shown = typeof thing === 'string' ? { title: thing } : thing;
    if (process.env.EXPO_OS !== 'web') open({ trigger, thing: shown, then }, router);
    else {
      savePendingInvite(pathname);
      router.push({ pathname: '/welcome', params: { from: trigger, ...(shown && { name: shown.title }) } });
    }
    return false;
  };
}

/**
 * Returns `nudge(trigger, thing)`: opens the sign-in sheet after a vote or a saved plan, if signed out and allowed
 * (src/utils/nudge.ts). shortcut: native only; the web vote page keeps its inline prompt, add web once sheets work there.
 */
export function useNudge() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const router = useRouter();
  return (trigger: NudgeTrigger, thing?: AskThing) => {
    if (process.env.EXPO_OS === 'web' || isLoading || isAuthenticated || shownThisSession) return;
    if (!canNudge(nudgeState(), trigger, Date.now())) return;
    shownThisSession = true;
    open({ trigger, thing }, router);
  };
}

const SIGNING_IN = ['/nudge', '/welcome', '/setup', '/auth/app'];

/**
 * Finishes what the sign-in sheet interrupted: once the person is signed in and back on the page that asked (the sheet
 * and setup are closed), the gated action runs. Counts the sign-in for its trigger. Renders nothing.
 * @use Mounted once in the root layout, inside the auth provider.
 * @not Anywhere else. Leading back to a page after a reload (`ResumeInvite`).
 */
export function ResumeAsk() {
  const { isAuthenticated } = useConvexAuth();
  const path = usePathname();
  useEffect(() => {
    if (!isAuthenticated || SIGNING_IN.includes(path)) return;
    const ask = pendingAsk();
    clearAsk();
    if (!ask) return;
    track(`askIn_${ask.trigger}`);
    ask.then?.();
  }, [isAuthenticated, path]);
  return null;
}
