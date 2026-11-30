import { useConvexAuth, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { usePathname, useRouter, type Href } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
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
import { brandSurface, colors, control, radius, space, useBrand, withAlpha } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { useNudge } from '@/hooks/use-nudge';
import { dealState } from '@/hooks/use-tonight';
import { i18n, t } from '@/i18n';
import { dealTerms, setOffer } from '@/screens/redeem/offer';
import { queryClock } from '@/utils/clock';
import { startsInMin, validNow } from '@/utils/deal-window';
import { formatCents, formatWeekdays } from '@/utils/format';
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
 * @use The group deal on an event or place page: event page after the title block, place page after "Worum geht's?".
 * @not A deal on a feed card or row (`DealLine`, `DealSticker`). A deal shown without claiming, like the dashboard's preview (`DealTicket` + `DealTiers`).
 * @limit Never glass. It handles the age gate, the sign-in and the claim itself; its own pill is not the page's filled action, which stays in the action bar.
 */
export function DealBox({ deal }: { deal: Deal }) {
  const brand = useBrand();
  const nudge = useNudge();
  const router = useRouter();
  const pathname = usePathname();
  const { age } = useAge();
  const { isAuthenticated } = useConvexAuth();
  // Ticks each minute (the countdown, a claim running out); the server checks again at claiming.
  const now = useNow();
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
  const tiers: (Tier & { condition: string | null })[] = shown.deal.tiers;
  const terms = dealTerms(deal.rules, deal.perGuest);
  const days = formatWeekdays(deal.validWeekdays);
  const redeemable = validNow(deal, now);
  const wait = redeemable ? null : startsInMin(deal, now);
  const redeem = () => {
    // Signed out: the existing sign-in path (the nudge sheet; web has no sheets, so the sign-in page).
    if (!isAuthenticated) return router.push((process.env.EXPO_OS === 'web' ? '/welcome?from=deal' : '/nudge?from=deal') as Href);
    learn('deal');
    setOffer({ dealId: deal._id, title: shown.deal.title, tiers, terms, finePrint: deal.finePrint });
    // The page goes along: opened again without the deal (a reload), the sheet leads back to it.
    router.push({ pathname: '/redeem', params: { at: pathname } });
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

  return (
    <DealTicket heading={heading} title={shown.deal.title} validity={validity} tip={open}>
      {/* Answering the age question cross-fades the button into the tiers (or the alcohol-free ones). */}
      <Swap id={locked ? 'locked' : shown.kind} style={{ gap: space.md }}>
        {locked ? (
          // Tonal: the page keeps its one filled button.
          <Button variant="tonal" label={t('deal.show')} onPress={() => router.push('/age?from=deal' as Href)} />
        ) : (
          <>
            {full?.description ? <ThemedText tone="onAccentContainer">{full.description}</ThemedText> : null}

            <DealTiers tiers={tiers} />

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
    </DealTicket>
  );
}

type Tier = { minGroupSize: number; perk: string; condition?: string | null; price?: number | null; regularPrice?: number | null };

/**
 * The ticket itself: the plum top (heading, title, validity), the tear line and the stub on the accent container.
 * Shared by the deal box and the dashboard preview, so both show one design. `tip` adds the "how do deals work" tip.
 * @use The look of a deal without its logic: the dashboard's preview of a deal being edited. `DealBox` is built on it.
 * @not A live deal on an event or place page (`DealBox`). Any content that is not a deal (`Card`, `StoryCard`): plum is the deal's colour.
 * @limit Never glass. The children sit on the accent container: text there takes the `onAccentContainer` tone. Leave `tip` unset outside `DealBox`.
 */
export function DealTicket({ heading, title, validity, tip, children }: { heading: string; title: string; validity?: string | null; tip?: boolean; children: ReactNode }) {
  const brand = useBrand();
  // RN renders CSS gradients natively; the type still lacks them (same as Poster).
  const top = { backgroundColor: brand.deal, backgroundImage: brandSurface.dealGradient } as ViewStyle;
  const row = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
      <Icon name="deal" size="inline" color={brand.onDeal} />
      {/* What the deal is doing right now ("Fast weg", "Läuft jetzt", "Heute ab 21 Uhr") joins the heading and cross-fades with the clock. */}
      <Swap id={heading}>
        <ThemedText variant="label" style={{ color: brand.onDeal }}>
          {heading}
        </ThemedText>
      </Swap>
    </View>
  );
  return (
    // It glides when the title block above grows, and grows itself on a spring when the age answer opens the tiers.
    <Animated.View layout={slide} style={{ borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden' }}>
      <View style={[top, { padding: space.lg, gap: space.sm }]}>
        {/* "How do group deals work?" points at the heading the first time a deal is open to this viewer. */}
        {tip === undefined ? (
          row
        ) : (
          <TipSpot tip="deal" symbol="tag.fill" when={tip} style={{ alignSelf: 'flex-start' }}>
            {row}
          </TipSpot>
        )}
        {/* The age answer can swap in the alcohol-free variant: its title cross-fades in. */}
        <Swap id={title}>
          <ThemedText variant="displaySmall" style={{ color: brand.onDeal }}>
            {title}
          </ThemedText>
        </Swap>
        {validity ? (
          <ThemedText variant="caption" style={{ color: brand.onDeal }}>
            {validity}
          </ThemedText>
        ) : null}
      </View>

      {/* The tear line: dashes between two half-circles cut out of the edges. */}
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ height: NOTCH, justifyContent: 'center', backgroundColor: brand.accentContainer }}>
        <View style={{ marginHorizontal: NOTCH, borderWidth: 1, borderStyle: 'dashed', borderColor: withAlpha(brand.onAccentContainer, 0.33) }} />
        <View style={{ position: 'absolute', left: -NOTCH / 2, width: NOTCH, height: NOTCH, borderRadius: radius.full, backgroundColor: colors.background }} />
        <View style={{ position: 'absolute', right: -NOTCH / 2, width: NOTCH, height: NOTCH, borderRadius: radius.full, backgroundColor: colors.background }} />
      </View>

      <View style={{ backgroundColor: brand.accentContainer, padding: space.lg, paddingTop: space.sm, gap: space.md }}>{children}</View>
    </Animated.View>
  );
}

/**
 * The tier rows of a deal ticket: group size, perk and condition, the price with the regular one struck through.
 * @use The tiers of a deal, as children of a `DealTicket`.
 * @not Outside a `DealTicket`: its text is coloured for the accent container. Other rows (`ListRow`). A deal's first tier on a card (`DealLine`).
 */
export function DealTiers({ tiers }: { tiers: Tier[] }) {
  const on = useBrand().onAccentContainer;
  return (
    <View style={{ gap: space.sm }}>
      {tiers.map((tier, i) => (
        <View
          // By position: a form being edited can briefly hold two tiers of one size.
          key={i}
          accessible
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.md,
            paddingTop: i ? space.sm : 0,
            borderTopWidth: i ? 1 : 0,
            borderTopColor: withAlpha(on, 0.2), // 20 % hairline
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
                {formatCents(tier.price)}
              </ThemedText>
              {tier.regularPrice == null ? null : (
                <ThemedText variant="caption" tone="onAccentContainer" style={{ fontVariant: ['tabular-nums'], textDecorationLine: 'line-through' }}>
                  {formatCents(tier.regularPrice)}
                </ThemedText>
              )}
            </View>
          )}
        </View>
      ))}
    </View>
  );
}
