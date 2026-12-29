import { useEffect, useState, useSyncExternalStore } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

const never = () => () => {};

/**
 * Static rendering has no color scheme: render 'light' on the server and while its HTML hydrates,
 * then the real value on the client. What mounts later has the real value from its first frame.
 */
export function useColorScheme() {
  // False only for a component that hydrates, also one in a boundary that hydrates late (`useHydrated` in motion.tsx, which
  // imports the theme and so cannot be imported here).
  const mounted = useSyncExternalStore(never, () => true, () => false);
  const [hasHydrated, setHasHydrated] = useState(mounted);
  // An effect (not `mounted` itself) so it flips only after the whole tree hydrated;
  // flipping earlier re-themes the header mid-hydration and leaves it stuck light.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setHasHydrated(true), []);
  const colorScheme = useRNColorScheme();
  return hasHydrated ? colorScheme : 'light';
}
