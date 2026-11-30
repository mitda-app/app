import { Link, router, type Href } from 'expo-router';
import { useState, type ComponentProps, type ComponentType } from 'react';
import { Linking, Pressable, type AccessibilityRole, type AccessibilityState, type ColorValue, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { colors, duration, ease, stateLayer, unfitOpacity } from '@/constants/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const os = process.env.EXPO_OS;
const press = { duration: duration.press, easing: ease.out };
const external = (href: string) => /^[a-z][a-z\d+.-]*:/i.test(href);

export type TouchableProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** Full-width rows highlight instead of scaling (a scaling row reads as the screen squishing). */
  row?: boolean;
  /**
   * Where it leads. Web renders a real link (in-app paths through expo-router's `Link`, other URLs in a new tab,
   * `mailto:` / `tel:` in place), which navigates by itself: `onPress` is not called there. Native calls `onPress`,
   * or opens `href` when there is none.
   */
  href?: Href;
  /** Android: the state layer's colour, the content colour of the surface (`onAccent` on a filled button). */
  ripple?: ColorValue;
};

/** Web: react-native-web drops `accessibilityState` and knows no `togglebutton`, so they go out as ARIA here, once. */
function webAria(role: AccessibilityRole | undefined, state: AccessibilityState | undefined, row: boolean | undefined, dataSet: object | undefined) {
  const toggle = role === 'togglebutton';
  const aria = {
    ...(toggle ? { role: 'button', 'aria-pressed': !!state?.checked } : { 'aria-checked': state?.checked }),
    'aria-selected': state?.selected,
    'aria-expanded': state?.expanded,
    'aria-busy': state?.busy,
  };
  return {
    // Only what the state says, so ARIA the caller set itself stays.
    ...Object.fromEntries(Object.entries(aria).filter(([, v]) => v !== undefined)),
    // Hover and focus styles in global.css ("Focus and hover") find every pressable by this.
    dataSet: { ...dataSet, touch: row ? 'row' : 'on' },
  };
}

/** Web: an `<a>` to another site opens a new tab; mail and phone links open their app in place (no empty tab). */
const anchor = (href: string) => ({ href, hrefAttrs: /^(mailto|tel):/i.test(href) ? undefined : { target: '_blank', rel: 'noopener' } }) as object;
const open = (href: Href) => (typeof href === 'string' && external(href) ? Linking.openURL(href) : router.push(href));

type AnimatedPressableProps = ComponentProps<typeof AnimatedPressable>;
/**
 * Web: `Link asChild`'s Slot spreads its child's `style` into one object, which turns a style array (and the animated
 * style in it) into indexed keys React can't set. The child takes the array as `look` and drops the Slot's own style.
 */
function LinkTarget({ look, style: _slot, ...props }: AnimatedPressableProps & { look: AnimatedPressableProps['style'] }) {
  return <AnimatedPressable {...props} style={look} />;
}

/**
 * Press feedback in each platform's uniform: iOS scales to 0.97, Android shows the M3 ripple (a state layer in the
 * content colour, clipped to the shape), web dims and gets a hover layer and the focus ring from global.css.
 * Feedback on press-in, commit on press-out. Use for custom content pressables only; native controls bring their own.
 * The scale and the dim run on the UI thread, so a press doesn't re-render the pressable.
 * @use The pressable around custom content: a card, a tile, a picture, a link (`href`). `row` for full-width rows.
 * @not React Native's `Pressable` or `TouchableOpacity` in a screen. A labelled action (`Button`), an icon-only one (`IconButton`), a row in a group (`ListRow`), a filter (`Chip`). Native controls: they bring their own feedback.
 * @limit A full touch target (`touchTarget`; `hitSlop` when the visual is smaller). No haptic of its own. On web with `href` it navigates by itself and `onPress` is not called.
 */
export function Touchable({ style, row, href, ripple, onPress, onPressIn, onPressOut, ...rest }: TouchableProps) {
  const off = !!rest.disabled;
  const scales = os === 'ios' && !row;
  const dims = os === 'web';
  const pressed = useSharedValue(false);
  // An iOS row highlights in a platform colour, which can't go through the UI thread: only those re-render on press.
  const [lit, setLit] = useState(false);
  const lights = os === 'ios' && !!row;
  const feedback = useAnimatedStyle(() =>
    scales
      ? { transform: [{ scale: withTiming(pressed.get() ? 0.97 : 1, press) }] }
      : dims
        ? // The one disabled look of every custom pressable, here too: this style owns the opacity on the web.
          { opacity: withTiming(off ? unfitOpacity : pressed.get() ? 0.7 : 1, press) }
        : {},
  );
  const link = dims && href != null;
  const out = link && typeof href === 'string' && external(href) ? href : null;
  const slotted = link && !out;
  const look = [
    style,
    os === 'android' ? { overflow: 'hidden' as const } : null, // clips the ripple to the shape
    lit ? { backgroundColor: colors.fill } : null,
    // The one disabled look of every custom pressable.
    off ? { opacity: unfitOpacity } : null,
    // Changes to the caller's own transform and opacity still ease, except the property the press owns.
    // Native: no backgroundColor, Reanimated CSS transitions can't interpolate PlatformColor (colors.fill) and throw;
    // on the web it is plain CSS. boxShadow is the web's hover layer (global.css), so it eases in like the press.
    { transitionProperty: scales ? 'opacity' : dims ? ['transform', 'boxShadow', 'backgroundColor'] : ['transform', 'opacity'], transitionDuration: duration.press, transitionTimingFunction: ease.cssOut },
    feedback,
  ] as AnimatedPressableProps['style'];
  const Target = (slotted ? LinkTarget : AnimatedPressable) as ComponentType<AnimatedPressableProps>;
  const pressable = (
    <Target
      android_ripple={{ color: ripple ?? colors.label, alpha: stateLayer, foreground: true }}
      pressRetentionOffset={16}
      onPress={link ? undefined : href != null && !onPress ? () => void open(href) : onPress}
      onPressIn={(e) => {
        pressed.set(true);
        if (lights) setLit(true);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        pressed.set(false);
        if (lights) setLit(false);
        onPressOut?.(e);
      }}
      {...(slotted ? { look } : { style: look })}
      {...rest}
      {...(dims ? webAria(rest.accessibilityRole, rest.accessibilityState, row, (rest as { dataSet?: object }).dataSet) : null)}
      {...(out ? anchor(out) : null)}
    />
  );
  return slotted ? (
    <Link href={href} asChild>
      {pressable}
    </Link>
  ) : (
    pressable
  );
}
