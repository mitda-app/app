import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { useAge } from '@/hooks/use-age';
import { useInterests } from '@/hooks/use-interests';
import { useMe } from '@/hooks/use-me';

import { syncWidgets, type WidgetViewer } from './index';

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
    const run = () => viewer.current && void syncWidgets(viewer.current);
    run();
    const sub = AppState.addEventListener('change', (state) => state !== 'inactive' && run());
    return () => sub.remove();
  }, [loaded, userId]);
  return null;
}
