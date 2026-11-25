import { useEffect, useState } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

/**
 * Static rendering has no color scheme: render 'light' on the server and during hydration,
 * then the real value on the client.
 */
export function useColorScheme() {
  const [hasHydrated, setHasHydrated] = useState(false);
  // An effect (not useSyncExternalStore) so it flips only after the whole tree hydrated;
  // flipping earlier re-themes the header mid-hydration and leaves it stuck light.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setHasHydrated(true), []);
  const colorScheme = useRNColorScheme();
  return hasHydrated ? colorScheme : 'light';
}
