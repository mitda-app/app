import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import { openSettings } from 'expo-linking';
import * as Location from 'expo-location';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, View, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { tickSlot } from '@convex/lib/sign';
import { CITY_TZ, MIN } from '@convex/lib/time';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { HoldToConfirm } from '@/components/hold-to-confirm';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { Appear, Pop, slide, Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { useGoBack } from '@/components/sheet';
import { Skeleton } from '@/components/skeleton';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { brandSurface, MaxContentWidth, posterMaxScale, radius, signColors, space, useBrand } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { i18n, t } from '@/i18n';
import { formatTime } from '@/utils/format';
import { haptic } from '@/utils/haptics';

import { dealTerms, redeemCode, redeemError } from './offer';

// A redemption this young was just activated: it gets the pop (MOTION.md "Delight moments").
const FRESH_MS = 5000;
// The sign's colour square and the live dot's beat: local to this one screen.
const SIGN = 72;
const PULSE_MS = 1000;

const clockFmt = new Intl.DateTimeFormat(i18n.locale, { timeZone: CITY_TZ, hour: '2-digit', minute: '2-digit', second: '2-digit' });
const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** The dot of the live line: it breathes while the screen is live. Reduce Motion: it rests. */
function LiveDot({ color }: { color: string }) {
  const reduce = useReducedMotion();
  return (
    <Animated.View
      style={[
        { width: space.sm, height: space.sm, borderRadius: radius.full, backgroundColor: color },
        reduce
          ? null
          : {
              animationName: { from: { opacity: 1 }, to: { opacity: 0.3 } },
              animationDuration: PULSE_MS,
              animationIterationCount: 'infinite',
              animationDirection: 'alternate',
            },
      ]}
    />
  );
}

/** A countdown to `until`, "4:59": the one part of the claim screen that ticks every second. */
function Countdown({ until }: { until: number }) {
  const now = useNow(1000);
  return (
    <ThemedText variant="title" style={{ fontVariant: ['tabular-nums'] }}>
      {t('redeem.claimed.left', { time: mmss(until - now) })}
    </ThemedText>
  );
}

/** The live screen's ticking foot: the clock, and the code that changes every 30 s with its countdown. */
function LiveClock({ id, showUntil, on, muted }: { id: Id<'redemptions'>; showUntil: number; on: string; muted: string }) {
  const now = useNow(1000);
  const code = useKept(useQuery(api.redemptions.code, { redemptionId: id, slot: tickSlot(now) }), id);
  return (
    <View style={{ alignItems: 'center', gap: space.xs }}>
      <ThemedText variant="display" style={{ color: on, fontVariant: ['tabular-nums'] }}>
        {clockFmt.format(now)}
      </ThemedText>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <LiveDot color={brandSurface.flamingo} />
        <ThemedText variant="headline" style={{ flexShrink: 1, color: muted, fontVariant: ['tabular-nums'], textAlign: 'center' }}>
          {t('redeem.live.code', { code: code ?? '··', time: mmss(showUntil - now) })}
        </ThemedText>
      </View>
    </View>
  );
}

/** Each state of the screen fades into the next (loading → claim → live → receipt), never a cut. */
const Step = ({ id, children }: { id: string; children: ReactNode }) => (
  <Swap id={id} style={{ flex: 1 }}>
    {children}
  </Swap>
);

/** The calm screens (claim, receipt, run out, not found): the canvas, centred, with a way out. */
function Calm({ children, center = true }: { children: ReactNode; center?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <ThemedView style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: center ? 'center' : 'flex-start',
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
    </ThemedView>
  );
}

/**
 * The redemption screen (/redeem/<id>, docs/tech/MANAGE.md "Redemption"), one state machine on `get().state`:
 * claimed → hold in front of staff to activate (the position goes along once) → live: full-screen plum, the sign of the
 * night, the perk and a live code that changes every 30 s; staff just look → done: a calm receipt. A claim that runs
 * out says so. Only the owner gets it; anyone else sees "not found".
 */
export function RedeemLive({ id }: { id: string }) {
  const brand = useBrand();
  const insets = useSafeAreaInsets();
  const close = useGoBack();
  const { isLoading, isAuthenticated } = useConvexAuth();
  // shortcut: the phone's clock against the server's deadlines; a wrong phone clock shifts the countdown, not the redemption.
  // The screen's clock moves each minute and at each deadline (below); only the countdowns tick every second.
  const minute = useNow(MIN);
  const [edgeAt, setEdgeAt] = useState(0);
  const at = Math.max(minute, edgeAt);
  // Not before the session is known: a signed-out answer would flash "not found".
  const r = useKept(useQuery(api.redemptions.get, isLoading ? 'skip' : { redemptionId: id, now: at }), id);
  const edge = r?.state === 'claimed' ? r.claimedUntil : r?.state === 'live' ? r.showUntil : null;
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

  const activate = useMutation(api.redemptions.activate);
  const cancel = useMutation(api.redemptions.cancel);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [denied, setDenied] = useState(false);

  if (!r) {
    return r === undefined ? (
      <Step id="loading">
        <ThemedView style={{ flex: 1, paddingTop: insets.top }}>
          <View style={{ padding: space.xl, gap: space.lg, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' }}>
            <Skeleton width="50%" height={16} />
            <Skeleton height={96} />
            <Skeleton width="40%" height={24} />
            <Skeleton height={160} />
            {/* A full-screen modal has no swipe to close on iOS: never leave it without a way out. */}
            <Button variant="plain" label={t('sheet.close')} onPress={close} />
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
            action={{ label: t('redeem.live.done'), onPress: close }}
          />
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
          <Message icon="time" title={t('redeem.live.expiredTitle')} body={t('redeem.live.expiredBody')} action={{ label: t('redeem.live.back'), onPress: close }} />
        </Calm>
      </Step>
    );
  }

  if (state === 'claimed') {
    const go = async () => {
      setBusy(true);
      setError(undefined);
      setDenied(false);
      let spot: Location.LocationObject;
      try {
        // Asked only now, at the bar: the one moment the position is needed (the web gets the browser's prompt).
        const { granted, android } = await Location.requestForegroundPermissionsAsync();
        if (!granted) throw new Error('location denied');
        // Android's "approximate" is kilometres off: the distance check would fail without saying why.
        if (android?.accuracy === 'coarse') throw new Error('location coarse');
        spot = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      } catch (e) {
        haptic.error();
        setDenied(true);
        setError(redeemError(e instanceof Error && e.message === 'location coarse' ? 'location coarse' : 'location denied'));
        return setBusy(false);
      }
      try {
        // No accuracy (some browsers): 0, the server still checks the distance. `mocked` and the fix's time go along for
        // the fake-location checks (convex/lib/redeem.ts locationVerdict); a faked fix comes back as `blocked`, not a throw.
        const res = await activate({
          redemptionId: r._id,
          lat: spot.coords.latitude,
          lng: spot.coords.longitude,
          accuracy: spot.coords.accuracy ?? 0,
          timestamp: spot.timestamp,
          mocked: spot.mocked,
          platform: process.env.EXPO_OS,
        });
        if (res?.blocked) {
          haptic.error();
          setError(redeemError(`location ${res.blocked}`));
        } else haptic.success();
      } catch (e) {
        haptic.error();
        setError(redeemError(redeemCode(e)));
      }
      setBusy(false);
    };
    const release = async () => {
      try {
        await cancel({ redemptionId: r._id });
        close();
      } catch (e) {
        haptic.error();
        setError(redeemError(redeemCode(e)));
      }
    };
    return (
      <Step id="claimed">
        <Calm center={false}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
              <Icon name="deal" size="inline" color={brand.dealText} />
              <ThemedText variant="label" tone="dealText" style={{ flexShrink: 1 }}>
                {[t('redeem.claimed.heading'), r.placeName].filter(Boolean).join(' · ')}
              </ThemedText>
            </View>
            <IconButton icon="close" label={t('sheet.close')} onPress={close} />
          </View>
          <View style={{ gap: space.sm }}>
            <ThemedText variant="display" accessibilityRole="header">
              {r.perk}
            </ThemedText>
            <ThemedText tone="secondaryLabel">{details}</ThemedText>
            {r.finePrint ? (
              <ThemedText variant="caption" tone="secondaryLabel">
                {r.finePrint}
              </ThemedText>
            ) : null}
          </View>
          <Countdown until={r.claimedUntil ?? 0} />
          <View style={{ flex: 1 }} />
          {/* An error makes room at the bottom: this line and the block glide up, the buttons glide down inside the block
              by as much, so they stay under the thumb. On a screen too small for a spacer only the buttons glide down. */}
          <Animated.View layout={slide}>
            <ThemedText variant="subhead" tone="secondaryLabel">
              {t('redeem.claimed.where')}
            </ThemedText>
          </Animated.View>
          <Animated.View layout={slide} style={{ gap: space.sm }}>
            <StatusLine text={error} error />
            {denied && process.env.EXPO_OS !== 'web' ? (
              <Appear>
                <Button variant="plain" label={t('redeem.claimed.settings')} accessibilityRole="link" onPress={() => openSettings()} />
              </Appear>
            ) : null}
            <Animated.View layout={slide}>
              <HoldToConfirm
                holdLabel={t('redeem.claimed.hold')}
                label={t('redeem.claimed.activate')}
                ask={{ title: t('redeem.claimed.askTitle'), body: t('redeem.claimed.askBody'), yes: t('redeem.claimed.yes'), cancel: t('redeem.claimed.no') }}
                busy={busy}
                onConfirm={go}
              />
            </Animated.View>
            <Animated.View layout={slide}>
              <Button variant="plain" tone="secondaryLabel" label={t('redeem.claimed.release')} disabled={busy} onPress={release} />
            </Animated.View>
          </Animated.View>
        </Calm>
      </Step>
    );
  }

  const when = formatTime(r.time);
  const where = [r.placeName, r.dealTitle].filter(Boolean).join(' · ');

  if (state === 'done') {
    return (
      <Step id="done">
        <Calm>
          <Icon name="checked" size="hero" color={brand.dealText} />
          {/* Said once when the countdown runs out. */}
          <ThemedText variant="display" accessibilityRole="header" accessibilityLiveRegion="polite">
            {t('redeem.live.doneTitle', { time: when })}
          </ThemedText>
          <View style={{ gap: space.xs }}>
            <ThemedText variant="title" tone="dealText">
              {r.perk}
            </ThemedText>
            <ThemedText tone="secondaryLabel">{[group, where].filter(Boolean).join(' · ')}</ThemedText>
          </View>
          <ThemedText tone="secondaryLabel">{t('redeem.live.doneBody')}</ThemedText>
          <Button variant="tonal" label={t('redeem.live.done')} onPress={close} />
        </Calm>
      </Step>
    );
  }

  // Live: full-screen plum (plum = deal, BRAND.md), the same in light and dark like a poster.
  const fresh = at - r.time < FRESH_MS;
  const on = brand.onDeal;
  const muted = brandSurface.onDealMuted;
  // RN renders CSS gradients natively; the type still lacks them (same as Poster).
  const bg = { backgroundColor: brand.deal, backgroundImage: brandSurface.dealGradient } as ViewStyle;
  const sign = r.sign && `${t(`sign.${r.sign.color}`)} ${r.sign.word}`;

  return (
    <Step id="live">
      <View style={[{ flex: 1 }, bg]}>
        <StatusBar style="light" />
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            gap: space.xl,
            paddingTop: insets.top + space.sm,
            paddingBottom: insets.bottom + space.xl,
            paddingHorizontal: space.xl,
            width: '100%',
            maxWidth: MaxContentWidth,
            alignSelf: 'center',
          }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
              <Icon name="deal" size="inline" color={on} />
              <ThemedText variant="label" style={{ flexShrink: 1, color: on }}>
                {[t('redeem.live.heading'), r.placeName].filter(Boolean).join(' · ')}
              </ThemedText>
            </View>
            <IconButton icon="close" label={t('sheet.close')} onPress={close} color={on} background={brandSurface.onDealFill} />
          </View>

          {/* One fixed sentence for the screen reader; the ticking parts below are for eyes only, so nothing is announced every second. */}
          <View
            accessible
            accessibilityLabel={[t('redeem.live.a11y', { at: when, sign: sign ?? '', until: formatTime(r.showUntil) }), r.perk, details].join(' ')}
            style={{ flex: 1, gap: space.xl }}>
            {r.sign ? (
              <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, backgroundColor: brandSurface.onDealFill }}>
                {/* The sign's colour is never the only signal: the word and the colour's name stand next to it. */}
                <View style={{ width: SIGN, height: SIGN, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: signColors[r.sign.color] }} />
                <View style={{ flex: 1, gap: space.xxs }}>
                  <ThemedText variant="displaySmall" style={{ color: on }}>
                    {r.sign.word}
                  </ThemedText>
                  <ThemedText variant="headline" style={{ color: on }}>
                    {t(`sign.${r.sign.color}`)}
                  </ThemedText>
                  <ThemedText variant="caption" style={{ color: muted }}>
                    {t('redeem.live.sign')}
                  </ThemedText>
                </View>
              </Card>
            ) : null}

            <View style={{ gap: space.sm }}>
              <Pop play={fresh} style={{ transformOrigin: 'left center' }}>
                <ThemedText variant="poster" accessibilityRole="header" aria-level={2} maxFontSizeMultiplier={posterMaxScale} style={{ color: on }}>
                  {r.perk}
                </ThemedText>
              </Pop>
              <ThemedText variant="headline" style={{ color: muted }}>
                {details}
              </ThemedText>
              {r.alcoholFree ? (
                <ThemedText variant="subhead" style={{ color: muted }}>
                  {t('redeem.live.alcoholFree')}
                </ThemedText>
              ) : null}
            </View>

            {r.checkId ? (
              <Card style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: brandSurface.flamingo }}>
                <Icon name="idCard" size="button" color={brandSurface.ink} />
                <ThemedText variant="headline" style={{ flex: 1, color: brandSurface.ink }}>
                  {t('redeem.live.checkId')}
                </ThemedText>
              </Card>
            ) : null}

            <View style={{ flex: 1 }} />

            <LiveClock id={r._id} showUntil={r.showUntil} on={on} muted={muted} />
          </View>
        </ScrollView>
      </View>
    </Step>
  );
}
