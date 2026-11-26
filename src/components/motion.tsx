import { useEffect, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';

import { duration, pop, spring } from '@/constants/theme';

/**
 * A block that is only sometimes there (an expanded tray, a tier card, a hint): it fades in and out instead of popping,
 * and siblings that are wrapped in `Appear` too slide to their new place. Purpose: state. Reduce Motion: Reanimated drops it.
 * Not for rows of a virtualized list (MOTION.md §7).
 */
export function Appear({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Animated.View entering={FadeIn.duration(duration.small)} exiting={FadeOut.duration(duration.small)} layout={LinearTransition.duration(duration.small)} style={style}>
      {children}
    </Animated.View>
  );
}

/**
 * Arrival pop for the rare moments (MOTION.md "Delight moments"): plays each time `play` turns true.
 * Text and cards dip to `pop.from` and settle at 1, never past it (scaled-up text blurs). `art` (the hand, a sticker,
 * the logo) may overshoot to `pop.art`. Purpose: delight. Reduce Motion: nothing moves.
 */
export function Pop({ play, art, children, style }: { play: boolean; art?: boolean; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduce = useReducedMotion();
  const scale = useSharedValue(1);
  useEffect(() => {
    if (!play || reduce) return;
    scale.set(
      art
        ? withSequence(withSpring(pop.art, spring.expressiveFast), withSpring(1, spring.expressive))
        : withSequence(withSpring(pop.from, spring.fast), withSpring(1, spring.expressive)),
    );
  }, [play, art, reduce, scale]);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}
