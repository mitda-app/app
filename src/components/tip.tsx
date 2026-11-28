import { useEffect, useState, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { duration } from '@/constants/theme';
import { t } from '@/i18n';
import { claim, learn, release, useActiveTip, useTip, type Tip as TipName } from '@/utils/tips';
import { TipAnchor } from '../../modules/tip-anchor';

// After the screen has settled: a tip during a push transition would point at a moving target.
const SETTLE = duration.enter * 2;

/**
 * Teach at the point of use (COMPONENTS.md "Tips"): wraps the control a tip is about and, once, points the system's
 * own tip at it (iOS: TipKit, Liquid Glass on iOS 26; Android: the Material 3 rich tooltip; web: nothing). One tip on
 * screen at a time; `when` is the moment it is useful. Closing it, or doing the thing (the caller's `learn`), ends it
 * for good on this device.
 */
export function TipSpot({
  tip,
  symbol,
  when = true,
  arrowEdge,
  style,
  children,
}: {
  /** Every tip but the feed's welcome card, which is its own card. */
  tip: Exclude<TipName, 'intro'>;
  /** SF Symbol in the tip (iOS). */
  symbol: string;
  when?: boolean;
  arrowEdge?: 'top' | 'bottom' | 'leading' | 'trailing';
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const eligible = useTip(tip) && when;
  const active = useActiveTip();
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSettled(true), SETTLE);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => {
    if (!eligible) release(tip);
    else if (settled && active === null) claim(tip);
  }, [eligible, settled, active, tip]);
  useEffect(() => () => release(tip), [tip]);

  return (
    <TipAnchor
      style={style}
      tip={{ id: tip, title: t(`tips.${tip}.title`), message: t(`tips.${tip}.message`), symbol }}
      visible={eligible && active === tip}
      arrowEdge={arrowEdge}
      onDismiss={() => learn(tip)}>
      {children}
    </TipAnchor>
  );
}
