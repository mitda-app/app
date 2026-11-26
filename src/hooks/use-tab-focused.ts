import { useNavigation } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

/**
 * Whether this screen's tab is the selected one. Unlike useIsFocused it stays true while anything is pushed on top:
 * a sheet or page on the root stack also blurs the tab, but leaves the selected tab as it was, and only a real tab
 * switch moves it. So coming back from a detail page or the filter sheet doesn't count as a new visit.
 */
export function useTabFocused() {
  const tab = useNavigation().getParent();
  const [focused, setFocused] = useState(() => tab?.isFocused() ?? true);
  // The tab bar's selected index while this tab was last on screen.
  const index = useRef(tab?.isFocused() ? tab.getState().index : undefined);
  useEffect(() => {
    if (!tab) return;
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
