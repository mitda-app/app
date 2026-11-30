import { useCallback, useLayoutEffect, useRef, type ReactNode } from 'react';
import { View } from 'react-native';
import { GestureDetector, useCompetingGestures, usePinchGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Icon } from '@/components/icon';
import { brandArt, duration, ease, radius, space, spring } from '@/constants/theme';

/** How far a pinch zooms before it only rubber-bands; past it the picture follows the fingers at `rubber`. */
const zoom = { max: 3, rubber: 0.25 } as const;

// Module-level worklet: nested inside `onActivate` the React Compiler hoisted it out as a plain JS `_temp`, which the UI
// thread can't call ("Tried to synchronously call a Remote Function").
// Only the curve goes into the worklet: `ease` as a whole holds CSS easing objects the UI thread can't copy.
const easeOut = ease.out;
function fade(to: number, ms: number) {
  'worklet';
  return withTiming(to, { duration: ms, easing: easeOut, reduceMotion: ReduceMotion.Never });
}

/**
 * The detail page's picture, Instagram-style: pinch zooms around the fingers and springs back on release; a double tap
 * calls `onDoubleTap` (save) and pops a bookmark over the picture. Without `onDoubleTap`, and on web: no gestures.
 * It sits above the page's content (`zIndex`) so a zoomed picture draws over it instead of under it.
 * @use Around the picture of an event or place page: pinch to zoom, double tap to save. `DetailPage` mounts it; a screen passes `onDoubleTap` there.
 * @not Directly in a screen (`DetailPage`). Pictures in cards, rails or rows: a tap there opens the page.
 * @limit Native only. The double tap saves, never unsaves.
 */
export function ZoomHero({ onDoubleTap, children }: { onDoubleTap?: () => void; children: ReactNode }) {
  return process.env.EXPO_OS === 'web' || !onDoubleTap ? children : <Zoom onDoubleTap={onDoubleTap}>{children}</Zoom>;
}

function Zoom({ onDoubleTap, children }: { onDoubleTap: () => void; children: ReactNode }) {
  const scale = useSharedValue(1);
  const start = useSharedValue(1);
  // The fingers' midpoint, from the picture's centre: the point that stays put while zooming.
  const originX = useSharedValue(0);
  const originY = useSharedValue(0);
  const width = useSharedValue(0);
  const height = useSharedValue(0);
  const markScale = useSharedValue(0);
  const markOpacity = useSharedValue(0);
  // The worklet must call one function for the screen's life: saving re-renders the page, and a remote ref to the
  // previous render's `onDoubleTap` was freed under it on the JS thread (Hermes segfault, Expo Go iOS).
  const latest = useRef(onDoubleTap);
  useLayoutEffect(() => {
    latest.current = onDoubleTap;
  });
  const fire = useCallback(() => latest.current(), []);

  const pinch = usePinchGesture({
    onActivate: (e) => {
      'worklet';
      start.set(scale.get());
      originX.set(e.focalX - width.get() / 2);
      originY.set(e.focalY - height.get() / 2);
    },
    onUpdate: (e) => {
      'worklet';
      const s = Math.max(1, start.get() * e.scale);
      scale.set(s > zoom.max ? zoom.max + (s - zoom.max) * zoom.rubber : s);
    },
    onFinalize: () => {
      'worklet';
      scale.set(withSpring(1, spring.default));
    },
  });
  const tap = useTapGesture({
    numberOfTaps: 2,
    onActivate: () => {
      'worklet';
      scheduleOnRN(fire);
      // Reduce Motion: the spring jumps to 1, so the mark only fades in and out.
      markScale.set(0);
      markScale.set(withSpring(1, spring.expressiveFast));
      markOpacity.set(withSequence(fade(1, duration.press), withDelay(duration.enter, fade(0, duration.small))));
    },
  });
  const gesture = useCompetingGestures(pinch, tap);

  const zoomed = useAnimatedStyle(() => {
    const s = scale.get();
    return { transform: [{ translateX: originX.get() * (1 - s) }, { translateY: originY.get() * (1 - s) }, { scale: s }] };
  });
  const mark = useAnimatedStyle(() => ({ opacity: markOpacity.get(), transform: [{ scale: markScale.get() }] }));

  return (
    <View style={{ zIndex: 1 }}>
      <GestureDetector gesture={gesture}>
        <Animated.View
          style={zoomed}
          onLayout={(e) => {
            width.set(e.nativeEvent.layout.width);
            height.set(e.nativeEvent.layout.height);
          }}>
          {children}
          <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' }}>
            <Animated.View style={[{ padding: space.lg, borderRadius: radius.full, backgroundColor: brandArt.pill.event.bg }, mark]}>
              <Icon name="saved" size="art" color={brandArt.pill.event.fg} />
            </Animated.View>
          </View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}
