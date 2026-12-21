import { useIsFocused } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { GestureDetector, useTapGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedStyle,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { leaveUp } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { blob } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { haptic } from '@/utils/haptics';

/** What the blob can be asked to do once. Each ends where he rests, so he goes back to his idle without a seam. */
export type BlobAct = 'hello' | 'cheer' | 'shrug' | 'droop' | 'peek' | 'clapL' | 'clapR';
/** Which of the three friends: blue (the one with hands), teal (calm) or pink (cheeky). */
export type BlobFriend = keyof typeof blob.friend;
/** `tired`: he yawns and falls asleep once he is on screen. */
export type BlobMood = 'awake' | 'asleep' | 'tired';
/** How he arrives once he is on screen: falls in from above, hops up from below, or is just there. */
export type BlobEnter = 'fall' | 'hop' | 'none';

type ActName = keyof typeof blob.acts;
type Part = 'armL' | 'armR' | 'reachL' | 'reachR' | 'lean' | 'hop' | 'sqx' | 'sqy' | 'happy' | 'mouthX' | 'mouthY' | 'lookX' | 'lookY' | 'eyeX' | 'eyeY' | 'sleepy' | 'showL' | 'showR';
type Key = readonly [to: number, ms: number, curve?: keyof typeof blob.curve];

const curves = Object.fromEntries(Object.entries(blob.curve).map(([k, [a, b, c, d]]) => [k, Easing.bezier(a, b, c, d)])) as Record<keyof typeof blob.curve, ReturnType<typeof Easing.bezier>>;
const REST: Record<Part, number> = { armL: 0, armR: 0, reachL: 0, reachR: 0, lean: 0, hop: 0, sqx: 1, sqy: 1, happy: 0, mouthX: 1, mouthY: 1, lookX: 0, lookY: 0, eyeX: 1, eyeY: 1, sleepy: 0, showL: 0, showR: 0 };
const PARTS = Object.keys(REST) as Part[];
const between = ([min, max]: readonly [number, number]) => min + Math.random() * (max - min);
// The longest part of an act: how long it holds the stage.
/** How long the high-five of `BlobDuo` takes once it is let go (ms). */
export const clapLength = () => lengthOf('clapR');
const lengthOf = (act: ActName) => Math.max(...Object.values(blob.acts[act] as Record<string, readonly Key[]>).map((keys) => keys.reduce((ms, k) => ms + k[1], 0)));

const { box, rig, color } = blob;
const abs = (x: number, y: number, w: number, h: number): ViewStyle => ({ position: 'absolute', left: x - w / 2, top: y - h / 2, width: w, height: h });
const dot = (x: number, y: number, d: number): ViewStyle => ({ ...abs(x, y, d, d), borderRadius: d / 2 });
// A point the parts below hang from: rotating or scaling it turns them about it.
const pin = (x: number, y: number): ViewStyle => ({ position: 'absolute', left: x, top: y, width: 0, height: 0 });

/** How far below his box's foot the line he stands on is, at `size`: set `bottom: -blobFoot(size)` to stand him on an edge. */
export const blobFoot = (size: number) => ((box.h - blob.floor.y) * size) / box.w;

/**
 * The blob, drawn in views and alive (BRAND.md "The blob"): he falls or hops in, lands on his shadow, then breathes,
 * floats and his shines drift all the time, and now and then he blinks, glances about or waves, at random. Asleep he
 * snores: a bubble at his mouth swells with each breath and every few breaths pops, z's rise, and now and then he
 * stirs. A tap makes him giggle (or wave); asleep, it startles him awake for a moment. `act` plays one reaction
 * whenever `act` or `actKey` changes; `mood` puts him to sleep. Runs only while `running`; Reduce Motion: no entrance,
 * he is still in his pose (asleep: eyes shut), and a reaction only changes his face.
 * Decorative: what he reacts to is said in words beside him. `friend` picks who: the teal and the pink one have no
 * hands, so they wave with nothing; for a high-five (`clapL`, `clapR`) they bring one out.
 * @use Inside a component that has no screen of its own (the toast). Screens take `LiveBlob`, which pauses him off screen.
 * @not In a screen (`LiveBlob`). The crew of a story card (`BlobCrew`). The logo's hand (`WavingHand`). An error.
 * @limit One per screen, always beside words that carry the moment. `inert` where a tap must reach what is under him.
 */
export function BlobFigure({
  size,
  friend = 'blue',
  mood = 'awake',
  act,
  actKey,
  running = true,
  inert,
  scheme,
  enter = 'fall',
  halo: glow = true,
}: {
  /** His box's width in points; the height follows the drawing. */
  size: number;
  friend?: BlobFriend;
  mood?: BlobMood;
  act?: BlobAct;
  /** Plays `act` again when it changes (the same answer twice). */
  actKey?: number | string;
  running?: boolean;
  inert?: boolean;
  /** Pins the glow on a surface that is the same in light and dark (the flamingo poster: `light`). */
  scheme?: 'light' | 'dark';
  enter?: BlobEnter;
  /** The glow around him; off on a photo, where it reads as a smudge. */
  halo?: boolean;
}) {
  const system = useColorScheme();
  const dark = (scheme ?? system) === 'dark';
  const skin = blob.friend[friend];
  const { hands } = skin;
  const reduce = useReducedMotion();
  const run = running && !reduce;
  const asleep = mood !== 'awake';
  // Arriving, he comes in awake and falls asleep after he lands.
  const [entered, setEntered] = useState(reduce || enter === 'none');

  const v = {} as Record<Part, SharedValue<number>>;
  // Fixed set of parts, called in the same order every render.
  // eslint-disable-next-line react-hooks/rules-of-hooks
  for (const p of PARTS) v[p] = useSharedValue(p === 'sleepy' && mood === 'asleep' && entered ? 1 : REST[p]);
  const breath = useSharedValue(0);
  const drift = useSharedValue(0);
  const rise = useSharedValue(0);
  const zz = useSharedValue(0);
  const breaths = useSharedValue(0);
  const drop = useSharedValue(0);
  const shown = useSharedValue(entered ? 1 : 0);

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
    const was = breath.get();
    const now = (was + dt / (blob.loop.breath + (blob.loop.sleep - blob.loop.breath) * s)) % 1;
    if (now < was) breaths.set(breaths.get() + 1);
    // The big snore's bubble pops at the top of the breath, and he twitches.
    if (s > 0.9 && breaths.get() % blob.loop.snore === blob.loop.snore - 1 && was < 0.5 && now >= 0.5) {
      const t = blob.twitch;
      v.hop.set(withSequence(withTiming(t.hop, { duration: t.up, easing: curves.out }), withTiming(0, { duration: t.down, easing: curves.io })));
    }
    breath.set(now);
    rise.set((rise.get() + dt / blob.loop.float) % 1);
    drift.set((drift.get() + dt / blob.loop.drift) % 1);
    zz.set((zz.get() + dt / blob.loop.z) % 1);
  }, false);
  useEffect(() => {
    frame.setActive(run);
  }, [run, frame]);

  // The arrival, once he is on screen: in from above or below, a squash on landing, and awake a little wave.
  const greet = useRef(!act && mood === 'awake');
  useEffect(() => {
    greet.current = !act && mood === 'awake';
  });
  useEffect(() => {
    if (entered || !run || enter === 'none') return;
    const e = blob.enter;
    shown.set(withTiming(1, { duration: e.fade }));
    let air: number;
    if (enter === 'fall') {
      air = e.fall.ms;
      drop.set(e.fall.from);
      drop.set(withTiming(0, { duration: air, easing: curves.in }));
    } else {
      air = e.hop.up + e.hop.down;
      drop.set(e.hop.from);
      drop.set(withSequence(withTiming(e.hop.peak, { duration: e.hop.up, easing: curves.out }), withTiming(0, { duration: e.hop.down, easing: curves.in })));
    }
    const timers = [
      setTimeout(() => play('land'), air),
      setTimeout(() => {
        setEntered(true);
        if (greet.current && hands) play('wave');
      }, air + lengthOf('land')),
    ];
    return () => timers.forEach(clearTimeout);
  }, [run, entered]); // eslint-disable-line react-hooks/exhaustive-deps -- `play` only writes shared values

  // The random acts of the idle, each on its own clock. Asleep: now and then he stirs.
  useEffect(() => {
    if (!run || !entered) return;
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
    if (asleep) {
      every(blob.act.stir, () => free() && v.sleepy.get() > 0.9 && play('stir'));
      return () => timers.forEach(clearTimeout);
    }
    every(blob.act.blink, () => play(Math.random() < 0.25 ? 'doubleBlink' : 'blink'));
    every(blob.act.glance, () => free() && play(Math.random() < 0.5 ? 'glanceLeft' : 'glanceUp'));
    if (hands) every(blob.act.wave, () => free() && play(Math.random() < 0.66 ? 'wave' : 'hello'));
    return () => timers.forEach(clearTimeout);
  }, [run, asleep, entered, hands]); // eslint-disable-line react-hooks/exhaustive-deps -- `play` only writes shared values

  // Falling asleep plays the yawn; waking up stretches. Both wait for the landing. Reduce Motion: the timings jump to
  // their end.
  const was = useRef<BlobMood>(entered ? mood : 'awake');
  useEffect(() => {
    if (!entered) return;
    const before = was.current;
    was.current = mood;
    if (mood === 'tired' || (mood === 'asleep' && before === 'awake')) play('yawn');
    else if (mood === 'awake' && before !== 'awake') play('wake');
  }, [mood, entered]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (act && entered) play(act);
  }, [act, actKey, entered]); // eslint-disable-line react-hooks/exhaustive-deps

  // Asleep, a tap wakes him for a while; he waves, then nods off again.
  const doze = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(doze.current), []);
  const tap = () => {
    if (!entered) return;
    haptic.select();
    if (asleep && v.sleepy.get() > 0.5) {
      play('wake');
      clearTimeout(doze.current);
      doze.current = setTimeout(() => play('yawn'), blob.act.doze);
    } else if (Date.now() > busy.current) play(!hands || Math.random() < 0.7 ? 'giggle' : 'wave');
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
  const stage = useAnimatedStyle(() => ({ opacity: shown.get() }));
  const halo = useAnimatedStyle(() => ({ opacity: 1 - blob.loop.glow * wave(rise.get()) }));
  // The higher he is, the smaller and fainter his shadow.
  const ground = useAnimatedStyle(() => {
    const up = Math.max(0, -(v.hop.get() + drop.get()) + blob.loop.rise * wave(rise.get()));
    const k = 1 / (1 + up / blob.floor.lift);
    return { opacity: k, transform: [{ scaleX: k }, { scaleY: blob.floor.flat * k }] };
  });
  const body = useAnimatedStyle(() => {
    const b = wave(breath.get()) * (1 + v.sleepy.get());
    return {
      transform: [
        { translateY: v.hop.get() + drop.get() - blob.loop.rise * wave(rise.get()) },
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
    useAnimatedStyle(() => {
      // A friend without hands shows one only while an act brings it out.
      const show = hands ? 1 : v[`show${side}`].get();
      return { opacity: show, transform: [{ translateX: (side === 'R' ? 1 : -1) * v[`reach${side}`].get() }, { scale: 0.3 + 0.7 * show }] };
    });
  const armL = arm('L');
  const armR = arm('R');
  const handL = hand('L');
  const handR = hand('R');
  const face = useAnimatedStyle(() => ({ transform: [{ translateX: v.lookX.get() }, { translateY: v.lookY.get() + 2 * v.sleepy.get() }] }));
  const eyes = useAnimatedStyle(() => {
    const open = (1 - 0.65 * v.happy.get()) * (1 - 0.9 * v.sleepy.get());
    return { transform: [{ scaleX: v.eyeX.get() * (1 + 0.1 * v.happy.get()) }, { scaleY: Math.max(0.06, v.eyeY.get() * open) }] };
  });
  const { sx: mouthSx, sy: mouthSy } = skin.mouth;
  const mouth = useAnimatedStyle(() => {
    const s = v.sleepy.get();
    // Asleep, it opens a little with each breath out: the snore.
    const snore = 1 + 0.9 * s * wave(breath.get());
    return { transform: [{ scaleX: v.mouthX.get() * mouthSx * (1 - 0.4 * s) }, { scaleY: v.mouthY.get() * mouthSy * (1 - 0.6 * s) * snore }] };
  });
  // Swells with the breath; the big one every few breaths pops at its fullest, and it bursts as soon as he stirs awake.
  const bubble = useAnimatedStyle(() => {
    const on = Math.min(1, Math.max(0, (v.sleepy.get() - 0.8) / 0.2));
    const p = breath.get();
    const big = breaths.get() % blob.loop.snore === blob.loop.snore - 1;
    const pop = big && p >= 0.5 ? Math.min(1, (p - 0.5) / 0.04) : 0;
    const grow = 0.2 + 0.8 * wave(p) * (big ? 1.7 : 1);
    return { opacity: on * (1 - pop), transform: [{ scale: grow * (1 + 0.3 * pop) * (1 + 0.5 * (1 - on)) }] };
  });
  // Three z's, a third of a way apart, rising and drifting off his head while he sleeps. Drawn at the
  // figure's own scale, a headline z at the empty-state size.
  const k = size / box.w;
  const zee = (i: number) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useAnimatedStyle(() => {
      const p = (zz.get() + i / 3) % 1;
      return {
        opacity: Math.max(0, (v.sleepy.get() - 0.5) * 2) * Math.sin(Math.PI * p),
        transform: [
          { translateX: (blob.z.x + blob.z.drift * p + 6 * Math.sin(2 * Math.PI * p)) * k },
          { translateY: (blob.z.y - blob.z.rise * p) * k },
          { scale: (0.9 + 0.9 * p) * (size / blob.size.illustration) },
        ],
      };
    });
  const zees = [zee(0), zee(1), zee(2)];
  const shineBig = useAnimatedStyle(() => ({ transform: [{ translateY: -2 * blob.loop.shine * wave(drift.get()) }, { translateX: blob.loop.shine * wave(drift.get() * 2) }] }));
  const shineSmall = useAnimatedStyle(() => ({ transform: [{ translateY: -2.3 * blob.loop.shine * wave(drift.get() + 0.3) }, { translateX: blob.loop.shine * wave(drift.get() + 0.6) }] }));

  const { eyes: e, mouth: m, shine, arm: a } = blob;
  const eye = skin.eyes;
  // Both hands lit from the upper right, like the body.
  const handDot = (side: 1 | -1): ViewStyle => ({ ...dot(side * a.hx, a.hy, blob.hand.d), backgroundImage: skin.hand } as ViewStyle);
  const figure = (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: (size * box.h) / box.w }}>
      <Animated.View style={[{ width: box.w, height: box.h, transformOrigin: 'top left', transform: [{ scale: k }] }, stage]}>
        {glow ? <Animated.View style={[abs(blob.halo.x, blob.halo.y, blob.halo.d, blob.halo.d), { backgroundImage: dark ? skin.haloDark : skin.halo } as ViewStyle, halo]} /> : null}
        <Animated.View style={[dot(rig.x, blob.floor.y, blob.floor.d), { backgroundImage: dark ? color.groundDark : color.ground } as ViewStyle, ground]} />
        <Animated.View style={[pin(rig.x, rig.y), body]}>
          <View style={[dot(0, blob.body.y, blob.body.d), { backgroundImage: skin.body, transform: [{ scaleX: blob.body.sx }, { scaleY: blob.body.sy }] } as ViewStyle]} />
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
                    ...abs(side * e.gap, 0, eye.w, eye.h),
                    backgroundColor: skin.face,
                    // The right eye is the left one mirrored.
                    borderTopLeftRadius: eye.r[side < 0 ? 0 : 1],
                    borderTopRightRadius: eye.r[side < 0 ? 1 : 0],
                    borderBottomLeftRadius: eye.r[side < 0 ? 2 : 3],
                    borderBottomRightRadius: eye.r[side < 0 ? 3 : 2],
                    transform: [{ rotate: `${-side * eye.slant}rad` }],
                  }}
                />
              ))}
            </Animated.View>
            <Animated.View
              style={[
                {
                  ...abs(0, m.y + m.h / 2, m.w, m.h),
                  backgroundColor: skin.face,
                  borderTopLeftRadius: m.top,
                  borderTopRightRadius: m.top,
                  borderBottomLeftRadius: m.bottom,
                  borderBottomRightRadius: m.bottom,
                },
                mouth,
              ]}
            />
            <Animated.View style={[pin(blob.bubble.x, blob.bubble.y), bubble]}>
              <View style={[dot(blob.bubble.d * 0.42, blob.bubble.d * 0.12, blob.bubble.d), { backgroundImage: color.bubble } as ViewStyle]} />
            </Animated.View>
          </Animated.View>
          <Animated.View style={[dot(shine.big.x, shine.big.y, shine.big.d), { backgroundColor: color.shine, boxShadow: color.shineGlow }, shineBig]} />
          <Animated.View style={[dot(shine.small.x, shine.small.y, shine.small.d), { backgroundColor: color.shine, boxShadow: color.shineGlow }, shineSmall]} />
        </Animated.View>
      </Animated.View>
      {asleep
        ? zees.map((style, i) => (
            <Animated.View key={i} style={[{ position: 'absolute', left: 0, top: 0 }, style]}>
              <ThemedText variant="headline" maxFontSizeMultiplier={1} style={{ color: skin.face }}>
                z
              </ThemedText>
            </Animated.View>
          ))
        : null}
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

/**
 * Two friends a hand apart who high-five once: both arrive, land, swing a hand in (the one without hands brings one
 * out), a spark flies where the hands meet, and then each is back in his own idle. Paused while the screen is not in
 * front. Reduce Motion: the two stand there, no clap and no spark.
 * @use The one moment someone joins: setup done ("Lena ist mitda."), the site's waitlist once the mail is sent.
 * @not A single friend (`LiveBlob`). The floating characters of a story card (`BlobCrew`). A success that is not about joining people (the toast, `Pop`).
 * `hold`: the two stand still, already there, and high-five when it turns false: the answer to a press (setup's ending).
 * @limit One per screen, centred above the words that carry the moment. It plays once; it is not a button.
 */
export function BlobDuo({ size, friends = ['blue', 'teal'], scheme, hold }: { /** One friend's box width in points. */ size: number; friends?: readonly [BlobFriend, BlobFriend]; scheme?: 'light' | 'dark'; hold?: boolean }) {
  const focused = useIsFocused();
  const reduce = useReducedMotion();
  const k = size / box.w;
  const fly = useSharedValue(0);
  const fired = useRef(false);
  // Decided once: a duo that was ever held has no entrance.
  const [held] = useState(hold !== undefined);
  useEffect(() => {
    if (!focused || reduce || hold || fired.current) return;
    fired.current = true;
    // Both fall, land and clap on the same clock as this: the spark starts when their hands meet. Held, they were there already.
    fly.set(withDelay((held ? 0 : blob.enter.fall.ms + lengthOf('land')) + blob.clap.hit, withTiming(1, { duration: blob.spark.ms, easing: curves.out })));
  }, [focused, reduce, hold, held, fly]);
  // Held: no entrance, no idle; let go, each plays his half of the clap.
  const pose = { running: focused && !hold, enter: held ? ('none' as const) : undefined, scheme };
  const { spark } = blob;
  const burst = useAnimatedStyle(() => {
    const p = fly.get();
    return { opacity: p === 0 ? 0 : 1 - p * p, transform: [{ rotate: `${spark.turn * p}rad` }, { scale: (spark.from + (spark.to - spark.from) * p) * k }] };
  });
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ width: size + blob.duo.gap * k, height: (size * box.h) / box.w }}>
      <View style={{ position: 'absolute', left: 0, top: 0 }}>
        <BlobFigure size={size} friend={friends[0]} act={hold ? undefined : 'clapR'} {...pose} />
      </View>
      <View style={{ position: 'absolute', left: blob.duo.gap * k, top: 0 }}>
        <BlobFigure size={size} friend={friends[1]} act={hold ? undefined : 'clapL'} {...pose} />
      </View>
      <Animated.View pointerEvents="none" style={[pin(spark.x * k, spark.y * k), burst]}>
        {Array.from({ length: spark.rays }, (_, i) => (
          <View key={i} style={{ ...abs(0, 0, 0, 0), transform: [{ rotate: `${(i * 2 * Math.PI) / spark.rays}rad` }] }}>
            <View style={{ ...abs(0, -spark.r, spark.w, spark.h), borderRadius: spark.w / 2, backgroundColor: spark.color }} />
          </View>
        ))}
      </Animated.View>
    </View>
  );
}

const MomentContext = createContext<(act: BlobAct) => void>(() => {});

/** Shows the blob in the middle of the screen for one reaction (`BlobMomentProvider`). */
export const useBlobMoment = () => useContext(MomentContext);

/**
 * Mounted once in the root layout. `useBlobMoment()(act)`: the blob falls into the middle of the screen, lands, plays
 * the reaction and leaves upwards. Above everything and not in the way: touches go through him. A new moment replaces
 * the one on screen.
 * @use Once in the root layout. To show him, call `useBlobMoment()` where something was answered ("Wie war's?").
 * @not Anywhere but the root layout. A blob that belongs to a place on the screen (`LiveBlob`). Errors.
 * @limit One at a time. Only right after the person did something; never on its own.
 */
export function BlobMomentProvider({ children }: { children: ReactNode }) {
  const [moment, setMoment] = useState<{ id: number; act: BlobAct }>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const show = useCallback((act: BlobAct) => {
    clearTimeout(timer.current);
    setMoment({ id: Date.now(), act });
    timer.current = setTimeout(() => setMoment(undefined), blob.enter.fall.ms + lengthOf('land') + lengthOf(act) + blob.moment);
  }, []);
  return (
    <MomentContext.Provider value={show}>
      {children}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
        {moment ? (
          <Animated.View key={moment.id} exiting={leaveUp}>
            <BlobFigure size={blob.size.illustration} act={moment.act} inert />
          </Animated.View>
        ) : null}
      </View>
    </MomentContext.Provider>
  );
}
