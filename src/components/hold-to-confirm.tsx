import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { colors, control, duration, ease, radius, space, useBrand } from '@/constants/theme';
import { confirm } from '@/utils/confirm';

// Long enough to be deliberate, short enough for a loud bar.
const HOLD_MS = duration.hold;

function useScreenReader() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isScreenReaderEnabled().then(setOn, () => {});
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged', setOn);
    return () => sub.remove();
  }, []);
  return on;
}

/** What the fallback dialog says, for those who can't hold. */
export type HoldAsk = { title: string; body: string; yes: string; cancel: string };

const ask = ({ title, body, yes, cancel }: HoldAsk, destructive: boolean, onConfirm: () => void) =>
  confirm({ title, body, action: yes, cancel, destructive, onConfirm });

/**
 * The deliberate gesture before something that can't be taken back (MOTION.md §4): redeeming a deal, deleting the
 * account. Hold until the bar is full; letting go early cancels. Screen reader, Reduce Motion and web get a normal
 * button with a confirm dialog instead. Purpose: feedback.
 * @use The last step before something that can't be taken back: redeeming a deal at the bar, deleting the account. Hold until the bar is full; letting go early cancels.
 * @not Delete, remove or cancel in general (`confirm()`). Anything with an undo (do it, then a toast with undo: `useToast()`). An ordinary submit (`Button`).
 * @limit Screen reader, Reduce Motion and web get a button with the confirm sheet, so `ask` is always needed. It fires no haptic: the outcome brings it (`useRun`, or the caller).
 */
export function HoldToConfirm({
  holdLabel,
  label,
  ask: askText,
  destructive = false,
  busy,
  onConfirm,
}: {
  /** On the bar: "Gedrückt halten zum …". */
  holdLabel: string;
  /** On the fallback button. */
  label: string;
  ask: HoldAsk;
  destructive?: boolean;
  busy: boolean;
  onConfirm: () => void;
}) {
  const brand = useBrand();
  const fg = destructive ? colors.destructive : brand.onAccent;
  const reduce = useReducedMotion();
  const screenReader = useScreenReader();
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const tone = destructive ? ({ variant: 'tonal', tone: 'destructive' } as const) : {};
  const plain = reduce || screenReader || process.env.EXPO_OS === 'web';
  // In place of the bar it is as high as the bar, so nothing under it moves.
  if (busy) return <Button {...tone} label={label} busy style={plain ? undefined : { minHeight: control.lg }} onPress={() => {}} />;
  if (plain) return <Button {...tone} label={label} onPress={() => ask(askText, destructive, onConfirm)} />;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={holdLabel}
      // Switch control and keyboards can't hold: activating asks instead.
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={() => ask(askText, destructive, onConfirm)}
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
        minHeight: control.lg,
        paddingHorizontal: space.xl,
        paddingVertical: space.sm,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.full,
        overflow: 'hidden',
        backgroundColor: destructive ? colors.fill : brand.accent,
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
          backgroundColor: fg, // as a 25 % veil; opacity, not alpha hex: platform colors can't take a suffix
          opacity: 0.25,
          transformOrigin: 'left center',
          transform: [{ scaleX: holding ? 1 : 0 }],
          transitionProperty: 'transform',
          transitionDuration: holding ? HOLD_MS : duration.small,
          transitionTimingFunction: holding ? 'linear' : ease.cssOut,
        }}
      />
      <ThemedText variant="label" style={{ color: fg, textAlign: 'center' }}>
        {holdLabel}
      </ThemedText>
    </Pressable>
  );
}
