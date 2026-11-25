import type { StyleProp, ViewStyle } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, radius, space, touchTarget, useBrand, type icons } from '@/constants/theme';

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
}: {
  label: string;
  icon?: keyof typeof icons;
  variant?: 'filled' | 'tonal' | 'plain';
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityRole?: 'button' | 'link';
}) {
  const brand = useBrand();
  const fg = variant === 'filled' ? brand.onAccent : variant === 'plain' ? brand.accent : colors.label;
  return (
    <Touchable
      accessibilityRole={accessibilityRole}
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
        style,
      ]}>
      {icon ? <Icon name={icon} size="inline" color={fg} /> : null}
      <ThemedText variant="label" style={{ color: fg }}>
        {label}
      </ThemedText>
    </Touchable>
  );
}
