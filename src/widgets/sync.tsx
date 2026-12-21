import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { useAge } from '@/hooks/use-age';
import { useInterests } from '@/hooks/use-interests';
import { useMe } from '@/hooks/use-me';

import { syncWidgets, type WidgetViewer } from './index';

/** Back in front this soon after the last sync: nothing new to show yet, so no fetch and no write. */
const FRONT_GAP_MS = 5 * 60_000;

/**
 * Keeps the home-screen widgets current: writes them when the account has loaded, whenever the app comes to the front,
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
    };
    run();
    // Leaving always writes: it carries what was just done. Coming back only once the last sync is a while ago.
    const sub = AppState.addEventListener('change', (state) => (state === 'background' || (state === 'active' && Date.now() - syncedAt >= FRONT_GAP_MS)) && run());
    return () => sub.remove();
  }, [loaded, userId]);
  return null;
}
