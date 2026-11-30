import { useSyncExternalStore, type ReactNode } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { useHydrated } from '@/components/motion';
import { EdgeMask, ScrollHint, useScrollHints } from '@/components/scroll-hint';
import { MaxContentWidth, railCard, space } from '@/constants/theme';

/**
 * A horizontal shelf of cards (COMPONENTS.md): bleeds to the screen edges, rests aligned with the content edge and
 * snaps card by card with the system's own scroll physics. Children are `itemWidth` wide (default `railCard`).
 * Web, wider than the content column: the screen edge is far away, so the rail stays in the column, runs out softly at
 * its edges (`EdgeMask`) and, for a mouse, the chevrons are buttons that move it one card.
 * @use A sideways shelf of cards inside a page with `pageContent` padding: picks, saved things, links (`RailCard`, `LinkCard`).
 * @not A hand-built horizontal `ScrollView` of cards. A scrolling row of controls such as chips or days (`DayStrip`, or `ScrollHint` with `EdgeMask`). A long list: go vertical with a virtualized list.
 * @limit Not virtualized: cap what goes in. Children must be `itemWidth` wide. It bleeds by the page's side padding (`space.lg`), so it needs a parent with that padding.
 */
export function Rail({ children, itemWidth = railCard }: { children: ReactNode; itemWidth?: number }) {
  const { width } = useWindowDimensions();
  // After hydration: the server's HTML knows no window, and the first client render must match it.
  const wide = useHydrated() && process.env.EXPO_OS === 'web' && width > MaxContentWidth;
  if (wide) return <ColumnRail itemWidth={itemWidth}>{children}</ColumnRail>;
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

const noop = () => () => {};

function ColumnRail({ children, itemWidth }: { children: ReactNode; itemWidth: number }) {
  const { scroll, more, offset } = useScrollHints();
  const mouse = useSyncExternalStore(noop, () => matchMedia('(pointer: fine)').matches, () => false);
  const step = (dir: number) => scroll.ref.current?.scrollTo({ x: Math.max(0, offset.get() + dir * (itemWidth + space.md)), animated: true });
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <EdgeMask more={more}>
        <Animated.ScrollView {...scroll} horizontal showsHorizontalScrollIndicator={false} snapToInterval={itemWidth + space.md} snapToAlignment="start" contentContainerStyle={{ gap: space.md }}>
          {children}
        </Animated.ScrollView>
      </EdgeMask>
      <ScrollHint side="left" show={more.left} onPress={mouse ? () => step(-1) : undefined} />
      <ScrollHint side="right" show={more.right} onPress={mouse ? () => step(1) : undefined} />
    </View>
  );
}
