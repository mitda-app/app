import { useIsFocused } from 'expo-router';
import { useEffect, useRef } from 'react';
import { View, type ViewStyle } from 'react-native';
import { GestureDetector, useTapGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedStyle,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { blob } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { haptic } from '@/utils/haptics';

/** What the blob can be asked to do once. Each ends where he rests, so he goes back to his idle without a seam. */
export type BlobAct = 'hello' | 'cheer' | 'shrug' | 'droop' | 'peek';
/** `tired`: he yawns and falls asleep once he is on screen. */
export type BlobMood = 'awake' | 'asleep' | 'tired';

type ActName = keyof typeof blob.acts;
type Part = 'armL' | 'armR' | 'reachL' | 'reachR' | 'lean' | 'hop' | 'sqx' | 'sqy' | 'happy' | 'mouthX' | 'mouthY' | 'lookX' | 'lookY' | 'eyeX' | 'eyeY' | 'sleepy';
type Key = readonly [to: number, ms: number, curve?: keyof typeof blob.curve];

const curves = Object.fromEntries(Object.entries(blob.curve).map(([k, [a, b, c, d]]) => [k, Easing.bezier(a, b, c, d)])) as Record<keyof typeof blob.curve, ReturnType<typeof Easing.bezier>>;
const REST: Record<Part, number> = { armL: 0, armR: 0, reachL: 0, reachR: 0, lean: 0, hop: 0, sqx: 1, sqy: 1, happy: 0, mouthX: 1, mouthY: 1, lookX: 0, lookY: 0, eyeX: 1, eyeY: 1, sleepy: 0 };
const PARTS = Object.keys(REST) as Part[];
const between = ([min, max]: readonly [number, number]) => min + Math.random() * (max - min);
// The longest part of an act: how long it holds the stage.
const lengthOf = (act: ActName) => Math.max(...Object.values(blob.acts[act] as Record<string, readonly Key[]>).map((keys) => keys.reduce((ms, k) => ms + k[1], 0)));

const { box, rig, color } = blob;
const abs = (x: number, y: number, w: number, h: number): ViewStyle => ({ position: 'absolute', left: x - w / 2, top: y - h / 2, width: w, height: h });
const dot = (x: number, y: number, d: number): ViewStyle => ({ ...abs(x, y, d, d), borderRadius: d / 2 });
// A point the parts below hang from: rotating or scaling it turns them about it.
const pin = (x: number, y: number): ViewStyle => ({ position: 'absolute', left: x, top: y, width: 0, height: 0 });

/**
 * The blob, drawn in views and alive (BRAND.md "The blob"): he breathes, floats and his shines drift all the time, and
 * now and then he blinks, glances about or waves, at random. A tap makes him giggle (or wave); asleep, it wakes him
 * for a moment. `act` plays one reaction whenever `act` or `actKey` changes; `mood` puts him to sleep. Runs only while
 * `running`; Reduce Motion keeps him still in his pose (asleep: eyes shut), and a reaction only changes his face.
 * Decorative: what he reacts to is said in words beside him.
 * @use Inside a component that has no screen of its own (the toast). Screens take `LiveBlob`, which pauses him off screen.
 * @not In a screen (`LiveBlob`). The crew of a story card (`BlobCrew`). The logo's hand (`WavingHand`). An error.
 * @limit One per screen, always beside words that carry the moment. `inert` where a tap must reach what is under him.
 */
export function BlobFigure({
  size,
  mood = 'awake',
  act,
  actKey,
  running = true,
  inert,
  scheme,
}: {
  /** His box's width in points; the height follows the drawing. */
  size: number;
  mood?: BlobMood;
  act?: BlobAct;
  /** Plays `act` again when it changes (the same answer twice). */
  actKey?: number | string;
  running?: boolean;
  inert?: boolean;
  /** Pins the glow on a surface that is the same in light and dark (the flamingo poster: `light`). */
  scheme?: 'light' | 'dark';
}) {
  const system = useColorScheme();
  const dark = (scheme ?? system) === 'dark';
  const reduce = useReducedMotion();
  const run = running && !reduce;
  const asleep = mood !== 'awake';

  const v = {} as Record<Part, SharedValue<number>>;
  // Fixed set of parts, called in the same order every render.
  // eslint-disable-next-line react-hooks/rules-of-hooks
  for (const p of PARTS) v[p] = useSharedValue(p === 'sleepy' && mood === 'asleep' ? 1 : REST[p]);
  const breath = useSharedValue(0);
  const drift = useSharedValue(0);
  const rise = useSharedValue(0);

  // Until when an act has the stage: idle acts wait for it (blinks don't).
  const busy = useRef(0);
  const play = (name: ActName) => {
    const parts = blob.acts[name] as Partial<Record<Part, readonly Key[]>>;
    for (const p of PARTS) {
      const keys = parts[p];
      if (keys?.length) v[p].set(withSequence(...keys.map(([to, ms, c = 'io']) => withTiming(to, { duration: ms, easing: curves[c] }))));
    }
    if (name !== 'blink' && name !== 'doubleBlink') busy.current = Date.now() + lengthOf(name);
  };

  // The always-on idle: three loops of unrelated length, each turning at its own pace (the breath slows with sleep),
  // so the phase carries on without a jump when the pace changes.
  const frame = useFrameCallback(({ timeSincePreviousFrame: dt }) => {
    'worklet';
    if (dt == null) return;
    const s = v.sleepy.get();
    breath.set((breath.get() + dt / (blob.loop.breath + (blob.loop.sleep - blob.loop.breath) * s)) % 1);
    rise.set((rise.get() + dt / blob.loop.float) % 1);
    drift.set((drift.get() + dt / blob.loop.drift) % 1);
  }, false);
  useEffect(() => {
    frame.setActive(run);
  }, [run, frame]);

  // The random acts of the idle, each on its own clock. Asleep: only the breath.
  useEffect(() => {
    if (!run || asleep) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const every = (gap: readonly [number, number], fire: () => void) => {
      const next = () => {
        timers.push(
          setTimeout(() => {
            fire();
            next();
          }, between(gap)),
        );
      };
      next();
    };
    const free = () => Date.now() > busy.current;
    every(blob.act.blink, () => play(Math.random() < 0.25 ? 'doubleBlink' : 'blink'));
    every(blob.act.glance, () => free() && play(Math.random() < 0.5 ? 'glanceLeft' : 'glanceUp'));
    every(blob.act.wave, () => free() && play(Math.random() < 0.66 ? 'wave' : 'hello'));
    return () => timers.forEach(clearTimeout);
  }, [run, asleep]); // eslint-disable-line react-hooks/exhaustive-deps -- `play` only writes shared values

  // Falling asleep plays the yawn; waking up stretches. Reduce Motion: the timings jump to their end.
  const was = useRef(mood);
  useEffect(() => {
    const before = was.current;
    was.current = mood;
    if (mood === 'tired' || (mood === 'asleep' && before === 'awake')) play('yawn');
    else if (mood === 'awake' && before !== 'awake') play('wake');
  }, [mood]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (act) play(act);
  }, [act, actKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Asleep, a tap wakes him for a while; he waves, then nods off again.
  const doze = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(doze.current), []);
  const tap = () => {
    haptic.select();
    if (asleep && v.sleepy.get() > 0.5) {
      play('wake');
      clearTimeout(doze.current);
      doze.current = setTimeout(() => play('yawn'), blob.act.doze);
    } else if (Date.now() > busy.current) play(Math.random() < 0.7 ? 'giggle' : 'wave');
  };
  const gesture = useTapGesture({
    enabled: !inert,
    onActivate: () => {
      'worklet';
      scheduleOnRN(tap);
    },
  });

  const wave = (phase: number) => {
    'worklet';
    return (1 - Math.cos(2 * Math.PI * phase)) / 2;
  };
  const halo = useAnimatedStyle(() => ({ opacity: 1 - blob.loop.glow * wave(rise.get()) }));
  const body = useAnimatedStyle(() => {
    const b = wave(breath.get()) * (1 + v.sleepy.get());
    return {
      transform: [
        { translateY: v.hop.get() - blob.loop.rise * wave(rise.get()) },
        { rotate: `${v.lean.get() - 0.04 * v.sleepy.get()}rad` },
        { scaleX: v.sqx.get() * (1 - (blob.loop.breathe / 2.5) * b) },
        { scaleY: v.sqy.get() * (1 + blob.loop.breathe * b) },
      ],
    };
  });
  const arm = (side: 'L' | 'R') =>
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useAnimatedStyle(() => ({ transform: [{ rotate: `${v[`arm${side}`].get()}rad` }] }));
  const hand = (side: 'L' | 'R') =>
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useAnimatedStyle(() => ({ transform: [{ translateX: (side === 'R' ? 1 : -1) * v[`reach${side}`].get() }] }));
  const armL = arm('L');
  const armR = arm('R');
  const handL = hand('L');
  const handR = hand('R');
  const face = useAnimatedStyle(() => ({ transform: [{ translateX: v.lookX.get() }, { translateY: v.lookY.get() + 2 * v.sleepy.get() }] }));
  const eyes = useAnimatedStyle(() => {
    const open = (1 - 0.65 * v.happy.get()) * (1 - 0.9 * v.sleepy.get());
    return { transform: [{ scaleX: v.eyeX.get() * (1 + 0.1 * v.happy.get()) }, { scaleY: Math.max(0.06, v.eyeY.get() * open) }] };
  });
  const mouth = useAnimatedStyle(() => {
    const s = v.sleepy.get();
    return { transform: [{ scaleX: v.mouthX.get() * (1 - 0.4 * s) }, { scaleY: v.mouthY.get() * (1 - 0.6 * s) }] };
  });
  const shineBig = useAnimatedStyle(() => ({ transform: [{ translateY: -2 * blob.loop.shine * wave(drift.get()) }, { translateX: blob.loop.shine * wave(drift.get() * 2) }] }));
  const shineSmall = useAnimatedStyle(() => ({ transform: [{ translateY: -2.3 * blob.loop.shine * wave(drift.get() + 0.3) }, { translateX: blob.loop.shine * wave(drift.get() + 0.6) }] }));

  const { eyes: e, mouth: m, shine, arm: a } = blob;
  // Both hands lit from the upper right, like the body.
  const handDot = (side: 1 | -1): ViewStyle => ({ ...dot(side * a.hx, a.hy, blob.hand.d), backgroundImage: color.hand } as ViewStyle);
  const figure = (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: (size * box.h) / box.w }}>
      <View style={{ width: box.w, height: box.h, transformOrigin: 'top left', transform: [{ scale: size / box.w }] }}>
        <Animated.View style={[abs(blob.halo.x, blob.halo.y, blob.halo.d, blob.halo.d), { backgroundImage: dark ? color.haloDark : color.halo } as ViewStyle, halo]} />
        <Animated.View style={[pin(rig.x, rig.y), body]}>
          <View style={[dot(0, blob.body.y, blob.body.d), { backgroundImage: color.body, transform: [{ scaleX: blob.body.sx }, { scaleY: blob.body.sy }] } as ViewStyle]} />
          <Animated.View style={[pin(-a.x, a.y), armL]}>
            <Animated.View style={[handDot(-1), handL]} />
          </Animated.View>
          <Animated.View style={[pin(a.x, a.y), armR]}>
            <Animated.View style={[handDot(1), handR]} />
          </Animated.View>
          <Animated.View style={[pin(blob.dx, 0), face]}>
            <Animated.View style={[pin(0, e.y), eyes]}>
              {[-1, 1].map((side) => (
                <View
                  key={side}
                  style={{
                    ...abs(side * e.gap, 0, e.w, e.h),
                    backgroundColor: color.face,
                    borderTopLeftRadius: e.top,
                    borderTopRightRadius: e.top,
                    borderBottomLeftRadius: e.bottom,
                    borderBottomRightRadius: e.bottom,
                  }}
                />
              ))}
            </Animated.View>
            <Animated.View
              style={[
                {
                  ...abs(0, m.y + m.h / 2, m.w, m.h),
                  backgroundColor: color.face,
                  borderTopLeftRadius: m.top,
                  borderTopRightRadius: m.top,
                  borderBottomLeftRadius: m.bottom,
                  borderBottomRightRadius: m.bottom,
                },
                mouth,
              ]}
            />
          </Animated.View>
          <Animated.View style={[dot(shine.big.x, shine.big.y, shine.big.d), { backgroundColor: color.shine, boxShadow: color.shineGlow }, shineBig]} />
          <Animated.View style={[dot(shine.small.x, shine.small.y, shine.small.d), { backgroundColor: color.shine, boxShadow: color.shineGlow }, shineSmall]} />
        </Animated.View>
      </View>
    </View>
  );
  return inert ? figure : <GestureDetector gesture={gesture}>{figure}</GestureDetector>;
}

/**
 * The blob in a screen: `BlobFigure`, paused while the screen is not in front or the caller says `still` (scrolled out
 * of sight), so the screen can go idle.
 * @use The one live character of a moment: the "Wie war's?" card, the web vote page's next step, "Als Nächstes" when a plan was just fixed, the sleepy empty states (nothing tonight, nothing planned).
 * @not Decoration behind titles or content. An error or a not-found state. The crew of a story card that is not live (`BlobCrew`). A toast (`BlobFigure`, the toast brings its own).
 * @limit One per screen, beside the words that carry the moment. Pass `still` when it is scrolled out of sight.
 */
export function LiveBlob({ still, ...props }: Omit<Parameters<typeof BlobFigure>[0], 'running'> & { still?: boolean }) {
  const focused = useIsFocused();
  return <BlobFigure {...props} running={focused && !still} />;
}
