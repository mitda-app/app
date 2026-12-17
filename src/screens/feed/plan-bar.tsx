import { useRouter, type Href } from 'expo-router';
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Fab, FloatingToolbar } from '@/components/fab';
import { Icon } from '@/components/icon';
import { fadeIn, fadeOut, slide, sprung, Swap } from '@/components/motion';
import { RollingNumber } from '@/components/rolling-number';
import { ThemedText } from '@/components/themed-text';
import { TipSpot } from '@/components/tip';
import { useToastClearance } from '@/components/toast';
import { Touchable } from '@/components/touchable';
import { collect, colors, control, duration, MaxContentWidth, nativeTabBar, radius, shadow, space, spring, stagger, tabBarInset } from '@/constants/theme';
import { t } from '@/i18n';
import { PlanThumb, usePlanItems, type PlanItem } from '@/screens/plans/items';
import { haptic } from '@/utils/haptics';
import { takeFlight, usePlanCount } from '@/utils/plan-tray';
import { learn } from '@/utils/tips';

/** Rises from below while it fades in (`spring.default`). Web: the preset's own rise, see `Swap` (custom start values get pinned). */
const rise = process.env.EXPO_OS === 'web' ? sprung(FadeInDown) : sprung(FadeInDown).withInitialValues({ transform: [{ translateY: stagger.rise }] });
// Leaves faster than it came (MOTION.md §2).
const sink = sprung(FadeOutDown, spring.fast);
const android = process.env.EXPO_OS === 'android';
// Android's toolbar sits beside the FAB on one line: its pictures are a size smaller.
const SLOT = android ? control.sm : control.md;
/** From this many picks the pictures move closer, so five and the action still fit one line on a small phone. */
const TIGHT = 4;
/** The words beside the pictures need this much screen; under it, and at large text, the pictures speak alone. */
const ROOMY = { width: 390, fontScale: 1.1 };

/**
 * One pick in the tray. Collect (MOTION.md "Delight moments"): a pick tapped on a card starts at the finger, small, and
 * flies into its place, sideways a little ahead of downwards, so it travels on a curve; the tray's other parts make
 * room in the same frame. A pick with no tap (a swipe, a menu) fades in. Leaving, it fades and the rest closes up.
 * Reduce Motion: it fades, nothing travels.
 */
function Slot({ item, first, tight }: { item: PlanItem; first: boolean; tight: boolean }) {
  const reduce = useReducedMotion();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [from] = useState(() => (reduce ? null : takeFlight(item.id)));
  const started = useRef(false);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const scale = useSharedValue(1);
  const shown = useSharedValue(from ? 0 : 1);
  const flown = useAnimatedStyle(() => ({ opacity: shown.get(), transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: scale.get() }] }));
  const launch = () => {
    if (!from || started.current) return;
    started.current = true;
    ref.current?.measureInWindow((left, top, width, height) => {
      const jump = { duration: 0 };
      x.set(withSequence(withTiming(from.x - (left + width / 2), jump), withSpring(0, spring.default)));
      y.set(withSequence(withTiming(from.y - (top + height / 2), jump), withSpring(0, spring.slow)));
      scale.set(withSequence(withTiming(collect.from, jump), withSpring(1, spring.default)));
      shown.set(withTiming(1, { duration: duration.press }));
    });
  };
  return (
    <Animated.View
      layout={slide}
      entering={from ? undefined : fadeIn}
      exiting={fadeOut}
      // Later picks lie on top, so the newest is whole.
      style={{ marginLeft: first ? 0 : tight ? -space.xl : -space.md }}>
      <Animated.View ref={ref} onLayout={launch} style={flown}>
        <PlanThumb item={item} size={SLOT} ring />
      </Animated.View>
    </Animated.View>
  );
}

/** The free place beside a single pick: there is room for more. It goes when the second pick lands in it. */
function FreeSlot() {
  return (
    <Animated.View
      layout={slide}
      entering={fadeIn}
      exiting={fadeOut}
      style={{ width: SLOT, height: SLOT, marginLeft: space.xs, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="addToPlan" size="body" color={colors.secondaryLabel} />
    </Animated.View>
  );
}

/**
 * The part of the tray that opens the plan (`/plan`): the pictures and their words. iOS and web: the pressable itself.
 * Android: its ripple is clipped to the pressable, which would cut a picture off in mid-flight, so the pressable lies
 * under the content and the taps fall through to it.
 */
function Opener({ label, onPress, children }: { label: string; onPress: () => void; children: ReactNode }) {
  const row = { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexShrink: 1, minHeight: control.md } as const;
  if (!android)
    return (
      <Touchable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[row, { paddingLeft: space.sm, paddingRight: space.sm, borderRadius: radius.full }]}>
        {children}
      </Touchable>
    );
  return (
    <View style={row}>
      <Touchable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[StyleSheet.absoluteFill, { borderRadius: radius.full }]} />
      <View style={[row, { pointerEvents: 'none', paddingRight: space.sm }]}>{children}</View>
    </View>
  );
}

/**
 * Floating plan tray above the tab bar (PRODUCT §3 P2). Appears with the first +: the picks as pictures, a free place
 * beside a single one, and the one blue action, "Wer ist mitda?". The pictures and the action open the same sheet
 * (`/plan`): there a pick is taken out, all of them cleared, and the plan sent to the group, in that one sheet.
 * No mode to enter or leave.
 * Motion: it arrives rising from below and leaves faster; a pick flies in from the card it was tapped on (`Slot`), and
 * everything it moves glides: the pictures closing up, the words changing, the action's label. Reduce Motion: fades only.
 * Android (M3 Expressive): a floating toolbar with the pictures, and the action as an extended FAB beside it.
 */
export function PlanBar() {
  const router = useRouter();
  const items = usePlanItems();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const { width, fontScale } = useWindowDimensions();
  // The tray's own count: a pick made off a card shows its picture a moment later, the bar is there at once.
  const count = usePlanCount();
  // A toast (the answer to a +) sits above this bar, never on it.
  const [height, setHeight] = useState(0);
  useToastClearance(count && height ? nativeTabBar + space.md + height : 0);
  if (count === 0) return null;

  const tight = count >= TIGHT;
  // Words only while they fit beside the pictures and the action: for one or two picks, on a screen with the room.
  const words = count <= 2 && width >= ROOMY.width && fontScale <= ROOMY.fontScale;
  const note = t('plan.count', { count });
  const open = () => {
    haptic.select();
    learn('vote');
    router.push('/plan' as Href);
  };
  const body = (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {items.map((item, i) => (
          <Slot key={item.id} item={item} first={i === 0} tight={tight} />
        ))}
        {count === 1 ? <FreeSlot /> : null}
      </View>
      {words ? (
        <Animated.View layout={slide} entering={fadeIn} exiting={fadeOut} style={{ flexShrink: 1 }}>
          <Swap id={count === 1 ? 'one' : 'more'}>
            {count === 1 ? (
              <View>
                <ThemedText variant="label" numberOfLines={1}>
                  {t('plan.yours')}
                </ThemedText>
                <ThemedText variant="caption" tone="secondaryLabel" numberOfLines={1}>
                  {t('plan.roomForMore')}
                </ThemedText>
              </View>
            ) : (
              <RollingNumber value={count} variant="label" numberOfLines={1}>
                {t('plan.choice', { count })}
              </RollingNumber>
            )}
          </Swap>
        </Animated.View>
      ) : null}
    </>
  );
  // The first pick: what this bar is, and that the group needs no app (PRODUCT §3 P2).
  const opener = (
    // Above the action beside it: a pick in mid-flight passes over it, not under.
    <TipSpot tip="vote" symbol="person.3.fill" style={{ flexShrink: 1, zIndex: 1 }}>
      <Opener label={`${t('plan.yours')}, ${note}`} onPress={open}>
        {body}
      </Opener>
    </TipSpot>
  );

  return (
    <Animated.View
      // Reduce Motion: no travel, the bar fades.
      entering={reduce ? fadeIn : rise}
      exiting={reduce ? fadeOut : sink}
      onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
      // Android's tab screen already ends above the tab bar, which takes the navigation bar's inset itself.
      style={{ position: 'absolute', left: space.lg, right: space.lg, bottom: (android ? 0 : insets.bottom) + space.md + tabBarInset, alignItems: 'center', pointerEvents: 'box-none' }}>
      {android ? (
        // The toolbar left, the FAB on the right of the same line (M3 Expressive).
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, alignSelf: 'stretch', pointerEvents: 'box-none' }}>
          <Animated.View layout={slide} style={{ flexShrink: 1 }}>
            <FloatingToolbar>{opener}</FloatingToolbar>
          </Animated.View>
          <Animated.View layout={slide}>
            <Fab icon="share" label={t('plan.ask')} onPress={open} />
          </Animated.View>
        </View>
      ) : (
        <Animated.View
          layout={slide}
          accessibilityLiveRegion="polite"
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.xs,
            padding: space.xs,
            maxWidth: MaxContentWidth,
            borderRadius: radius.full,
            backgroundColor: colors.surfaceRaised,
            boxShadow: shadow.floating,
          }}>
          {opener}
          <Animated.View layout={slide}>
            <Button label={t('plan.ask')} onPress={open} />
          </Animated.View>
        </Animated.View>
      )}
    </Animated.View>
  );
}
