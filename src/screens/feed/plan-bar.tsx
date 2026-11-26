import { useMutation } from 'convex/react';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { colors, duration, ease, MaxContentWidth, radius, shadow, space, tabBarInset, touchTarget } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { t } from '@/i18n';
import { rememberPlan } from '@/utils/guest';
import { haptic } from '@/utils/haptics';
import { clearPlan, PLAN_MAX, PLAN_MIN, usePlanTray } from '@/utils/plan-tray';

/**
 * Floating plan tray above the tab bar (PRODUCT §3 P2). Appears with the first +, turns into the one blue action
 * ("Wer ist mitda?") from two picks on. No mode to enter or leave.
 */
export function PlanBar() {
  const tray = usePlanTray();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const createPlan = useMutation(api.plans.create);
  const { age } = useAge();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  if (tray.length === 0) return null;

  const ready = tray.length >= PLAN_MIN;
  const share = async () => {
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      const token = await createPlan({ eventIds: tray as Id<'events'>[], age });
      rememberPlan(token);
      clearPlan();
      router.push({ pathname: '/share/[token]', params: { token } });
    } catch {
      haptic.error();
      setError(true);
    } finally {
      setBusy(false);
    }
  };
  const note = error
    ? t('plan.error')
    : tray.length >= PLAN_MAX
      ? t('plan.max')
      : ready
        ? t('plan.count', { count: tray.length })
        : t('plan.needMore');

  return (
    <Animated.View
      entering={FadeInDown.duration(duration.enter).easing(ease.out)}
      exiting={FadeOut.duration(duration.small)}
      pointerEvents="box-none"
      style={{ position: 'absolute', left: space.lg, right: space.lg, bottom: insets.bottom + space.md + tabBarInset, alignItems: 'center' }}>
      <View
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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('plan.clear')}
          onPress={() => {
            haptic.select();
            clearPlan();
          }}
          style={{ width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="close" size="inline" color={colors.secondaryLabel} />
        </Pressable>
        <ThemedText
          variant="subhead"
          tone={error ? 'destructive' : 'secondaryLabel'}
          accessibilityLiveRegion="polite"
          style={{ flexShrink: 1, paddingRight: ready ? 0 : space.lg, fontVariant: ['tabular-nums'] }}>
          {note}
        </ThemedText>
        {ready ? <Button icon="share" label={t('plan.ask')} onPress={share} /> : null}
      </View>
    </Animated.View>
  );
}
