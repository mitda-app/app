import { View, type ColorValue, type StyleProp, type ViewStyle } from 'react-native';

import { Icon } from '@/components/icon';
import { Touchable } from '@/components/touchable';
import { colors, control, radius, touchTarget, type iconSize, type icons } from '@/constants/theme';

/**
 * Round icon-only button, always a full touch target (`sm` through hitSlop). `fill` sits on a grey disc (close, stepper), `plain` has none (row
 * accessories, card corners). The label is required: it is all a screen reader gets.
 * @use A button that is only an icon: close, a stepper's ends, a row's accessory, a card's corner. `fill` on a grey disc, `plain` without one.
 * @not An action with room for its words (`Button`, with `icon`). A glyph that does nothing (`Icon`). The ··· of a page (`PageMenu`). A back button: the native bar draws it.
 * @limit `label` is required. Always a full touch target; `sm` only in a row of chips.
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
  const button = (
    <Touchable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ ...accessibilityState, disabled: !!disabled }}
      disabled={disabled}
      hitSlop={size === 'sm' ? control.slop : undefined}
      onPress={onPress}
      ripple={color}
      style={[
        // min, not fixed: the glyph grows with the font scale on Android.
        { minWidth: control[size], minHeight: control[size], alignItems: 'center', justifyContent: 'center', borderRadius: radius.full },
        variant === 'fill' ? { backgroundColor: background } : null,
        style,
      ]}>
      <Icon name={icon} size={glyph} color={disabled ? colors.tertiaryLabel : color} />
    </Touchable>
  );
  // Android takes no touch outside the parent, so the hitSlop of a small one needs a parent of the full target (48 dp).
  return size === 'sm' && process.env.EXPO_OS === 'android' ? <View style={{ minWidth: touchTarget, minHeight: touchTarget, alignItems: 'center', justifyContent: 'center' }}>{button}</View> : button;
}
