import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp, FadeOut, FadeOutDown, FadeOutUp, ReduceMotion, useReducedMotion } from 'react-native-reanimated';

import { ThemedText, type ThemedTextProps } from '@/components/themed-text';
import { duration, ease } from '@/constants/theme';

// Quick, because every tick of a wheel or stepper fires it.
const roll = (a: typeof FadeInUp | typeof FadeOutUp) => a.duration(duration.small).easing(ease.out);
const ROLL = {
  up: { entering: roll(FadeInUp), exiting: roll(FadeOutUp) },
  down: { entering: roll(FadeInDown), exiting: roll(FadeOutDown) },
  // Reduce Motion: a plain crossfade, the change still shows.
  fade: { entering: FadeIn.duration(duration.small).reduceMotion(ReduceMotion.Never), exiting: FadeOut.duration(duration.small).reduceMotion(ReduceMotion.Never) },
};

/**
 * A number that rolls like an odometer when it changes (MOTION.md "Value change"): a higher value comes in from below,
 * a lower one from above. `value` decides the direction, `children` is what is shown ("21 Jahre"). Purpose: feedback.
 */
export function RollingNumber({ value, children, ...text }: { value: number | undefined; children: string } & Omit<ThemedTextProps, 'children'>) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState({ value, dir: 'up' as 'up' | 'down' });
  if (shown.value !== value) setShown({ value, dir: value !== undefined && shown.value !== undefined && value < shown.value ? 'down' : 'up' });
  const anim = ROLL[reduce ? 'fade' : shown.dir];
  return (
    // Clipped, so the digits vanish at the line's edge; the old number leaves out of the layout.
    <View style={{ overflow: 'hidden' }}>
      <Animated.View key={value ?? 'none'} entering={anim.entering} exiting={anim.exiting}>
        <ThemedText {...text} style={[{ fontVariant: ['tabular-nums'] }, text.style]}>
          {children}
        </ThemedText>
      </Animated.View>
    </View>
  );
}
