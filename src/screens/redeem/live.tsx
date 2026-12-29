import { useConvexAuth, useConvexConnectionState, useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import * as Location from 'expo-location';
import { Stack, useNavigation } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { CLAIM_MS, SHOW_MS } from '@convex/lib/redeem';
import { tickSlot } from '@convex/lib/sign';
import { MIN } from '@convex/lib/time';
import { Button } from '@/components/button';
import { HoldToConfirm } from '@/components/hold-to-confirm';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { DealSection, DealTiers } from '@/components/deal-box';
import { Pop, slide, Swap } from '@/components/motion';
import { ListRow, Section } from '@/components/form';
import { Message, OfflineMessage, useOffline } from '@/components/screen-state';
import { useGoBack } from '@/components/sheet';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { StatusLine } from '@/components/status-line';
import { ThemedView } from '@/components/themed-view';
import { TimeRing } from '@/components/time-ring';
import { brandSurface, colors, icons, MaxContentWidth, posterMaxScale, radius, signColors, space, spring, timeRing, touchTarget, useBrand } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { useGate } from '@/hooks/use-nudge';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { KEPT_AFTER, keptLine } from '@/screens/plans/kept';
import { redeemDeadline } from '@/live/deal-core';
import { releaseDealLive, useDealLive } from '@/live/deal-live-sync';
import { queryClock } from '@/utils/clock';
import { formatTime } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { keepDeal, keptDeal } from '@/utils/kept-night-store';
import { errorCode } from '@/utils/manage-error';
import { noteReview } from '@/utils/store-review';

import { FIX_WAIT_MS, SEND_WAIT_MS, usableFix, within } from './fix';
import { isCoarse, NearCard, useVenueNear } from './near-card';
import { dealTerms, redeemError } from './offer';
import { ScrollEdge } from '../../../modules/scroll-edge';
import { perkText } from '@convex/lib/perk';

// A redemption this young was just activated: the plum floods out of the ring and the perk pops (MOTION.md "Delight moments").
const FRESH_MS = 5000;

const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** "14:32": the time left to `until`, ticking every second. */
function Countdown({ until, color }: { until: number; color?: string }) {
  const now = useNow(1000);
  // No `color: undefined` in the style: it would wipe the theme's label colour (black in dark mode).
  return (
    <ThemedText variant="display" maxFontSizeMultiplier={posterMaxScale} style={[{ fontVariant: ['tabular-nums'] }, color ? { color } : null]}>
      {mmss(until - now)}
    </ThemedText>
  );
}

/** The live screen's foot, a receipt line: when it was activated, how long it still shows, and the code that changes every 30 s. */
function LiveFoot({ id, at, showUntil }: { id: Id<'redemptions'>; at: number; showUntil: number }) {
  const brand = useBrand();
  const now = useNow(1000);
  const code = useKept(useQuery(api.redemptions.code, { redemptionId: id, slot: tickSlot(now) }), id);
  const cell = (label: string, value: string, end?: boolean) => (
    <View style={{ flex: 1, gap: space.xxs, alignItems: end ? 'flex-end' : 'flex-start' }}>
      <ThemedText variant="caption" style={{ color: brandSurface.onDealMuted }}>
        {label}
      </ThemedText>
      <ThemedText variant="headline" style={{ color: brand.onDeal, fontVariant: ['tabular-nums'] }}>
        {value}
      </ThemedText>
    </View>
  );
  return (
    <View style={{ flexDirection: 'row', gap: space.md, paddingTop: space.md, borderTopWidth: 1, borderTopColor: brandSurface.onDealFill }}>
      {cell(t('redeem.live.at'), formatTime(at))}
      {cell(t('redeem.live.left'), mmss(showUntil - now))}
      {cell(t('redeem.live.codeLabel'), code ?? '··', true)}
    </View>
  );
}

/** Each state of the screen fades into the next (loading → claim → live → receipt), never a cut. */
const Step = ({ id, children }: { id: string; children: ReactNode }) => (
  <Swap id={id} style={{ flex: 1 }}>
    {children}
  </Swap>
);

/** The calm screens (receipt, run out, not found): the canvas, centred, with a way out. */
function Calm({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <ThemedView style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'center',
          gap: space.lg,
          padding: space.xl,
          paddingTop: insets.top + space.xl,
          paddingBottom: insets.bottom + space.xl,
          width: '100%',
          maxWidth: MaxContentWidth,
          alignSelf: 'center',
        }}>
        {children}
      </ScrollView>
      <ScrollEdge pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top }} />
    </ThemedView>
  );
}

/** The ring's size: the claimed and the live screen use the same, in the same spot under the top row, so it reads as one ring. */
function useRingSize() {
  const { width } = useWindowDimensions();
  return Math.min(Math.min(width, MaxContentWidth) - space.xl * 2, timeRing.max);
}

/** The screens around the ring (claimed, live): the ring, then the rest. `bar`: under the native bar (claimed), else under our top row. */
function RingScreen({ bar, children }: { bar?: boolean; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      // iOS: the bar is see-through glass, the system insets the content under it.
      contentInsetAdjustmentBehavior={bar ? 'automatic' : 'never'}
      contentContainerStyle={{
        flexGrow: 1,
        gap: space.xl,
        paddingTop: (bar ? 0 : insets.top) + space.sm,
        paddingBottom: insets.bottom + space.xl,
        paddingHorizontal: space.xl,
        width: '100%',
        maxWidth: MaxContentWidth,
        alignSelf: 'center',
      }}>
      {children}
    </ScrollView>
  );
}

/** What the screen is, and the way out. `fill`: the close button's disc on the plum. */
function TopRow({ label, color, onClose, fill }: { label: string; color: string; onClose: () => void; fill?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: touchTarget }}>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
        <Icon name="deal" size="inline" color={color} />
        <ThemedText variant="label" style={{ flexShrink: 1, color }}>
          {label}
        </ThemedText>
      </View>
      <IconButton icon="close" label={t('common.close')} onPress={onClose} color={fill ? color : undefined} background={fill} />
    </View>
  );
}

type Point = { x: number; y: number };

/**
 * The plum of the live screen. Just activated, it floods out of the ring (spring `slow`, MOTION.md "Delight moments");
 * under Reduce Motion, or opened later, it is simply there. `from`: the ring's centre in the window, measured, so large
 * text that wraps the top row still floods from the ring.
 */
function Flood({ play, from, size }: { play: boolean; from: Point | null; size: number }) {
  const brand = useBrand();
  const reduce = useReducedMotion();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [box, setBox] = useState<Point & { width: number; height: number }>();
  const [grow] = useState(play && !reduce);
  const [full, setFull] = useState(!grow);
  // The ring's centre in this layer, and a circle wide enough to cover it from there.
  const c = from && box ? { x: from.x - box.x, y: from.y - box.y } : null;
  const d = c && box ? 2 * Math.hypot(Math.max(c.x, box.width - c.x), Math.max(c.y, box.height - c.y)) : 0;
  const scale = useSharedValue(0);
  useEffect(() => {
    if (full || !d) return;
    scale.set(size / d);
    // Done, the layer itself turns plum: no circle edge left to show when the screen rotates or grows.
    scale.set(withSpring(1, spring.slow, (done) => done && scheduleOnRN(setFull, true)));
  }, [full, d, size, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <View
      ref={ref}
      pointerEvents="none"
      onLayout={() => ref.current?.measureInWindow((x, y, width, height) => setBox({ x, y, width, height }))}
      style={[StyleSheet.absoluteFill, { overflow: 'hidden', backgroundColor: full ? brand.deal : undefined }]}>
      {!full && c ? (
        <Animated.View style={[{ position: 'absolute', left: c.x - d / 2, top: c.y - d / 2, width: d, height: d, borderRadius: radius.full, backgroundColor: brand.deal }, style]} />
      ) : null}
    </View>
  );
}

type Redemption = NonNullable<FunctionReturnType<typeof api.redemptions.get>>;

/**
 * A claim waiting to be activated (owner, 2026-12-01, "claimed screen" C): the 15 minutes as the ring, the deal as it
 * looks on its page with the group's tier in plum, and under it one card that follows the guest's position: on the way
 * (with the route), there ("activate now"), or why the last hold failed. The hold sits under the thumb.
 */
function ClaimedScreen({ r, ringSize, close, stand }: { r: Redemption; ringSize: number; close: () => void; stand?: string }) {
  const brand = useBrand();
  const activate = useMutation(api.redemptions.activate);
  const cancel = useMutation(api.redemptions.cancel);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string>();
  // Null once the place or the deal is deleted: no position card, the tier from the row alone.
  const venue = r.place ?? null;
  const near = useVenueNear(venue);
  const online = useConvexConnectionState().isWebSocketConnected;
  // "Too far" is answered by getting there: once the card says "Du bist da", that error is over. Others stay until the next hold.
  const error = failed && !(failed === 'too far' && near.kind === 'near') ? redeemError(failed) : undefined;
  const tier = { minGroupSize: r.tier?.minGroupSize ?? r.groupSize, perk: perkText(r.perk), condition: r.condition, price: r.tier?.price, regularPrice: r.tier?.regularPrice };
  const note = [...dealTerms(r.rules), r.finePrint].filter(Boolean).join(' · ');

  const go = async () => {
    setBusy(true);
    setFailed(undefined);
    const stop = (code: string) => {
      haptic.error();
      setFailed(code);
      setBusy(false);
    };
    // Without a connection the call would wait unseen while the claim runs out, and arrive with a position gone stale.
    if (!online) return stop('offline');
    let spot: Location.LocationObject | undefined;
    // The card asked already; this covers a "no" since then (the web gets the browser's prompt). No `throw` in a try:
    // the compiler skips a component with one.
    const asked = await Location.requestForegroundPermissionsAsync().catch(() => null);
    if (!asked?.granted) return stop('location denied');
    // An approximate position is kilometres off: the distance check would fail without saying why.
    if (isCoarse(asked)) return stop('location coarse');
    try {
      spot = await within(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }), FIX_WAIT_MS);
    } catch (e) {
      // No fresh position in time (a cellar bar): the one the card follows, or the phone's last, while the server still takes it.
      spot = usableFix([near.fix, await Location.getLastKnownPositionAsync().catch(() => null)], Date.now());
      if (!spot) return stop(e instanceof Error && e.message === 'timeout' ? 'location timeout' : 'location denied');
    }
    try {
      // No accuracy (some browsers): 0, the server still checks the distance. `mocked` and the fix's time go along for
      // the fake-location checks (convex/lib/redeem.ts locationVerdict); a faked fix comes back as `blocked`, not a throw.
      const res = await within(
        activate({
          redemptionId: r._id,
          lat: spot.coords.latitude,
          lng: spot.coords.longitude,
          accuracy: spot.coords.accuracy ?? 0,
          timestamp: spot.timestamp,
          mocked: spot.mocked,
          platform: process.env.EXPO_OS,
        }),
        SEND_WAIT_MS,
      );
      if (res?.blocked) {
        haptic.error();
        setFailed(`location ${res.blocked}`);
      } else {
        haptic.success();
        noteReview('deal'); // counts only: no review sheet at the bar, in front of staff
      }
    } catch (e) {
      haptic.error();
      // No answer in time: the connection went. If the call still arrives, the screen turns live by itself.
      setFailed(e instanceof Error && e.message === 'timeout' ? 'offline' : errorCode(e));
    }
    setBusy(false);
  };
  const release = async () => {
    setBusy(true);
    try {
      await cancel({ redemptionId: r._id });
      releaseDealLive(r._id);
      close();
    } catch (e) {
      haptic.error();
      setFailed(errorCode(e));
      setBusy(false);
    }
  };
  const size = Math.min(ringSize, timeRing.claimed);
  return (
    <Step id="claimed">
      <ThemedView style={{ flex: 1 }}>
        {process.env.EXPO_OS === 'ios' ? (
          <Stack.Toolbar placement="left">
            <Stack.Toolbar.Button icon={icons.close.ios} accessibilityLabel={t('common.close')} onPress={close} />
          </Stack.Toolbar>
        ) : null}
        <RingScreen bar>
          {/* The 15 minutes, running down. */}
          <View style={{ alignItems: 'center' }}>
            <TimeRing until={r.claimedUntil ?? 0} total={CLAIM_MS} size={size} color={brand.dealText} track={colors.fill}>
              <Countdown until={r.claimedUntil ?? 0} />
              <ThemedText variant="subhead" tone="secondaryLabel" style={{ textAlign: 'center' }}>
                {t('redeem.claimed.toActivate')}
              </ThemedText>
            </TimeRing>
          </View>
          <StatusLine text={stand} align="center" />
          {/* The deal as on its page (`DealSection`), the group's tier in plum as in the claim sheet. */}
          {/* A trial (the venue's own team trying the flow) says so: it runs like any other and counts nowhere. */}
          <DealSection heading={[t('redeem.claimed.heading'), t('redeem.people', { count: r.groupSize }), r.trial ? t('redeem.trial') : null].filter(Boolean).join(' · ')} title={r.dealTitle ?? r.perk}>
            <DealTiers tiers={[tier]} picked={tier.minGroupSize} />
            {note ? (
              <ThemedText variant="caption" tone="secondaryLabel">
                {note}
              </ThemedText>
            ) : null}
          </DealSection>
          {venue ? <NearCard venue={venue} near={near} error={error} /> : null}
          <View style={{ flex: 1 }} />
          {/* Under the thumb. The card above says what to do and what went wrong, so nothing here comes or goes. */}
          <Animated.View layout={slide} style={{ gap: space.sm }}>
            {/* Without the card (the place is deleted) the error has no other place. */}
            {!venue && error ? (
              <ThemedText variant="subhead" tone="destructive" accessibilityLiveRegion="polite">
                {error}
              </ThemedText>
            ) : null}
            <HoldToConfirm
              holdLabel={t('redeem.claimed.hold')}
              label={t('redeem.claimed.activate')}
              ask={{ title: t('redeem.claimed.askTitle'), body: t('redeem.claimed.askBody'), yes: t('redeem.claimed.yes') }}
              busy={busy}
              onConfirm={go}
            />
            <ThemedText variant="caption" tone="secondaryLabel" style={{ textAlign: 'center' }}>
              {t('redeem.claimed.private')}
            </ThemedText>
            <Button variant="plain" tone="secondaryLabel" label={t('redeem.claimed.release')} disabled={busy} onPress={release} />
          </Animated.View>
        </RingScreen>
      </ThemedView>
    </Step>
  );
}

/**
 * The redemption screen (/redeem/<id>, docs/tech/MANAGE.md "Redemption"), one state machine on `get().state`, around one
 * ring (owner, 2026-12-01, "deals rework"): claimed → the ring runs down the 15 minutes; hold in front of staff to
 * activate (the position goes along once) → live: plum floods out of the ring, tonight's sign fills it, the ring runs down
 * the 10 minutes, the perk, and a foot with the time and the code that changes every 30 s; staff just look → done: the
 * ring closed into a check and a receipt. A claim that runs out says so. Only the owner gets it; anyone else sees "not found".
 */
export function RedeemLive({ id }: { id: string }) {
  const brand = useBrand();
  const insets = useSafeAreaInsets();
  const close = useGoBack();
  const gate = useGate();
  const { isLoading, isAuthenticated } = useConvexAuth();
  // shortcut: the phone's clock against the server's deadlines; a wrong phone clock shifts the countdown, not the redemption.
  // The screen's clock moves each minute and at each deadline (below); only the countdowns tick every second.
  const minute = useNow(MIN);
  const [edgeAt, setEdgeAt] = useState(0);
  const at = Math.max(minute, edgeAt);
  // Not before the session is known: a signed-out answer would flash "not found".
  // The arg by the whole minute, so the mount's catch-up tick asks nothing new; a deadline still sends its own moment.
  const asked = Math.max(queryClock(minute, MIN), edgeAt);
  const said = useKept(useQuery(api.redemptions.get, isLoading ? 'skip' : { redemptionId: id, now: asked }), id);
  // Started without reception (a cellar bar): what this phone kept of it, until the server answers.
  const kept = useMemo(() => {
    const k = keptDeal();
    return k?.r._id === id ? k : undefined;
  }, [id]);
  const r = said === undefined ? kept?.r : said;
  useEffect(() => {
    if (said !== undefined) keepDeal(id, said);
  }, [id, said]);
  const { offline, retry } = useOffline(said === undefined, kept ? KEPT_AFTER : undefined);
  const stand = offline && kept ? keptLine(kept.at, at) : undefined;
  // When the screen moves on. The rings and the foot read the row's `claimedUntil` / `showUntil` themselves, and the live
  // surface takes the same two fields (`dealLiveState`): one pair of numbers from the server, no second calculation.
  const edge = r ? redeemDeadline(r, r.state) : null;
  useEffect(() => {
    if (!edge) return;
    const timer = setTimeout(() => setEdgeAt(Date.now()), Math.max(0, edge - Date.now()) + 1000);
    return () => clearTimeout(timer);
  }, [edge]);
  // Past a deadline the screen moves on at once; the server's answer follows a moment later.
  const state = !r
    ? null
    : r.state === 'live' && at >= r.showUntil
      ? 'done'
      : r.state === 'claimed' && at >= (r.claimedUntil ?? 0)
        ? 'expired'
        : r.state;
  // The deal on the lock screen: it follows this screen's state. Never the sign or the code (src/live/deal-core.ts).
  useDealLive(id, r, state);

  const ringSize = useRingSize();
  // A claim waiting is a page with the native bar (the place as its title, close on the leading side); the live screen
  // and the rest draw their own top. iOS: the bar's own round close button comes from `ClaimedScreen` (`Stack.Toolbar`).
  const navigation = useNavigation();
  const bar = state === 'claimed';
  const placeName = r?.placeName ?? '';
  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: bar,
      title: placeName,
      headerLeft: bar && process.env.EXPO_OS !== 'ios' ? () => <IconButton icon="close" variant="plain" label={t('common.close')} onPress={close} /> : undefined,
    });
  }, [navigation, bar, placeName, close]);
  // Where the live ring's centre sits in the window, for the plum to flood out of.
  const ringRef = useRef<ComponentRef<typeof View>>(null);
  const [ringAt, setRingAt] = useState<Point | null>(null);
  // The receipt pops only for whoever watched the live screen run out here.
  const [sawLive, setSawLive] = useState(false);
  if (state === 'live' && !sawLive) setSawLive(true);

  if (!r) {
    return r === undefined && offline ? (
      <Step id="offline">
        <Calm>
          <OfflineMessage onRetry={retry} />
          <Button variant="plain" label={t('common.close')} onPress={close} />
        </Calm>
      </Step>
    ) : r === undefined ? (
      <Step id="loading">
        <ThemedView style={{ flex: 1, paddingTop: insets.top }}>
          <View style={{ padding: space.xl, gap: space.lg, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' }}>
            <Skeleton line="body" width="50%" />
            <View style={{ alignItems: 'center' }}>
              <Skeleton width={ringSize} height={ringSize} round />
            </View>
            <Skeleton line="title" width="70%" row={2} />
            <Skeleton line="body" width="50%" row={3} />
            {/* A full-screen modal has no swipe to close on iOS: never leave it without a way out. */}
            <Button variant="plain" label={t('common.close')} onPress={close} />
          </View>
        </ThemedView>
      </Step>
    ) : (
      <Step id="missing">
        <Calm>
          <Message
            icon="empty"
            title={t('redeem.live.notFoundTitle')}
            body={isAuthenticated ? t('redeem.live.notFoundBody') : t('redeem.live.signedOut')}
            action={isAuthenticated ? { label: t('common.done'), onPress: close } : { label: t('common.signIn'), onPress: () => gate('deal'), variant: 'filled' }}
          />
          {/* The sign-in took the one action: a full-screen modal still needs its way out. */}
          {isAuthenticated ? null : <Button variant="plain" label={t('common.close')} onPress={close} />}
        </Calm>
      </Step>
    );
  }

  const group = t('redeem.people', { count: r.groupSize });
  const terms = dealTerms(r.rules);
  const details = [group, r.condition, ...terms].filter(Boolean).join(' · ');

  if (state === 'expired') {
    return (
      <Step id="expired">
        <Calm>
          <Message icon="time" title={t('redeem.live.expiredTitle')} body={t('redeem.live.expiredBody')} action={{ label: t('common.goBack'), onPress: close }} />
        </Calm>
      </Step>
    );
  }

  if (state === 'claimed') return <ClaimedScreen r={r} ringSize={ringSize} close={close} stand={stand} />;

  const when = formatTime(r.time);

  if (state === 'done') {
    return (
      <Step id="done">
        <Calm>
          {/* The ring closed: a full plum disc with the check. Seen go by on this screen, it pops once. */}
          <View style={{ alignItems: 'center', gap: space.lg }}>
            <Pop play={sawLive} art>
              <View style={{ width: ringSize / 2, height: ringSize / 2, borderRadius: radius.full, backgroundColor: brand.deal, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="check" size="art" color={brand.onDeal} />
              </View>
            </Pop>
            {/* Said once when the countdown runs out. */}
            <ThemedText variant="display" accessibilityRole="header" accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>
              {t('redeem.live.doneBody')}
            </ThemedText>
          </View>
          <Section tiles>
            <ListRow icon="deal" title={perkText(r.perk)} subtitle={r.dealTitle ?? undefined} />
            {r.placeName ? <ListRow icon="place" title={r.placeName} /> : null}
            <ListRow icon="crew" title={group} />
            <ListRow icon="time" title={t('redeem.live.doneTitle', { time: when })} />
          </Section>
          <Button variant="tonal" label={t('common.done')} onPress={close} />
        </Calm>
      </Step>
    );
  }

  // Live: full-screen plum (plum = deal, BRAND.md), the same in light and dark like a poster. Staff read the sign in the
  // ring from across the bar; the ring runs down the 10 minutes, so a screenshot stands still where this never does.
  const fresh = at - r.time < FRESH_MS;
  const on = brand.onDeal;
  const muted = brandSurface.onDealMuted;
  const sign = r.sign && `${t(`sign.${r.sign.color}`)} ${r.sign.word}`;
  return (
    <Step id="live">
      <View style={{ flex: 1 }}>
        <StatusBar style="light" />
        <Flood play={fresh} from={ringAt} size={ringSize} />
        <RingScreen>
          <TopRow label={[t('redeem.live.heading'), r.placeName].filter(Boolean).join(' · ')} color={on} onClose={close} fill={brandSurface.onDealFill} />
          {/* One fixed sentence for the screen reader; the ticking parts below are for eyes only, so nothing is announced every second. */}
          <View
            accessible
            accessibilityLabel={[t('redeem.live.a11y', { at: when, sign: sign ?? '', until: formatTime(r.showUntil) }), perkText(r.perk), details].join(' ')}
            style={{ flex: 1, gap: space.xl }}>
            <View
              ref={ringRef}
              onLayout={() => ringRef.current?.measureInWindow((x, y, w, h) => setRingAt({ x: x + w / 2, y: y + h / 2 }))}
              style={{ alignItems: 'center' }}>
              <TimeRing until={r.showUntil} total={SHOW_MS} size={ringSize} color={on} track={brandSurface.onDealFill}>
                {r.sign ? (
                  // Tonight's colour fills the ring, with the word on it. The colour is never the only signal: its name stands under the word.
                  <View style={{ width: '100%', aspectRatio: 1, borderRadius: radius.full, backgroundColor: signColors[r.sign.color], alignItems: 'center', justifyContent: 'center', padding: space.md }}>
                    <ThemedText variant="display" maxFontSizeMultiplier={posterMaxScale} numberOfLines={1} adjustsFontSizeToFit style={{ color: brandSurface.ink, textAlign: 'center' }}>
                      {r.sign.word}
                    </ThemedText>
                    <ThemedText variant="headline" style={{ color: brandSurface.ink, textAlign: 'center' }}>
                      {t(`sign.${r.sign.color}`)}
                    </ThemedText>
                  </View>
                ) : (
                  <Countdown until={r.showUntil} color={on} />
                )}
              </TimeRing>
            </View>

            <View style={{ gap: space.sm, alignItems: 'center' }}>
              <Pop play={fresh}>
                <ThemedText variant="poster" accessibilityRole="header" aria-level={2} maxFontSizeMultiplier={posterMaxScale} style={{ color: on, textAlign: 'center' }}>
                  {perkText(r.perk)}
                </ThemedText>
              </Pop>
              <ThemedText variant="headline" style={{ color: muted, textAlign: 'center' }}>
                {details}
              </ThemedText>
              {r.alcoholFree ? (
                <ThemedText variant="subhead" style={{ color: muted, textAlign: 'center' }}>
                  {t('redeem.live.alcoholFree')}
                </ThemedText>
              ) : null}
              {r.checkId ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.xs, paddingHorizontal: space.lg, paddingVertical: space.sm, borderRadius: radius.full, backgroundColor: brandSurface.flamingo }}>
                  <Icon name="idCard" size="body" color={brandSurface.ink} />
                  <ThemedText variant="label" style={{ flexShrink: 1, color: brandSurface.ink }}>
                    {t('redeem.live.checkId')}
                  </ThemedText>
                </View>
              ) : null}
            </View>

            <View style={{ flex: 1 }} />
            {stand ? (
              <ThemedText variant="caption" style={{ color: muted, textAlign: 'center' }}>
                {stand}
              </ThemedText>
            ) : null}
            <LiveFoot id={r._id} at={r.time} showUntil={r.showUntil} />
          </View>
        </RingScreen>
      </View>
    </Step>
  );
}
