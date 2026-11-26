import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';

import { railCard, space } from '@/constants/theme';

/**
 * A horizontal shelf of cards (COMPONENTS.md): bleeds to the screen edges, rests aligned with the content edge and
 * snaps card by card with the system's own scroll physics. Children are `itemWidth` wide (default `railCard`).
 */
export function Rail({ children, itemWidth = railCard }: { children: ReactNode; itemWidth?: number }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      decelerationRate="fast"
      snapToInterval={itemWidth + space.md}
      snapToAlignment="start"
      style={{ marginHorizontal: -space.lg }}
      contentContainerStyle={{ gap: space.md, paddingHorizontal: space.lg }}>
      {children}
    </ScrollView>
  );
}
