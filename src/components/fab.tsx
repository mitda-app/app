import { createContext, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { LayoutAnimationConfig, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { fadeIn, fadeOut, slide, Swap } from '@/components/motion';
import { Sheen } from '@/components/sheen';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, fab, loading, pressedCorner, radius, shadow, space, spring, useBrand, type icons } from '@/constants/theme';

/*
 * Built in React Native, not with @expo/ui's Compose `ExtendedFloatingActionButton` / `HorizontalFloatingToolbar`:
 * their icons are XML vector drawables (a second icon set beside the theme's `icons`), the FAB has no busy or disabled
 * state (sharing a plan needs one), and the toolbar takes our content (a rolling count, `IconButton`s) only through
 * nested `RNHostView`s. Sizes and shapes follow the M3 Expressive spec; the press ripple is `Touchable`'s.
 */

/**
 * Android's primary action (M3 Expressive): the extended FAB in the brand accent, bottom right. Squares off while
 * pressed. `expanded={false}` folds it to the icon (a list scrolled down); the label fades and the shape glides.
 * @use Android only: the one main action of a screen that floats over its content: the plan tray's "Wer ist mitda?", a `DetailPage`'s filled bar button, a dashboard list's "Neu" (`AdminScreen` `add`).
 * @not iOS and web (their uniform is a filled `Button` or a glass capsule, PLATFORMS.md "Primary action"). A second action (`FloatingToolbar` with `IconButton`s). An action in a row of content (`Button`).
 * @limit One per screen; it counts as the screen's filled control. Caller positions it (bottom right, above the system bar inset). Without `icon` it cannot fold.
 */
export function Fab({
  icon,
  label,
  onPress,
  expanded = true,
  busy,
  disabled,
  accessibilityLabel,
  accessibilityState,
}: {
  icon?: keyof typeof icons;
  label: string;
  onPress?: () => void;
  expanded?: boolean;
  /** Not pressable while its action runs; screen readers hear "busy". */
  busy?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityState?: { checked?: boolean };
}) {
  const brand = useBrand();
  const pressed = useSharedValue(false);
  // M3 Expressive: the shape squares off while pressed, on the effects spring like `Button` (Compose: no bounce; Reduce Motion: Reanimated snaps it).
  const shape = useAnimatedStyle(() => ({ borderRadius: withSpring(pressed.get() ? pressedCorner.md : radius.lg, spring.effects) }));
  // Not ready drops the accent for the tonal fill, as `Button` does on Android.
  const off = disabled && !busy;
  const fg = off ? colors.label : brand.onAccent;
  const open = expanded || !icon;
  return (
    // The pill is this wrapper, so its width glides when the label comes or goes (the pressable inside would snap).
    // It clips the label and the ripple; an outset shadow is drawn outside the clip.
    <Animated.View
      layout={slide}
      style={[{ overflow: 'hidden', borderCurve: 'continuous', backgroundColor: off ? colors.fill : brand.accent, boxShadow: off ? undefined : shadow.fab }, shape]}>
      <Touchable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ ...accessibilityState, disabled: !!(disabled || busy), busy: !!busy }}
        disabled={disabled || busy}
        onPress={onPress}
        onPressIn={() => pressed.set(true)}
        onPressOut={() => pressed.set(false)}
        ripple={fg}
        style={{ minWidth: fab.size, minHeight: fab.size, paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: open && icon ? space.sm : 0 }}>
        {busy ? <Sheen color={brand.onAccent} light={loading.onAccent} delay={loading.busy} /> : null}
        {icon ? <Icon name={icon} size="button" color={fg} /> : null}
        {/* The label fades only when it folds or unfolds, not when the button first shows. */}
        <LayoutAnimationConfig skipEntering>
          {open ? (
            <Animated.View entering={fadeIn} exiting={fadeOut}>
              <Swap id={label}>
                <ThemedText variant="label" numberOfLines={1} style={{ color: fg }}>
                  {label}
                </ThemedText>
              </Swap>
            </Animated.View>
          ) : null}
        </LayoutAnimationConfig>
      </Touchable>
    </Animated.View>
  );
}

/** True inside a `FloatingToolbar`: icon buttons there drop their grey disc (M3 toolbar icons sit on the toolbar itself). */
export const OnToolbar = createContext(false);

/**
 * Android's floating toolbar (M3 Expressive): a tonal pill, a step above the page and without a shadow, holding a
 * screen's quiet actions beside its `Fab`.
 * @use Android only: the quiet actions that float with a `Fab` (clear the plan and its count, save and share on a `DetailPage`).
 * @not iOS and web (a glass or solid capsule, `DetailPage`'s own bar). The main action (`Fab`). A row of chips or filters in content.
 * @limit A few `IconButton`s and at most one short text. Caller positions it, bottom left, on the `Fab`'s line.
 */
export function FloatingToolbar({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      style={[
        { minHeight: fab.toolbar, flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.sm, borderRadius: radius.full, backgroundColor: colors.surfaceRaised },
        style,
      ]}>
      <OnToolbar value>{children}</OnToolbar>
    </View>
  );
}
