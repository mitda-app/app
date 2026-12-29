import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { useStill } from '@/components/motion';
import { ease, loading, useBrand, withAlpha } from '@/constants/theme';

const sweep = { from: { transform: [{ translateX: '-100%' }] }, [loading.cross]: { transform: [{ translateX: '100%' }] }, to: { transform: [{ translateX: '100%' }] } } as const;
const breathe = { from: { opacity: 0 }, to: { opacity: 0.6 } } as const;

/**
 * The app's one sign of waiting: a soft light that crosses a surface again and again. Reduce Motion: it stands still and
 * breathes. Purpose: state.
 * @use Over a surface that waits, clipped by it: inside `Skeleton`, a picture on its way (`Photo`), a busy `Button` or `Fab`.
 * @not In a screen: take `Skeleton`, `busy` on the button, or `Working` for a job with words. As decoration. The one-time light on a deal's top tier (`glint`, deal-box.tsx).
 * @limit It fills its parent and takes no taps. Take it away once the wait is over, never only cover it.
 */
export function Sheen({ color, light = loading.light, delay = 0, corner }: { /** The light's colour; the brand's soft pink without one. */ color?: string; /** How strong it is in the middle, 0 to 1. */ light?: number; delay?: number; corner?: number }) {
  const brand = useBrand();
  const still = useStill();
  const c = color ?? brand.sheen;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden', borderRadius: corner, borderCurve: 'continuous' }]}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          // The same colour at both ends, only clear: "transparent" is black without alpha and greys the edge on iOS.
          still ? { backgroundColor: withAlpha(c, light) } : ({ backgroundImage: `linear-gradient(90deg, ${withAlpha(c, 0)}, ${withAlpha(c, light)}, ${withAlpha(c, 0)})` } as ViewStyle),
          {
            animationName: still ? breathe : sweep,
            animationDuration: loading.sweep,
            animationDelay: delay,
            animationIterationCount: 'infinite',
            animationDirection: still ? 'alternate' : 'normal',
            animationTimingFunction: ease.cssInOut,
            animationFillMode: 'backwards',
          },
        ]}
      />
    </View>
  );
}
