import { useMutation } from 'convex/react';
import { router, Stack, type Href } from 'expo-router';
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { api } from '@convex/_generated/api';
import { tied } from '@convex/lib/plan';
import { Button } from '@/components/button';
import { Media } from '@/components/media';
import { Sheet, useGoBack } from '@/components/sheet';
import { toast } from '@/components/toast';
import { Touchable } from '@/components/touchable';
import { ThemedText } from '@/components/themed-text';
import { brandSurface, coin, duration, ease, pop, radius, selectFade, space, spring } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import type { PlanView } from '@/screens/vote/options';
import { guestToken } from '@/utils/guest';
import { haptic } from '@/utils/haptics';
import { askReview, noteReview } from '@/utils/store-review';

type Option = PlanView['options'][number];
const web = process.env.EXPO_OS === 'web';

/** The plan the /coin sheet tosses for. One at a time, like `confirm()`. */
let pending: PlanView | undefined;

/** The two options of a tie of exactly two, else null: three or more get the plain confirm (the earliest wins). */
export function tieOfTwo(plan: PlanView): [Option, Option] | null {
  const top = tied(plan.options);
  return top.length === 2 ? [top[0], top[1]] : null;
}

/** Festmachen on a tie of two: the coin sheet instead of the plain confirm. */
export function tossFor(plan: PlanView) {
  pending = plan;
  router.push('/coin' as Href);
}

/**
 * The one ending of "Festmachen", by the coin or the plain confirm (./actions.ts): what stands now and that everyone
 * hears of it. No way back: a fixed plan stays fixed.
 */
export function fixedDone(plan: PlanView, title: string | undefined) {
  toast.show(t('plans.fixed', { title }));
  // The vote link did its job: a good moment for the store review (docs/tech/REVIEWS.md).
  if (plan.voters >= 2) noteReview('fixed');
  askReview();
}

/** One face of the coin: the option's own picture (or its brand art) in a flamingo rim. */
function Face({ option, back }: { option: Option; back?: boolean }) {
  return (
    <View
      style={{
        position: 'absolute',
        inset: 0,
        padding: space.xs,
        borderRadius: radius.full,
        backgroundColor: brandSurface.flamingo,
        // The back is drawn mirrored, so it reads the right way round once the coin has turned over.
        transform: back ? [{ scaleX: -1 }] : undefined,
      }}>
      <View style={{ flex: 1, borderRadius: radius.full, overflow: 'hidden' }}>
        <Media image={option.image} kind={option.kind} seed={option._id} categories={option.categories} crop={option.crop} aspect={1} dot={false} />
      </View>
    </View>
  );
}

/**
 * The coin (MOTION.md "Delight moments"): each new `toss` throws it up, it spins over `coin.turns` half turns or one
 * more so it lands on `side`, falls back and settles with a small bounce, then calls `onLanded`. Reduce Motion: it
 * doesn't fly or spin, it fades to the side it landed on.
 */
function Coin({ faces, side, toss, onLanded }: { faces: [ReactNode, ReactNode]; side: 0 | 1; toss: number; onLanded: () => void }) {
  const reduce = useReducedMotion();
  // Half turns so far: even shows the first face, odd the second.
  const turn = useSharedValue(0);
  const lift = useSharedValue(0);
  const fade = useSharedValue(1);
  const settle = useSharedValue(1);
  // Thrown on a new `toss` only, with the `side` and `onLanded` of that moment.
  const fly = useEffectEvent(() => {
    const now = Math.round(turn.get());
    const halves = coin.turns + ((now + coin.turns) % 2 === side ? 0 : 1);
    if (reduce) {
      fade.set(withSequence(withTiming(0, { duration: coin.ms / 6, easing: ease.out }), withTiming(1, { duration: coin.ms / 6, easing: ease.out })));
      turn.set(withSequence(withTiming(now, { duration: coin.ms / 6 }), withTiming(now + halves, { duration: 0 }, () => scheduleOnRN(onLanded))));
      return;
    }
    // Up decelerating, down accelerating, landing in the frame the spin ends; then the small bounce of a coin on a table.
    lift.set(withSequence(withTiming(1, { duration: coin.ms / 2, easing: ease.out }), withTiming(0, { duration: coin.ms / 2, easing: ease.inOut })));
    turn.set(
      withTiming(now + halves, { duration: coin.ms, easing: ease.out }, (done) => {
        if (!done) return;
        // It hits the table: a short squash, then brand art's bounce back.
        settle.set(withSequence(withTiming(pop.from, { duration: duration.press, easing: ease.out }), withSpring(1, spring.expressiveFast)));
        scheduleOnRN(onLanded);
      }),
    );
  });
  useEffect(() => {
    if (toss) fly();
  }, [toss]);
  const flight = useAnimatedStyle(() => ({
    opacity: fade.get(),
    transform: [
      { perspective: coin.size * 6 },
      { translateY: -lift.get() * coin.lift },
      { scale: (1 + lift.get() * (coin.grow - 1)) * settle.get() },
      { rotateY: `${turn.get() * 180}deg` },
    ],
  }));
  // Which face is up: by the angle, so the swap happens edge-on, where neither shows.
  const front = useAnimatedStyle(() => ({ opacity: Math.cos(turn.get() * Math.PI) >= 0 ? 1 : 0 }));
  const back = useAnimatedStyle(() => ({ opacity: Math.cos(turn.get() * Math.PI) < 0 ? 1 : 0 }));
  return (
    // Room for the flight above it, so the coin never leaves the sheet.
    <View style={{ width: coin.size, height: coin.size, marginTop: coin.lift }}>
      <Animated.View style={[{ width: coin.size, height: coin.size }, flight]}>
        <Animated.View style={[{ position: 'absolute', inset: 0 }, front]}>{faces[0]}</Animated.View>
        <Animated.View style={[{ position: 'absolute', inset: 0 }, back]}>{faces[1]}</Animated.View>
      </Animated.View>
    </View>
  );
}

/**
 * The sheet's line: the two names that tied. Once the coin has landed the winner's name turns full strength: a second
 * layer of the same text, only that name visible in it, fades in over the first, so no word moves and the sheet keeps
 * its height (`selectFade`, like a picked tier row).
 */
function TieLine({ pair, winner }: { pair: [Option, Option]; winner: 0 | 1 | null }) {
  // `lit`: the layer that shows only the winner's name, everything else in it kept in place but unseen.
  const line = (lit?: 0 | 1) => (
    // design-ok: the unseen words of the top layer hold the winner's name in place over the line under it
    <ThemedText tone="secondaryLabel" style={[{ textAlign: 'center' }, lit !== undefined && { color: 'transparent' }]}>
      {t('plans.tie.body', { a: '\u0000', b: '\u0001' })
        .split(/(\u0000|\u0001)/)
        .map((part, i) => {
          const at = part === '\u0000' ? 0 : part === '\u0001' ? 1 : null;
          if (at === null) return part;
          return lit === at ? (
            <ThemedText key={i} tone="label">
              {pair[at].title}
            </ThemedText>
          ) : (
            pair[at].title
          );
        })}
    </ThemedText>
  );
  return (
    <View>
      {line()}
      <Animated.View
        pointerEvents="none"
        style={[{ position: 'absolute', inset: 0, opacity: winner === null ? 0 : 1 }, selectFade]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        {...(web ? ({ 'aria-hidden': true } as object) : null)}>
        {winner === null ? null : line(winner)}
      </Animated.View>
    </View>
  );
}

/**
 * Festmachen on a tie of two (/coin, owner 2026-12-09): the coin, its faces the two options' pictures. "Münze werfen"
 * tosses it; where it lands is the winner, and the button turns into Festmachen for that one. Tapping the coin tosses
 * again. Swiping down leaves the vote open, as the plain confirm does.
 */
export function CoinSheet() {
  const close = useGoBack();
  const [plan] = useState(pending);
  const pair = plan ? tieOfTwo(plan) : null;
  const lock = useMutation(api.plans.lock);
  const { busy, error, run } = useRun();
  const [toss, setToss] = useState(0);
  const [side, setSide] = useState<0 | 1>(0);
  const [landed, setLanded] = useState(false);
  const leave = useEffectEvent(close);
  const none = !pair;
  useEffect(() => {
    // Opened by a link or after a reload, or the tie is gone: nothing to toss for.
    if (none) leave();
  }, [none]);
  if (!plan || !pair) return null;

  const throwIt = () => {
    if (busy || (toss && !landed)) return;
    setSide(Math.random() < 0.5 ? 0 : 1);
    setLanded(false);
    setToss(toss + 1);
  };
  // The landing is the toss's one haptic: a value was picked.
  const land = () => {
    haptic.select();
    setLanded(true);
  };
  const winner = pair[side];
  const fix = () =>
    run(() => lock({ token: plan.token, guestToken: guestToken(), winnerId: winner._id })).then((ok) => {
      if (!ok) return;
      close();
      fixedDone(plan, winner.title);
    });
  const decided = toss > 0 && landed;

  return (
    <>
      <Stack.Screen options={{ title: t('plans.tie.title') }} />
      <Sheet
        kind="moment"
        hero={
          // Pressable only once it has landed; before that it is the picture, not a control, so it never dims (`ownOff`).
          <Touchable
            onPress={decided ? throwIt : undefined}
            disabled={!decided || busy}
            ownOff
            accessible={decided}
            accessibilityRole={decided ? 'button' : undefined}
            accessibilityLabel={decided ? t('plans.tie.result', { title: winner.title }) : undefined}
            accessibilityHint={t('plans.tie.again')}
            style={{ borderRadius: radius.full }}>
            <Coin faces={[<Face key="a" option={pair[0]} />, <Face key="b" option={pair[1]} back />]} side={side} toss={toss} onLanded={land} />
          </Touchable>
        }
        // Both one line, so the sheet keeps its height; the line under it lights up the winner in place.
        title={t(decided ? 'plans.tie.decided' : 'plans.tie.title')}
        body={<TieLine pair={pair} winner={decided ? side : null} />}
        status={{ text: error, error: true }}
        // One button: "Münze werfen" until it has landed, then Festmachen for the winner (its label cross-fades). Off in the air.
        actions={<Button label={t(decided ? 'plans.fix' : 'plans.tie.toss')} disabled={toss > 0 && !decided} busy={busy} onPress={decided ? fix : throwIt} />}
      />
    </>
  );
}
