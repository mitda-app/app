import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, control, duration, ease, radius, space, spring } from '@/constants/theme';
import { EdgeMask, ScrollHint, useScrollHints } from '@/components/scroll-hint';
import { haptic } from '@/utils/haptics';

export type DayStripProps<T extends string> = {
  /** `accessibilityLabel`: the long form of a short label ("Mittwoch" for "Mi"). */
  options: readonly { value: T; label: string; accessibilityLabel?: string }[];
  value: T;
  onChange: (value: T) => void;
  /** What the strip picks, for screen readers ("Tag"). */
  label?: string;
};

type Frame = { x: number; width: number };

/**
 * One scrolling row to pick one of several days (Entdecken and the map, in the pinned title bar's `below`).
 * iOS/web: content-layer capsules with one shared highlight that slides and resizes to the picked day (`spring.fast`);
 * the label colours cross-fade (`duration.small`). Android: day-strip.android.tsx (M3 filter chips).
 * Owns its haptic (`haptic.select`) and scrolls the picked day into view. Purpose: spatial (the highlight is one thing
 * that moves, so the days read as places on a line). Reduce Motion: nothing slides, the highlight cross-fades.
 * A chevron at either end says when days are scrolled out of view (`ScrollHint`), and the row runs out softly there (`EdgeMask`).
 */
export function DayStrip<T extends string>({ options, value, onChange, label }: DayStripProps<T>) {
  const reduce = useReducedMotion();
  const { ref: scroll, content, viewport: viewportWidth, more } = useScrollHints();
  const frames = useRef(new Map<T, Frame>());
  const viewport = useRef(0);
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  const highlight = useAnimatedStyle(() => ({
    width: width.get(),
    transform: [{ translateX: x.get() }],
  }));

  const moveTo = (to: T, animated: boolean) => {
    const frame = frames.current.get(to);
    if (!frame) return;
    x.set(animated ? withSpring(frame.x, spring.fast) : frame.x);
    width.set(animated ? withSpring(frame.width, spring.fast) : frame.width);
    scroll.current?.scrollTo({
      x: Math.max(0, frame.x + frame.width / 2 - viewport.current / 2),
      animated: animated && !reduce,
    });
  };
  // A pick slides there. Layout (first frame, a new text size) puts it there without motion, see onLayout.
  useEffect(() => {
    moveTo(value, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new value moves the highlight
  }, [value]);

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <EdgeMask more={more}>
        <Animated.ScrollView
          ref={scroll}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flex: 1 }}
          onContentSizeChange={(w) => content.set(w)}
          accessibilityRole="tablist"
          accessibilityLabel={label}
          onLayout={(e) => {
            viewport.current = e.nativeEvent.layout.width;
            viewportWidth.set(viewport.current);
            moveTo(value, false);
          }}
          contentContainerStyle={{ gap: space.xs, alignItems: 'center' }}
        >
          {/* Absolute and childless, so animating its width re-lays-out nothing (MOTION.md §7). */}
          {reduce ? null : (
            <Animated.View
              style={[
                {
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  bottom: 0,
                  borderRadius: radius.full,
                  backgroundColor: colors.fill,
                },
                highlight,
              ]}
            />
          )}
          {options.map((o) => {
            const selected = o.value === value;
            const fade = {
              transitionProperty: 'opacity',
              transitionDuration: duration.small,
              transitionTimingFunction: ease.cssOut,
            } as const;
            return (
              <View
                key={o.value}
                onLayout={(e) => {
                  frames.current.set(o.value, e.nativeEvent.layout);
                  if (selected) moveTo(o.value, false);
                }}
              >
                <Touchable
                  accessibilityRole="tab"
                  accessibilityLabel={o.accessibilityLabel ?? o.label}
                  accessibilityState={{ selected }}
                  hitSlop={{ top: control.slop, bottom: control.slop }}
                  onPress={() => {
                    if (selected) return;
                    haptic.select();
                    onChange(o.value);
                  }}
                  style={{
                    minHeight: control.sm,
                    paddingHorizontal: space.md,
                    justifyContent: 'center',
                    borderRadius: radius.full,
                    // Reduce Motion: each day has its own fill, which fades in and out in place (Touchable's transition).
                    backgroundColor: reduce && selected ? colors.fill : 'transparent',
                  }}
                >
                  {/* Two labels on top of each other, so the colour change is a cross-fade of opacity (platform colours don't interpolate). */}
                  <Animated.View style={[{ opacity: selected ? 0 : 1 }, fade]}>
                    <ThemedText variant="label" tone="secondaryLabel">
                      {o.label}
                    </ThemedText>
                  </Animated.View>
                  <Animated.View
                    pointerEvents="none"
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    style={[
                      {
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        top: 0,
                        bottom: 0,
                        alignItems: 'center',
                        justifyContent: 'center',
                        opacity: selected ? 1 : 0,
                      },
                      fade,
                    ]}
                  >
                    <ThemedText variant="label" tone="label">
                      {o.label}
                    </ThemedText>
                  </Animated.View>
                </Touchable>
              </View>
            );
          })}
          {/* Keeps the last day clear of the bar's edge once scrolled to the end. */}
          <View style={{ width: space.xs }} />
        </Animated.ScrollView>
      </EdgeMask>
      <ScrollHint side="left" show={more.left} />
      <ScrollHint side="right" show={more.right} />
    </View>
  );
}
