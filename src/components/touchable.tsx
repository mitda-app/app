import { Link, router, type Href } from 'expo-router';
import { useState, type ComponentProps, type ComponentType } from 'react';
import { Linking, Pressable, type AccessibilityRole, type AccessibilityState, type ColorValue, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { colors, duration, ease, pressFeedback, radius, spring, stateLayer, unfitOpacity } from '@/constants/theme';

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
  /**
   * Android: the corner (a `pressedCorner` token) a round capsule squares off to while pressed, the M3 Expressive shape
   * morph. For round buttons only (`Button`, `IconButton`); cards and rows keep their shape.
   */
  morph?: number;
  /** The caller draws its own opaque disabled look (`Button`): no dim, so nothing shows through it on glass. */
  ownOff?: boolean;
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
// A link the OS cannot open does nothing, rather than an unhandled rejection.
const open = (href: Href) => (typeof href === 'string' && external(href) ? Linking.openURL(href).catch(() => {}) : router.push(href));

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
 * Android round buttons also square off while pressed (`morph`). The scale, the dim and the morph run on the UI thread,
 * so a press doesn't re-render the pressable.
 * @use The pressable around custom content: a card, a tile, a picture, a link (`href`). `row` for full-width rows.
 * @not React Native's `Pressable` or `TouchableOpacity` in a screen. A labelled action (`Button`), an icon-only one (`IconButton`), a row in a group (`ListRow`), a filter (`Chip`). Native controls: they bring their own feedback.
 * @limit A full touch target (`touchTarget`; `hitSlop` when the visual is smaller). No haptic of its own. On web with `href` it navigates by itself and `onPress` is not called.
 */
export function Touchable({ style, row, href, ripple, morph, ownOff, onPress, onPressIn, onPressOut, onLayout, ...rest }: TouchableProps) {
  const off = !!rest.disabled;
  const dimOff = off && !ownOff;
  const scales = os === 'ios' && !row;
  const dims = os === 'web';
  const pressed = useSharedValue(false);
  // An iOS row highlights in a platform colour, which can't go through the UI thread: only those re-render on press.
  const [lit, setLit] = useState(false);
  const lights = os === 'ios' && !!row;
  const morphs = os === 'android' && morph != null;
  // Half the height is the round corner the morph starts from (radius.full can't be eased: it stays round until the end).
  const half = useSharedValue(0);
  // M3 runs the morph on the effects spring, on purpose without bounce (Compose Button.kt, `DefaultEffects`). Reduce
  // Motion: the spring jumps to its end, as Compose does with Android's animations off, so the corner still answers.
  const squared = useDerivedValue(() => (morphs ? withSpring(pressed.get() && !off ? 1 : 0, spring.effects) : 0));
  const feedback = useAnimatedStyle(() =>
    scales
      ? { transform: [{ scale: withTiming(pressed.get() ? pressFeedback.scale : 1, press) }] }
      : dims
        ? // The one disabled look of every custom pressable, here too: this style owns the opacity on the web.
          { opacity: withTiming(dimOff ? unfitOpacity : pressed.get() ? pressFeedback.dim : 1, press) }
        : morphs
          ? // The view's own corner, so its background, its outline and the ripple clipped to it all follow.
            { borderRadius: squared.get() === 0 ? radius.full : interpolate(squared.get(), [0, 1], [half.get(), morph]) }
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
    dimOff ? { opacity: unfitOpacity } : null,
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
      pressRetentionOffset={pressFeedback.retention}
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
      onLayout={
        morphs
          ? (e) => {
              half.set(e.nativeEvent.layout.height / 2);
              onLayout?.(e);
            }
          : onLayout
      }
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
