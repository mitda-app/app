import { GlassView } from 'expo-glass-effect';
import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { slide, Swap } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useToastClearance } from '@/components/toast';
import { colors, duration, liquidGlass, MaxContentWidth, nativeTabBar, radius, shadow, space, titleBar, touchTarget } from '@/constants/theme';

/**
 * Top padding for a screen whose title is plain content at the top (no bar, nothing pinned).
 * `scrolls`: an iOS scroll view already insets itself for the status bar.
 */
export function useTitleInset(scrolls = true) {
  const insets = useSafeAreaInsets();
  return (scrolls && process.env.EXPO_OS === 'ios' ? 0 : insets.top) + space.sm;
}

/**
 * The one title style of every tab: the display font, one line, an optional control on the right.
 * A new text takes the old one's place (`Swap`; the leaving one is out of the layout, so nothing jumps). `from`: how far
 * to the side it glides in from, for a title that names a place on a line (a day).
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
        <ThemedText variant="display" accessibilityRole="header" aria-level={focused ? 1 : 2} numberOfLines={lines} adjustsFontSizeToFit minimumFontScale={0.7}>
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

/** Web: the neutral frosted bar (PLATFORMS.md "Web rules"), for the pinned title and a detail page's action bar. */
export const frostedBar = {
  backgroundColor: 'color-mix(in srgb, var(--background) 72%, transparent)',
  backdropFilter: `blur(${titleBar.blur}px)`,
  WebkitBackdropFilter: `blur(${titleBar.blur}px)`,
} as object;

/**
 * A tab's root screen (owner, 2026-11-27, one mould for every tab): the display title sits at the top and scrolls
 * away with the content (drawn over it, so it never blocks a drag), and only controls stay pinned: `below` rides under
 * the title until it reaches the top, where it stays. No title (the map): `below` is pinned from the start.
 * `below` brings its own floating glass on iOS (`Floating`, `DayBar`); Android gets the M3 top app bar's solid surface
 * (and the status bar stays solid), web the frosted bar. `scrollY` (`useTitleScroll`) moves the title; without it
 * nothing scrolls. Scroll-linked, not an animation, so Reduce Motion keeps it. `children` gets the room to leave at the top.
 * A title that changes (`titleFrom`: see `ScreenTitle`) may wrap onto another line: the controls under it glide to their
 * new place on a spring, and so must the content (a list: `itemLayoutAnimation={slide}`).
 */
export function TitledScreen({
  title,
  titleFrom,
  below,
  scrollY,
  pinAt,
  children,
}: {
  title?: string;
  titleFrom?: number;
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
  const top = (below ? rest + barHeight : title ? titleHeight : pinned) + titleBar.gap;
  const titleStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -y.get() }],
    opacity: interpolate(y.get(), [0, Math.max(1, titleHeight - insets.top)], [1, 0], Extrapolation.CLAMP),
  }));
  const barStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -Math.min(y.get(), travel) }],
  }));
  const width = {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  } as const;
  return (
    <ThemedView style={{ flex: 1 }}>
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
              paddingHorizontal: space.lg,
            },
            titleStyle,
          ]}>
          <View style={width}>
            {/* Room to break, so a long day or name wraps instead of shrinking. */}
            <ScreenTitle lines={2} from={titleFrom}>
              {title}
            </ScreenTitle>
          </View>
        </Animated.View>
      ) : null}
      {os === 'android' ? (
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: insets.top,
            backgroundColor: colors.background,
          }}
        />
      ) : null}
      {below ? (
        <Animated.View
          pointerEvents="box-none"
          layout={measured ? slide : undefined}
          onLayout={(e) => setBarHeight(Math.ceil(e.nativeEvent.layout.height))}
          style={[
            { position: 'absolute', top: rest, left: 0, right: 0 },
            os === 'ios' ? { paddingHorizontal: space.sm } : [{ paddingVertical: space.sm, paddingHorizontal: space.lg }, os === 'web' ? frostedBar : { backgroundColor: colors.background }],
            barStyle,
          ]}>
          <View pointerEvents="box-none" style={[width, { gap: space.sm }]}>
            {below}
          </View>
        </Animated.View>
      ) : null}
    </ThemedView>
  );
}

/**
 * The scroll offset a `TitledScreen` follows, 0 at rest: put `onScroll` on the tab's `Animated` scroll view (iOS rests at minus the status bar).
 * `rewind` is for a list that shows another page (another day): back to the top of its content, but only as far as
 * that goes without moving the pinned controls from under the finger (give `pinAt` to the `TitledScreen`). Not
 * animated: call it while the list is out of sight (`useFadeThrough`).
 */
export function useTitleScroll() {
  const insets = useSafeAreaInsets();
  const scrollY = useSharedValue(0);
  const pinAt = useSharedValue(0);
  const rest = os === 'ios' ? insets.top : 0;
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.set(e.contentOffset.y + rest);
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
 */
export function Floating({ style, children }: { style?: ViewStyle; children: ReactNode }) {
  if (os !== 'ios') return <View style={style}>{children}</View>;
  const shape: ViewStyle = {
    borderRadius: radius.full,
    borderCurve: 'continuous',
    ...style,
  };
  return liquidGlass ? <GlassView style={shape}>{children}</GlassView> : <View style={[shape, { backgroundColor: colors.surfaceRaised, boxShadow: shadow.floating }]}>{children}</View>;
}
