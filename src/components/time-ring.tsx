import { useEffect, type ReactNode } from 'react';
import { AppState, StyleSheet, View, type ColorValue } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { radius, timeRing } from '@/constants/theme';

/**
 * How much of a deadline is left, as a ring that runs down clockwise from twelve o'clock (owner, 2026-12-01: "a circle
 * timer"). It moves on its own, without a tick from JS, so a live screen never stands still and a screenshot of it does.
 * Built from views (two clipped half rings and two round caps): no drawing library. Still under Reduce Motion: the ring
 * is how the time is shown, not decoration, and it moves at a snail's pace.
 * @use The time left on a deal's claim and on its live screen (`/redeem/<id>`), with what it counts down in the middle. `small` (its size is `timeRing.small`): beside a title, the time to answer a won giveaway.
 * @not A count of things (`RollingNumber`). Loading (`Skeleton`). A progress that a person drives (`HoldToConfirm`). A decorative circle: no decorative shapes.
 * @limit Decorative for screen readers: the words in or next to it say the time. `size` from `timeRing.max` down, as the screen allows. `still` only for a picture of it (the website's mock-ups).
 */
export function TimeRing({
  until,
  total,
  size,
  color,
  track,
  still,
  small,
  children,
}: {
  /** The deadline (ms since epoch). */
  until: number;
  /** The whole span the ring stands for (ms): full at `until - total`. */
  total: number;
  size: number;
  color: ColorValue;
  track: ColorValue;
  /** Stands at the share left now and doesn't run (a mock-up beside a fixed time). */
  still?: boolean;
  /** The thin stroke of the ring beside a title. */
  small?: boolean;
  children?: ReactNode;
}) {
  const left = useSharedValue(share(until, total));
  useEffect(() => {
    const run = () => {
      const rest = Math.max(0, until - Date.now());
      left.set(share(until, total));
      if (still || total <= 0) return;
      // A phone clock behind the server's leaves more than `total` to go: the ring stays full until it is inside it.
      const down = withTiming(0, { duration: Math.min(rest, total), easing: Easing.linear, reduceMotion: ReduceMotion.Never });
      left.set(rest > total ? withDelay(rest - total, down, ReduceMotion.Never) : down);
    };
    run();
    // Back from the lock screen: the animation's clock may have slept with the phone, so it starts again from the time left.
    const sub = AppState.addEventListener('change', (s) => s === 'active' && run());
    return () => sub.remove();
  }, [until, total, still, left]);
  const deg = useDerivedValue(() => left.get() * 360);
  const firstHalf = useAnimatedStyle(() => ({ transform: [{ rotate: `${Math.min(deg.get(), 180)}deg` }] }));
  const secondHalf = useAnimatedStyle(() => ({ opacity: deg.get() > 180 ? 1 : 0, transform: [{ rotate: `${Math.max(deg.get() - 180, 0)}deg` }] }));
  const end = useAnimatedStyle(() => ({ opacity: deg.get() > 0 ? 1 : 0, transform: [{ rotate: `${deg.get()}deg` }] }));
  const start = useAnimatedStyle(() => ({ opacity: deg.get() > 0 ? 1 : 0 }));

  const w = small ? timeRing.smallStroke : timeRing.stroke;
  const half = size / 2;
  const ring = { width: size, height: size, borderRadius: half, borderWidth: w, borderColor: color };
  const dot = { position: 'absolute', top: 0, left: half - w / 2, width: w, height: w, borderRadius: radius.full, backgroundColor: color } as const;
  return (
    <View style={{ width: size, height: size }}>
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View style={[ring, { borderColor: track }]} />
        {/* 12 to 6 o'clock: the left half of a ring, turned into the right half's window. */}
        <View style={{ position: 'absolute', left: half, width: half, height: size, overflow: 'hidden' }}>
          <Animated.View style={[{ position: 'absolute', left: -half, width: size, height: size }, firstHalf]}>
            <View style={{ width: half, height: size, overflow: 'hidden' }}>
              <View style={ring} />
            </View>
          </Animated.View>
        </View>
        {/* 6 to 12 o'clock: the right half of a ring, turned into the left half's window. */}
        <View style={{ position: 'absolute', left: 0, width: half, height: size, overflow: 'hidden' }}>
          <Animated.View style={[{ position: 'absolute', left: 0, width: size, height: size }, secondHalf]}>
            <View style={{ position: 'absolute', left: half, width: half, height: size, overflow: 'hidden' }}>
              <View style={[ring, { marginLeft: -half }]} />
            </View>
          </Animated.View>
        </View>
        {/* Round ends: one at twelve, one riding the moving end. */}
        <Animated.View style={[dot, start]} />
        <Animated.View style={[StyleSheet.absoluteFill, end]}>
          <View style={dot} />
        </Animated.View>
      </View>
      <View style={[StyleSheet.absoluteFill, { padding: small ? w : w * 2, alignItems: 'center', justifyContent: 'center' }]}>{children}</View>
    </View>
  );
}

const share = (until: number, total: number) => (total > 0 ? Math.min(1, Math.max(0, (until - Date.now()) / total)) : 0);
