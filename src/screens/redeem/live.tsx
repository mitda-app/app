import { useConvexAuth, useQuery } from 'convex/react';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ScrollView, Text, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Message } from '@/components/screen-state';
import { useCloseSheet } from '@/components/sheet';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Touchable } from '@/components/touchable';
import { WavingHand } from '@/components/waving-hand';
import { brandSurface, MaxContentWidth, radius, space, spring, touchTarget, type, useBrand } from '@/constants/theme';
import { i18n, t } from '@/i18n';
import { formatTime } from '@/utils/format';

// The live proof: a hand on a disc with a dot circling it. Sizes and beat are local to this one screen.
const DISC = 112;
const ORBIT = DISC + space.xxxl;
const ORBIT_MS = 3000;
const WAVE_MS = 2400;
// A redemption this young was just made: it gets the pop (MOTION.md "Delight moments").
const FRESH_MS = 5000;

const clockFmt = new Intl.DateTimeFormat(i18n.locale, { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit', second: '2-digit' });

/** The part a screenshot can't fake: the hand waves and a dot circles it. Reduce Motion: both rest, the clock still ticks. */
function Proof() {
  const reduce = useReducedMotion();
  const [wave, setWave] = useState(1);
  useEffect(() => {
    const timer = setInterval(() => setWave((n) => n + 1), WAVE_MS);
    return () => clearInterval(timer);
  }, []);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: ORBIT, height: ORBIT, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' }}>
      {reduce ? null : (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            alignItems: 'center',
            animationName: { from: { transform: [{ rotate: '0deg' }] }, to: { transform: [{ rotate: '360deg' }] } },
            animationDuration: ORBIT_MS,
            animationIterationCount: 'infinite',
            animationTimingFunction: 'linear',
          }}>
          <View style={{ width: space.lg, height: space.lg, borderRadius: radius.full, backgroundColor: brandSurface.flamingo }} />
        </Animated.View>
      )}
      {/* The hand is blue: it sits on flamingo, never straight on plum (BRAND.md colour rule 2). */}
      <View style={{ width: DISC, height: DISC, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: brandSurface.flamingo }}>
        <WavingHand size={72} wave={wave} />
      </View>
    </View>
  );
}

/**
 * The live redemption screen (/redeem/<id>, docs/tech/MANAGE.md "Redemption"): the guest holds it up, staff just look.
 * Full-screen plum (plum = deal, BRAND.md), the same in light and dark like a poster. After `showUntil` it turns into
 * a calm receipt. Only the owner gets it; anyone else sees "not found".
 */
export function RedeemLive({ id }: { id: string }) {
  const brand = useBrand();
  const insets = useSafeAreaInsets();
  const close = useCloseSheet();
  const reduce = useReducedMotion();
  const { isLoading, isAuthenticated } = useConvexAuth();
  // Not before the session is known: a signed-out answer would flash "not found".
  const r = useQuery(api.redemptions.get, isLoading ? 'skip' : { redemptionId: id as Id<'redemptions'> });
  // shortcut: the phone's clock against the server's `showUntil`; a wrong phone clock shifts the countdown, not the redemption.
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const fresh = !!r && now - r.time < FRESH_MS;
  const scale = useSharedValue(1);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  useEffect(() => {
    // Stays at or below 1, so the text is never scaled up and blurred.
    if (fresh && !reduce) scale.set(withSequence(withSpring(0.92, spring.fast), withSpring(1, spring.expressive)));
  }, [fresh, reduce, scale]);

  if (!r) {
    return (
      <ThemedView style={{ flex: 1, paddingTop: insets.top, justifyContent: r === undefined ? 'flex-start' : 'center' }}>
        {r === undefined ? (
          <View style={{ padding: space.xl, gap: space.lg, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' }}>
            <Skeleton width="50%" height={16} />
            <Skeleton height={96} />
            <Skeleton width="40%" height={24} />
            <Skeleton height={160} />
            {/* A full-screen modal has no swipe to close on iOS: never leave it without a way out. */}
            <Button variant="plain" label={t('sheet.close')} onPress={close} />
          </View>
        ) : (
          <Message
            icon="empty"
            title={t('redeem.live.notFoundTitle')}
            body={isAuthenticated ? t('redeem.live.notFoundBody') : t('redeem.live.signedOut')}
            action={{ label: t('redeem.live.done'), onPress: close }}
          />
        )}
      </ThemedView>
    );
  }

  const at = formatTime(r.time);
  const group = t('redeem.people', { count: r.groupSize });
  const where = [r.placeName, r.dealTitle].filter(Boolean).join(' · ');

  if (now >= r.showUntil) {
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
          <Icon name="checked" size="hero" color={brand.dealText} />
          {/* Said once when the countdown runs out. */}
          <ThemedText variant="display" accessibilityRole="header" accessibilityLiveRegion="polite">
            {t('redeem.live.doneTitle', { time: at })}
          </ThemedText>
          <View style={{ gap: space.xs }}>
            <ThemedText variant="title" tone="dealText">
              {r.perk}
            </ThemedText>
            <ThemedText tone="secondaryLabel">{[group, where].filter(Boolean).join(' · ')}</ThemedText>
          </View>
          <ThemedText tone="secondaryLabel">{t('redeem.live.doneBody')}</ThemedText>
          <Button variant="tonal" label={t('redeem.live.done')} onPress={close} />
        </ScrollView>
      </ThemedView>
    );
  }

  const left = Math.ceil((r.showUntil - now) / 1000);
  const on = brand.onDeal;
  const muted = on + 'CC'; // 80 %
  // RN renders CSS gradients natively; the type still lacks them (same as Poster).
  const bg = { backgroundColor: brand.deal, backgroundImage: `radial-gradient(120% 90% at 100% 100%, ${brandSurface.ink} 0%, ${brand.deal} 70%)` } as ViewStyle;

  return (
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
            <Text style={[type.label, { color: on }]}>{t('redeem.live.heading')}</Text>
          </View>
          <Touchable
            accessibilityRole="button"
            accessibilityLabel={t('sheet.close')}
            onPress={close}
            style={{ width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center', borderRadius: radius.full, backgroundColor: on + '33' }}>
            <Icon name="close" size="inline" color={on} />
          </Touchable>
        </View>

        <View style={{ gap: space.sm }}>
          {where ? <Text style={[type.headline, { color: muted }]}>{where}</Text> : null}
          <Animated.View style={[{ transformOrigin: 'left center' }, pop]}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={1.6} style={[type.poster, { color: on }]}>
              {r.perk}
            </Text>
          </Animated.View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <Icon name="group" color={on} />
            <Text style={[type.title, { color: on }]}>{group}</Text>
          </View>
          {r.alcoholFree ? <Text style={[type.subhead, { color: muted }]}>{t('redeem.live.alcoholFree')}</Text> : null}
        </View>

        {r.checkId ? (
          <View
            accessible
            accessibilityRole="alert"
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: brandSurface.flamingo }}>
            <Icon name="idCard" size="button" color={brandSurface.ink} />
            <Text style={[type.headline, { flex: 1, color: brandSurface.ink }]}>{t('redeem.live.checkId')}</Text>
          </View>
        ) : null}

        <View style={{ flex: 1, justifyContent: 'center' }}>
          <Proof />
        </View>

        {/* One fixed sentence for the screen reader; the ticking digits below are for eyes only, so nothing is announced every second. */}
        <View accessible accessibilityLabel={t('redeem.live.a11y', { at, until: formatTime(r.showUntil) })} style={{ alignItems: 'center', gap: space.xs }}>
          <Text style={[type.display, { color: on, fontVariant: ['tabular-nums'] }]} maxFontSizeMultiplier={1.6}>
            {clockFmt.format(now)}
          </Text>
          <Text style={[type.headline, { color: muted, fontVariant: ['tabular-nums'], textAlign: 'center' }]}>
            {t('redeem.live.left', { time: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` })}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}
