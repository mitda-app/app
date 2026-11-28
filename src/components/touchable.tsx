import { useState } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { colors, duration, ease, unfitOpacity } from '@/constants/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const os = process.env.EXPO_OS;

export type TouchableProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** Full-width rows highlight instead of scaling (a scaling row reads as the screen squishing). */
  row?: boolean;
};

/**
 * Press feedback in each platform's uniform: iOS scales to 0.97, Android shows the M3 ripple, web dims.
 * Feedback on press-in, commit on press-out. Use for custom content pressables only; native controls bring their own.
 */
export function Touchable({ style, row, onPressIn, onPressOut, ...rest }: TouchableProps) {
  const off = !!rest.disabled;
  const [pressed, setPressed] = useState(false);
  const feedback: ViewStyle =
    os === 'ios' && !row
      ? { transform: [{ scale: pressed ? 0.97 : 1 }] }
      : os === 'android'
        ? { overflow: 'hidden' } // clips the ripple to the shape
        : { opacity: pressed ? 0.7 : 1 };
  return (
    <AnimatedPressable
      android_ripple={{ color: colors.fill, foreground: true }}
      pressRetentionOffset={16}
      onPressIn={(e) => {
        setPressed(true);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        setPressed(false);
        onPressOut?.(e);
      }}
      style={[
        style,
        feedback,
        row && pressed && os === 'ios' ? { backgroundColor: colors.fill } : null,
        // The one disabled look of every custom pressable.
        off ? { opacity: unfitOpacity } : null,
        // No backgroundColor: Reanimated CSS transitions can't interpolate PlatformColor (colors.fill) and throw.
        { transitionProperty: ['transform', 'opacity'], transitionDuration: duration.press, transitionTimingFunction: ease.cssOut },
      ]}
      {...rest}
    />
  );
}
