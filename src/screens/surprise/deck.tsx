import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { BrandMark } from '@/components/brand-mark';
import { useStill } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { duration, ease, pop, radius, shadow, shuffle, space, spring, usePoster } from '@/constants/theme';
import { t } from '@/i18n';

/** 'deck' = cards are gathered and being shuffled, 'table' = dealt. */
export type Phase = 'deck' | 'table';

const { deck } = shuffle;

/** One card back. `clock` runs 0 → 2: first a riffle (odd and even cards part and fall back), then a cut (the top half lifts over). */
function CardBack({ index, clock }: { index: number; clock: SharedValue<number> }) {
  const poster = usePoster();
  const side = index % 2 ? 1 : -1;
  const top = index >= deck.cards / 2;
  const style = useAnimatedStyle(() => {
    const c = clock.get();
    const u = Math.sin(Math.PI * (c % 1));
    const riffle = c < 1;
    const x = riffle ? side * deck.spread * u : (top ? 0.6 : -0.2) * deck.spread * u;
    const y = -index * deck.fan - (riffle || !top ? 0 : deck.lift * u);
    const rot = riffle ? side * deck.tilt * u : top ? deck.tilt * 0.75 * u : 0;
    return { transform: [{ translateX: x }, { translateY: y }, { rotate: `${rot}deg` }] };
  });
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          width: deck.w,
          height: deck.h,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: radius.lg,
          borderCurve: 'continuous',
          backgroundColor: poster.bg,
          borderWidth: 1,
          borderColor: poster.muted,
          boxShadow: shadow.sticker,
        },
        style,
      ]}>
      {index === deck.cards - 1 ? <BrandMark kind="symbol" size={deck.w / 2} /> : null}
    </Animated.View>
  );
}

/** Height of the deck with its fan and caption, for placing it on screen. */
export const DECK_BLOCK = deck.h + deck.cards * deck.fan + space.xxl;

/**
 * The deck that shuffles while the next evening loads. An overlay on the screen, not in the scrolling page: it stays
 * where the eye is (`top`, screen y) however far down the list the shuffle starts.
 * Reduce Motion: no deck at all, the cards crossfade (MOTION.md §6).
 */
export function Deck({ phase, cards, top }: { phase: Phase; cards: number; top: SharedValue<number> }) {
  const reduce = useStill();
  const clock = useSharedValue(0);
  const shown = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    if (phase === 'deck') {
      // Appears as the gathered cards arrive, leaves once the last one is dealt.
      shown.set(withDelay(duration.small, withTiming(1, { duration: duration.small, easing: ease.out })));
      clock.set(0);
      clock.set(withDelay(duration.enter, withRepeat(withTiming(2, { duration: shuffle.riffle * 2, easing: Easing.linear }), -1)));
    } else {
      shown.set(withDelay(Math.max(0, cards - 1) * shuffle.dealStagger, withTiming(0, { duration: duration.small, easing: ease.out })));
    }
    return () => cancelAnimation(clock);
  }, [phase, reduce, cards, clock, shown]);
  const style = useAnimatedStyle(() => ({
    opacity: shown.get(),
    transform: [{ translateY: top.get() }, { scale: interpolate(shown.get(), [0, 1], [pop.from, 1]) }],
  }));
  if (reduce) return null;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', gap: space.sm, zIndex: 1 }, style]}>
      <View style={{ width: deck.w, height: deck.h, marginTop: deck.cards * deck.fan }}>
        {Array.from({ length: deck.cards }, (_, i) => (
          <CardBack key={i} index={i} clock={clock} />
        ))}
      </View>
      <ThemedText variant="label" tone="secondaryLabel">
        {t('surprise.mixing')}
      </ThemedText>
    </Animated.View>
  );
}

/**
 * A real card on the table. In 'deck' it flies to the deck (shrunk to card-back size, tilted) and hides under it; in
 * 'table' it is dealt back to its own place. Must be a direct child of the table: the flight is measured from its own
 * layout to `deckTop` (the deck's y in table coordinates, live, so the card stays under the deck while the page scrolls).
 * `count` = cards on the table, for the gather order (last card first). `held`: a kept stop's seat, it stays on the table.
 */
export function Dealt({
  phase,
  index,
  count,
  deckTop,
  held = false,
  children,
}: {
  phase: Phase;
  index: number;
  count: number;
  deckTop: SharedValue<number>;
  held?: boolean;
  children: ReactNode;
}) {
  const reduce = useReducedMotion();
  const out = phase === 'deck' && !held;
  const p = useSharedValue(out ? 0 : 1);
  const y = useSharedValue(0);
  const width = useSharedValue(0);
  useEffect(() => {
    if (reduce) p.set(withTiming(out ? 0 : 1, { duration: duration.small, easing: ease.out }));
    else if (!out) p.set(withDelay(held ? 0 : index * shuffle.dealStagger, withSpring(1, spring.expressive)));
    else p.set(withDelay((count - 1 - index) * shuffle.gatherStagger, withSpring(0, spring.default)));
  }, [out, held, reduce, index, count, p]);
  const tilt = (index % 2 ? 1 : -1) * deck.tilt;
  const style = useAnimatedStyle(() => {
    const v = p.get();
    if (reduce) return { opacity: v };
    return {
      opacity: interpolate(v, [0, 0.2], [0, 1], 'clamp'),
      transform: [
        { translateY: interpolate(v, [0, 1], [deckTop.get() - y.get(), 0]) },
        { scale: interpolate(v, [0, 1], [deck.w / Math.max(width.get(), deck.w), 1]) },
        { rotate: `${interpolate(v, [0, 1], [tilt, 0])}deg` },
      ],
    };
  });
  return (
    <Animated.View
      pointerEvents={out ? 'none' : 'auto'}
      onLayout={(e) => {
        y.set(e.nativeEvent.layout.y);
        width.set(e.nativeEvent.layout.width);
      }}
      style={[{ transformOrigin: 'top', gap: space.xs }, style]}>
      {children}
    </Animated.View>
  );
}
