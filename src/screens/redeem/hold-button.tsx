import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, Pressable } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { duration, ease, radius, space, touchTarget, useBrand } from '@/constants/theme';
import { t } from '@/i18n';

// Long enough to be deliberate, short enough for a loud bar. Local until the theme has a token for it (see report).
const HOLD_MS = 1200;

function useScreenReader() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isScreenReaderEnabled().then(setOn, () => {});
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged', setOn);
    return () => sub.remove();
  }, []);
  return on;
}

function ask(onConfirm: () => void) {
  if (process.env.EXPO_OS === 'web') {
    if (window.confirm(`${t('redeem.confirmTitle')} ${t('redeem.warnBody')}`)) onConfirm();
    return;
  }
  Alert.alert(t('redeem.confirmTitle'), t('redeem.warnBody'), [
    { text: t('redeem.cancel'), style: 'cancel' },
    { text: t('redeem.confirmYes'), onPress: onConfirm },
  ]);
}

/**
 * The deliberate gesture before a redemption (MOTION.md §4): hold until the bar is full; letting go early cancels.
 * Screen reader, Reduce Motion and web get a normal button with a confirm dialog instead. Purpose: feedback.
 */
export function HoldToConfirm({ busy, onConfirm }: { busy: boolean; onConfirm: () => void }) {
  const brand = useBrand();
  const reduce = useReducedMotion();
  const screenReader = useScreenReader();
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  if (busy) return <Button label={t('redeem.busy')} accessibilityState={{ disabled: true }} onPress={() => {}} />;
  if (reduce || screenReader || process.env.EXPO_OS === 'web') return <Button label={t('redeem.confirm')} onPress={() => ask(onConfirm)} />;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('redeem.hold')}
      // Switch control and keyboards can't hold: activating asks instead.
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={() => ask(onConfirm)}
      pressRetentionOffset={space.xl}
      onPressIn={() => {
        setHolding(true);
        timer.current = setTimeout(() => {
          setHolding(false);
          onConfirm();
        }, HOLD_MS);
      }}
      onPressOut={() => {
        clearTimeout(timer.current);
        setHolding(false);
      }}
      style={{
        minHeight: touchTarget + space.md,
        paddingHorizontal: space.xl,
        paddingVertical: space.sm,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.full,
        overflow: 'hidden',
        backgroundColor: brand.accent,
      }}>
      {/* Absolute and childless, so scaling it costs no layout. Fills while held, drains fast on release. */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: 0,
          right: 0,
          backgroundColor: brand.onAccent + '40', // 25 % veil
          transformOrigin: 'left center',
          transform: [{ scaleX: holding ? 1 : 0 }],
          transitionProperty: 'transform',
          transitionDuration: holding ? HOLD_MS : duration.small,
          transitionTimingFunction: holding ? 'linear' : ease.cssOut,
        }}
      />
      <ThemedText variant="label" tone="onAccent" style={{ textAlign: 'center' }}>
        {t('redeem.hold')}
      </ThemedText>
    </Pressable>
  );
}
