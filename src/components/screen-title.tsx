import { GlassView } from 'expo-glass-effect';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeOut, LayoutAnimationConfig, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { colors, duration, liquidGlass, MaxContentWidth, radius, space, titleBar, touchTarget } from '@/constants/theme';

/**
 * Top padding for a screen whose title is plain content at the top (no bar, nothing pinned).
 * `scrolls`: an iOS scroll view already insets itself for the status bar.
 */
export function useTitleInset(scrolls = true) {
  const insets = useSafeAreaInsets();
  return (scrolls && process.env.EXPO_OS === 'ios' ? 0 : insets.top) + space.sm;
}

// A title that changes (Entdecken's day) cross-fades. Opacity only, so it stays under Reduce Motion.
const titleIn = FadeIn.duration(duration.small).reduceMotion(ReduceMotion.Never);
const titleOut = FadeOut.duration(duration.small).reduceMotion(ReduceMotion.Never);

/**
 * The one title style of every tab: the display font, one line, an optional control on the right.
 * A new text cross-fades with the old one in place (the leaving one is out of the layout, so nothing jumps).
 */
export function ScreenTitle({ children, accessory }: { children: string; accessory?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: touchTarget }}>
      {/* Not on the first frame: the title is simply there when its tab opens. */}
      <LayoutAnimationConfig skipEntering>
        <Animated.View key={children} entering={titleIn} exiting={titleOut} style={{ flex: 1 }}>
          <ThemedText variant="display" accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
            {children}
          </ThemedText>
        </Animated.View>
      </LayoutAnimationConfig>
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
 * A tab's root screen (owner, 2026-11-26): the title stays pinned at the top in each platform's own bar, and the
 * content (a list, a map) runs full-bleed underneath it. `children` gets the room to leave at the top.
 * iOS: a floating Liquid Glass panel (the system material, iOS 26+; a solid raised panel before that).
 * Android: the M3 top app bar, a solid surface from the top edge. Web: a frosted bar.
 * `below`: one quiet line under the title that belongs to it (the map's "nothing tonight").
 */
export function TitledScreen({
  title,
  accessory,
  below,
  children,
}: {
  title: string;
  accessory?: ReactNode;
  below?: ReactNode;
  children: (inset: TitleInset) => ReactNode;
}) {
  const insets = useSafeAreaInsets();
  // First frame: the height of a one-line title, so content doesn't jump once the bar is measured.
  const [height, setHeight] = useState(insets.top + space.sm + touchTarget + space.sm);
  const top = height + titleBar.gap;
  const content = (
    <View pointerEvents="box-none" style={{ width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', gap: space.xs }}>
      <ScreenTitle accessory={accessory}>{title}</ScreenTitle>
      {below}
    </View>
  );
  // No overflow or opacity on the glass or around it (PLATFORMS.md "Liquid Glass rules").
  const panel = { paddingHorizontal: space.lg, paddingVertical: space.xs, borderRadius: radius.xxl, borderCurve: 'continuous' } as const;
  return (
    <ThemedView style={{ flex: 1 }}>
      {children({ top, scrollTop: top - (os === 'ios' ? insets.top : 0) })}
      <View pointerEvents="box-none" onLayout={(e) => setHeight(Math.ceil(e.nativeEvent.layout.height))} style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
        {os === 'ios' ? (
          <View pointerEvents="box-none" style={{ paddingTop: insets.top + space.xs, paddingHorizontal: space.sm }}>
            {liquidGlass ? <GlassView style={panel}>{content}</GlassView> : <View style={[panel, { backgroundColor: colors.surfaceRaised }]}>{content}</View>}
          </View>
        ) : (
          <View
            style={[
              { paddingTop: insets.top + space.sm, paddingBottom: space.sm, paddingHorizontal: space.lg },
              os === 'web'
                ? ({ backgroundColor: 'color-mix(in srgb, var(--background) 72%, transparent)', backdropFilter: `blur(${titleBar.blur}px)`, WebkitBackdropFilter: `blur(${titleBar.blur}px)` } as object)
                : { backgroundColor: colors.background },
            ]}>
            {content}
          </View>
        )}
      </View>
    </ThemedView>
  );
}
