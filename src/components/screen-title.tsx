import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { space, touchTarget } from '@/constants/theme';

/**
 * Top padding for a tab's root screen. These screens have no bar: the title is content, right at the top.
 * `scrolls`: an iOS scroll view already insets itself for the status bar.
 */
export function useTitleInset(scrolls = true) {
  const insets = useSafeAreaInsets();
  return (scrolls && process.env.EXPO_OS === 'ios' ? 0 : insets.top) + space.sm;
}

/** The one title style of every tab: the display font, one line, an optional control on the right. */
export function ScreenTitle({ children, accessory }: { children: string; accessory?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: touchTarget }}>
      <ThemedText variant="display" accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ flex: 1 }}>
        {children}
      </ThemedText>
      {accessory}
    </View>
  );
}
