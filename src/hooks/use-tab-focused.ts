import { useNavigation } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import type { UseStep } from '@convex/lib/pulse';
import { trackUse } from '@/utils/funnel';

/**
 * Whether this screen's tab is the selected one. Unlike useIsFocused it stays true while anything is pushed on top:
 * a sheet or page on the root stack also blurs the tab, but leaves the selected tab as it was, and only a real tab
 * switch moves it. So coming back from a detail page or the filter sheet doesn't count as a new visit.
 */
export function useTabFocused() {
  const tab = useNavigation().getParent();
  // Tabs mount when first selected, so true; the effect corrects it (reading navigation state in render is stale).
  const [focused, setFocused] = useState(true);
  // The tab bar's selected index while this tab was last on screen.
  const index = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!tab) return;
    // Once, on mount, and a change only for a tab mounted unselected: no cascade.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFocused(tab.isFocused());
    if (tab.isFocused()) index.current = tab.getState().index;
    const off = [
      tab.addListener('focus', () => {
        index.current = tab.getState().index;
        setFocused(true);
      }),
      tab.addListener('blur', () => {
        if (tab.getState().index !== index.current) setFocused(false);
      }),
    ];
    return () => off.forEach((f) => f());
  }, [tab]);
  return focused;
}

/** Counts a tab as used once it is really the one on screen, not just mounted under a deep link (`trackUse`: once per session). */
export function useTabUse(step: UseStep) {
  const tab = useNavigation().getParent();
  useEffect(() => {
    if (!tab) return;
    if (tab.isFocused()) trackUse(step);
    return tab.addListener('focus', () => trackUse(step));
  }, [tab, step]);
}
