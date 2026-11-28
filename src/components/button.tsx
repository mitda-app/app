import { useEffect, useRef } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { Swap } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, control, ease, radius, space, useBrand, wave, type icons } from '@/constants/theme';

/**
 * Content-layer button. Capsule on every platform (HIG capsule = M3 Expressive round button).
 * `filled` uses the brand accent: max one per screen. Inside native trees (sheets, forms) use `@expo/ui` Button.
 */
export function Button({
  label,
  icon,
  variant = 'filled',
  onPress,
  style,
  accessibilityRole = 'button',
  accessibilityState,
  tone,
  color,
  disabled,
  busy,
  accessibilityLabel,
  wiggle,
}: {
  label: string;
  icon?: keyof typeof icons;
  variant?: 'filled' | 'tonal' | 'plain';
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityRole?: 'button' | 'link';
  accessibilityState?: { checked?: boolean; disabled?: boolean; expanded?: boolean };
  /** Text colour override for `plain`: quieter (the email option under the sign-in buttons) or destructive. */
  tone?: 'secondaryLabel' | 'destructive';
  /** Text colour on a brand surface (poster cards), where the accent would not read. */
  color?: string;
  /** Greyed and not pressable. `busy` is the same while its own action runs (screen readers hear "busy"). */
  disabled?: boolean;
  busy?: boolean;
  accessibilityLabel?: string;
  /** The icon rings once, on the hand's wave beat, when it changes (the bell when you follow). Rare moments only. */
  wiggle?: boolean;
}) {
  const brand = useBrand();
  const reduce = useReducedMotion();
  const tilt = useSharedValue(0);
  const shown = useRef(icon);
  useEffect(() => {
    if (shown.current === icon) return;
    shown.current = icon;
    if (wiggle && !reduce) tilt.set(withSequence(...wave.angles.map((a) => withTiming(a, { duration: wave.beat, easing: ease.inOut }))));
  }, [icon, wiggle, reduce, tilt]);
  const ring = useAnimatedStyle(() => ({ transform: [{ rotate: `${tilt.get()}deg` }] }));
  const off = disabled || busy;
  const fg = color ?? (tone ? colors[tone] : variant === 'filled' ? brand.onAccent : variant === 'plain' ? brand.accent : colors.label);
  return (
    <Touchable
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ ...accessibilityState, ...(off && { disabled: true }), ...(busy && { busy: true }) }}
      disabled={off}
      onPress={onPress}
      style={[
        {
          minHeight: control.md,
          paddingHorizontal: space.xl,
          flexDirection: 'row',
          gap: space.sm,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: radius.full,
          backgroundColor: variant === 'filled' ? brand.accent : variant === 'tonal' ? colors.fill : 'transparent',
        },
        style,
      ]}>
      {icon ? (
        <Animated.View style={[{ transformOrigin: '50% 20%' }, ring]}>
          <Icon name={icon} size="inline" color={fg} />
        </Animated.View>
      ) : null}
      {/* A label that changes ("23 Sachen zeigen" → "8 Sachen zeigen") cross-fades. */}
      <Swap id={label}>
        <ThemedText variant="label" style={{ color: fg }}>
          {label}
        </ThemedText>
      </Swap>
    </Touchable>
  );
}
