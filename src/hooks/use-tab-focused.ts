import { useNavigation } from 'expo-router';
import { useEffect, useState } from 'react';

/**
 * Whether this screen's tab is the one on screen. Unlike useIsFocused it stays true while a detail page is pushed
 * on top inside the tab, so coming back from a detail doesn't count as a new visit.
 */
export function useTabFocused() {
  const tab = useNavigation().getParent();
  // A tab root mounts when its tab is first opened.
  const [focused, setFocused] = useState(true);
  useEffect(() => {
    if (!tab) return;
    const off = [tab.addListener('focus', () => setFocused(true)), tab.addListener('blur', () => setFocused(false))];
    return () => off.forEach((f) => f());
  }, [tab]);
  return focused;
}
