import { useEffect, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

import { spring, stagger } from '@/constants/theme';

/**
 * A row of a list that arrives (MOTION.md §3 "Arriving content"): the first `stagger.max` rows fade and rise in, each
 * `stagger.gap` after the one before. Later rows are just there, so nothing animates while scrolling.
 * `play` false hides the row again (its tab is in the background), so it comes in fresh on the next visit.
 * Reduce Motion: Reanimated skips the delay and the spring, the row is simply there.
 * @use Around each row or card of a list or page that appears, with the row's `index`: search results, the first rows of a feed.
 * @not Rows that come with scrolling or a live update (`itemLayoutAnimation={slide}`). A block that is only sometimes there (`Appear`). Text that changes in place (`Swap`). A whole list asked again (`useFadeThrough`).
 * @limit Only the first `stagger.max` rows animate. Pass `play` false while the row's tab is in the background.
 */
export function StaggerIn({ index, play = true, style: place, children }: { index: number; play?: boolean; /** Its place in the row it stands in (a cell of a grid). */ style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const staggered = index < stagger.max;
  const p = useSharedValue(staggered ? 0 : 1);
  useEffect(() => {
    // A row whose index moved past the staggered ones while hidden must not stay hidden.
    p.set(!staggered ? 1 : play ? withDelay(index * stagger.gap, withSpring(1, spring.default)) : 0);
  }, [p, play, index, staggered]);
  // The spring may overshoot a hair: fine for the rise, never for opacity.
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, p.get()), transform: [{ translateY: (1 - p.get()) * stagger.rise }] }));
  return <Animated.View style={[place, style]}>{children}</Animated.View>;
}
