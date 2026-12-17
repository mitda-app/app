import { GlassContainer, GlassView } from 'expo-glass-effect';
import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { View, type TextProps, type ViewStyle } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { WithAppBanner } from '@/components/app-banner';
import { slide, Swap } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Masked } from '@/components/scroll-hint';
import { useToastClearance } from '@/components/toast';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { colors, duration, liquidGlass, MaxContentWidth, nativeTabBar, radius, shadow, space, titleBar, touchTarget } from '@/constants/theme';
import { i18n } from '@/i18n';

import { ScrollEdge } from '../../modules/scroll-edge';

/**
 * The one title style of every tab: the display font, one line, an optional control on the right.
 * A new text takes the old one's place (`Swap`; the leaving one is out of the layout, so nothing jumps). `from`: how far
 * to the side it glides in from, for a title that names a place on a line (a day).
 * @use The display title at the top of a screen's content where `TitledScreen` or `Page` don't draw it: the search tab, the legal pages, the dashboard's overview pages.
 * @not A tab root's title (`TitledScreen` with `title`). A pushed consumer page (`Page` with `title`, which shows `PageTitle`). A section inside a page (`SectionHeader`). A `ThemedText` with `variant="display"` typed in a screen.
 * @limit One per screen, and never next to a native bar title. It is the page's h1 on the web.
 */
export function ScreenTitle({ children, accessory, lines = 1, from }: { children: string; accessory?: ReactNode; lines?: number; from?: number }) {
  // The tabs stay mounted under every other page (the stack's anchor): only the screen in front holds the page's h1.
  const focused = useIsFocused();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        minHeight: touchTarget,
      }}>
      <Swap id={children} dx={from} style={{ flex: 1 }}>
        <ThemedText
          variant="display"
          accessibilityRole="header"
          aria-level={focused ? 1 : 2}
          {...titleBreak()}
          // Web can't shrink to fit (`adjustsFontSizeToFit` is native only): it gets a second line instead of an ellipsis.
          numberOfLines={os === 'web' ? Math.max(lines, 2) : lines}
          adjustsFontSizeToFit
          minimumFontScale={0.7}>
          {children}
        </ThemedText>
      </Swap>
      {accessory}
    </View>
  );
}

/** Room a `TitledScreen` asks its content to leave at the top. */
export type TitleInset = {
  /** From the top of the screen to below the pinned title: for content that starts at the very top (a map's controls). */
  top: number;
  /** The same for a scroll view with `contentInsetAdjustmentBehavior="automatic"` (iOS already adds the status bar). */
  scrollTop: number;
};

const os = process.env.EXPO_OS;

/**
 * Props of every display title (`ScreenTitle`, `PageTitle`): break between words first, then hyphenate a long compound
 * ("Familien-nachmittag"), never mid-word. Web: CSS hyphenation in the app's language; Android: the platform's
 * hyphenator. Two lines come out even, never one word alone on the second (owner, 2026-12-15): `text-wrap: balance`
 * on the web, the platform's balanced and push-out strategies on Android and iOS. Spread before the title's own `style`.
 */
export const titleBreak = (): Pick<TextProps, 'android_hyphenationFrequency' | 'textBreakStrategy' | 'lineBreakStrategyIOS' | 'style'> =>
  os === 'web'
    ? ({ lang: i18n.locale, style: { hyphens: 'auto', textWrap: 'balance' } } as object)
    : os === 'android'
      ? { android_hyphenationFrequency: 'normal', textBreakStrategy: 'balanced' }
      : { lineBreakStrategyIOS: 'push-out' };

/**
 * A tab's root screen (owner, 2026-11-27, one mould for every tab): the display title sits at the top and scrolls
 * away with the content (drawn over it, so it never blocks a drag), and only controls stay pinned: `below` rides under
 * the title until it reaches the top, where it stays. No title (the map): `below` is pinned from the start.
 * `below` brings its own floating glass on iOS (`Floating`, `DayBar`), the capsules in one `GlassContainer`; Android and
 * web get one solid bar (the M3 top app bar; the status bar stays solid) that steps up a tone once content scrolls under
 * it. iOS 26: the status bar and the pinned row are scroll edge containers (`ScrollEdge`), so the system's scroll edge
 * effect covers whatever scrolls under them, as it does under a navigation bar. `scrollY` (`useTitleScroll`) moves the title; without it
 * nothing scrolls. Scroll-linked, not an animation, so Reduce Motion keeps it. `children` gets the room to leave at the top.
 * A title that changes (`titleFrom`: see `ScreenTitle`) may wrap onto another line: the controls under it glide to their
 * new place on a spring, and so must the content (a list: `itemLayoutAnimation={slide}`).
 * @use The frame of every tab root (Entdecken, Karte, Pläne, Konto): pass `scrollY` from `useTitleScroll()` and give the content the top room from the `inset` it is handed.
 * @not A pushed page (`Page`, or `DetailPage` for an event or place). A sheet (`Sheet`). A full-screen brand moment (`Poster`). A header built in a screen, a panel around the title or a gradient faking a blur.
 * @limit One per tab. Only controls go in `below`, each in a `Floating` on iOS (`DayBar` brings its own). It sets the toast clearance for the tab bar and mounts the web app banner itself.
 */
export function TitledScreen({
  title,
  titleFrom,
  titleEnd,
  below,
  scrollY,
  pinAt,
  bleed,
  children,
}: {
  title?: string;
  /** The content starts with a surface of its own up to the screen's top (Konto's stage): Android's solid status bar only comes in once that scrolls under it. */
  bleed?: boolean;
  titleFrom?: number;
  /** Room kept free at the title's end, for the one control drawn over the tab there (Pläne's +): the title wraps before it. */
  titleEnd?: number;
  below?: ReactNode;
  /** The content's scroll offset, 0 at rest (`useTitleScroll`). */
  scrollY?: SharedValue<number>;
  /** Told how far the content scrolls before the controls pin (`useTitleScroll`, for its `rewind`). */
  pinAt?: SharedValue<number>;
  children: (inset: TitleInset) => ReactNode;
}) {
  const insets = useSafeAreaInsets();
  useToastClearance(nativeTabBar);
  const still = useSharedValue(0);
  const y = scrollY ?? still;
  // First frame: a one-line title and a control-high bar, so content doesn't jump once both are measured.
  const [titleHeight, setTitleHeight] = useState(insets.top + space.sm + touchTarget);
  const [barHeight, setBarHeight] = useState(touchTarget + space.sm);
  // The first measurement just lands. Only a later one (another title) glides: the transition is switched on a render after it.
  const [measured, setMeasured] = useState(false);
  useEffect(() => {
    if (measured) return;
    const id = setTimeout(() => setMeasured(true), duration.enter);
    return () => clearTimeout(id);
  }, [measured]);
  const pinned = insets.top + (os === 'ios' ? space.xs : 0);
  const rest = title ? titleHeight + space.sm : pinned;
  const travel = Math.max(0, rest - pinned);
  useEffect(() => {
    pinAt?.set(travel);
  }, [pinAt, travel]);
  const Edge = scrollY ? ScrollEdge : View;
  const top = (below ? rest + barHeight : title ? titleHeight : pinned) + titleBar.gap;
  const titleStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -y.get() }],
    opacity: interpolate(y.get(), [0, Math.max(1, titleHeight - insets.top)], [1, 0], Extrapolation.CLAMP),
  }));
  const barStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -Math.min(y.get(), travel) }],
  }));
  // Android and web: once content scrolls under the pinned bar (or the status bar), it steps up a tone (the M3 app bar on scroll).
  const scrolledUnder = useAnimatedStyle(() => ({ opacity: interpolate(y.get(), [travel, travel + titleBar.gap], [0, 1], Extrapolation.CLAMP) }));
  const underStatusBar = useAnimatedStyle(() => ({ opacity: interpolate(y.get(), [0, space.lg], [0, 1], Extrapolation.CLAMP) }));
  const tone = <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.surface }, scrolledUnder]} />;
  // The column, with the content's side padding inside it, so titles and controls line up with the cards at any width.
  const width = {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  } as const;
  return (
    <ThemedView style={{ flex: 1 }}>
      <WithAppBanner>
        {children({ top, scrollTop: top - (os === 'ios' ? insets.top : 0) })}
        {title ? (
          <Animated.View
            pointerEvents="none"
            onLayout={(e) => setTitleHeight(Math.ceil(e.nativeEvent.layout.height))}
            style={[
              {
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                paddingTop: insets.top + space.sm,
              },
              titleStyle,
            ]}>
            <View style={[width, { paddingHorizontal: space.lg }]}>
              {/* Room to break, so a long day or name wraps instead of shrinking. */}
              <ScreenTitle lines={2} from={titleFrom} accessory={titleEnd ? <View style={{ width: titleEnd }} /> : undefined}>
                {title}
              </ScreenTitle>
            </View>
          </Animated.View>
        ) : null}
        {os === 'ios' && scrollY ? (
          <>
            {/* The canvas under the status bar, fading out below it, once content scrolls up into it (owner, 2026-12-17):
                the system's soft edge alone left the clock on top of text. A mask, so the dynamic colour (and Increase Contrast) holds. */}
            <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top + space.xl }, underStatusBar]}>
              <Masked style={{ flex: 1 }} maskElement={<View style={{ flex: 1, backgroundImage: `linear-gradient(black, black ${insets.top * 0.6}px, transparent)` } as ViewStyle} />}>
                <View style={{ flex: 1, backgroundColor: colors.background }} />
              </Masked>
            </Animated.View>
            {/* The system's scroll edge effect under the status bar (iOS 26; a plain view before). */}
            <ScrollEdge pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top }} />
          </>
        ) : null}
        {os === 'android' ? (
          // The status bar stays solid: content never shows through it.
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                height: insets.top,
                backgroundColor: colors.background,
              },
              bleed && scrolledUnder,
            ]}>
            {tone}
          </Animated.View>
        ) : null}
        {below ? (
          <Animated.View
            pointerEvents="box-none"
            layout={measured ? slide : undefined}
            onLayout={(e) => setBarHeight(Math.ceil(e.nativeEvent.layout.height))}
            style={[
              { position: 'absolute', top: rest, left: 0, right: 0 },
              // iOS: each control brings its own glass, on the content's edge. Elsewhere the bar is one solid surface, no blur over the art.
              os === 'ios' ? { paddingHorizontal: space.lg } : { paddingVertical: space.sm, backgroundColor: colors.background },
              barStyle,
            ]}>
            {os === 'ios' ? null : tone}
            {os === 'ios' ? (
              // One container: the capsules sample the content together, so they never take different looks. Only over
              // a list does the row get the scroll edge effect (the map has none to scroll).
              <Edge pointerEvents="box-none" style={width}>
                {liquidGlass ? (
                  <GlassContainer pointerEvents="box-none" style={{ gap: space.sm }}>
                    {below}
                  </GlassContainer>
                ) : (
                  <View pointerEvents="box-none" style={{ gap: space.sm }}>
                    {below}
                  </View>
                )}
              </Edge>
            ) : (
              <View pointerEvents="box-none" style={[width, { gap: space.sm, paddingHorizontal: space.lg }]}>
                {below}
              </View>
            )}
          </Animated.View>
        ) : null}
      </WithAppBanner>
    </ThemedView>
  );
}

/**
 * The scroll offset a `TitledScreen` follows, 0 at rest: put `onScroll` on the tab's `Animated` scroll view (iOS rests at minus the status bar).
 * `rewind` is for a list that shows another page (another day): back to the top of its content, but only as far as
 * that goes without moving the pinned controls from under the finger (give `pinAt` to the `TitledScreen`). Not
 * animated: call it while the list is out of sight (`useFadeThrough`). The list needs `scrollToOverflowEnabled`: iOS
 * clamps a programmatic scroll at 0, below the status bar, so the top would land a title's height down.
 */
export function useTitleScroll() {
  const insets = useSafeAreaInsets();
  const scrollY = useSharedValue(0);
  const pinAt = useSharedValue(0);
  const rest = os === 'ios' ? insets.top : 0;
  const onScroll = useAnimatedScrollHandler((e) => {
    // Never below 0: a pull-down would carry the title with it, and iOS can settle the list back (a sheet, a tab
    // switch) without a last scroll event, leaving the title stranded over the content.
    scrollY.set(Math.max(0, e.contentOffset.y + rest));
  });
  const rewind = useCallback(
    (list: { scrollToOffset(to: { offset: number; animated: boolean }): void } | null) =>
      list?.scrollToOffset({ offset: Math.min(scrollY.get(), pinAt.get()) - rest, animated: false }),
    [scrollY, pinAt, rest],
  );
  return { scrollY, onScroll, pinAt, rewind };
}

/**
 * One floating control in a tab's pinned row (the filter button, the days, the map's hints): a Liquid Glass capsule on
 * iOS (solid raised before iOS 26), plain on Android and web, where `TitledScreen`'s bar is the surface.
 * No overflow or opacity on or around the glass.
 * @use Around each control in a `TitledScreen`'s `below` row: the filter button, the days, the map's hints. And around the one control drawn over a tab root (Pläne's +, `GatherStart`).
 * @not Cards, rows, backgrounds or anything in the content layer: glass is for controls only (`Card` for a padded surface). A button over a map (`MapControl`). Glass inside glass.
 * @limit Only over a tab root's content: in the pinned row, or the one control drawn over the tab. iOS draws the capsule; Android and web get a plain `View`. No `overflow` or `opacity` on it or its parents.
 */
export function Floating({ style, children }: { style?: ViewStyle; children: ReactNode }) {
  // The app's scheme, not what is under each capsule: neighbours never flip to light and dark one by one.
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  if (os !== 'ios') return <View style={style}>{children}</View>;
  const shape: ViewStyle = {
    borderRadius: radius.full,
    borderCurve: 'continuous',
    ...style,
  };
  return liquidGlass ? (
    <GlassView glassEffectStyle="regular" colorScheme={scheme} style={shape}>
      {children}
    </GlassView>
  ) : <View style={[shape, { backgroundColor: colors.surfaceRaised, boxShadow: shadow.floating }]}>{children}</View>;
}
