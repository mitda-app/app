import { useEffect } from 'react';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

import { BrandMark } from '@/components/brand-mark';
import { ease, wave as waveToken } from '@/constants/theme';

/**
 * The logo's hand, waving once whenever `wave` changes (0 = still). Rotates around the wrist.
 * Reduce Motion: it stays still; the screen's text and haptic carry the moment.
 */
export function WavingHand({ size, wave }: { size: number; wave: number }) {
  const reduce = useReducedMotion();
  const angle = useSharedValue(0);
  useEffect(() => {
    if (!wave || reduce) return;
    angle.value = withSequence(...waveToken.angles.map((a) => withTiming(a, { duration: waveToken.beat, easing: ease.inOut })));
  }, [wave, reduce, angle]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }] }));
  return (
    <Animated.View style={[{ transformOrigin: '50% 90%' }, style]}>
      <BrandMark kind="symbol" size={size} />
    </Animated.View>
  );
}
