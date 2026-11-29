import { View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { IconButton } from '@/components/icon-button';
import { Appear, fadeIn, fadeOut, slide, sprung } from '@/components/motion';
import { RollingNumber } from '@/components/rolling-number';
import { TipSpot } from '@/components/tip';
import { colors, MaxContentWidth, radius, shadow, space, spring, stagger, tabBarInset } from '@/constants/theme';
import { useSharePlan } from '@/hooks/use-share-plan';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';
import { clearPlan, PLAN_MAX, PLAN_MIN, usePlanTray } from '@/utils/plan-tray';
import { learn } from '@/utils/tips';

/** Rises from below while it fades in (`spring.default`). Web: the preset's own rise, see `Swap` (custom start values get pinned). */
const rise = process.env.EXPO_OS === 'web' ? sprung(FadeInDown) : sprung(FadeInDown).withInitialValues({ transform: [{ translateY: stagger.rise }] });
// Leaves faster than it came (MOTION.md §2).
const sink = sprung(FadeOutDown, spring.fast);
const android = process.env.EXPO_OS === 'android';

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
    ? t(error)
    : tray.length >= PLAN_MAX
      ? t('plan.max')
      : ready
        ? t('plan.count', { count: tray.length })
        : t('plan.needMore');

  return (
    <Animated.View
      // Reduce Motion: no travel, the bar fades.
      entering={reduce ? fadeIn : rise}
      exiting={reduce ? fadeOut : sink}
      // Android's tab screen already ends above the tab bar, which takes the navigation bar's inset itself.
      style={{ position: 'absolute', left: space.lg, right: space.lg, bottom: (android ? 0 : insets.bottom) + space.md + tabBarInset, alignItems: 'center', pointerEvents: 'box-none' }}>
      <Animated.View
        layout={slide}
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
            {/* The first time a plan can go out: the group needs no app (PRODUCT §3 P2). */}
            <TipSpot tip="vote" symbol="person.3.fill">
              <Button
                icon="share"
                label={t('plan.ask')}
                busy={busy}
                onPress={() => {
                  learn('vote');
                  share();
                }}
              />
            </TipSpot>
          </Appear>
        ) : null}
      </Animated.View>
    </Animated.View>
  );
}
