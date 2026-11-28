import { useConvexAuth, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { dealFor } from '@convex/lib/age';
import { dealLeft } from '@convex/lib/live';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { slide, Swap } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { TipSpot } from '@/components/tip';
import { Touchable } from '@/components/touchable';
import { brandSurface, colors, control, radius, space, useBrand } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useKept } from '@/hooks/use-kept';
import { useNudge } from '@/hooks/use-nudge';
import { dealState } from '@/hooks/use-tonight';
import { i18n, t } from '@/i18n';
import { dealTerms, setOffer, startsInMin, validNow } from '@/screens/redeem/offer';
import { queryClock } from '@/utils/clock';
import { formatWeekdays } from '@/utils/format';
import { formatEuro } from '@/utils/money';
import { learn } from '@/utils/tips';

type Deal = NonNullable<NonNullable<FunctionReturnType<typeof api.places.get>>['deal']>;

const NUDGE_DELAY = 1500;
// The tear line's half-circles, cut in the canvas colour.
const NOTCH = space.xl;
// `again` is a night ('2026-12-01'): read as UTC so the date never shifts.
const againFmt = new Intl.DateTimeFormat(i18n.locale, { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'numeric' });

/**
 * Brand content: the group deal as a ticket (owner, 2026-11-27, "A · Ticket"): a plum top with the title, a tear line,
 * and the stub on the accent container with the tiers, the terms and the one action. Never glass.
 * Age gate (docs/tech/AGE.md): an alcohol deal opens after the age question; too young gets the alcohol-free variant or nothing.
 * While the deal is valid, "Deal sichern" claims it (docs/tech/MANAGE.md "Redemption"): sign-in first, then the group-size sheet.
 */
export function DealBox({ deal }: { deal: Deal }) {
  const brand = useBrand();
  const nudge = useNudge();
  const router = useRouter();
  const { age } = useAge();
  const { isAuthenticated } = useConvexAuth();
  // Ticks each minute (the countdown, a claim running out); the server checks again at claiming.
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  const shown = dealFor(deal, age);
  const locked = age === undefined && deal.ageMin != null;
  const open = !!shown && !locked;
  const standing = useKept(useQuery(api.redemptions.forDeal, open ? { dealId: deal._id, now: queryClock(now) } : 'skip'), `${deal._id}${isAuthenticated}`);
  // A moment after the deal is on screen, so it's seen before the sheet asks.
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => nudge('deal'), NUDGE_DELAY);
    return () => clearTimeout(timer);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps -- once per deal shown
  if (!shown) return null;
  const full = shown.kind === 'full' ? shown.deal : null;
  const tiers: { minGroupSize: number; perk: string; condition: string | null; price?: number | null; regularPrice?: number | null }[] = shown.deal.tiers;
  const terms = dealTerms(deal.rules, deal.perGuest);
  const days = formatWeekdays(deal.validWeekdays);
  const redeemable = validNow(deal, now);
  const wait = redeemable ? null : startsInMin(deal, now);
  const redeem = () => {
    // Signed out: the existing sign-in path (the nudge sheet; web has no sheets, so the sign-in page).
    if (!isAuthenticated) return router.push((process.env.EXPO_OS === 'web' ? '/welcome' : '/nudge?from=deal') as Href);
    learn('deal');
    setOffer({ dealId: deal._id, title: shown.deal.title, tiers, terms, finePrint: deal.finePrint });
    router.push('/redeem' as Href);
  };
  const validity =
    deal.validFromTime && deal.validToTime
      ? t('deal.validTime', { days, from: deal.validFromTime, to: deal.validToTime })
      : t('deal.valid', { days });
  // Live signals (docs/tech/HYPE.md): one state, in words; how many are left stays with the button.
  const heading = [t('deal.heading'), dealState(deal, dealLeft(deal.cap?.count, standing?.left), now)].filter(Boolean).join(' · ');

  // The one action, or why there is none right now (shown in its place, greyed). An open claim always leads back to it.
  const openId = standing?.open?._id;
  const action: { label: string; onPress?: () => void } | null = openId
    ? { label: t('deal.open'), onPress: () => router.push(`/redeem/${openId}` as Href) }
    : !redeemable
      ? wait
        ? { label: t('redeem.startsIn', { h: Math.floor(wait / 60), m: wait % 60 }) }
        : null
      : standing?.again != null
        ? { label: standing.again ? t('deal.again', { date: againFmt.format(Date.parse(standing.again)) }) : t('deal.used') }
        : standing?.left === 0
          ? { label: t('deal.soldOut') }
          : { label: standing?.left != null ? t(`deal.claimLeft.${deal.cap?.period ?? 'day'}`, { count: standing.left }) : t('deal.claim'), onPress: redeem };

  const on = brand.onAccentContainer;
  // RN renders CSS gradients natively; the type still lacks them (same as Poster).
  const top = { backgroundColor: brand.deal, backgroundImage: brandSurface.dealGradient } as ViewStyle;

  return (
    // It glides when the title block above grows, and grows itself on a spring when the age answer opens the tiers.
    <Animated.View layout={slide} style={{ borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden' }}>
      <View style={[top, { padding: space.lg, gap: space.sm }]}>
        {/* "How do group deals work?" points at the heading the first time a deal is open to this viewer. */}
        <TipSpot tip="deal" symbol="tag.fill" when={open} style={{ alignSelf: 'flex-start' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
            <Icon name="deal" size="inline" color={brand.onDeal} />
            {/* What the deal is doing right now ("Fast weg", "Läuft jetzt", "Heute ab 21 Uhr") joins the heading and cross-fades with the clock. */}
            <Swap id={heading}>
              <ThemedText variant="label" style={{ color: brand.onDeal }}>
                {heading}
              </ThemedText>
            </Swap>
          </View>
        </TipSpot>
        {/* The age answer can swap in the alcohol-free variant: its title cross-fades in. */}
        <Swap id={shown.deal.title}>
          <ThemedText variant="displaySmall" style={{ color: brand.onDeal }}>
            {shown.deal.title}
          </ThemedText>
        </Swap>
        <ThemedText variant="caption" style={{ color: brand.onDeal }}>
          {validity}
        </ThemedText>
      </View>

      {/* The tear line: dashes between two half-circles cut out of the edges. */}
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ height: NOTCH, justifyContent: 'center', backgroundColor: brand.accentContainer }}>
        <View style={{ marginHorizontal: NOTCH, borderWidth: 1, borderStyle: 'dashed', borderColor: on + '55' }} />
        <View style={{ position: 'absolute', left: -NOTCH / 2, width: NOTCH, height: NOTCH, borderRadius: radius.full, backgroundColor: colors.background }} />
        <View style={{ position: 'absolute', right: -NOTCH / 2, width: NOTCH, height: NOTCH, borderRadius: radius.full, backgroundColor: colors.background }} />
      </View>

      <View style={{ backgroundColor: brand.accentContainer, padding: space.lg, paddingTop: space.sm, gap: space.md }}>
        {/* Answering the age question cross-fades the button into the tiers (or the alcohol-free ones). */}
        <Swap id={locked ? 'locked' : shown.kind} style={{ gap: space.md }}>
          {locked ? (
            // Tonal: the page keeps its one filled button.
            <Button variant="tonal" label={t('deal.show')} onPress={() => router.push('/age?from=deal' as Href)} />
          ) : (
            <>
              {full?.description ? <ThemedText tone="onAccentContainer">{full.description}</ThemedText> : null}
  
              <View style={{ gap: space.sm }}>
                {tiers.map((tier, i) => (
                  <View
                    key={tier.minGroupSize}
                    accessible
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: space.md,
                      paddingTop: i ? space.sm : 0,
                      borderTopWidth: i ? 1 : 0,
                      borderTopColor: on + '33', // 20 % hairline
                    }}>
                    <View style={{ alignItems: 'center', minWidth: control.md }}>
                      <ThemedText variant="displaySmall" tone="onAccentContainer" style={{ fontVariant: ['tabular-nums'] }}>
                        {tier.minGroupSize}
                      </ThemedText>
                      <ThemedText variant="caption" tone="onAccentContainer">
                        {t('deal.pers')}
                      </ThemedText>
                    </View>
                    <View style={{ flex: 1, gap: space.xxs }}>
                      <ThemedText variant="headline" tone="onAccentContainer">
                        {tier.perk}
                      </ThemedText>
                      {tier.condition ? (
                        <ThemedText variant="subhead" tone="onAccentContainer">
                          {tier.condition}
                        </ThemedText>
                      ) : null}
                    </View>
                    {tier.price == null ? null : (
                      <View style={{ alignItems: 'flex-end' }}>
                        <ThemedText variant="headline" tone="onAccentContainer" style={{ fontVariant: ['tabular-nums'] }}>
                          {formatEuro(tier.price)} €
                        </ThemedText>
                        {tier.regularPrice == null ? null : (
                          <ThemedText variant="caption" tone="onAccentContainer" style={{ fontVariant: ['tabular-nums'], textDecorationLine: 'line-through' }}>
                            {formatEuro(tier.regularPrice)} €
                          </ThemedText>
                        )}
                      </View>
                    )}
                  </View>
                ))}
              </View>
  
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
                {terms.map((term) => (
                  <Badge key={term} label={term} />
                ))}
                {full?.ageMin != null ? <Badge label={t('deal.ageMin', { age: full.ageMin })} /> : null}
              </View>
  
              <View style={{ gap: space.xxs }}>
                {deal.finePrint ? (
                  <ThemedText variant="caption" tone="onAccentContainer">
                    {deal.finePrint}
                  </ThemedText>
                ) : null}
                {full ? null : (
                  <ThemedText variant="caption" tone="onAccentContainer">
                    {t('deal.alcoholFree')}
                  </ThemedText>
                )}
                <Swap id={redeemable || openId ? 'howTo' : 'notNow'}>
                  <ThemedText variant="caption" tone="onAccentContainer">
                    {redeemable || openId ? t('deal.howTo') : t('redeem.notNow')}
                  </ThemedText>
                </Swap>
              </View>
  
              {action ? (
                // shortcut: the ticket's own pill (inverted container colours, as approved) instead of a Button variant; move it into Button if a second place needs it.
                <Touchable
                  accessibilityRole="button"
                  disabled={!action.onPress}
                  accessibilityState={{ disabled: !action.onPress }}
                  onPress={action.onPress}
                  style={{
                    minHeight: control.md,
                    paddingHorizontal: space.xl,
                    paddingVertical: space.sm,
                    flexDirection: 'row',
                    gap: space.sm,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: radius.full,
                    backgroundColor: on,
                  }}>
                  <Icon name="deal" size="inline" color={brand.accentContainer} />
                  {/* The countdown ticks, the claim count arrives, an open claim takes over: the label cross-fades. */}
                  <Swap id={action.label} style={{ flexShrink: 1 }}>
                    <ThemedText variant="label" style={{ color: brand.accentContainer, textAlign: 'center' }}>
                      {action.label}
                    </ThemedText>
                  </Swap>
                </Touchable>
              ) : null}
            </>
          )}
        </Swap>
      </View>
    </Animated.View>
  );
}
