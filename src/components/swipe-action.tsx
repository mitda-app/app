import { useRef, type ReactNode } from 'react';
import { StyleSheet, type ColorValue } from 'react-native';
import Swipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { cardSurface } from '@/components/card';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { colors, icons, space, spring, touchTarget, useBrand } from '@/constants/theme';

type Props = {
  icon: keyof typeof icons;
  label: string;
  /** `start`: swipe right (a positive action, like "in den Plan"); `end`: swipe left (removing). */
  edge: 'start' | 'end';
  tone?: 'brand' | 'destructive';
  /** Runs once the row is let go past the panel. The action brings its own haptic and toast. */
  onAction: () => void;
  children: ReactNode;
};

// Past this the row commits on release; the swipeable also commits on a fast fling (MOTION.md §4: velocity or distance).
const PANEL = touchTarget * 2;
const web = process.env.EXPO_OS === 'web';

/**
 * One swipe action on a card or row (MOTION.md §4): the row follows the finger, the panel below shows what letting go
 * does, and a release past it runs `onAction` and springs the row back. A shortcut only: every action stays reachable
 * by a button or the page, so screen readers lose nothing. Web has no swipe (COMPONENTS.md "Sheets").
 * @use Around a row or card of a vertical list, as a shortcut for a button that is already there: `edge="start"` for a feed row into or out of the plan, `edge="end"` with `tone="destructive"` for removing an entry from your own list.
 * @not The only way to an action: keep the button, screen readers use that. Cards in a `Rail`: the rail scrolls sideways. Closing a `StoryCard`: it has its own swipe (`onClose`).
 * @limit One action per row. No swipe on web. `onAction` brings its own haptic and toast.
 */
export function SwipeAction({ icon, label, edge, tone = 'brand', onAction, children }: Props) {
  const brand = useBrand();
  const ref = useRef<SwipeableMethods>(null);
  const bg = tone === 'brand' ? brand.accentContainer : colors.destructive;
  const fg = tone === 'brand' ? brand.onAccentContainer : brand.onAccent;
  const panel = (progress: SharedValue<number>) => <Panel progress={progress} icon={icon} label={label} edge={edge} bg={bg} fg={fg} />;
  return (
    <Swipeable
      ref={ref}
      enabled={!web}
      friction={1}
      overshootFriction={8}
      // Our spring instead of the library's; it already carries the finger's velocity into it.
      animationOptions={spring.default}
      leftThreshold={PANEL}
      rightThreshold={PANEL}
      // Above `cardSurface`'s corners so the panel takes the card's shape.
      containerStyle={{ borderRadius: cardSurface.borderRadius, borderCurve: 'continuous', overflow: 'hidden' }}
      renderLeftActions={edge === 'start' ? panel : undefined}
      renderRightActions={edge === 'end' ? panel : undefined}
      onSwipeableWillOpen={() => {
        onAction();
        ref.current?.close();
      }}>
      {children}
    </Swipeable>
  );
}

function Panel({ progress, icon, label, edge, bg, fg }: { progress: SharedValue<number>; icon: keyof typeof icons; label: string; edge: Props['edge']; bg: ColorValue; fg: ColorValue }) {
  // `progress` is 1 where letting go commits: the icon grows in until then.
  const grow = useAnimatedStyle(() => ({ opacity: progress.get(), transform: [{ scale: interpolate(progress.get(), [0, 1], [0.6, 1], 'clamp') }] }));
  // Hidden at rest: a row's press feedback (dimming, scale) would otherwise let the colour show through on a mere tap.
  const shown = useAnimatedStyle(() => ({ opacity: progress.get() > 0 ? 1 : 0 }));
  return (
    // In the flow at its own width: the swipeable measures it as the open position.
    <Animated.View style={{ width: PANEL, alignItems: 'center', justifyContent: 'center' }}>
      {/* The colour runs on under the row, so a rubber-banding overshoot never shows a gap. */}
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: bg }, edge === 'start' ? { right: -PANEL } : { left: -PANEL }, shown]} />
      <Animated.View style={[{ alignItems: 'center', gap: space.xxs, paddingHorizontal: space.xs }, grow]}>
        <Icon name={icon} color={fg} />
        <ThemedText variant="captionStrong" numberOfLines={1} style={{ color: fg }}>
          {label}
        </ThemedText>
      </Animated.View>
    </Animated.View>
  );
}
