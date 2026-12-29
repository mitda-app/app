import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import { BrandMark } from '@/components/brand-mark';
import { useStill } from '@/components/motion';
import { handWave } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

// The wave, drawn in Rive (docs/design/logo/rive) and rendered to a sheet of frames by its sheet.py.
const sheets = { light: require('@/assets/images/brand/wave.webp'), dark: require('@/assets/images/brand/wave-dark.webp') };

/**
 * One frame of the hand's wave, `size` wide like the logo: the sheet of frames behind a window, moved to `frame`.
 * Whoever owns `frame` plays it (`WavingHand`, `WavingWordmark`).
 * @use Inside a brand animation that drives the hand's frames itself.
 * @not In a screen: `WavingHand` for the hand, `WavingWordmark` for the wordmark.
 * @limit It is absolutely placed over a box of `size`, and paints an eighth of `size` outside it. Soft above about 190 px: the frames are 240 px.
 */
export function HandFilm({ size, frame, scheme, onLoad }: { size: number; frame: SharedValue<number>; scheme: 'light' | 'dark'; onLoad?: () => void }) {
  const { frames, cols, rows, bleed } = handWave;
  const cell = size * (1 + 2 * bleed);
  const film = useAnimatedStyle(() => {
    const f = Math.max(0, Math.min(frames - 1, Math.round(frame.value)));
    return { transform: [{ translateX: -(f % cols) * cell }, { translateY: -Math.floor(f / cols) * cell }] };
  });
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: -size * bleed, top: -size * bleed, width: cell, height: cell, overflow: 'hidden' }}>
      <Animated.View style={[{ width: cols * cell, height: rows * cell }, film]}>
        <Image source={sheets[scheme]} onLoad={onLoad} style={{ width: cols * cell, height: rows * cell }} contentFit="fill" accessible={false} />
      </Animated.View>
    </View>
  );
}

/**
 * The logo's hand, waving once whenever `wave` changes (0 = still): it swings around the wrist, the fingers trail,
 * and it springs back into the logo. At rest it is the sharp logo itself; the frames only show while it moves.
 * Reduce Motion: it stays still; the screen's text and haptic carry the moment.
 * @use The hero of a friendly moment: the top of a `moment` sheet (the sign-in nudge), setup, a greeting, the thank-you after a correction. Change `wave` to wave once.
 * @not The logo standing still (`BrandMark`). The whole wordmark waving (`WavingWordmark`). The brand characters of a story card (`BlobCrew`). An icon in a row or button (`Icon`). A loop: it waves once per change.
 * @limit Pass `scheme` on a fixed brand surface. Still under Reduce Motion: the screen's text and haptic carry the moment. The swing paints up to an eighth of `size` outside its box.
 */
export function WavingHand({ size, wave, scheme }: { size: number; wave: number; /** Pins the mark on a fixed brand surface. */ scheme?: 'light' | 'dark' }) {
  const reduce = useReducedMotion();
  const drawnStill = useStill();
  const system = useColorScheme() === 'dark' ? 'dark' : 'light';
  const [loaded, setLoaded] = useState(false);
  const frame = useSharedValue(0);
  const { frames, fps } = handWave;
  useEffect(() => {
    // Not before the sheet is decoded: the hand would vanish for the frames it is missing.
    if (!wave || reduce || !loaded) return;
    frame.value = 0;
    frame.value = withTiming(frames - 1, { duration: ((frames - 1) / fps) * 1000, easing: Easing.linear });
  }, [wave, reduce, loaded, frame, frames, fps]);
  const moving = (f: number) => {
    'worklet';
    return f > 0 && f < frames - 1;
  };
  const still = useAnimatedStyle(() => ({ opacity: moving(frame.value) ? 0 : 1 }));
  // Never fully clear: a browser does not paint (or decode) what is at opacity 0, so the first frame after the swap
  // came up empty and the hand flickered. At `handWave.primed` it is painted, and nobody can see it under the logo.
  const film = useAnimatedStyle(() => ({ opacity: moving(frame.value) ? 1 : handWave.primed }));
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={still}>
        <BrandMark kind="symbol" size={size} scheme={scheme} />
      </Animated.View>
      {wave && !drawnStill ? (
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: size, height: size }, film]}>
          <HandFilm size={size} frame={frame} scheme={scheme ?? system} onLoad={() => setLoaded(true)} />
        </Animated.View>
      ) : null}
    </View>
  );
}
