import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown, FadeInUp, FadeOutDown, FadeOutUp, LayoutAnimationConfig, useReducedMotion } from 'react-native-reanimated';

import { ThemedText, type ThemedTextProps } from '@/components/themed-text';
import { fadeIn, fadeOut, sprung, useHydrated } from '@/components/motion';
import { spring } from '@/constants/theme';

// Quick, because every tick of a wheel or stepper fires it.
const roll = (a: typeof FadeInUp | typeof FadeOutUp) => sprung(a, spring.fast);
const ROLL = {
  up: { entering: roll(FadeInUp), exiting: roll(FadeOutUp) },
  down: { entering: roll(FadeInDown), exiting: roll(FadeOutDown) },
  // Reduce Motion: a plain crossfade, the change still shows.
  fade: { entering: fadeIn, exiting: fadeOut },
};

/**
 * A number that rolls like an odometer when it changes (MOTION.md "Value change"): a higher value comes in from below,
 * a lower one from above. `value` decides the direction, `children` is what is shown ("21 Jahre"). Purpose: feedback.
 * @use Every number that changes while it is on screen: a count the user steps, a stat that updates live. Takes `ThemedText`'s props.
 * @not A number that never changes on screen (`ThemedText`). Words or a label that change in place (`Swap`). The − value + control (`Stepper`, which already rolls its number).
 * @limit No haptic of its own: the control that changes the number owns it. Reduce Motion: a crossfade.
 */
export function RollingNumber({ value, children, ...text }: { value: number | undefined; children: string } & Omit<ThemedTextProps, 'children'>) {
  const reduce = useReducedMotion();
  const hydrated = useHydrated();
  const [shown, setShown] = useState({ value, dir: 'up' as 'up' | 'down' });
  if (shown.value !== value) setShown({ value, dir: value !== undefined && shown.value !== undefined && value < shown.value ? 'down' : 'up' });
  const anim = ROLL[reduce ? 'fade' : shown.dir];
  return (
    // Clipped, so the digits vanish at the line's edge; the old number leaves out of the layout.
    // Nothing on the first frame: a count that is simply there doesn't roll.
    <View style={{ overflow: 'hidden' }}>
      <LayoutAnimationConfig skipEntering skipExiting>
        <Animated.View key={value ?? 'none'} entering={hydrated ? anim.entering : undefined} exiting={anim.exiting}>
          <ThemedText {...text} style={[{ fontVariant: ['tabular-nums'] }, text.style]}>
            {children}
          </ThemedText>
        </Animated.View>
      </LayoutAnimationConfig>
    </View>
  );
}
