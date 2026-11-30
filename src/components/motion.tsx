import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInRight,
  FadeOut,
  LayoutAnimationConfig,
  LinearTransition,
  ReduceMotion,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { duration, ease, pop, radius, shift, space, spring, stagger, useBrand } from '@/constants/theme';

type Spring = (typeof spring)[keyof typeof spring];
type SpringBuilder<B> = { springify(duration?: number): B; dampingRatio(v: number): B; stiffness(v: number): B; damping(v: number): B; mass(v: number): B };

/**
 * A layout animation (entering, exiting, layout) on one of our spring tokens instead of a timed curve, so everything
 * that moves by itself moves like the things a finger moves (MOTION.md §2). iOS tokens are duration + ratio, Android's
 * stiffness + damping.
 */
export const sprung = <B extends SpringBuilder<B>>(Preset: new () => B, s: Spring = spring.default): B =>
  s.duration !== undefined ? new Preset().springify(s.duration).dampingRatio(s.dampingRatio) : new Preset().springify().stiffness(s.stiffness).damping(s.damping).mass(s.mass);

/** Opacity on a spring that keeps playing under Reduce Motion: a fade moves nothing (MOTION.md §6). */
const soft = { ...spring.effects, reduceMotion: ReduceMotion.Never };

/** Floating cards (toast, app banner) rise from below on the theme's springs (MOTION.md §2); under Reduce Motion it only fades. */
export const rise = () => {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateY: stagger.rise }, { scale: 0.96 }] },
    animations: { opacity: withSpring(1, { ...spring.effects, reduceMotion: ReduceMotion.Never }), transform: [{ translateY: withSpring(0, spring.default) }, { scale: withSpring(1, spring.default) }] },
  };
};

export const fadeIn = sprung(FadeIn, spring.effects).reduceMotion(ReduceMotion.Never);
export const fadeOut = sprung(FadeOut, spring.effects).reduceMotion(ReduceMotion.Never);
export const slide = sprung(LinearTransition);

const web = process.env.EXPO_OS === 'web';
const never = () => () => {};

/**
 * False while the server's HTML hydrates (and on the server), true from then on and always on native. Reanimated web
 * renders a view with `entering` as `visibility:hidden` until it mounts, so `entering` must stay off the server's HTML:
 * a page that arrives is simply there, only what comes later animates in.
 */
export const useHydrated = () => useSyncExternalStore(never, () => true, () => false);

/**
 * A block that is only sometimes there (an expanded tray, a tier card, a hint): it fades in and out instead of popping,
 * and siblings that are wrapped in `Appear` too slide to their new place on a spring. Purpose: state.
 * Reduce Motion: it still fades, nothing slides. Not for rows of a virtualized list (MOTION.md §7).
 * @use A block that is only sometimes there (an expander, a tier card, a hint, a status): it fades in and out, and its `Appear` siblings slide to their new place.
 * @not Content that changes in place (`Swap`). The first rows of a list or page arriving (`StaggerIn`). A whole list asked again (`useFadeThrough`). Rows of a virtualized list (`itemLayoutAnimation={slide}`).
 */
export function Appear({ children, style, onLayout }: { children: ReactNode; style?: StyleProp<ViewStyle>; onLayout?: ViewProps['onLayout'] }) {
  const hydrated = useHydrated();
  return (
    <Animated.View entering={hydrated ? fadeIn : undefined} exiting={fadeOut} layout={slide} style={style} onLayout={onLayout}>
      {children}
    </Animated.View>
  );
}

/** Loading → content: the skeleton fades out over what arrives (MOTION.md §3). Opacity only, so it stays under Reduce Motion. */
export const skeletonOut = fadeOut;

/**
 * Text or a small block whose content changes (a title's day, a button's count, a filter summary): the old one fades
 * where it is, the new one rises into its place on a spring. `dx`: it glides in from that far to the right instead
 * (negative: from the left), for content that has a place on a line (the title of a day). The leaving one drops out of
 * the layout, so nothing jumps. `id` says when it is new content; pass the text itself for text. Nothing on the first
 * frame: it is simply there. Purpose: state. Reduce Motion: a plain cross-fade. Web: a plain cross-fade too, as
 * Reanimated web pins a view that enters from custom start values to `position:absolute` at a stale spot once it ends.
 * @use Text or a small block whose content changes in place: a title's day, a button's count, a live label. `id` says when it is new content.
 * @not A number the user changes (`RollingNumber`). A block that comes and goes (`Appear`). A whole list asked again (`useFadeThrough`).
 * @limit Web and Reduce Motion: a plain cross-fade.
 */
export function Swap({ id, dx, children, style }: { id: string | number; dx?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduce = useReducedMotion();
  const hydrated = useHydrated();
  // Read once, when this content mounts: the direction it came from.
  const entering = !hydrated
    ? undefined
    : reduce || web
      ? fadeIn
      : dx
        ? sprung(FadeInRight).withInitialValues({ transform: [{ translateX: dx }] })
        : sprung(FadeInDown).withInitialValues({ transform: [{ translateY: shift.text }] });
  return (
    // skipExiting: when the whole Swap goes (its row, sheet or screen), no ghost of the old content lingers.
    <LayoutAnimationConfig skipEntering skipExiting>
      <Animated.View key={id} entering={entering} exiting={fadeOut} style={style}>
        {children}
      </Animated.View>
    </LayoutAnimationConfig>
  );
}

// Below this the page that leaves is out of sight: the next one can take its place unseen.
const GONE = 0.05;

/**
 * A page that reloads as a whole (another day, filter or segment), as a fade-through (MOTION.md §3 "Reload"): the page
 * it showed fades out at once, and the next one comes in when it is there and the old one is out of sight. The skeleton
 * only shows while there is nothing else to show: on the first load, and when the next page still isn't there once the
 * old one has gone. So a fast answer never shows a skeleton, and a slow one never shows an empty screen.
 * `value` is the page (undefined while it loads), `key` says which page it is: new data under the same key (a live
 * update, a pull) is simply shown. Everything is a spring on the UI thread, so a turn can be turned back halfway.
 * Returns the page to render and the two opacities. Opacity only, so it stays under Reduce Motion.
 */
export function useFadeThrough<T>(value: T | undefined, key: string) {
  const [shown, setShown] = useState({ value, key });
  // The old page is out of sight, or there never was one.
  const [gone, setGone] = useState(value === undefined);
  const same = shown.key === key;
  if (value !== undefined && value !== shown.value && (same || gone)) setShown({ value, key });
  const visible = same && shown.value !== undefined;
  const waiting = value === undefined && (gone || shown.value === undefined);

  const page = useSharedValue(visible ? 1 : 0);
  const skeleton = useSharedValue(waiting ? 1 : 0);
  useEffect(() => {
    page.set(withSpring(visible ? 1 : 0, soft));
  }, [visible, page]);
  useEffect(() => {
    // It comes slower than it goes: an answer that is a moment late turns it back before it is really there.
    skeleton.set(withSpring(waiting ? 1 : 0, waiting ? { ...spring.default, reduceMotion: ReduceMotion.Never } : soft));
  }, [waiting, skeleton]);
  useAnimatedReaction(
    () => page.get() <= GONE,
    (now, before) => {
      if (now !== before) scheduleOnRN(setGone, now);
    },
  );
  const pageStyle = useAnimatedStyle(() => ({ opacity: page.get() }));
  const skeletonStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, skeleton.get()) }));
  return { shown: shown.value, pageStyle, skeletonStyle };
}

/**
 * Arrival pop for the rare moments (MOTION.md "Delight moments"): plays each time `play` turns true.
 * Text and cards dip to `pop.from` and settle at 1, never past it (scaled-up text blurs). `art` (the hand, a sticker,
 * the logo) may overshoot to `pop.art`. Purpose: delight. Reduce Motion: nothing moves.
 * @use The arrival pop of a rare moment: deal redeemed, plan shared, vote result, the Drop, setup done; in the dashboard the first event published, a submission approved, a deal's first redemption.
 * @not Frequent actions, lists, menus, tab switches ("Bounce Everything"): they get `Appear`, `Swap` or nothing. A control changing state: the shared controls bring their own change.
 * @limit Text and cards settle at 100 %, never past it; only brand art (`art`) overshoots.
 */
export function Pop({ play, art, children, style }: { play: boolean; art?: boolean; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduce = useReducedMotion();
  const scale = useSharedValue(1);
  useEffect(() => {
    if (!play || reduce) return;
    scale.set(
      art
        ? withSequence(withSpring(pop.art, spring.expressiveFast), withSpring(1, spring.expressive))
        : withSequence(withSpring(pop.from, spring.fast), withSpring(1, spring.expressive)),
    );
  }, [play, art, reduce, scale]);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

/**
 * Points at a block someone was sent to ("Du suchst deine Crew?"): a brand-surface halo fades in behind it, holds, and
 * fades out. Plays each time `play` changes to a new number above 0. Purpose: orientation. Opacity only, so it stays
 * under Reduce Motion (MOTION.md §6).
 * @use Around a block someone was sent to by a link (Konto's "Du suchst deine Crew?" to Pläne, a feed link card to "Presse & Posts"): a brand-surface halo fades in, holds and fades out.
 * @not Pointing at something nobody asked for. Teaching a control (`TipSpot`). The open row of a list (`ListRow` with `selected`).
 * @limit The caller scrolls to the block and gives `play` a new number.
 */
export function Spotlight({ play, children }: { play: number; children: ReactNode }) {
  const brand = useBrand();
  const glow = useSharedValue(0);
  useEffect(() => {
    if (!play) return;
    const fade = (to: number, ms: number) => withTiming(to, { duration: ms, easing: ease.out, reduceMotion: ReduceMotion.Never });
    glow.set(withSequence(fade(1, duration.enter), withDelay(duration.hold, fade(0, duration.enter * 2))));
  }, [play, glow]);
  const animated = useAnimatedStyle(() => ({ opacity: glow.get() }));
  return (
    <View>
      <Animated.View
        pointerEvents="none"
        style={[{ position: 'absolute', top: -space.sm, bottom: -space.sm, left: -space.sm, right: -space.sm, borderRadius: radius.xl, backgroundColor: brand.accentContainer }, animated]}
      />
      {children}
    </View>
  );
}
