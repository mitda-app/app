import type { StyleProp, ViewStyle } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, radius, space, touchTarget, unfitOpacity, useBrand, type icons } from '@/constants/theme';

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
  disabled,
  busy,
  accessibilityLabel,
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
  /** Greyed and not pressable. `busy` is the same while its own action runs (screen readers hear "busy"). */
  disabled?: boolean;
  busy?: boolean;
  accessibilityLabel?: string;
}) {
  const brand = useBrand();
  const off = disabled || busy;
  const fg = tone ? colors[tone] : variant === 'filled' ? brand.onAccent : variant === 'plain' ? brand.accent : colors.label;
  return (
    <Touchable
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ ...accessibilityState, ...(off && { disabled: true }), ...(busy && { busy: true }) }}
      disabled={off}
      onPress={onPress}
      style={[
        {
          minHeight: touchTarget,
          paddingHorizontal: space.xl,
          flexDirection: 'row',
          gap: space.sm,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: radius.full,
          backgroundColor: variant === 'filled' ? brand.accent : variant === 'tonal' ? colors.fill : 'transparent',
        },
        off ? { opacity: unfitOpacity } : null,
        style,
      ]}>
      {icon ? <Icon name={icon} size="inline" color={fg} /> : null}
      <ThemedText variant="label" style={{ color: fg }}>
        {label}
      </ThemedText>
    </Touchable>
  );
}
