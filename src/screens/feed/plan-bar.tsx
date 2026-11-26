import { View } from 'react-native';
import Animated, { FadeIn, FadeOut, FadeOutDown, LinearTransition, ReduceMotion, useReducedMotion, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { IconButton } from '@/components/icon-button';
import { Appear } from '@/components/motion';
import { RollingNumber } from '@/components/rolling-number';
import { colors, duration, MaxContentWidth, radius, shadow, space, spring, stagger, tabBarInset } from '@/constants/theme';
import { useSharePlan } from '@/hooks/use-share-plan';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';
import { clearPlan, PLAN_MAX, PLAN_MIN, usePlanTray } from '@/utils/plan-tray';

/** Rises from below while it fades in (`spring.default`). A worklet, so the spring is the theme's and not the builder's. */
const rise = () => {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateY: stagger.rise }] },
    animations: { opacity: withTiming(1, { duration: duration.small }), transform: [{ translateY: withSpring(0, spring.default) }] },
  };
};
// Reduce Motion: no travel, the bar fades.
const fadeIn = FadeIn.duration(duration.small).reduceMotion(ReduceMotion.Never);
const fadeOut = FadeOut.duration(duration.press).reduceMotion(ReduceMotion.Never);
// Leaves faster than it came (MOTION.md §2).
const sink = FadeOutDown.duration(duration.small);
const settle = LinearTransition.duration(duration.small);

/**
 * Floating plan tray above the tab bar (PRODUCT §3 P2). Appears with the first +, turns into the one blue action
 * ("Wer ist mitda?") from two picks on. No mode to enter or leave.
 * Motion: it arrives rising from below and leaves faster; the count rolls; the action appearing is the Ready move,
 * with the pill growing around it. Reduce Motion: fades only.
 */
export function PlanBar() {
  const tray = usePlanTray();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const { share, busy, error } = useSharePlan();
  if (tray.length === 0) return null;

  const ready = tray.length >= PLAN_MIN;
  const note = error
    ? t('plan.error')
    : tray.length >= PLAN_MAX
      ? t('plan.max')
      : ready
        ? t('plan.count', { count: tray.length })
        : t('plan.needMore');

  return (
    <Animated.View
      entering={reduce ? fadeIn : rise}
      exiting={reduce ? fadeOut : sink}
      style={{ position: 'absolute', left: space.lg, right: space.lg, bottom: insets.bottom + space.md + tabBarInset, alignItems: 'center', pointerEvents: 'box-none' }}>
      <Animated.View
        layout={settle}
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
        <IconButton
          variant="plain"
          icon="close"
          color={colors.secondaryLabel}
          label={t('plan.clear')}
          onPress={() => {
            haptic.select();
            clearPlan();
          }}
        />
        <View accessibilityLiveRegion="polite" style={{ flexShrink: 1, paddingRight: ready ? 0 : space.lg }}>
          <RollingNumber value={tray.length} variant="subhead" tone={error ? 'destructive' : 'secondaryLabel'}>
            {note}
          </RollingNumber>
        </View>
        {ready ? (
          <Appear>
            <Button icon="share" label={t('plan.ask')} busy={busy} onPress={share} />
          </Appear>
        ) : null}
      </Animated.View>
    </Animated.View>
  );
}
