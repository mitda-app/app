import { useEffect, useRef, type ReactNode } from 'react';
import type { Href } from 'expo-router';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { Swap } from '@/components/motion';
import { Sheen } from '@/components/sheen';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, control, ease, loading, pressedCorner, radius, space, useBrand, wave, type icons } from '@/constants/theme';

/** The bell's ring around the icon (`wiggle`): once, each time `icon` changes. */
function Wiggle({ icon, children }: { icon: keyof typeof icons; children: ReactNode }) {
  const reduce = useReducedMotion();
  const tilt = useSharedValue(0);
  const shown = useRef(icon);
  useEffect(() => {
    if (shown.current === icon) return;
    shown.current = icon;
    if (!reduce) tilt.set(withSequence(...wave.angles.map((a) => withTiming(a, { duration: wave.beat, easing: ease.inOut }))));
  }, [icon, reduce, tilt]);
  const ring = useAnimatedStyle(() => ({ transform: [{ rotate: `${tilt.get()}deg` }] }));
  return <Animated.View style={[{ transformOrigin: '50% 20%' }, ring]}>{children}</Animated.View>;
}

/**
 * Content-layer button. Capsule on every platform (HIG capsule = M3 Expressive round button); on Android it squares off while pressed.
 * `filled` uses the brand accent: max one per screen. Inside native trees (sheets, forms) use `@expo/ui` Button.
 * @use An action or a link with a text label in content: `filled` for the screen's one main action, `tonal` for a second one, `plain` for a quiet or destructive one.
 * @not Icon only (`IconButton`). A filter or toggle (`Chip`). A line in a group that leads somewhere (`ListRow`). Inside an `@expo/ui` tree: its own Button. A capsule hand-built from `Touchable`: extend this instead.
 * @limit Max one `filled` per screen, never two equal buttons side by side. Not ready is `disabled`, never a variant swap. `busy` comes from `useRun`, which also owns the haptic.
 */
export function Button({
  label,
  icon,
  variant = 'filled',
  onPress,
  href,
  style,
  accessibilityRole = 'button',
  accessibilityState,
  tone,
  color,
  disabled,
  busy,
  accessibilityLabel,
  wiggle,
  truncate,
}: {
  label: string;
  icon?: keyof typeof icons;
  variant?: 'filled' | 'tonal' | 'plain';
  /** Either: what it does, or where it leads (`href`: a real link on the web, see `Touchable`). */
  onPress?: () => void;
  href?: Href;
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
  /** One line, cut with an ellipsis: a name in a tight spot (the home by a section header). */
  truncate?: boolean;
}) {
  const brand = useBrand();
  const off = disabled || busy;
  // Disabled (not busy) is one opaque look, never a faded one: a filled button drops the accent for the tonal fill, as M3
  // does, and the label turns tertiary. Half an accent read as see-through on glass and a plain one as a broken link.
  const unready = !!disabled && !busy;
  const look = unready && variant === 'filled' ? 'tonal' : variant;
  const fg = unready && !color ? colors.tertiaryLabel : color ?? (tone ? colors[tone] : look === 'filled' ? brand.onAccent : look === 'plain' ? brand.accent : colors.label);
  const glyph = icon ? <Icon name={icon} size="body" color={fg} /> : null;
  return (
    <Touchable
      accessibilityRole={accessibilityRole}
      // Android: RN only rewrites the content description while it has something to say, so without a label the "busy"
      // from the last press would stay (A42).
      accessibilityLabel={accessibilityLabel ?? (process.env.EXPO_OS === 'android' ? label : undefined)}
      // Both always stated: TalkBack keeps the last "busy" it heard when the key is left out (A42).
      accessibilityState={{ ...accessibilityState, disabled: !!(off || accessibilityState?.disabled), busy: !!busy }}
      disabled={off}
      // A brand-surface colour has no tertiary of its own: there the dim stays.
      ownOff={unready && !color}
      onPress={onPress}
      href={href}
      ripple={fg}
      // Android squares off while pressed: `control.md` (48 dp) is an M3 small button (`pressedCorner`).
      morph={pressedCorner.sm}
      style={[
        {
          minHeight: control.md,
          paddingHorizontal: space.xl,
          flexDirection: 'row',
          gap: space.sm,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: radius.full,
          backgroundColor: look === 'filled' ? brand.accent : look === 'tonal' ? colors.fill : 'transparent',
        },
        style,
      ]}>
      {/* Its own action runs: a light sweeps the pill, once it takes longer than a blink. */}
      {busy ? <Sheen color={look === 'filled' || color ? brand.onAccent : undefined} light={look === 'filled' || color ? loading.onAccent : undefined} delay={loading.busy} corner={radius.full} /> : null}
      {icon && wiggle ? <Wiggle icon={icon}>{glyph}</Wiggle> : glyph}
      {/* A label that changes ("23 Sachen zeigen" → "8 Sachen zeigen") cross-fades. */}
      <Swap id={label} style={truncate ? { flexShrink: 1 } : undefined}>
        <ThemedText variant="label" numberOfLines={truncate ? 1 : undefined} style={{ color: fg }}>
          {label}
        </ThemedText>
      </Swap>
    </Touchable>
  );
}
