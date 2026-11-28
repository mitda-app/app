import type { ColorValue, StyleProp, ViewStyle } from 'react-native';

import { Icon } from '@/components/icon';
import { Touchable } from '@/components/touchable';
import { colors, control, radius, type iconSize, type icons } from '@/constants/theme';

/**
 * Round icon-only button, always a full touch target (`sm` through hitSlop). `fill` sits on a grey disc (close, stepper), `plain` has none (row
 * accessories, card corners). The label is required: it is all a screen reader gets.
 */
export function IconButton({
  icon,
  label,
  onPress,
  variant = 'fill',
  size = 'md',
  iconSize: glyph = 'inline',
  color = colors.label,
  background = colors.fill,
  disabled,
  accessibilityState,
  style,
}: {
  icon: keyof typeof icons;
  label: string;
  onPress: () => void;
  variant?: 'fill' | 'plain';
  /** `sm`: as high as a chip, for a row of chips; hitSlop makes up the touch target. */
  size?: 'sm' | 'md' | 'lg';
  iconSize?: keyof typeof iconSize;
  color?: ColorValue;
  /** Disc colour of `fill`, for brand surfaces. */
  background?: ColorValue;
  disabled?: boolean;
  accessibilityState?: { checked?: boolean; selected?: boolean; expanded?: boolean };
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Touchable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ ...accessibilityState, disabled: !!disabled }}
      disabled={disabled}
      hitSlop={size === 'sm' ? control.slop : undefined}
      onPress={onPress}
      style={[
        { width: control[size], height: control[size], alignItems: 'center', justifyContent: 'center', borderRadius: radius.full },
        variant === 'fill' ? { backgroundColor: background } : null,
        style,
      ]}>
      <Icon name={icon} size={glyph} color={disabled ? colors.tertiaryLabel : color} />
    </Touchable>
  );
}
