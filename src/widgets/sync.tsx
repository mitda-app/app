import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { api } from '@convex/_generated/api';
import { HOUR } from '@convex/lib/time';
import { useAge } from '@/hooks/use-age';
import { useInterests } from '@/hooks/use-interests';
import { useMe } from '@/hooks/use-me';
import { queryClock } from '@/utils/clock';
import { convex } from '@/utils/convex';
import { guestToken, rememberedPlans } from '@/utils/guest';
import { forgetDeal, keepPlans } from '@/utils/kept-night-store';

import { syncWidgets, type WidgetViewer } from './index';

/** Back in front this soon after the last sync: nothing new to show yet, so no fetch and no write. */
const FRONT_GAP_MS = 5 * 60_000;

/**
 * What stands, kept for a start without reception, also for someone who never opened Pläne. Offline the queries wait and
 * the kept answer stays. A guest has no deals: signed out, the last one is forgotten.
 */
async function keepNight(authed: boolean) {
  if (!authed) forgetDeal();
  try {
    const [plans, rounds] = await Promise.all([
      convex.query(api.plans.mine, { tokens: rememberedPlans(), guestToken: guestToken() }),
      authed ? convex.query(api.rounds.mine, { now: queryClock(Date.now(), HOUR) }) : [],
    ]);
    keepPlans(plans, rounds);
  } catch (e) {
    console.warn('kept night: sync failed', e);
  }
}

/**
 * Keeps the home-screen widgets and the kept night (src/utils/kept-night.ts) current: writes them when the account has loaded, whenever the app comes to the front,
 * and once more when it leaves (what the person just did is then on the Home Screen they return to). Renders nothing.
 */
export function WidgetSync() {
  const me = useMe();
  const { age } = useAge();
  const interests = useInterests().ranked;
  const viewer = useRef<WidgetViewer | undefined>(undefined);
  const loaded = me !== undefined;
  const userId = me?._id;
  useEffect(() => {
    viewer.current = loaded ? { authed: !!me, age, interests, less: me?.less } : undefined;
  });
  useEffect(() => {
    if (!loaded) return;
    let syncedAt = 0;
    const run = () => {
      if (!viewer.current) return;
      syncedAt = Date.now();
      void syncWidgets(viewer.current);
      void keepNight(viewer.current.authed);
    };
    run();
    // Leaving always writes: it carries what was just done. Coming back only once the last sync is a while ago.
    const sub = AppState.addEventListener('change', (state) => (state === 'background' || (state === 'active' && Date.now() - syncedAt >= FRONT_GAP_MS)) && run());
    return () => sub.remove();
  }, [loaded, userId]);
  return null;
}
