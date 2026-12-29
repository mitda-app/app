import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';

import motion from '@/assets/motion/wordmark.json';
import { BrandMark } from '@/components/brand-mark';
import { useStill } from '@/components/motion';
import { HandFilm } from '@/components/waving-hand';
import { brandSurface } from '@/constants/palette';
import { handWave, markSize } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

// Each letter is a layer the size of the whole wordmark (scripts/brand-assets.mjs), so a layer needs no placing.
const letters = {
  m: require('@/assets/images/brand/letter-m.png'),
  i: require('@/assets/images/brand/letter-i.png'),
  t: require('@/assets/images/brand/letter-t.png'),
  d: require('@/assets/images/brand/letter-d.png'),
  a: require('@/assets/images/brand/letter-a.png'),
};
const web = process.env.EXPO_OS === 'web';
type Track = number | number[];
type Letter = { x: Track; turn: Track; size: Track; show: Track };

/** A track's value at a (fractional) frame; a value that never changes is one number. */
function at(track: Track, f: number) {
  'worklet';
  if (typeof track === 'number') return track;
  const i = Math.min(Math.floor(f), track.length - 1);
  const next = track[Math.min(i + 1, track.length - 1)];
  return track[i] + (next - track[i]) * (f - i);
}
const rest = (track: Track) => (typeof track === 'number' ? track : track[track.length - 1]);

/** m, t, d or a: it turns at its foot, and flies out from the i when the wordmark arrives. */
function Glyph({ name, track, frame, unit, box, tint, onLoad }: { name: 'm' | 't' | 'd' | 'a'; track: Letter; frame: { value: number }; unit: number; box: { width: number; height: number }; tint: string; onLoad: () => void }) {
  const home = rest(track.x);
  const style = useAnimatedStyle(() => ({
    opacity: at(track.show, frame.value),
    transform: [{ translateX: (at(track.x, frame.value) - home) * unit }, { rotate: `${at(track.turn, frame.value)}rad` }, { scale: at(track.size, frame.value) }],
  }));
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, ...box, transformOrigin: [home * unit, motion.foot[1] * unit, 0] }, style]}>
      <Image source={letters[name]} tintColor={tint} onLoad={onLoad} style={box} contentFit="fill" accessible={false} />
    </Animated.View>
  );
}

/**
 * The wordmark, animated once whenever `wave` changes (0 = still). `kind="wave"`: the i is the one waving (it leans
 * with the hand, its stem stretches, m and t lean away). `kind="arrive"`: the hand alone waves, hops onto the i while
 * the letters spring out from behind it, then the same wave. `kind="splash"`: that hop alone, one second, the hop
 * being the hand's swing. At rest it is the sharp wordmark picture.
 * The motion is docs/design/logo/rive-wordmark/build.py's, frame for frame. Reduce Motion: it stays still.
 * @use The wordmark where the brand says hello: the public site's nav, the web pages' home mark. `arrive` once, when the brand first shows: the public site's splash (`Curtain`).
 * @not The hand alone (`WavingHand`). The wordmark standing still (`BrandMark`): mail, cards, the dashboard. A loop.
 * @limit Pass `scheme` on a fixed brand surface. `arrive` shows the hand alone until it plays, and its big hand paints above and below the box. Still under Reduce Motion.
 */
export function WavingWordmark({ size, wave, kind = 'wave', scheme, onDone }: { size: number; wave: number; kind?: 'wave' | 'arrive' | 'splash'; scheme?: 'light' | 'dark'; /** It has played to its end. */ onDone?: () => void }) {
  const reduce = useStill();
  const system = useColorScheme() === 'dark' ? 'dark' : 'light';
  const tone = scheme ?? system;
  const [loaded, setLoaded] = useState(0);
  const m = motion[kind];
  const last = m.frames - 1;
  const frame = useSharedValue(0);
  const ready = loaded >= 6; // five letters and the hand's sheet: a missing piece would pop in mid-move
  useEffect(() => {
    if (!wave || reduce || !ready) return;
    frame.value = 0;
    frame.value = withTiming(last, { duration: (last / motion.fps) * 1000, easing: Easing.linear }, (finished) => {
      if (finished && onDone) runOnJS(onDone)();
    });
    // `onDone` is the caller's latest; a new one must not restart the wave.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wave, reduce, ready, frame, last]);
  const unit = size / motion.width;
  const box = { width: size, height: motion.height * unit };
  const [footX, footY] = motion.foot;
  const hand = motion.tile * rest(m.handSize) * unit;
  const tint = tone === 'dark' ? brandSurface.flamingo : brandSurface.ink;
  const one = () => setLoaded((n) => n + 1);
  const moving = (f: number) => {
    'worklet';
    return f > 0 && f < last;
  };
  // `arrive` starts from the hand alone: until it plays, the big hand stands there as a sharp picture (`lead`), and
  // the finished wordmark only shows once it has played. Under Reduce Motion it is the wordmark from the start.
  const arrive = kind !== 'wave' && !reduce;
  const still = useAnimatedStyle(() => ({ opacity: arrive ? (frame.value >= last ? 1 : 0) : moving(frame.value) ? 0 : 1 }));
  // It fades over the first frames instead of cutting: the picture is sharper than the frames that take over.
  const lead = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - frame.value / 3) }));
  const big = motion.tile * at(m.handSize, 0) * unit;
  // Painted (not opacity 0) while it rests, so the swap has its first frame ready: see `WavingHand`.
  const parts = useAnimatedStyle(() => ({ opacity: moving(frame.value) ? 1 : handWave.primed }));
  const i = useAnimatedStyle(() => ({ transform: [{ rotate: `${at(m.iTurn, frame.value)}rad` }] }));
  const stem = useAnimatedStyle(() => ({ opacity: at(m.stemShow, frame.value), transform: [{ scaleY: at(m.stemGrow, frame.value) }] }));
  const ride = useAnimatedStyle(() => ({
    transform: [{ translateX: at(m.handX, frame.value) * unit }, { translateY: at(m.handY, frame.value) * unit }, { scale: at(m.handSize, frame.value) / rest(m.handSize) }],
  }));
  const handFrame = useDerivedValue(() => m.handFrame[Math.min(Math.round(frame.value), last)]);
  const foot = { transformOrigin: [footX * unit, footY * unit, 0] };
  return (
    <View style={box} accessible accessibilityLabel="mitda">
      <Animated.View style={still}>
        <BrandMark kind="wordmark" size={size} scheme={scheme} />
      </Animated.View>
      {arrive ? (
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: (footX + at(m.handX, 0)) * unit, top: (footY + at(m.handY, 0)) * unit }, lead]}>
          <BrandMark kind="symbol" size={big} scheme={scheme} />
        </Animated.View>
      ) : null}
      {/* The still picture keeps its place in the tree when the parts mount: remounting it would blink. */}
      {wave && !reduce ? (
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, ...box }, parts]}>
        {(['m', 't', 'd', 'a'] as const).map((name) => (
          <Glyph key={name} name={name} track={m[name]} frame={frame} unit={unit} box={box} tint={tint} onLoad={one} />
        ))}
        {/* The i carries the hand: it turns at its foot, the stem stretches inside it, the hand rides on top. */}
        <Animated.View style={[{ position: 'absolute', left: 0, top: 0, ...box }, foot, i]}>
          <Animated.View style={[box, foot, stem]}>
            <Image source={letters.i} tintColor={tint} onLoad={one} style={box} contentFit="fill" accessible={false} />
          </Animated.View>
          <Animated.View style={[{ position: 'absolute', left: footX * unit, top: footY * unit, width: hand, height: hand, transformOrigin: [0, 0, 0] }, ride]}>
            <HandFilm size={hand} frame={handFrame} scheme={tone} onLoad={one} />
          </Animated.View>
        </Animated.View>
      </Animated.View>
      ) : null}
    </View>
  );
}

// A splash is playing the wordmark's arrival: the nav's own hello would be mid-wave when the splash's mark lands on it.
let muted = false;
export const muteHello = () => {
  muted = true;
};

// When the first wordmark of this page load said hello. Marks mounted with it (a poster's day and night versions) join in.
let greeted = 0;

/**
 * The wordmark of a web page's head, saying hello: it waves once shortly after the page's first load, and again under
 * the pointer and when pressed. Later pages of the same visit stay still until pointed at.
 * @use The wordmark that leads home on the web: the public site's nav (`SiteNav`), the shared-link pages' `WebHomeMark`. The site's foot, where pressing it answers.
 * @not In the app (it has no wordmark in its chrome). A wordmark anywhere else on a page (`BrandMark`).
 * @limit Web behaviour: on native it only waves once on first mount. Still under Reduce Motion. The site's splash lands its wordmark on this one (`data-mark=home`) and mutes its first hello.
 */
export function HelloWordmark({ size = markSize.wordmarkNav, scheme }: { size?: number; scheme?: 'light' | 'dark' }) {
  const [wave, setWave] = useState(0);
  const system = useColorScheme() === 'dark' ? 'dark' : 'light';
  const busyUntil = useRef(0);
  const hello = () => {
    if (Date.now() < busyUntil.current) return; // a second wave would cut the first one off
    busyUntil.current = Date.now() + (motion.wave.frames / motion.fps) * 1000;
    setWave((n) => n + 1);
  };
  useEffect(() => {
    if (greeted && Date.now() - greeted > 1000) return;
    greeted ||= Date.now();
    const soon = setTimeout(() => muted || hello(), 600); // after the page's own entrance
    return () => clearTimeout(soon);
  }, []);
  return (
    <View onPointerEnter={hello} onPointerDown={hello} {...(web ? { dataSet: { mark: 'home', scheme: scheme ?? system } } : null)}>
      <WavingWordmark size={size} wave={wave} scheme={scheme} />
    </View>
  );
}
