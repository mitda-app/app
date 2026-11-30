import { useEffect } from 'react';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

import { BrandMark } from '@/components/brand-mark';
import { ease, wave as waveToken } from '@/constants/theme';

/**
 * The logo's hand, waving once whenever `wave` changes (0 = still). Rotates around the wrist.
 * Reduce Motion: it stays still; the screen's text and haptic carry the moment.
 * @use The hero of a friendly moment: the top of a `moment` sheet (the sign-in nudge), setup, a greeting, the thank-you after a correction. Change `wave` to wave once.
 * @not The logo standing still (`BrandMark`). The brand characters of a story card (`BlobCrew`). An icon in a row or button (`Icon`). A loop: it waves once per change.
 * @limit Pass `scheme` on a fixed brand surface. Still under Reduce Motion: the screen's text and haptic carry the moment.
 */
export function WavingHand({ size, wave, scheme }: { size: number; wave: number; /** Pins the mark on a fixed brand surface. */ scheme?: 'light' | 'dark' }) {
  const reduce = useReducedMotion();
  const angle = useSharedValue(0);
  useEffect(() => {
    if (!wave || reduce) return;
    angle.value = withSequence(...waveToken.angles.map((a) => withTiming(a, { duration: waveToken.beat, easing: ease.inOut })));
  }, [wave, reduce, angle]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }] }));
  // As wide as the hand: in a stretched column the wrist would otherwise sit mid-screen and the hand swing in a wide arc.
  return (
    <Animated.View style={[{ width: size, transformOrigin: '50% 90%' }, style]}>
      <BrandMark kind="symbol" size={size} scheme={scheme} />
    </Animated.View>
  );
}
