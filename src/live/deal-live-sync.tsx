import { useConvexAuth } from 'convex/react';
import { useEffect } from 'react';

import { MIN } from '@convex/lib/time';

import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { formatTime } from '@/utils/format';

import { dealLiveState, END_SHOW_MS } from './deal-core';
import { dealLiveSaved, dealLiveShown, dealLiveSupported, endDealLive, startDealLive, updateDealLive } from './deal-live';

// Keeps the live surface of a secured deal in step with the redeem screen (docs/design/SYSTEM_INTEGRATION.md "Deal").
// Securing, activating, redeeming and giving back all happen on that screen, so it drives the surface (`useDealLive`);
// a deadline that passes with the phone locked is said by the surface itself, and `DealLiveSync` at the root clears
// what is left the next time the app runs. Never throws, never asks for a permission.
const native = process.env.EXPO_OS === 'ios' || process.env.EXPO_OS === 'android';

// One step at a time: a newer state must not overtake a start.
let queue = Promise.resolve();
const run = (step: () => Promise<void>) => {
  queue = queue.then(step).catch((e) => console.warn('deal live surface', e));
};

type Row = { claimedUntil: number | null; showUntil: number; time: number; perk: string; checkId: boolean; trial: boolean; placeName: string | null; groupSize: number; tier: { minGroupSize: number } | null };

/**
 * On the redeem screen: starts the surface once per redemption when it is secured, moves it on when it is activated,
 * and ends it with "Eingelöst." / "Abgelaufen.". `r`: `redemptions.get` (null: gone, e.g. given back); `state`: the
 * screen's own, so the surface and the screen change in the same moment.
 */
export function useDealLive(id: string, r: Row | null | undefined, state: 'claimed' | 'live' | 'done' | 'expired' | null) {
  const next = r && state ? dealLiveState(r, state, { mark: t('deal.tierShort', { count: r.tier?.minGroupSize ?? r.groupSize }), hm: formatTime }) : null;
  // A Place that is gone has no name: the surface still needs a title.
  const title: string = r?.placeName || t('live.deal.name');
  const key = r === undefined ? undefined : JSON.stringify(next);
  useEffect(() => {
    if (!native || key === undefined) return;
    run(async () => {
      const saved = dealLiveSaved();
      if (saved?.redemptionId !== id) {
        // Only a deal still running starts one, and it replaces an older deal's: only the newest runs.
        if (next && !next.end && dealLiveSupported()) await startDealLive(id, title, next);
        return;
      }
      // Started before: if it is gone the user swiped it away (or the system removed it), so it stays gone.
      if (!dealLiveShown(id) || JSON.stringify(saved.state) === key) return;
      if (!next || next.end) await endDealLive(next ?? undefined);
      else await updateDealLive(id, next);
    });
    // key stands for `next`: a new object with the same content must not run this again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, key, title]);
}

/** The claim was given back: the screen closes before the query says so. */
export function releaseDealLive(id: string) {
  if (native) run(async () => void (dealLiveSaved()?.redemptionId === id && (await endDealLive())));
}

/**
 * Mounted once at the root. Renders nothing. Clears a surface whose deadline passed while the redeem screen was not
 * open (the phone was locked, the app was closed), and any surface after a sign-out.
 */
export function DealLiveSync() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const now = useNow(MIN, native);
  const signedOut = !isLoading && !isAuthenticated;
  useEffect(() => {
    if (!native) return;
    run(async () => {
      const saved = dealLiveSaved();
      // An end the redeem screen is showing right now ("Eingelöst." for a moment) is left to run out by itself.
      if (!saved || saved.state.end || !dealLiveShown(saved.redemptionId)) return;
      if (signedOut || Date.now() >= saved.state.until + END_SHOW_MS) await endDealLive();
    });
  }, [now, signedOut]);
  return null;
}
